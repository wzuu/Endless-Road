const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto').webcrypto;
const load = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const main = load('main.js');
const part = (from,to) => main.slice(main.indexOf('function '+from+'('), main.indexOf('function '+to+'('));
const key = 'endless-road-leaderboard-player-v1';
const pending = 'endless-road-leaderboard-pending-v1:';
const newStorage = () => Object.create({
  setItem(k,v) {this[k]=v}, getItem(k) {return this[k] || null}, removeItem(k) {delete this[k]},
});
const reply = (data,status=200) => ({ok:status<300,status,json:async()=>data});
function setup(localStorage=newStorage(), locks={request:(_,job)=>job()}) {
  const events={}, calls=[], sent=[];
  const nav={onLine:true,locks};
  const ctx=vm.createContext({
    localStorage, crypto, navigator:nav, window:{addEventListener:(k,fn)=>events[k]=fn},
    AbortController, URLSearchParams, TextEncoder, clearTimeout,
    setTimeout:(fn,delay)=>setTimeout(fn,delay).unref(),
    Sound:{fx(){},scene(){}},
    fetch:async(url,options)=>{
      assert.ok(url.startsWith('https://endlessroad.3kkk.cn/api/v1/'));
      calls.push(url);
      if (url.endsWith('/players')) return reply({playerId:42,nickname:'旅人42',token:crypto.randomUUID()},201);
      assert.equal(options.headers.Authorization, 'Bearer '+JSON.parse(localStorage[key]).token);
      if (options.method==='PATCH') return reply(JSON.parse(options.body));
      assert.ok(Buffer.byteLength(options.body)<4096);
      const data=JSON.parse(options.body);
      sent.push(data);
      return ctx.respond ? ctx.respond(data) : reply({accepted:true,sequence:data.sequence});
    },
  });
  const run = script => vm.runInContext(script,ctx);
  run(`
    const {round,floor,ceil,max,min,abs,sin,cos,PI,hypot,sign}=Math;
    const random=()=>.3,clamp=(n,a,b)=>max(a,min(b,n)),W=480,touchMode=false;
    const meta={bank:0,runs:0,kills:0,bosses:0,outfit:[0,0,0,0,0]}, KEY='game';
    let checkpoint=null, storage=true, slots=[], pending, page='';
    const slotKey=i=>'slot'+i,show=()=>{},toast=()=>{},fade=()=>{};
    function changeMode(next){mode=next;save()}
    ${load('game.js')}
    ${load('leaderboard.js').replace('return {init, begin, submit, layout, open}', 'return {init, begin, submit, layout, open, flush, rename}')}
    ${part('save','toast')}
    ${part('finish','audioSettings')}
    ${main.slice(main.indexOf('function embark('),main.indexOf('const btn ='))}
    ${main.slice(main.indexOf('function slotCommand('),main.indexOf('const foes ='))}
  `);
  const flush=()=>run('Board.flush()');
  return {ctx,localStorage,nav,events,calls,sent,run,flush,
    init:()=>run('Board.init();Board.flush()'),submit:()=>run('Board.submit(G);Board.flush()')};
}

test('Two tabs, repeated initialization and reload share one anonymous identity',async()=>{
  let turn=Promise.resolve();
  const locks={request:(_,job)=>turn=turn.then(job)};
  const db=newStorage(), a=setup(db,locks), b=setup(db,locks);
  await Promise.all([a.init(),b.init(),a.init()]);
  const c=setup(db,locks);await c.init();
  assert.equal(a.calls.length+b.calls.length+c.calls.length,1);
  await a.run("Board.rename('山间_A1')");
  assert.equal(JSON.parse(db[key]).nickname,'山间_A1');
  await assert.rejects(a.run("Board.rename('第二次')"),e=>e.status===429);
  await assert.rejects(a.run("Board.rename('<bad>')"));
  assert.equal(JSON.parse(db[key]).nickname,'山间_A1');
});

test('Local saves are silent, active simulation supplies real distance, time, kills and revives',async()=>{
  for (const id of ['all','immortal','genius','banner']) {
    const a=setup();await a.init();
    a.run(`embark('${id}');G.auto=false;G.enemies=[];G.p.x=G.far=365;
      for(let i=0;i<240;i++)step(1/120);
      for(let i=0;i<80;i++)save();
      hit(spawn('slime',370),1000);
      if(fate().life){G.fallen=.1;reviveHere()}
    `);
    assert.equal(a.sent.length,0);
    await a.submit();await a.submit();
    assert.equal(a.sent.length,1);
    assert.deepEqual(a.sent[0],{runId:a.run('G.rank.runId'),sequence:1,fate:id,distance:26,
      kills:1,bossKills:0,playTime:2,revives:['all','immortal'].includes(id)?1:0});
    a.run('beginArena(GATE);const e=boss();hit(e,1e6);hit(e,1e6)');
    await a.flush();
    assert.equal(a.sent[1].distance,2000);
    assert.equal(a.sent[1].bossKills,1);
    assert.equal(a.sent[1].kills,2);
    assert.equal(a.sent[1].sequence,2);
  }
});

