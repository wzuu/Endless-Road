// Run the same 120 Hz simulation as the browser, without timing a display.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.resolve(__dirname, '../game.js'), 'utf8');
function game() {
  const env = vm.createContext({ Sound: { fx() {}, scene() {} } });
  vm.runInContext(
    `
    const {round,floor,ceil,max,min,abs,sin,cos,PI,hypot,sign}=Math;
    let seed=45;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const clamp=(n,lo,hi)=>max(lo,min(hi,n)),W=480,touchMode=false;
    const meta={bank:0,runs:0,kills:0,bosses:0,outfit:[0,0,0,0,0]};
    function changeMode(next){mode=next}
    function save(){} function finish(){mode='over'}
    // Tests that teleport to a cleared gate must skip wave generation as well.
    function clearRoad(){G.enemies=[];G.segment=7}
    function advance(n){for(let i=0;i<n&&mode==='run';i++)step(1/120)}
  ` +
      source +
      `
    newRun();mode='run';
  `,
    env,
  );
  return (js) => vm.runInContext(js, env, { timeout: 5000 });
}
test('Steering and holding attack reaches a real skill choice, and coins persist', () => {
  const run = game();
  assert.equal(run('input.x=1;input.attack=true;advance(1200);mode'), 'level');
  assert.ok(run('G.kills>=2 && G.coins>=5 && meta.bank===G.coins'));
  assert.equal(run('new Set(G.cards).size'), 3);
  assert.equal(run('const key=G.cards[0];learn(key);skill(key)'), 1);
  assert.ok(run('newRun();meta.bank>0 && !skill(key) && G.coins===0'));
});
test('Double jump clears the road spikes and catches a high seal', () => {
  const run = game();
  run('G.enemies=[];G.p.x=G.traps[0]-95;input.x=1;input.jump=.16;advance(42);input.jump=.16;advance(26)');
  assert.equal(run('G.p.jumps'), 2);
  assert.ok(run('input.jump=.15;const v=G.p.vy;advance(1);G.p.vy>v'));
  assert.equal(run('advance(38);G.seals'), 1);
  assert.equal(run('G.p.hp'), 100);
});
test('Three seals grant instant revival with full energy', () => {
  const run = game();
  assert.equal(
    run("G.items.filter(q=>q.type==='seal').forEach(collect);G.p.energy=0;hurt(200,1);advance(15);G.p.hp"),
    100,
  );
  assert.equal(run('G.revive'), false);
  assert.equal(run('G.p.energy'), 100);
  assert.equal(run('G.p.immune=0;hurt(200,1);advance(200);G.p.hp'), 100);
});
test('Dash deflects one pending attack and shortens recovery', () => {
  const run = game();
  run("G.lessons=1;'dash'.split(' ').forEach(studyArt)");
  assert.ok(run('input.dash=.16;advance(8);hurt(100,1);G.p.hp===100 && G.p.cd<dashCD()/2'));
  assert.equal(run('hurt(100,1);G.p.energy'), 45);
});
test('Fox fire consumes charge and clears enemy projectiles', () => {
  const run = game();
  run("G.lessons=1;'cast'.split(' ').forEach(studyArt)");
  assert.ok(
    run(`
    G.enemies=[];const foe=spawn('oni',210);
    G.p.energy=100;input.cast=.14;shoot(foe,0,80);advance(35);
    !G.bullets.length && foe.hp<foe.max && G.p.energy<100
  `),
  );
});
test('Boss locks the path, victory pays once, subsequent regions keep scaling', () => {
  const run = game();
  for (let stage = 0; stage < 5; stage++) {
    assert.ok(run('clearRoad();G.p.x=G.stage*L+GATE-85;advance(2);G.arena && !!boss()'));
    const hp = run('boss().max');
    assert.ok(hp >= 510 + stage * 200);
    assert.equal(run('hit(boss(),5000);advance(240);mode'), 'camp');
    assert.equal(run('G.bosses'), stage + 1);
    assert.equal(run('G.coins'), 40 * (stage + 1));
    assert.equal(run("nextStage();mode='run';region()"), (stage + 1) % 3);
    assert.ok(run('!G.arena && !G.seals && G.traps.length===3'));
  }
});
test('A saved fight resumes from a plain JSON snapshot', () => {
  const run = game();
  run('clearRoad();G.p.x=GATE-85;advance(180);G=JSON.parse(JSON.stringify(G));advance(230)');
  assert.ok(run('G.arena && Number.isFinite(boss().x) && G.p.hp<100'));
});
test('Legacy automatic combat plays through a full region without manual input', () => {
  const run = game();
  const result = run(`
   delete G.fate; G.auto=true; prepareBattle();
   let frames=0;for(let i=0;i<120*450&&mode!=='camp';i++){
     if(mode==='level'){learn(G.cards[+autoChoice().slice(-1)]);mode='run'}
     if(G.arena)frames++;step(1/120)
   }
   [mode,G.kills,G.level,G.far,G.seals,frames/120]
 `);
  assert.equal(result[0], 'camp');
  assert.ok(result[5] > 5 && result[5] < 120);
  assert.ok(result[1] >= 8 && result[2] >= 3);
});
test('Strategies rank available cards and switch to healing at low HP', () => {
  const run = game();
  run("mode='level';G.cards=['power','ice','shell']");
  for (let i = 0; i < 3; i++) assert.equal(run('meta.style=' + i + ';autoChoice()'), 'pick' + i);
  assert.equal(run("mode='camp';G.p.hp=15;autoChoice()"), 'rest');
});
test('Golden heart reduces incoming damage below half health', () => {
  const run = game();
  run('G.p.hp=40;G.skills={shell:1,full:1};hurt(30,1)');
  assert.equal(run('G.p.hp'), 20);
});
test('Reroll excludes previous cards, including near the skill cap', () => {
  const run = game();
  assert.ok(run('const first=offer();offer(first).every(k=>!first.includes(k))'));
  assert.equal(run('for(const k in abilities)G.skills[k]=abilities[k][3];offer(first).length'), 0);
});
test('Active skills respect cooldowns and available targets', () => {
  const run = game();
  run("G.lessons=3;'mend storm guard'.split(' ').forEach(studyArt)");
  assert.ok(run("G.marks={};G.enemies=[];!useArt('mend')&&!useArt('storm')"));
  assert.ok(run("G.p.hp=40;useArt('mend')&&G.p.hp===72&&!useArt('mend')"));
  assert.ok(run("const target=spawn('oni',G.p.x+40);useArt('storm')&&target.mark===5&&target.hp<target.max"));
  assert.ok(run("useArt('guard');hurt(50,1);G.p.hp===72&&!useArt('guard')"));
});
test('All 32 blessings can be bought, expire and free their paid slot', () => {
  const run = game();
  assert.ok(
    run(`G.marks={};meta.bank=5000;
 Object.keys(prices).length===32&&Object.keys(blessings).every(k=>{
 const bank=meta.bank;
 if(!buyMark(k)||buyMark(k)||meta.bank!==bank-prices[k])return false;
 tickMarks(blessings[k][2]);return !hasMark(k)&&!G.paid.length
 })`),
  );
});
test('Paid marks are protected from random drops and survive reload', () => {
  const run = game();
  assert.ok(run(`G.marks={};meta.bank=0;!buyMark('blade')&&!buyMark('mud')`));
  assert.ok(run(`meta.bank=100;buyMark('blade')&&buyMark('tempo')&&!buyMark('keen')&&buyMark('iron')&&meta.bank===48`));
  assert.ok(
    run(`tickMarks(23);G=JSON.parse(JSON.stringify(G));prepareBattle();
 for(let i=0;i<20;i++)rewardMark();hasMark('blade')&&hasMark('tempo')&&hasMark('iron')&&Object.keys(G.marks).length===8`),
  );
});
test('All eight forms trigger from gameplay, deal damage and respect cooldowns', () => {
  const run = game();
  run(`G.enemies=[];G.marks={};const p=G.p,e=spawn('oni',p.x+32);e.hp=e.max=1e6;
 p.combo=3;G.hits=19;G.skills.lucky=7;hit(e,1,1,true);hit(e,1,1,true);G.skills={};
 const before=e.hp;G=JSON.parse(JSON.stringify(G));prepareBattle();`);
  assert.ok(run('G.formCounts.crescent===1&&G.formCounts.shadow===1&&G.formCounts.edge===1'));
  assert.ok(run(`for(let i=0;i<60;i++)tickForms(1/120);!G.pulses.length&&G.enemies[0].hp<before`));
  assert.ok(run(`spawn('oni',G.p.x-100);tickForms(.1);G.formCounts.vortex===1&&G.enemies[1].x>G.p.x-100`));
  assert.ok(run(`G.p.jumps=2;G.p.y=-1;G.p.vy=220;heroStep(.01,input);G.formCounts.quake===1`));
  assert.ok(run(`G.p.dash=.1;hurt(5,1);G.formCounts.echo===1`));
  assert.ok(run(`G.p.dash=G.p.immune=0;G.p.hp=30;hurt(4,1);G.formCounts.blood===1`));
  assert.ok(
    run(`G.p.cast=.355;heroStep(.01,input);G.formCounts.fox===1&&Object.keys(G.formCounts).length===8`),
  );
});
test('Version four checkpoints initialize all new fields', () => {
  const run = game();
  assert.ok(
    run(`delete G.paid;delete G.formCounts;delete G.formCD;delete G.pulses;prepareBattle();advance(50);
 !G.paid.length&&!G.pulses.length&&G.formCounts&&G.formCD`),
  );
});
test('Boss phases pay once and legacy snapshots retain health percentage', () => {
  const run = game();
  run(
    'clearRoad();G.p.x=GATE-85;advance(2);const e=boss();e.hp=300;e.max=500;delete e.phase;delete G.cool;prepareBattle()',
  );
  assert.ok(run('e.phase===2&&e.hp/e.max===.6&&G.cool'));
  assert.ok(run('const before=meta.bank;e.hp=e.max*.34;advance(16);e.phase===3&&meta.bank===before+20'));
});
test('All 50 status effects survive saves, tick down and expire', () => {
  const run = game();
  assert.ok(
    run(
      'Object.keys(blessings).length===32&&Object.keys(afflictions).length===18&&Object.keys(sealsBook).length===50',
    ),
  );
  assert.ok(
    run(`Object.keys(sealsBook).every(k=>{
 G.marks={};grantMark(k,false);tickMarks(.5);
 G=JSON.parse(JSON.stringify(G)); prepareBattle();
 if(G.marks[k]!==sealsBook[k][2]-.5)return false;
 tickMarks(G.marks[k]);return !hasMark(k);
 })`),
  );
  assert.ok(run('delete G.marks;prepareBattle();!afflicted()'));
});
test('Mark caps are independent, cleansing works at full HP, clean blocks curses', () => {
  const run = game();
  run("G.lessons=1;'mend'.split(' ').forEach(studyArt)");
  assert.ok(
    run(`G.marks={};['blade','iron','tempo','mist','gale','pulse','leak','crack','rush'].forEach(k=>grantMark(k,false));
 Object.keys(G.marks).length===7&&!hasMark('blade')&&!hasMark('leak')`),
  );
  assert.ok(run("useArt('mend')&&!afflicted()&&Object.keys(G.marks).length===5"));
  assert.ok(run("grantMark('clean');grantMark('weak');!afflicted()"));
});
test('Periodic effects pulse once per second and poison cannot kill', () => {
  const run = game();
  assert.ok(
    run(
      "G.marks={};G.p.hp=3;G.p.energy=0;grantMark('poison');grantMark('pulse');for(let i=0;i<720;i++)tickMarks(1/120);G.p.hp===1&&!hasMark('poison')&&G.p.energy===18",
    ),
  );
});
test('Temporary bonuses affect combat without raising boss HP', () => {
  const run = game();
  run("G.lessons=1;'mend'.split(' ').forEach(studyArt)");
  assert.ok(
    run(
      "G.marks={};const hp=bossHealth();grantMark('blade');grantMark('tempo');grantMark('keen');bossHealth()===hp&&strikeDamage()>16&&attackSpeed()>1&&critChance()>.2",
    ),
  );
  assert.ok(run("G.p.hp=40;grantMark('bloom');useArt('mend')&&G.p.hp===87"));
});
test('Reward sources, damage and perfect dodge apply or cleanse marks', () => {
  const run = game();
  assert.ok(
    run(
      "G.marks={};collect({type:'chest',x:200,y:0});collect({type:'seal',x:200,y:0});Object.keys(G.marks).length===2",
    ),
  );
  assert.ok(run('G.marks={};hurt(1,1);G.p.immune=0;hurt(1,1);afflicted()'));
  assert.ok(run('G.p.dash=.1;hurt(5,1);!afflicted()'));
});
test('Each ultimate suspends enemies, projectiles, buffs and cooldowns, landing only once across saves', () => {
  for (const [k, setup] of Object.entries({
    tide: 'G.awake.hits=12',
    mirror: 'G.awake.blocks=3',
    dawn: 'G.awake.casts=3',
    eclipse: 'G.awake.hits=48;G.awake.used.tide=true',
    sky: 'boss().hp=boss().max*.25',
  })) {
    const run = game();
    run(`G.p.x=GATE;beginArena(GATE);G.cool.mend=15;grantMark('blade');shoot(boss(),0,80);${setup};
 const snapshot=JSON.stringify([G.age,G.p,G.enemies,G.bullets,G.marks,G.cool]);advance(300)`);
    assert.equal(run('G.cut.k'), k);
    assert.ok(run('snapshot===JSON.stringify([G.age,G.p,G.enemies,G.bullets,G.marks,G.cool])'));
    assert.ok(run('const before=boss().hp;advance(24);G.cut.landed&&boss().hp<before&&!G.bullets.length'));
    assert.ok(
      run(
        `const after=boss().hp;G=JSON.parse(JSON.stringify(G));prepareBattle();advance(92);!G.cut&&G.finisher.damage===before-after&&boss().hp===after&&G.awake.used.${k}&&meta.journal['legend/${k}']===1`,
      ),
    );
  }
});
test('Collection tracks distinct foes, active skills, upgrades, buffs and forms between runs', () => {
  const run = game();
  run("G.lessons=1;'guard'.split(' ').forEach(studyArt)");
  assert.ok(
    run(`G.enemies=[];let foe=spawn('slime',G.p.x+12);grantMark('blade');learn('power');useArt('guard');invoke('shadow');hit(foe,900);newRun();
 ['foe/slime','mark/blade','skill/power','art/guard','form/shadow'].every(id=>meta.journal[id]>=1)`),
  );
  assert.ok(run("G.p.x=GATE;beginArena(GATE);hit(boss(),9000);meta.journal['foe/boss0']===1"));
});
test('Passive notices leave the feed and old runs initialize awakening counters', () => {
  const run = game();
  assert.ok(
    run(
      "delete G.awake;delete G.feed;prepareBattle();G.enemies=[];spawn('oni',G.p.x+120);invoke('echo');G.feed.length===1",
    ),
  );
  assert.ok(run('advance(325);!G.feed.length&&G.awake.blocks===0'));
});
test('Perfect dodge renders echo safely on the first frame and throughout expansion', () => {
  const view = fs.readFileSync(path.resolve(__dirname, '../view.js'), 'utf8');
  const radii = [];
  const c = {
    save() {},
    restore() {},
    translate() {},
    scale() {},
    beginPath() {},
    stroke() {},
    arc(x, y, radius) {
      assert.ok(Number.isFinite(radius) && radius >= 0, 'Invalid canvas arc radius: ' + radius);
      radii.push(radius);
    },
  };
  vm.runInNewContext(
    view +
      `
    for (let frame = 0; frame < 39; frame++) {
      effectView({type:'form', k:'echo', x:0, y:0, n:0, r:153, total:0.32, life:0.32-frame/120});
    }`,
    {
      c,
      light() {},
      clamp: (x, a, b) => Math.min(b, Math.max(x, a)),
      min: Math.min,
      round: Math.round,
      PI: Math.PI,
    },
  );
  assert.ok(radii.some((r) => r > 150));
});

