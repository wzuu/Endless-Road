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
const db = new DatabaseSync(path.join(data,'world.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;
CREATE TABLE IF NOT EXISTS players(
 id INTEGER PRIMARY KEY, digest TEXT NOT NULL UNIQUE, nickname TEXT, changed INTEGER DEFAULT 0,
 joined INTEGER DEFAULT 1, state TEXT DEFAULT '{}');
CREATE TABLE IF NOT EXISTS best(
 player INTEGER NOT NULL, fate TEXT NOT NULL, distance INTEGER, kills INTEGER, bossKills INTEGER,
 PRIMARY KEY(player,fate));`);
const lookup = db.prepare('SELECT id,nickname,changed,joined FROM players WHERE digest=?');
const account = db.prepare('SELECT state FROM players WHERE id=?');
const store = db.prepare('UPDATE players SET state=? WHERE id=?');
const record = db.prepare(`INSERT INTO best VALUES(?,?,?,?,?)
 ON CONFLICT(player,fate) DO UPDATE SET distance=max(distance,excluded.distance),
 kills=max(kills,excluded.kills),bossKills=max(bossKills,excluded.bossKills)`);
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
  .replace('<!-- cloud-nav -->','<b></b><button data-cmd="board"><i data-icon="podium"></i>天地榜</button>')
  .replace('<!-- cloud-scripts -->','<script src="realm.js"></script><script src="nickname.js"></script><script src="leaderboard.js"></script>');
assets.set('/', ['text/html; charset=utf-8',html]);
assets.set('/index.html',assets.get('/'));
for(const [,file] of html.matchAll(/<script src="([\w.-]+\.js)">/g))
  assets.set('/'+file,['text/javascript; charset=utf-8',fs.readFileSync(path.join(file==='realm.js'?__dirname:root,file))]);
assets.set('/style.css',['text/css',fs.readFileSync(path.join(root,'style.css'))]);
for(const name of fs.readdirSync(path.join(root,'art'))) {
  const type={'.svg':'image/svg+xml','.webp':'image/webp','.woff':'font/woff','.txt':'text/plain'}[path.extname(name)];
  if(type) assets.set('/art/'+name,[type,fs.readFileSync(path.join(root,'art',name))]);
}
function allowed(req,kind,max) {
  const key=(req.headers['x-real-ip'] || req.socket.remoteAddress)+kind;
  const n=(rates.get(key)||0)+1;
  rates.set(key,n);
  return n<=max;
}
setInterval(()=>rates.clear(),60000).unref();
function ranking(url,p) {
  const metric=url.searchParams.get('metric')||'distance', fate=url.searchParams.get('fate');
  if(!['distance','kills','bossKills'].includes(metric) ||
     (fate!==null && !['immortal','genius','banner','all'].includes(fate))) return null;
  const mine=url.pathname.endsWith('/me');
  const sql=`WITH choices AS (
   SELECT player,fate,${metric} AS score, row_number() OVER(PARTITION BY player ORDER BY ${metric} DESC,fate) AS pick
   FROM best WHERE ${metric}>0 AND (? IS NULL OR fate=?)),
   ranks AS (SELECT row_number() OVER(ORDER BY score DESC,player) AS rank,player AS playerId,nickname,fate,score
    FROM choices JOIN players ON players.id=player WHERE pick=1)
    SELECT * FROM ranks ${mine?'WHERE playerId=?':''} ORDER BY rank LIMIT 100`;
  const items=db.prepare(sql).all(fate,fate,...(mine?[p.id]:[]));
  for (const row of items) row.nickname=displayName(row.nickname,row.playerId);
  return {metric,fate,items};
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
        res.setHeader('Set-Cookie','wjzl_sid='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000'+(local?'':'; Secure'));
      }
      return reply(200,profile(p));
    }
    if(!p) return reply(401);
    if(req.method==='GET' && ['/api/v1/leaderboard','/api/v1/leaderboard/me'].includes(route)) {
      const result=ranking(url,p);
      return result?reply(200,result):reply(400);
    }
    if(req.method==='PATCH' && route==='/api/v1/players/me') {
      let body='';
      req.setEncoding('utf8');
      for await(const chunk of req) {body+=chunk;if(body.length>512)return reply(413);}
      const {nickname}=JSON.parse(body);
      if(nicknameError(nickname)) return reply(400);
      const now=Date.now();
      if(!db.prepare('UPDATE players SET nickname=?,changed=? WHERE id=? AND changed<=?')
        .run(nickname,now,p.id,now-86400000).changes) return reply(429);
      return reply(200,{nickname});
    }
    reply(404);
  } catch { reply(400); }
});
const sockets = new WebSocketServer({noServer:true,maxPayload:512,perMessageDeflate:{threshold:256}});
app.on('upgrade',(req,socket,head)=>{
  const p=identify(req);
  if(!p || req.url!=='/play' || req.headers.origin!==origin || !allowed(req,'connect',60)) return socket.destroy();
  sockets.handleUpgrade(req,socket,head,ws=>attach(ws,p));
});
function attach(ws,p){
  const old=sessions.get(p.id);
  if(old){ old.close();old.ws.close(4001,'another tab'); }
  const game=engine(JSON.parse(account.get(p.id).state));
  let last=performance.now(), sent=last, committed=last, fullAt=last, limit=120, alive=true;
  const own=()=>sessions.get(p.id)?.ws===ws;
  function persist(){
    const medals=game.commit();
    db.exec('BEGIN');
    try {
      const s=game.score();
      if(p.joined && s) record.run(p.id,s.fate,s.distance,s.kills,s.bossKills);
      store.run(JSON.stringify(game.snapshot()),p.id);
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
    sessions.delete(p.id);
    persist();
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
  sessions.set(p.id,{ws,close,tick,heartbeat(){
    if(!alive) return ws.terminate();
    alive=false;ws.ping();
  },reset(){limit=120}});
  ws.on('pong',()=>{alive=true});
  ws.on('close',close);
  ws.on('error',()=>ws.terminate());
  ws.on('message',(bytes,binary)=>{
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
  });
  game.commit();
  send(true);
}
setInterval(()=>{
  const now=performance.now();
  for(const s of sessions.values()) {
    try {s.tick(now)} catch(error){console.error(error.message);s.ws.terminate()}
  }
},8).unref();
setInterval(()=>{for(const s of sessions.values())s.reset()},1000).unref();
setInterval(()=>{for(const s of sessions.values())s.heartbeat()},15000).unref();
function shutdown(){
  for(const s of sessions.values()){s.close();s.ws.terminate()}
  app.close(()=>db.close());
}
process.once('SIGTERM',shutdown);
process.once('SIGINT',shutdown);
app.listen(port,'127.0.0.1',()=>console.log('Endless Road listening on loopback',port));
