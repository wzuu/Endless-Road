'use strict';
const http = require('node:http');
const {randomBytes,createHash} = require('node:crypto');
const {DatabaseSync} = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const {WebSocketServer} = require('ws');
const nicknameError = require('../nickname.js');
const {version} = require('./package.json');
const engine = require('./engine.cjs');
const root = path.join(__dirname,'..');
const port = Number(process.env.PORT || 3749);
const origin = process.env.ORIGIN || 'https://wjzl.3kkk.cn';
const local = origin === 'http://127.0.0.1:'+port;
if (!local && !/^https:\/\/[a-z0-9.-]+$/.test(origin)) throw Error('Use HTTPS or loopback');
const data = process.env.DATA_DIR || path.join(__dirname,'data');
fs.mkdirSync(data,{recursive:true,mode:0o700});
const file = path.join(data,'world.sqlite');
const db = new DatabaseSync(file);
const rankings = require('./rankings.cjs')(file);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;
CREATE TABLE IF NOT EXISTS players(
 id INTEGER PRIMARY KEY, digest TEXT NOT NULL UNIQUE, nickname TEXT, changed INTEGER DEFAULT 0,
 joined INTEGER DEFAULT 1, state TEXT DEFAULT '{}');
CREATE TABLE IF NOT EXISTS recovery(
 player INTEGER PRIMARY KEY, digest TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS best(
 player INTEGER NOT NULL, fate TEXT NOT NULL, distance INTEGER, kills INTEGER, bossKills INTEGER,
 PRIMARY KEY(player,fate));`);
const lookup = db.prepare('SELECT id,nickname,changed,joined FROM players WHERE digest=?');
const account = db.prepare('SELECT state FROM players WHERE id=?');
const store = db.prepare('UPDATE players SET state=:state WHERE id=:id AND state<>:state');
const record = db.prepare(`INSERT INTO best VALUES(?,?,?,?,?)
 ON CONFLICT(player,fate) DO UPDATE SET distance=max(distance,excluded.distance),
 kills=max(kills,excluded.kills),bossKills=max(bossKills,excluded.bossKills)
 WHERE excluded.distance>distance OR excluded.kills>kills OR excluded.bossKills>bossKills`);
const sessions = new Map(), rates = new Map();
const hash = v=>createHash('sha256').update(v).digest('hex');
function identify(req) {
  const match=/(?:^|; )wjzl_sid=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '');
  return match && lookup.get(hash(match[1]));
}
// Mask obsolete names on read without rewriting player data or resetting cooldowns.
const displayName = (name,id) => nicknameError(name) ? '无名剑客'+id : name;
const profile = p=>({playerId:p.id,nickname:displayName(p.nickname,p.id),renameAt:p.changed+86400000,joined:!!p.joined});
const assets=new Map();
const html=fs.readFileSync(path.join(root,'index.html'),'utf8')
  .replace(/<span id="version">[^<]+/, '<span id="version">v'+version)
  .replace('<script src="regalia.js"></script>', '')
  .replace('<script src="cinema.js"></script>', '')
  .replace('<!-- cloud-nav -->','<b></b><button data-cmd="board"><i data-icon="podium"></i>天地榜</button>')
  .replace('<!-- cloud-scripts -->','<script src="realm.js"></script><script src="nickname.js"></script><script src="leaderboard.js"></script>');
assets.set('/', ['text/html; charset=utf-8',html]);
assets.set('/index.html',assets.get('/'));
for(const [,file] of html.matchAll(/<script src="([\w.-]+\.js)">/g))
  assets.set('/'+file,['text/javascript; charset=utf-8',fs.readFileSync(path.join(file==='realm.js'?__dirname:root,file))]);
assets.set('/style.css',['text/css',fs.readFileSync(path.join(root,'style.css'))]);
for(const name of fs.readdirSync(path.join(root,'art'))) {
  const type={'.svg':'image/svg+xml','.webp':'image/webp','.woff':'font/woff','.txt':'text/plain'}[path.extname(name)];
  if(type && !name.startsWith('real-')) assets.set('/art/'+name,[type,fs.readFileSync(path.join(root,'art',name))]);
}
function allowed(req,kind,max) {
  const key=(req.headers['x-real-ip'] || req.socket.remoteAddress)+kind;
  const n=(rates.get(key)||0)+1;
  rates.set(key,n);
  return n<=max;
}
setInterval(()=>rates.clear(),60000).unref();
async function ranking(url,p) {
  const metric=url.searchParams.get('metric')||'distance', fate=url.searchParams.get('fate');
  if(!['distance','kills','bossKills'].includes(metric) ||
     (fate!==null && !['immortal','genius','banner','all'].includes(fate))) return null;
  const rows=await rankings.query(metric,fate,p.id);
  for(const row of rows) row.nickname=displayName(row.nickname,row.playerId);
  const mine=rows.find(row=>row.playerId===p.id) || null;
  if(url.pathname.endsWith('/me')) return {metric,fate,items:mine?[mine]:[]};
  return {metric,fate,items:rows.slice(0,100),mine};
}
function cookie(res,token) {
  res.setHeader('Set-Cookie','wjzl_sid='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000'+(local?'':'; Secure'));
}
function disconnect(id) {
  const session=sessions.get(id);
  if(!session) return;
  session.close();
  session.ws.close(4001,'session changed');
}
function recover(res,p,code) {
  if(typeof code!=='string' || !/^[0-9a-f]{32}$/.test(code)) return false;
  const digest=hash(code);
  const target=db.prepare('SELECT player FROM recovery WHERE digest=?').get(digest)?.player;
  if(!target || target===p.id) return false;
  // Flush both sessions before changing ownership. Keep the code usable on a failed save.
  disconnect(target);
  disconnect(p.id);
  const token=randomBytes(32).toString('hex');
  db.exec('BEGIN IMMEDIATE');
  try {
    if(!db.prepare('DELETE FROM recovery WHERE player=? AND digest=?').run(target,digest).changes)
      throw Error('Expired recovery');
    db.prepare('UPDATE players SET digest=? WHERE id=?').run(hash(token),target);
    db.exec('COMMIT');
  } catch(error) { db.exec('ROLLBACK'); throw error; }
  cookie(res,token);
  return true;
}
const app=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  const reply=(status,obj={})=>{
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(obj));
  };
  try {
    const url=new URL(req.url,origin), route=url.pathname;
    if(['GET','HEAD'].includes(req.method) && assets.has(route)) {
      const [type,body]=assets.get(route);
      res.setHeader('Content-Type',type);
      if(route.startsWith('/art/')) res.setHeader('Cache-Control','public, max-age=3600');
      return res.end(body);
    }
    if(['GET','HEAD'].includes(req.method) && route==='/health') return reply(200,{ok:true,version});
    if(req.method!=='GET' && req.headers.origin!==origin) return reply(403);
    if(!allowed(req,'api',240)) return reply(429);
    let p=identify(req);
    if(route==='/session' && req.method==='POST') {
      if(!p) {
        if(!allowed(req,'create',10)) return reply(429);
        const token=randomBytes(32).toString('hex'), digest=hash(token);
        const id=db.prepare('INSERT INTO players(digest) VALUES(?)').run(digest).lastInsertRowid;
        db.prepare('UPDATE players SET nickname=? WHERE id=?').run('无名剑客'+id,id);
        p=lookup.get(digest);
        cookie(res,token);
      }
      return reply(200,profile(p));
    }
    if(!p) return reply(401);
    if(req.method==='GET' && ['/api/v1/leaderboard','/api/v1/leaderboard/me'].includes(route)) {
      const result=await ranking(url,p);
      return result?reply(200,result):reply(400);
    }
    const recovery=req.method==='POST' && route==='/api/v1/recovery';
    if(recovery || (req.method==='PATCH' && route==='/api/v1/players/me')) {
      let body='';
      req.setEncoding('utf8');
      for await(const chunk of req) {body+=chunk;if(body.length>512)return reply(413);}
      const payload=JSON.parse(body);
      if(!payload || typeof payload!=='object') return reply(400);
      if(identify(req)?.id!==p.id || (recovery && payload.playerId!==p.id)) return reply(401);
      if(recovery) {
        if(!allowed(req,'recovery',10)) return reply(429);
        if(payload.action==='issue') {
          const code=randomBytes(16).toString('hex');
          db.prepare('INSERT INTO recovery VALUES(?,?) ON CONFLICT(player) DO UPDATE SET digest=excluded.digest')
            .run(p.id,hash(code));
          return reply(200,{code});
        }
        if(payload.action==='restore' && recover(res,p,payload.code)) return reply(200,{ok:true});
        return reply(400);
      }
      const {nickname}=payload;
      if(nicknameError(nickname)) return reply(400);
      const now=Date.now();
      if(!db.prepare('UPDATE players SET nickname=?,changed=? WHERE id=? AND changed<=?')
        .run(nickname,now,p.id,now-86400000).changes) return reply(429);
      return reply(200,{nickname});
    }
    reply(404);
  } catch(error) {
    if(error instanceof SyntaxError) return reply(400);
    console.error('Request failed:',error.message);
    reply(503);
  }
});
const sockets = new WebSocketServer({noServer:true,maxPayload:512,perMessageDeflate:{threshold:256}});
app.on('upgrade',(req,socket,head)=>{
  try {
    const p=identify(req);
    if(!p || req.url!=='/play' || req.headers.origin!==origin || !allowed(req,'connect',60)) return socket.destroy();
    sockets.handleUpgrade(req,socket,head,ws=>{
      ws.on('error',()=>ws.terminate());
      try { attach(ws,p); }
      catch(error) { console.error('Load failed:',error.message); ws.close(1011); }
    });
  } catch(error) { console.error('Upgrade failed:',error.message); socket.destroy(); }
});
function attach(ws,p){
  disconnect(p.id);
  const game=engine(JSON.parse(account.get(p.id).state));
  let last=performance.now(), sent=last, committed=last, fullAt=last, limit=120, alive=true;
  const own=()=>sessions.get(p.id)?.ws===ws;
  function failed(error) {
    console.error('Session failed:',p.id,error.message);
    if(own()) sessions.delete(p.id);
    ws.close(1011,'session error');
  }
  function persist(){
    const medals=game.commit();
    const state=JSON.stringify(game.snapshot());
    const s=game.score();
    db.exec('BEGIN');
    try {
      if(p.joined && s) record.run(p.id,s.fate,s.distance,s.kills,s.bossKills);
      store.run({state,id:p.id});
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
    committed=performance.now();
    return medals;
  }
  function send(full,info,event){
    if(ws.readyState!==1) return;
    if(ws.bufferedAmount>262144) {
      if(full) ws.close(1013,'slow connection');
      return;
    }
    sent=performance.now();
    if(full) fullAt=sent;
    const packet=game.frame(full);
    packet.info=info;packet.event=event;
    packet.joined=!!p.joined;
    ws.send(JSON.stringify(packet));
  }
  function close(){
    if(!own())return;
    try {
      if(game.dirty || game.mode==='run') persist();
      sessions.delete(p.id);
    } catch(error) { failed(error); throw error; }
  }
  function tick(now){
    const was=game.mode;
    if(was==='run')game.advance((now-last)/1000);
    last=now;
    if(game.dirty || was==='run' && now-committed>5000){
      const medals=persist();
      send(true,medals[0]);
    } else if(was==='run' && now-sent>=46) send(now-fullAt>=2000);
  }
  sessions.set(p.id,{ws,close,tick,failed,heartbeat(){
    if(!alive) return ws.terminate();
    alive=false;ws.ping();
  },reset(){limit=120}});
  ws.on('pong',()=>{alive=true});
  ws.on('close',()=>{ try { close(); } catch { /* failed() already logged the save error */ } });
  ws.on('message',(bytes,binary)=>{
    try { handleMessage(bytes,binary); } catch(error) { failed(error); }
  });
  function handleMessage(bytes,binary){
    if(!own()) return;
    if(binary || --limit<0) return ws.close(1008);
    let msg;
    try{msg=JSON.parse(bytes)}catch{return ws.close(1007)}
    if(!Array.isArray(msg) || msg.length>4 || typeof msg[0]!=='string') return;
    const [cmd,a,b,c]=msg;
    if(cmd==='participate' && typeof a==='boolean'){
      p.joined=+a;
      db.prepare('UPDATE players SET joined=? WHERE id=?').run(p.joined,p.id);
      return send(true);
    }
    if(cmd==='move' || cmd==='press') { game.dispatch(cmd,a,b,c);return; }
    if(!game.dispatch(cmd,a,b,c))return send(true, '当前操作不可用',cmd);
    const medals=persist();
    send(true,cmd==='write'?'已存入云端':cmd==='read'?'已读档 · 此分支不参榜':medals[0],cmd);
    last=performance.now();
  }
  try { game.commit(); send(true); } catch(error) { failed(error); }
}
setInterval(()=>{
  const now=performance.now();
  for(const s of sessions.values()) {
    try {s.tick(now)} catch(error){s.failed(error)}
  }
},8).unref();
setInterval(()=>{for(const s of sessions.values())s.reset()},1000).unref();
setInterval(()=>{
  for(const s of sessions.values()) {
    try { s.heartbeat(); } catch(error) { s.failed(error); }
  }
},15000).unref();
function shutdown(){
  for(const s of sessions.values()){
    try { s.close(); } catch { process.exitCode=1; }
    s.ws.terminate();
  }
  rankings.close();
  app.close(()=>db.close());
}
process.once('SIGTERM',shutdown);
process.once('SIGINT',shutdown);
app.listen(port,'127.0.0.1',()=>console.log('Endless Road listening on loopback',port));