test('Each realm introduces three distinct beasts without changing the tutorial', () => {
  const run = game();
  assert.ok(
    run(`
    const seen = new Set();
    G.enemies.slice(0,3).every(e=>e.type==='slime') &&
    [0,1,2].every(i=>{
      if(i) nextStage();
      const local = new Set(G.enemies.map(e=>e.type).filter(k=>beasts[k]));
      local.forEach(k=>seen.add(k));
      return local.size===3 && seen.size===3*(i+1);
    }) && seen.size===Object.keys(beasts).length
  `),
  );
});
test('Every beast telegraphs then hits a stationary player with its own curse after a save round trip', () => {
  for (const id of game()('Object.keys(beasts)')) {
    const run = game();
    assert.ok(
      run(`
      G.enemies=[];G.marks={};G.p.x=100;G.p.immune=0;
      const foe=spawn('${id}',160);foe.cd=0;
      enemyStep(foe,1/120);
      foe.state==='windup' && G.p.hp===100 && !G.bullets.length
    `),
      id,
    );
    assert.ok(
      run(`
      G=JSON.parse(JSON.stringify(G));prepareBattle();
      for(let i=0;i<235&&G.p.hp===100;i++){
        enemyStep(G.enemies[0],1/120);
        for(const q of G.bullets)if(q.life>0)bulletStep(q,1/120);
      }
      G.p.hp<100 && hasMark(beasts['${id}'].hex)
    `),
      id,
    );
  }
});
test('Guard, dash and ward block the curse along with damage', () => {
  const run = game();
  assert.ok(
    run(`
    G.enemies=[];G.marks={};G.p.immune=0;G.guard=1;hurt(12,1,'ash');
    G.p.immune=0;G.p.dash=.2;hurt(12,1,'ash');
    G.p.dash=0;G.ward=1;hurt(12,1,'ash');
    !G.ward && G.p.hp===100&&!afflicted()
  `),
  );
});
test('Drum protects nearby allies only and the fire disc returns if dodged', () => {
  const run = game();
  assert.ok(
    run(`
    G.enemies=[];const drum=spawn('drum',300),near=spawn('bat',360),far=spawn('oni',500);
    beastCast(drum);near.barrier===3.5&&!far.barrier&&!drum.barrier&&G.bullets.length===2
  `),
  );
  assert.ok(
    run(`
    G.p.x=10;G.marks={};beastCast(spawn('wheel',300));
    const q=G.bullets.at(-1),vx=q.vx;
    for(let i=0;i<200;i++)bulletStep(q,1/120);
    q.life>0&&vx*q.vx<0
  `),
  );
});
test('Hunting rewards are once per species per stage, even for legacy saves', () => {
  const run = game();
  assert.ok(
    run(`
    delete G.hunted;G.marks={};hit(spawn('cap',140),100);
    G.hunted.cap&&hasMark('clean')
  `),
  );
  assert.ok(
    run(`
    G.marks={};hit(spawn('cap',140),100);
    !hasMark('clean')&&meta.journal['foe/cap']===2
  `),
  );
  assert.ok(run('nextStage();!G.hunted.cap'));
});
test('Shell armor protects the front but opens during recovery', () => {
  const run = game();
  assert.ok(
    run(`
    G.marks={}; G.p.x=100;
    function damage(dir,state){
      const e=spawn('shell',150);e.dir=dir;e.state=state;
      seed=42;hit(e);
      return e.max-e.hp;
    }
    const rear=damage(1,'windup');
    damage(-1,'windup')<rear && damage(-1,'recover')===rear
  `),
  );
});

