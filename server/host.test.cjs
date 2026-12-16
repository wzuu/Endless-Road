const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('./engine.cjs');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const WebSocket=require('ws');
const fs=require('node:fs');
const os=require('node:os');
const {join}=require('node:path');
test('Authoritative commands never import numbers, forged skills or unlocked gear',()=>{
  const a=engine({}),b=engine({});
  a.dispatch('fate-banner');b.dispatch('fate-genius');
  assert.equal(a.dispatch('wear',1,4),false);
  assert.equal(a.dispatch('move',Infinity,0,false),false);
  assert.equal(a.dispatch('press','cast'),false);
  assert.equal(a.dispatch('score',{distance:99999}),false);
  a.dispatch('move',100,0,false);
  a.advance(.2);
  assert.ok(a.score().distance>0 && a.score().distance<=3);
  assert.equal(b.score().distance,0);
  a.dispatch('pause');
  assert.equal(a.dispatch('train-__proto__'),false);
  assert.equal(a.dispatch('order-blade'),false);
  assert.equal(a.dispatch('stat-strength'),false);
  assert.equal(a.dispatch('equip-cast',0),false);
  const old=a.score();
  a.advance(12);assert.deepEqual(a.score(),old);
  a.dispatch('write',0);
  const saved=JSON.parse(JSON.stringify(a.snapshot()));
  const resumed=engine(saved);
  resumed.dispatch('continue');
  assert.deepEqual(resumed.score(),old);
  resumed.dispatch('pause');
  assert.ok(resumed.dispatch('read',0));
  assert.equal(resumed.score(),null);
  assert.equal(resumed.snapshot().game.fate,'banner');
});
test('A complete server-only region awards real boss loot, skills and next stage',()=>{
  const a=engine({});
  a.dispatch('fate-all');
  for(let n=0;n<3000 && a.mode!=='camp';n++){
    if(a.mode==='level')assert.ok(a.dispatch('pick0'));
    a.advance(.25);
  }
  assert.equal(a.mode,'camp');
  const score=a.score();
  assert.equal(score.distance,2000);
  assert.equal(score.bossKills,1);
  assert.ok(score.kills>50);
  assert.equal(a.dispatch('gift'),false);
  assert.ok(a.dispatch('study-dash'));
  assert.ok(a.dispatch('edge'));
  assert.equal(a.snapshot().game.stage,1);
  assert.equal(a.snapshot().game.deck[0],'dash');
});
test('Session cookie, WS, database restart, rankings, opt-out and name limits',async t=>{
  const data=fs.mkdtempSync(join(os.tmpdir(),'road-'));
  const port=38000+process.pid%10000;
  const origin='http://127.0.0.1:'+port;
  let proc;
  async function launch(){
    proc=spawn(process.execPath,[join(__dirname,'host.cjs')],{env:{...process.env,PORT:port,ORIGIN:origin,DATA_DIR:data}});
    proc.stderr.on('data',d=>process.stderr.write(d));
    await once(proc.stdout,'data');
  }
  async function stop(){
    if(proc?.exitCode===null){proc.kill('SIGTERM');await once(proc,'exit')}
  }
  t.after(async()=>{await stop();fs.rmSync(data,{recursive:true,force:true})});
  await launch();
  const post=()=>fetch(origin+'/session',{method:'POST',headers:{origin}});
  const r=await post(), cookie=r.headers.get('set-cookie').split(';')[0];
  const headers={origin,cookie};
  const get=async path=>fetch(origin+'/api/v1/'+path,{headers});
  const rename=nickname=>fetch(origin+'/api/v1/players/me',{method:'PATCH',headers,body:JSON.stringify({nickname})});
  assert.equal((await get('leaderboard?metric=gold')).status,400);
  assert.equal((await fetch(origin+'/server/host.cjs')).status,401);
  assert.equal((await fetch(origin+'/session',{method:'POST'})).status,403);
  for (const bad of ['管理员','官_方','Ad_M1n','系0統','客_服','GM','无名剑客123','__','1234','加_群','外挂','星\u200b夜','<img>','a','abcdefghijklm',null,42]) {
    assert.equal((await rename(bad)).status,400,String(bad));
  }
  for (const good of ['星夜','A_1','𠮷祥','abcdefghijkl']) assert.equal(require('../nickname.js')(good),'');
  assert.equal((await rename('星夜')).status,200);
  assert.equal((await rename('青莲')).status,429);
  assert.equal((await fetch(origin+'/api/v1/runs/sync',{method:'POST',headers,body:'{}'})).status,404);
  function connect(){
    const ws=new WebSocket(origin.replace('http','ws')+'/play',{headers});
    const messages=[];
    ws.on('message',m=>messages.push(JSON.parse(m)));
    async function wait(fn){
      for(let i=0;i<200;i++){
        const frame=messages.find(fn);
        if(frame)return frame;
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error('Timed out waiting for server state');
    }
    return {ws,send:(...a)=>ws.send(JSON.stringify(a)),wait};
  }
  const first=connect();
  await first.wait(m=>m.mode==='title');
  first.send('fate-immortal');
  first.send('move',1,0,false);
  await first.wait(m=>m.game?.far>160);
  first.send('pause');await first.wait(m=>m.mode==='pause');
  first.send('write',1);await first.wait(m=>m.slots?.[1]);
  const top=(await (await get('leaderboard?metric=distance')).json()).items[0];
  assert.equal(top.nickname,'星夜');
  assert.ok(top.score>0 && top.score<=30);
  const second=connect();await second.wait(m=>m.checkpoint);
  assert.equal(first.ws.readyState,3);
  second.send('participate',false);
  await second.wait(m=>m.joined===false);
  await stop();
  const {DatabaseSync}=require('node:sqlite');
  const db=new DatabaseSync(join(data,'world.sqlite'));
  db.prepare('UPDATE players SET nickname=? WHERE id=?').run('官_方',top.playerId);
  db.close();
  await launch();
  const restored=await (await fetch(origin+'/session',{method:'POST',headers})).json();
  assert.equal(restored.nickname,'无名剑客'+top.playerId);
  const third=connect();
  const frame=await third.wait(m=>m.checkpoint);
  assert.equal(frame.joined,false);
  assert.ok(frame.slots[1]);
  const mine=await (await get('leaderboard/me?metric=distance&fate=immortal')).json();
  assert.equal(mine.items[0].score,top.score);
  assert.equal(mine.items[0].nickname,restored.nickname);
  third.ws.close();
});