test('Auto resume preserves the journey, slot restore forks only after progress, old runs stay local',async()=>{
  const a=setup();await a.init();
  const id=a.run("embark('immortal');G.age=17;G.kills=8;G.rank.revives=2;save();slotCommand('write0');G.rank.runId");
  await a.flush();
  assert.equal(a.run("checkpoint=JSON.parse(localStorage.game).run;embark();G.rank.runId"),id);
  a.run("slotCommand('read0');slotCommand('acceptSlot')");
  assert.notEqual(a.run('G.rank.runId'),id);
  assert.equal(a.run('G.rank.sequence'),0);
  await a.submit();assert.equal(a.sent.length,1);
  a.run('G.age+=2');await a.submit();
  assert.equal(a.sent[1].sequence,1);
  assert.equal(a.sent[1].revives,2);
  assert.equal(a.sent[1].kills,8);
  a.run('delete checkpoint.state.rank;embark();G.age+=20');
  await a.submit();
  assert.equal(a.sent.length,2);
  assert.equal(a.run('mode'),'run');
});

test('Offline death and starting over persist different final scores across refresh',async()=>{
  const a=setup();a.nav.onLine=false;await a.init();
  a.run("embark('banner');G.age=9;G.kills=3;G.p.hp=1;hurt(999,1)");
  assert.equal(a.run('mode'),'over');
  a.run("embark('all');G.age=6;embark('genius')");
  assert.equal(Object.keys(a.localStorage).filter(k=>k.startsWith(pending)).length,2);
  const b=setup(a.localStorage);await b.init();
  assert.deepEqual(b.sent.map(x=>x.playTime),[9,6]);
  assert.notEqual(b.sent[0].runId,b.sent[1].runId);
  assert.equal(Object.keys(a.localStorage).filter(k=>k.startsWith(pending)).length,0);
});

test('Late acknowledgements keep newer snapshots, stale sequence advances without a loop',async()=>{
  const a=setup();await a.init();
  const id=a.run("embark('all');G.age=5;G.rank.runId");
  let finish;
  a.ctx.respond=()=>new Promise(resolve=>finish=resolve);
  const old=a.submit();
  await new Promise(resolve=>setImmediate(resolve));
  a.run('G.age=9;Board.submit(G)');
  finish(reply({accepted:false,sequence:7}));
  await old;
  assert.equal(JSON.parse(a.localStorage[pending+id]).score.playTime,9);
  delete a.ctx.respond;
  await a.submit();await a.submit();
  assert.deepEqual(a.sent.map(x=>x.sequence),[1,8]);
});

test('Network retry, authorization failure, opt-out and account isolation',async()=>{
  const a=setup();await a.init();
  a.run("embark('all');G.age=20");
  a.ctx.respond=()=>{throw new TypeError('offline')};
  await a.submit();await a.submit();
  assert.equal(a.sent.length,1);
  delete a.ctx.respond;
  a.events.online();await a.flush();
  assert.equal(a.sent[1].sequence,1);
  a.localStorage['endless-road-leaderboard-disabled']='true';
  a.run('G.age++');await a.submit();assert.equal(a.sent.length,2);
  a.localStorage['endless-road-leaderboard-disabled']='false';
  a.ctx.respond=()=>reply({},401);
  await a.submit();await a.submit();
  assert.equal(a.sent.length,3);
  assert.equal(JSON.parse(a.localStorage[key]).token,null);
  const b=setup(a.localStorage);await b.init();assert.equal(b.calls.length,0);
  delete a.localStorage[key];
  const c=setup(a.localStorage);await c.init();assert.equal(c.sent.length,0);
});

test('Rejected snapshots stay quarantined until the score changes', async()=>{
  for(const status of [400,409,422]){
    const a=setup();await a.init();
    a.ctx.respond=()=>reply({},status);
    a.run("embark('genius');G.age=5");
    await a.submit();await a.flush();await a.submit();
    assert.equal(a.sent.length,1);
    a.run('G.age++');await a.submit();
    assert.equal(a.sent.length,2);
  }
});

test('First registration recovers from a network failure and drains the offline queue', async()=>{
  const a=setup(), fetch=a.ctx.fetch;
  a.ctx.fetch=async()=>{throw new TypeError('network')};
  await a.init();
  a.run("embark('genius');G.age=8");
  await a.submit();
  assert.equal(a.sent.length,0);
  a.ctx.fetch=fetch;
  a.events.online();
  await a.flush();
  assert.equal(a.sent.length,1);
  assert.equal(a.sent[0].playTime,8);
});

test('Blocked localStorage keeps play and queued progress available in memory',async()=>{
  const a=setup({getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}});
  const paths=[];
  a.ctx.fetch=async(url,options)=>{
    paths.push(url);
    if(url.endsWith('/players'))return reply({playerId:42,nickname:'无名客',token:crypto.randomUUID()},201);
    return reply({accepted:true,sequence:JSON.parse(options.body).sequence});
  };
  await a.init();
  a.run("embark('banner');G.age=6");
  await a.submit();await a.submit();
  assert.equal(paths.length,2);
  assert.equal(a.run('mode'),'run');
});