test('Boss milestones are 2000 m apart and ignore backtracking and arena movement', () => {
  const run = game();
  for (let stage = 0; stage < 3; stage++) {
    assert.equal(run('distance()'), 2000 * stage);
    assert.ok(
      run(`
      clearRoad();G.p.x=roadStart()+20100-1;
      advance(1);
      !G.arena && !boss() && distance()===2000*(G.stage+1)-1
    `),
    );
    assert.ok(run('G.p.x-=80;advance(1);!G.arena&&distance()===2000*(G.stage+1)-1'));
    assert.ok(run('G.p.x=roadStart()+20100;advance(1);G.arena&&boss()'));
    assert.equal(run('G.p.x=arenaGate()+190;advance(2);distance()'), 2000 * (stage + 1));
    run("hit(boss(),50000);advance(200);nextStage();mode='run'");
  }
});
test('Stretches stream once and survive reload without resetting hunts or seals', () => {
  const run = game();
  assert.ok(
    run(`
    G.enemies=[];G.hunted.cap=true;G.seals=2;G.p.x=2100;advance(1);
    const count=G.serial;
    G=JSON.parse(JSON.stringify(G));prepareBattle();advance(2);
    G.segment===1&&G.serial===count&&G.seals===2&&G.hunted.cap&&G.enemies.some(e=>e.x>2600)
  `),
  );
});
test('A legacy run keeps its current road or arena coordinates', () => {
  const run = game();
  assert.ok(
    run(`
   G.stage=1;delete G.origin;delete G.segment;G.p.x=G.far=3680;prepareBattle();
   distance()===2100&&arenaGate()===2580+20194
 `),
  );
  assert.ok(
    run(`
   delete G.segment;G.p.x=4840;beginArena(4840);prepareBattle();advance(1);
   arenaGate()===4840&&distance()===4000&&G.p.x===4840
 `),
  );
});
test('Regional boss traits affect armor, projectile speed and power', () => {
  const run = game();
  assert.ok(
    run(`
    G.marks={};beginArena(GATE);
    const e=boss();seed=4;hit(e,10);
    const armored=e.max-e.hp;
    G.stage=1;const before=e.hp;seed=4;hit(e,10);
    armored<before-e.hp
  `),
  );
  assert.ok(
    run(`
    shoot(e,0,100);const q=G.bullets.at(-1),start=q.x;bulletStep(q,.1);
    q.x-start===11.5 && q.dmg===e.power
  `),
  );
  assert.ok(run('G.stage=2;shoot(e,0,100);G.bullets.at(-1).dmg===round(e.power*1.1)'));
});
test('Ultimate recap counts actual damage across targets without overkill', () => {
  const run = game();
  assert.ok(
    run(`
    G.enemies=[];spawn('slime',115).hp=3;spawn('oni',145).hp=7;G.awake.hits=12;
    advance(420);
    G.finisher.damage===10&&G.finisher.k==='tide'&&!G.cut&&mode==='run'
  `),
  );
});

