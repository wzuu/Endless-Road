// Compile the trusted game source once. Each player gets a separate lexical scope.
// Only server-owned saves are loaded. Network input goes through dispatch below.
const { readFileSync } = require('node:fs');
const { compileFunction } = require('node:vm');
const source = readFileSync(__dirname + '/../game.js', 'utf8');
const create = compileFunction(`
'use strict';
const {round,floor,ceil,max,min,abs,sin,cos,PI,hypot,sign,random}=Math;
const clamp=(n,lo,hi)=>max(lo,min(hi,n)), W=480, touchMode=true;
const sounds=[], Sound={fx(k){if(sounds.length<32)sounds.push(k)},scene(){}};
const meta=state.meta || {bank:0,runs:0,kills:0,bosses:0,combo:0,best:0,style:0,outfit:[0,0,0,0,0]};
${source}
${controller.toString().slice(controller.toString().indexOf("{")+1,-1)}
`, ['state']);

function controller() {
  let resume = state.resume || "run", rated = !!state.rated, dirty = false, age = 0;
  let slots = state.slots || [null,null,null];
  G = state.game || null;
  const clear = () => {
    for (const k in input) input[k] = 0;
    if (G) G.artQueue = {};
  };
  function save() { dirty = true; }
  function changeMode(next) {
    mode = next;
    if (next !== 'title' && next !== 'over') resume = next === 'pause' ? 'run' : next;
    if (next !== 'run') clear();
    save();
  }
  function finish() { changeMode('over'); }
  function load() {
    clear();
    effects = [];
    freeze = shake = flash = 0;
    restoreRun(G);
    updateMedals(G);
    changeMode(resume);
  }
  function dispatch(cmd, a, b, held) {
    if (typeof cmd !== 'string' || cmd.length > 50) return false;
    const slot = Number.isInteger(a) && a >= 0 && a < 3;
    if (cmd === 'wear' && Number.isInteger(a) && Number.isInteger(b) &&
        a>=0 && a<5 && b>=0 && b<=4 && unlocked(a,b)) {
      meta.outfit[a]=b;
      return true;
    }
    if (cmd.startsWith('fate-') && ['title','pause','over'].includes(mode)) {
      const id = cmd.slice(5);
      if (!Object.hasOwn(fates,id)) return false;
      newRun(id);
      G.revives=0;
      rated=true; resume="run";
      load();
      return true;
    }
    if (cmd === 'continue' && mode === 'title' && G) { load(); return true; }
    if (cmd === "home" && ['pause','over'].includes(mode)) {
      if (mode === 'over') G=null;
      changeMode('title');
      return true;
    }
    if (cmd === 'read' && slot && slots[a] && ['title','pause','over'].includes(mode)) {
      const copy=structuredClone(slots[a]);
      G=copy.run.state;
      resume=copy.run.mode;
      meta.bank=copy.bank;
      rated=false;
      load();
      return true;
    }
    if (!G || mode === 'over') return false;
    if (cmd === 'write' && slot && ['title','pause'].includes(mode)) {
      slots[a]={date:Date.now(), bank:meta.bank, run:{state:structuredClone(G),mode:resume}};
      return true;
    }
    if (mode === 'title') return false;
    if (cmd === 'auto' && fate().pilot) {
      clear(); G.auto=!G.auto; G.guide=3;
      return true;
    }
    if (mode === 'run') {
      if (cmd === 'pause') { changeMode('pause'); return true; }
      if (cmd === 'move' && Number.isFinite(a) && Number.isFinite(b) && typeof held === 'boolean') {
        input.x=clamp(a,-1,1);
        input.depth=clamp(b,-1,1);
        input.attack=held;
        if (input.x || input.depth || held) G.auto=false;
        return true;
      }
      if (cmd !== 'press' || G.cut || disabled(G.p)) return false;
      const k = Number.isInteger(a) && a>=0 && a<4 ? G.deck[a] :
        ['jump','attack','lift'].includes(a) ? a : null;
      if (!k) return false;
      G.auto=false;
      if (k === 'attack') input.strike=.16;
      else if (['jump','dash','cast'].includes(k)) input[k]=.16;
      else if (equipped(k)) G.artQueue[k]=true;
      return true;
    }
    if (mode === 'level') {
      if (cmd === 'reroll') return rerollCards();
      if (!/^pick[012]$/.test(cmd)) return false;
      const k=G.cards[+cmd.at(-1)];
      if (!k) return false;
      learn(k);
      G.feed.unshift({k,rank:skill(k),life:2.9});
      G.feed.length=min(G.feed.length,4);
      changeMode('run');
      return true;
    }
    if (mode === 'camp') {
      if (pendingStudy()) return cmd.startsWith('study-') && studyArt(cmd.slice(6));
      if (!['rest','gift','edge'].includes(cmd)) return false;
      if (cmd === 'rest') heal(G.p.max);
      if (cmd === 'gift') { G.p.energy=100; G.ward=1; }
      if (cmd === 'edge') G.boons++;
      nextStage();
      changeMode('run');
      return true;
    }
    if (mode !== 'pause') return false;
    if (cmd === 'resume') { changeMode('run'); return true; }
    if (/^plan[012]$/.test(cmd)) { meta.style=+cmd.at(-1); return true; }
    const [action,k]=cmd.split('-');
    if (action === 'stat' && Object.hasOwn(attributes,k)) return train(k);
    if (action === 'train' && Object.hasOwn(arts,k)) return train(k);
    if (action === 'equip') return equipArt(k,a);
    if (action === 'study') return studyArt(k);
    if (action === 'order') return buyMark(k);
    if (action === 'autoBuy' && Object.hasOwn(prices,k)) { toggleOrder(k); return true; }
    if (cmd === 'contract') {
      if (G.contract>0) G.renew=!G.renew;
      else if (signContract()) fillOrders();
      else return false;
      return true;
    }
    if (cmd === 'tonic' && meta.bank>=10 && G.p.hp<G.p.max) {
      meta.bank-=10;
      heal(30);
      return true;
    }
    return false;
  }
  function snapshot() {
    return {game:mode==='over'?null:G,meta,resume,slots,rated};
  }
  function score() {
    if (!G || !rated) return null;
    return {fate:G.fate,distance:distance(),kills:G.kills,bossKills:G.bosses,
      playTime:floor(G.age),revives:G.revives};
  }
  function frame(full) {
    const packet={mode, sounds:sounds.splice(0), shake, flash, rated};
    if (G && mode!=='title') {
      // The client never needs distant stretches for drawing.
      packet.game={...G,enemies:G.enemies.filter(e=>abs(e.x-G.p.x)<850),
        items:G.items.filter(q=>abs(q.x-G.p.x)<850)};
      packet.effects=effects;
    }
    if (full) {
      packet.meta=meta;
      packet.checkpoint=G && mode!=='over' ? {state:G,mode:resume} : null;
      packet.slots=slots.map(s=>s && {date:s.date,run:{state:{
        fate:s.run.state.fate,stage:s.run.state.stage,level:s.run.state.level,
        arena:s.run.state.arena,far:s.run.state.far}}});
    } else packet.bank=meta.bank;
    return packet;
  }
  return {
    snapshot, score, frame, dispatch,
    get mode(){return mode},
    get dirty(){return dirty},
    commit(){dirty=false;return updateMedals(G)},
    advance(seconds){
      if(mode!=='run') return;
      age+=min(.25,seconds);
      while(age>=1/120 && mode==='run'){
        const fallen=G.fallen;
        step(1/120);
        if(fallen && !G.fallen) G.revives++;
        age-=1/120;
      }
      if(mode!=='run') age=0;
    }
  };
}
module.exports = create;