test('Moving across the road sidesteps a committed melee attack without jumping', () => {
  const run = game();
  assert.ok(
    run(`
   G.enemies=[];G.p.immune=0;const foe=spawn('oni',G.p.x+32);foe.cd=0;
   advance(1);input.depth=-1;advance(85);
   foe.state==='attack'&&G.p.depth===-12&&G.p.y===0&&!G.p.jumps&&G.p.hp===100
 `),
  );
  assert.ok(run('G.enemies=[];input.depth=1;advance(60);G.p.depth===12&&!G.p.jumps'));
});
test('Uppercut launches a normal enemy and a held attack follows up', () => {
  const run = game();
  assert.ok(
    run(`
   G.enemies=[];const e=spawn('oni',G.p.x+32);e.hp=e.max=2000;
   useArt('lift')&&!useArt('lift')&&e.air>0
 `),
  );
  assert.ok(run('input.attack=true;advance(36);e.y<-30&&G.hits>0'));
  assert.ok(run('advance(100);G.hits>=3&&!e.air&&e.y===0'));
});
test('Pull, frost and piercing wave have independent cooldowns and persist mid-combo', () => {
  const run = game();
  run("G.lessons=3;'pull glaze bladeArc'.split(' ').forEach(studyArt)");
  assert.ok(
    run(`
   G.enemies=[];let foe=spawn('oni',G.p.x+120);foe.hp=foe.max=5000;
   startEnemyMove(foe,'windup',.1);
   useArt('pull')&&foe.state==='recover'
 `),
  );
  assert.ok(run('advance(40);abs(foe.x-G.p.x)<35&&useArt("glaze")&&useArt("bladeArc")'));
  assert.ok(
    run(`
   G=JSON.parse(JSON.stringify(G));prepareBattle();
   foe=G.enemies[0];const old=foe.hp, x=foe.x;
   advance(50);foe.frost>1&&foe.hp<old&&foe.x===x&&!useArt('glaze')&&G.cool.pull>0
 `),
  );
});
test('Boss cannot be displaced, frozen or launched', () => {
  const run = game();
  run("G.lessons=2;'glaze pull'.split(' ').forEach(studyArt)");
  assert.ok(
    run(`
   G.p.x=GATE;beginArena(GATE);const e=boss();e.x=G.p.x+30;
   useArt('lift')&&useArt('glaze')&&useArt('pull')&&!e.air&&!e.frost&&!e.pullTime&&e.mark===3
 `),
  );
});
test('Keyboard defaults are unique and remapping a used key swaps bindings across reloads', () => {
  const code = fs.readFileSync(path.resolve(__dirname, '../controls.js'), 'utf8');
  const env = vm.createContext({});
  vm.runInContext(
    code +
      `
   let keymap=loadBindings();const meta={};function toast(){}function show(){}function save(){}
   refreshKeys=()=>{};
 `,
    env,
  );
  const run = (js) => vm.runInContext(js, env);
  assert.ok(run('new Set(Object.values(keymap)).size===Object.keys(actionsById).length'));
  assert.equal(
    run(
      "['lift','attack','jump','profile','dash','guard','storm','cast','bladeArc','pull','glaze','mend'].map(keyLabel).join('')",
    ),
    'ZXCMASDFQWER',
  );
  assert.ok(
    run(
      "captureKey='attack';assignKey('KeyZ');keymap=loadBindings(JSON.parse(JSON.stringify(meta.bindings)));keymap.attack==='KeyZ'&&keymap.lift==='KeyX'",
    ),
  );
  assert.ok(run("captureKey='attack';assignKey('Escape');!captureKey&&keymap.attack==='KeyZ'"));
  assert.ok(run("loadBindings({attack:'KeyZ'}).attack==='KeyX'"));
});

test('Starting actions, manual input and pilot cannot bypass the four slots', () => {
  const run = game();
  assert.ok(
    run(`
   G.p.energy=100;G.enemies=[];const foe=spawn('oni',G.p.x+30);
   input.cast=input.dash=.15;advance(2);
   G.deck.every(k=>k===null)&&!G.p.cast&&!G.p.dash&&repertoire.every(k=>!useArt(k))
 `),
  );
  assert.ok(
    run("newRun('genius');advance(30);Object.keys(meta.journal).every(k=>!k.startsWith('art/')||k==='art/lift')"),
  );
});
test('One boss grants a single choice. Learning, swapping, rank and cooldown survive saves', () => {
  const run = game();
  assert.ok(
    run(`
   G.p.x=GATE;beginArena(GATE);const e=boss();hit(e,100000);hit(e,100000);
   G.lessons===1&&studyArt('tempest')&&!studyArt('wheel')&&!G.lessons&&G.deck[0]==='tempest'
 `),
  );
  assert.ok(
    run(`
   nextStage();G.lessons=4;['wheel','guard','leech','shade'].forEach(studyArt);
   G.deck.length===4&&!useArt('shade')&&!studyArt('tempest')&&!equipArt('comet',1)&&!equipArt('wheel',4)
 `),
  );
  assert.ok(
    run(`
   G.points=6;train('tempest');const shorter=artCD('tempest');
   useArt('tempest')&&equipArt('shade',0)&&equipArt('tempest',1)&&!useArt('tempest')&&shorter<11
 `),
  );
  assert.ok(
    run(`
   G=JSON.parse(JSON.stringify(G));prepareBattle();
   new Set(G.deck).size===4&&G.deck[1]==='tempest'&&G.cool.tempest===shorter&&G.ranks.tempest===2&&G.points===5&&G.echoes.length===1
 `),
  );
});
test('Every level earns exactly one point and legacy ranks migrate once', () => {
  const run = game();
  assert.ok(
    run(
      "G.xp=xpNeed();advance(1);G.points===1&&mode==='level'&&!train('guard')&&train('lift')&&!train('lift')",
    ),
  );
  assert.ok(
    run(`
   delete G.points;delete G.lessons;delete G.ranks;delete G.deck;
   G.level=12;G.bosses=3;prepareBattle();const maxHP=G.p.max;
   train('vitality');train('strength');studyArt('cast');prepareBattle();
   G.points===9&&G.lessons===2&&G.p.max===maxHP+6&&G.strength===1&&equipped('cast')
 `),
  );
  assert.ok(
    run(
      "train('cast');train('cast');train('cast');train('cast');!train('cast')&&G.ranks.cast===5&&G.points===5",
    ),
  );
});
test('All twenty specializations are usable and each produces a gameplay effect', () => {
  const keys = game()('repertoire');
  assert.equal(new Set(keys).size, 20);
  for (const id of keys) {
    const run = game();
    assert.ok(
      run(`
    G.marks={};G.p.hp=50;G.enemies=[];G.p.energy=100;G.lessons=1;studyArt('${id}');
    const target=spawn('oni',G.p.x+42);target.hp=target.max=10000;target.cd=20;
    if('${id}'==='dash'||'${id}'==='cast')input['${id}']=.15;
    else if(!useArt('${id}'))throw Error('cannot cast');
    advance(180);
    target.hp<target.max||G.guard>0||G.p.hp>50||G.p.x>150
  `),
      id,
    );
  }
});
test('Both sides resist control with armor and recover from air, frost, stun and stone', () => {
  for (const id of ['air', 'frost', 'daze', 'stone']) {
    const run = game();
    assert.ok(
      run(`
    G.marks={};G.guard=G.ward=G.p.immune=0;G.enemies=[];
    const foe=spawn('oni',200);foe.cd=20;
    inflict(foe,'armor',.1);inflict(G.p,'armor',.1);hurt(10,1,null,'${id}');
    !inflict(foe,'${id}',.5)&&!disabled(G.p)&&G.p.hp===90&&!G.p.hurt
  `),
      id,
    );
    assert.ok(
      run(`
    advance(35);G.p.immune=0;hurt(10,1,null,'${id}');input.x=1;inflict(foe,'${id}',.6);
    G=JSON.parse(JSON.stringify(G));prepareBattle();advance(22);
    disabled(G.p)&&disabled(G.enemies[0])&&!useArt('lift')
  `),
      id,
    );
    assert.ok(run('advance(120);!disabled(G.p)&&!disabled(G.enemies[0])&&!inflict(G.p,"daze",1)'), id);
  }
});
test('Full energy defends once without fox fire, and can be reserved by equipping it', () => {
  const run = game();
  assert.ok(run('G.p.energy=100;hurt(25,1,null,"stone");G.p.hp===100&&!G.p.energy&&!disabled(G.p)'));
  assert.ok(
    run("G.lessons=1;studyArt('cast');G.p.immune=0;G.p.energy=100;hurt(25,1);G.p.hp<100&&G.p.energy===100"),
  );
});

test('Fates persist across checkpoints and only grant their own powers', () => {
  const run = game();
  for (const [id, life, power, auto] of [
    ['immortal', true, false, false],
    ['banner', false, true, false],
    ['genius', false, false, true],
    ['all', true, true, true],
  ]) {
    run(`newRun('${id}'); G.kills=17; G=JSON.parse(JSON.stringify(G)); prepareBattle()`);
    assert.equal(run('G.auto'), auto);
    assert.equal(run('bannerBonus()'), power ? 17 : 0);
    assert.equal(run('!!fate().life'), life);
    assert.equal(run('G.fate'), id);
  }
  assert.ok(run("newRun('banner'); G.auto=true; prepareBattle(); !G.auto && !bannerBonus()"));
});
test('Single-life runs finish on death even after collecting all seals', () => {
  for (const id of ['banner', 'genius']) {
    const run = game();
    run(`newRun('${id}'); G.p.hp=1; G.items.filter(q=>q.type==='seal').forEach(collect)`);
    assert.ok(run('!G.revive && G.p.hp===G.p.max && G.p.energy===100'));
    assert.ok(run("G.p.energy=0; hurt(1000,1); mode==='over' && !G.fallen && !G.p.hp"));
  }
});
test('Banner adds exactly one flat damage per kill, once per defeated enemy', () => {
  const run = game();
  run("newRun('banner');const target=spawn('oni',170);hit(target,999);hit(target,999)");
  assert.equal(run('bannerBonus()'), 1);
  assert.equal(run("const next=spawn('oni',170);hit(next,0);next.max-next.hp"), 2);
  assert.equal(run('hit(next,999);bannerBonus()'), 2);
  assert.equal(run("newRun('all');bannerBonus()"), 0);
});
test('All retains kill damage and automatic combat through repeated revivals', () => {
  const run = game();
  run("newRun('all');G.kills=6;G.enemies=[]");
  for (let i=0;i<3;i++) {
    run('G.p.immune=G.p.energy=0; hurt(1000,1); advance(110)');
    assert.ok(run("mode==='run' && G.auto && G.p.hp===G.p.max && bannerBonus()===6"));
  }
});
test('The first four bosses scale life and power once, then use full stats', () => {
  for (let stage = 0; stage <= 6; stage++) {
    const run = game();
    run(`G.stage=${stage};beginArena(arenaGate())`);
    const factor = Math.min(1, (stage + 1) / 5);
    assert.equal(run('boss().max'), run('bossHealth(1)') * factor);
    assert.equal(run('boss().power'), Math.round(Math.round(21 * (1 + stage * .075)) * factor));
    assert.ok(run(`const original=JSON.stringify(boss()); G=JSON.parse(JSON.stringify(G)); prepareBattle();
      original===JSON.stringify(boss())`));
  }
  const run = game();
  assert.ok(run(`beginArena(GATE);const e=boss();delete e.scale;e.max=20000;e.hp=8000;e.power=21;
    prepareBattle();prepareBattle();e.hp===1600&&e.max===4000&&e.power===4`));
});
test('Movement, attack speed and damage reduction consume points and respect caps', () => {
  const run = game();
  assert.ok(run(`G.marks={};G.points=66;
    for(const k of ['agility','haste','defense']) {
      while(train(k)) {}
      if(G[k]!==attributes[k][2])throw Error(k);
    }
    G=JSON.parse(JSON.stringify(G));prepareBattle();
    G.points===1 && moveSpeed()===127*1.4 && attackSpeed()===1.4 && reduction()===.25`));
  assert.equal(run('hurt(40,1);G.p.hp'), 70);
});
test('A single contract expands all four categories without displacing free rewards', () => {
  const run = game();
  assert.ok(run(`G.marks={};meta.bank=999;
    const groups=stalls.map(([,goods])=>Object.keys(goods));
    groups.every(([a,b,c])=>buyMark(a)&&buyMark(b)&&!buyMark(c)) && G.paid.length===8`));
  assert.ok(run(`const before=meta.bank;signContract()&&!signContract()&&meta.bank===before-10&&
    groups.every(([,,c,d,e])=>buyMark(c)&&buyMark(d)&&!buyMark(e)) && G.paid.length===16`));
  assert.ok(run(`for(let i=0;i<80;i++)rewardMark();
    Object.keys(G.marks).length===21 && Object.values(G.marks).every(t=>t===300) && G.paid.every(hasMark)`));
  assert.ok(run(`G.renew=false;tickMarks(300);!G.paid.length&&!G.contract&&stallLimit()===2`));
});
test('Orders wait for gold, prioritize renewal and persist across snapshots', () => {
  const run = game();
  assert.ok(run(`G.marks={};meta.bank=9;toggleOrder('blade');!signContract()&&!G.paid.length`));
  assert.ok(run(`meta.bank=28;signContract();tickMarks(1);G.paid.length===1&&meta.bank===0`));
  assert.ok(run(`G=JSON.parse(JSON.stringify(G));prepareBattle();meta.bank=27;
    tickMarks(299);G.contract===300&&meta.bank===17&&G.marks.blade===1`));
  assert.ok(run("tickMarks(1);!hasMark('blade')&&meta.bank===17"));
  assert.ok(run("meta.bank++;tickMarks(1);meta.bank===0&&G.marks.blade===300"));
  assert.ok(run("toggleOrder('blade');meta.bank=90;tickMarks(300);!hasMark('blade')&&meta.bank===80"));
});
test('Lapsed contracts keep paid time and queue excess orders until space opens', () => {
  const run = game();
  assert.ok(run(`G.marks={};meta.bank=500;signContract();tickMarks(60);
    ['blade','tempo','keen','reach','third'].forEach(toggleOrder);
    meta.bank=0;tickMarks(240);!G.renew&&!G.contract&&G.paid.length===4&&G.marks.keen===60`));
  assert.ok(run(`meta.bank=100;tickMarks(60);
    G.paid.join(',')==='blade,tempo'&&meta.bank===64&&!buyMark('third')`));
  assert.ok(run("newRun();!G.orders.length&&!G.contract&&!G.paid.length"));
});

test('All 25 goals are reachable, grant their stat once and carry into every fate', () => {
  const run = game();
  assert.equal(run(`
    meta.kills=1000;meta.bosses=10;G.far=201000;G.stage=10;G.arena=true;
    G.level=10;G.longest=100;
    for(const [type,items] of Object.entries({skill:abilities,form:forms,art:arts,mark:sealsBook,legend:legends}))
      for(const id of Object.keys(items)) discover(type,id,20);
    for(const id of Object.keys(ENEMIES)) if(id!=='boss')discover('foe',id);
    lords.forEach((_,i)=>discover('foe','boss'+i));
    updateMedals(G);meta.medals.reduce((a,b)=>a+b,0)`),25);
  assert.equal(run('updateMedals(G).length'),0);
  assert.equal(run('G.p.max'),125);
  assert.ok(run(`Object.keys(fates).every(id=>{
    newRun(id);G.marks={};
    return !updateMedals(G).length && G.p.hp===125 && G.p.max===125 &&
      moveSpeed()===127*1.1 && attackSpeed()===1.1 && damageBase()===16*1.15 &&
      Math.abs(reduction()-.05)<1e-8;
  })`));
});
test('Restoring a slot retains earned stats without healing twice or recounting kills', () => {
  const run=game();
  assert.ok(run(`
    meta.kills=10;meta.bosses=0;G.kills=2;G.p.hp=46;
    const slot=JSON.stringify(G);
    for(const id of ['slime','bat','oni','mage','boar'])discover('foe',id);
    updateMedals(G);updateMedals(G);
    meta.kills===10&&merit(1)===3&&G.p.max===105&&G.p.hp===51
  `));
  assert.ok(run(`
    G=JSON.parse(slot);updateMedals(G);updateMedals(G);
    G.p.hp===51&&G.p.max===105&&meta.kills===10&&merit(3)===5
  `));
  assert.ok(run(`
    G.p.hp=0;G.fallen=.5;for(const k of Object.keys(blessings))discover('mark',k);
    updateMedals(G);G.p.hp===0&&G.p.max===115&&G.fallen===.5
  `));
});
test('All 125 achievements can be earned and wardrobe rewards do not stack stat bonuses', () => {
  const run=game();
  assert.ok(run(`
    meta.kills=99;updateMedals(G);!unlocked(1,1)
  `));
  assert.ok(run(`
    meta.kills++;updateMedals(G);unlocked(1,1)&&!unlocked(1,2)&&!unlocked(0,1)
  `));
  assert.equal(run(`
    Object.assign(meta,{kills:1e7,bosses:1e5,hits:1e6,travel:2e9,levels:1e5,artsUsed:2e5});
    G.far=201000;G.stage=10;G.arena=true;G.level=10;G.longest=100;
    for(const [type,items] of Object.entries({skill:abilities,form:forms,art:arts,mark:sealsBook,legend:legends}))
      for(const id of Object.keys(items)) discover(type,id,1000000);
    for(const id of Object.keys(ENEMIES)) if(id!=='boss')discover('foe',id);
    lords.forEach((_,i)=>discover('foe','boss'+i));
    updateMedals(G);Object.keys(meta.medalGoals).length
  `),125);
  assert.ok(run(`
    !updateMedals(G).length && meta.medals.every(n=>n===5) &&
    wardrobe.every((_,i)=>tiers.every((_,t)=>unlocked(i,t))) && G.p.max===125
  `));
});
test('Each upgrade permits five paid refreshes and refuses unaffordable ones', () => {
  const run=game();
  assert.ok(run(`
    G.xp=xpNeed();step(1/120);meta.bank=4;
    !rerollCards()&&meta.bank===4&&G.rerolls===0
  `));
  assert.ok(run(`
    meta.bank=50;
    Array.from({length:5}).every(()=>{
      const previous=G.cards;
      return rerollCards()&&G.cards.length===3&&G.cards.every(k=>!previous.includes(k));
    })&&!rerollCards()&&G.rerolls===5&&meta.bank===25
  `));
  assert.ok(run(`
    learn(G.cards[0]);mode='run';G.xp=xpNeed();step(1/120);
    G.rerolls===0&&rerollCards()&&meta.bank===20
  `));
});
test('Autopilot retrieves consecutive high rewards with every strategy', () => {
  for(let i=0;i<3;i++){
    const run=game();
    assert.ok(run(`
      newRun('all');meta.style=${i};G.items=[];G.enemies=[];G.traps=[];
      item('seal',225,-106);item('ward',440,-105);advance(600);
      G.seals===1&&G.ward&&G.p.x>440
    `));
  }
});

test('Running, jumping and dashing cannot skip a living wave or push its seal', () => {
  const run = game();
  assert.ok(run(`
    G.marks={};G.p.immune=100;input.x=1;input.jump=.16;
    const foe=roadGuard(),stop=foe.exit;advance(1300);
    G.p.x===stop && G.far===stop && G.enemies.includes(foe) && foe.hp===foe.max && !G.kills
  `));
  assert.ok(run(`
    G.lessons=1;studyArt('dash');input.dash=.16;foe.push=999;advance(60);
    G.p.x===stop && foe.exit===stop && foe.hp>0
  `));
  assert.ok(run('hit(foe,999);advance(24);G.p.x>stop&&G.kills===1'));
});
test('Every member must fall, including after a revival or checkpoint reload', () => {
  const run = game();
  assert.ok(run(`
    G.marks={};G.enemies=[];G.p.x=170;
    const a=spawn('slime',180,280),b=spawn('slime',210,280);
    hit(a,999);b.hp=9;G.p.energy=0;hurt(9999,1);
    if (!G.fallen) throw Error('Expected a lethal hit');
    G=JSON.parse(JSON.stringify(G));prepareBattle();reviveHere();
    input.x=1;advance(180);
    G.p.x===280 && roadGuard().hp===9 && G.kills===1
  `));
  assert.ok(run("hit(roadGuard(),999);!roadGuard()"));
});
test('A legacy straggler remains reachable and the pilot returns to defeat it', () => {
  const run = game();
  assert.ok(run(`
    newRun('all');G.marks={};G.enemies=[];G.p.x=G.far=600;
    const foe=spawn('mage',140);delete foe.exit;
    prepareBattle();foe.x>=G.far-330 && pilot().x===-1
  `));
  assert.ok(run('advance(800);foe.hp<=0&&G.kills===1'));
});
test('A surviving enemy cannot be erased by the boss entrance', () => {
  const run = game();
  assert.ok(run(`
    clearRoad();G.p.x=G.far=GATE-130;const foe=spawn('oni',G.p.x, GATE-95);
    input.x=1;G.p.immune=20;advance(90);
    !G.arena&&G.p.x===GATE-95&&roadGuard()===foe
  `));
  assert.ok(run("hit(foe,999);advance(3);G.arena&&boss()"));
});
