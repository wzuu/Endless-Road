// Fixed-step simulation. Coordinates refer to the soles of each character;
// height is negative above the road. Only the run object is checkpointed.
const regions = ['落日之谷', '寒月之境', '烬火之城'];
const lords = ['赤面鬼将', '寒川夜叉', '焚天鬼王'];
const abilities = {
  power: ['磨刃', 'sword', '#ffb573', 6, '每层使所有伤害提高 22%'],
  flow: ['疾风', 'wind', '#8de9db', 4, '连斩攻速 +20%，移速 +5%'],
  lucky: ['会心', 'star', '#ffd968', 5, '暴击率 +14%，暴击造成双倍伤害'],
  drain: ['汲魂', 'heart', '#ff8080', 4, '每次击败敌人回复 2 点体力'],
  wave: ['剑气', 'dash', '#7adcff', 4, '第三斩发出穿透剑气，叠加提高威力'],
  fire: ['狐焰', 'fire', '#ffa54d', 4, '闪避穿过敌人时灼伤对手，缩短冷却'],
  full: ['回天', 'plus', '#8ff5a9', 5, '体力上限 +20，立即回复 40 点体力'],
  aura: ['聚灵', 'ring', '#ba9cff', 4, '每秒自动获得 3 点绝技能量'],
  ice: ['霜月', 'bow', '#8dcfff', 4, '自动发射追敌冰锥，叠加加快发射'],
  thunder: ['落雷', 'bolt', '#eedfff', 4, '每命中 5 次，召唤雷击劈向周围敌人'],
  shell: ['不动', 'shield', '#95ccd9', 4, '每层减免 12% 所受伤害'],
  reach: ['长虹', 'jump', '#fe987b', 3, '刀锋延长 14 像素，拾取距离增加'],
};
// Each chapter grants one permanent stat per completed goal.
const chapters = [
  ['行路', 'feather', '移速', 2, [
    ['踏出山门', '最远到达 500 米', 'best', 500],
    ['落日关前', '最远到达 2000 米', 'best', 2000],
    ['三境一巡', '最远到达 6000 米', 'best', 6000],
    ['万里追风', '最远到达 12000 米', 'best', 12000],
    ['长路无尽', '最远到达 20000 米', 'best', 20000],
  ]],
  ['讨伐', 'sword', '攻击', 3, [
    ['初露锋芒', '累计击败 10 名敌人', 'kills', 10],
    ['百妖斩', '累计击败 100 名敌人', 'kills', 100],
    ['破阵', '首次击败首领', 'bosses', 1],
    ['三将伏诛', '击败全部 3 种首领', 'lords', 3],
    ['千刃归鞘', '累计击败 1000 名敌人', 'kills', 1000],
  ]],
  ['剑道', 'wind', '攻速', 2, [
    ['剑意初生', '达成 20 连击', 'combo', 20],
    ['连绵不绝', '达成 100 连击', 'combo', 100],
    ['融会贯通', '习得 12 种升级技能', 'skills', 12],
    ['八式皆通', '触发 8 种被动剑技', 'forms', 8],
    ['百炼成锋', '习得 20 种进阶剑技', 'arts', 20],
  ]],
  ['见闻', 'heart', '体力', 5, [
    ['识妖', '击败 5 种小怪', 'foes', 5],
    ['尝百草', '获得 12 种增益', 'blessings', 12],
    ['百毒历身', '经历 10 种减益', 'curses', 10],
    ['妖录齐备', '击败全部 13 种小怪', 'foes', 13],
    ['福泽满身', '获得全部 32 种增益', 'blessings', 32],
  ]],
  ['试炼', 'shield', '减伤', 1, [
    ['小有所成', '单局升至 10 级', 'level', 10],
    ['觉醒', '首次释放奥义', 'casts', 1],
    ['五灵归一', '释放全部 5 种奥义', 'legends', 5],
    ['破劫', '累计击败 10 名首领', 'bosses', 10],
    ['星河常明', '累计释放 100 次奥义', 'casts', 100],
  ]],
];
const merit = (i) => (meta.medals?.[i] || 0) * chapters[i][3];
function milestones() {
  const journal = meta.journal || {};
  const kinds = (type, pool) => Object.keys(pool).filter(k => journal[type + '/' + k]).length;
  return {
    ...meta,
    lords: lords.filter((_, i) => journal['foe/boss' + i]).length,
    foes: Object.keys(journal).filter(k => k.startsWith('foe/') && !k.startsWith('foe/boss')).length,
    skills: kinds('skill', abilities), forms: kinds('form', forms),
    arts: repertoire.filter(k => journal['art/' + k]).length,
    blessings: kinds('mark', blessings), curses: kinds('mark', afflictions),
    legends: kinds('legend', legends),
    casts: Object.keys(legends).reduce((sum, k) => sum + (journal['legend/' + k] || 0), 0),
  };
}
function recordBest(run) {
  meta.best = max(meta.best || 0, distance(run));
  meta.combo = max(meta.combo || 0, run.longest || 0);
  meta.level = max(meta.level || 0, run.level || 0);
}
const tiers = [1, 10, 100, 1000, 10000];
// High tiers count repeatable actions so finite collections never block a goal.
const totals = {
  best: ['metres', '前进', '米'], kills: ['kills', '击败敌人', '名'],
  bosses: ['bosses', '击败首领', '名'], lords: ['bosses', '击败首领', '名'],
  combo: ['hits', '命中', '次'], skills: ['learned', '习得升级技能', '次'],
  forms: ['invoked', '触发被动', '次'], arts: ['artsUsed', '施放剑技', '次'],
  foes: ['minions', '击败小怪', '名'], blessings: ['buffs', '获得增益', '次'],
  curses: ['debuffs', '经历减益', '次'], level: ['levels', '升级', '次'],
  casts: ['casts', '释放奥义', '次'], legends: ['casts', '释放奥义', '次'],
};
const wardrobe = [
  ['羽翼', 'wing', '无羽翼', '青鸾羽', '焰凰翼', '幽蝶翅', '星河天翼'],
  ['角色', 'eye', '赤狐', '霜兔', '金狮', '夜鸦', '苍龙'],
  ['冠饰', 'crown', '无冠饰', '青玉冠', '日轮冠', '冥王冠', '万星帝冕'],
  ['兵刃', 'sword', '无铭', '霜月', '赤霞', '幽镰', '星陨'],
  ['灵光', 'sun', '无灵光', '流萤', '烬火', '紫电', '星轨'],
];
const heroTraits = ['灵力初始 25', '移速 +6%', '攻击 +6%', '攻速 +6%', '减伤 +5%'];
const heroId = () => meta.outfit?.[1] || 0;
const goalId = (i, j, t) => i + '/' + j + '/' + t;
const unlocked = (i, t) => !t || chapters[i][4].some((_, j) => meta.medalGoals?.[goalId(i,j,t)]);
function awardProgress() {
  const values = milestones();
  const sum = (kind, pool) => Object.keys(pool).reduce((n,k) => n + (meta.journal?.[kind + '/' + k] || 0), 0);
  return { ...values, minions: meta.kills - meta.bosses, metres: floor((meta.travel || 0) / 10),
    learned: sum('skill', abilities), invoked: sum('form', forms), artsUsed: meta.artsUsed || 0,
    buffs: sum('mark', blessings), debuffs: sum('mark', afflictions) };
}
function updateMedals(run) {
  if (run) recordBest(run);
  const progress = awardProgress(), gained = [];
  meta.medalGoals ??= {};
  meta.medals = chapters.map((chapter, i) => {
    let count = 0;
    for (const [j, [name, , key, target]] of chapter[4].entries()) {
      for (let t = 0; t < tiers.length; t++) {
        const id = goalId(i,j,t);
        if (!meta.medalGoals[id] && progress[t ? totals[key][0] : key] >= target * tiers[t]) {
          const reward = t && !unlocked(i,t) ? wardrobe[i][t+2] : '';
          meta.medalGoals[id] = true;
          gained.push(name + (t ? ' ×' + tiers[t] + (reward ? ' · 解锁' + reward : '')
            : ' · ' + chapter[2] + ' +' + chapter[3] + (i === 3 ? '' : '%')));
        }
        if (!t && meta.medalGoals[id]) count++;
      }
    }
    return count;
  });
  if (run) {
    const hp = merit(3) - run.medalHp;
    run.p.max += hp;
    if (run.p.hp > 0) run.p.hp += hp;
    run.medalHp = merit(3);
  }
  return gained;
}
const legends = {
  tide: ['沧海鲸落', 'wave', '#66f2ff', '普攻命中 12 次', '巨鲸破浪，震晕小怪', 10],
  dawn: ['丹羽焚天', 'fire', '#ff9b48', '施放狐火 3 次', '炎鸟俯冲，恢复 35 灵力', 11],
  mirror: ['寒镜千莲', 'snow', '#b2baff', '镜返或瞬闪成功 3 次', '冰莲绽放，获得一层护盾', 9],
  eclipse: ['蚀月天刃', 'moon', '#f49aff', '普攻命中 48 次', '月刃贯穿，附加 8 秒易伤', 12],
  sky: ['星河终章', 'star', '#ffe58c', '首领体力降至 25%', '群星坠落，净化并回血 15%', 15],
};
function discover(category, k, n = 1) {
  const journal = (meta.journal ??= {});
  const id = category + '/' + k;
  journal[id] = (journal[id] || 0) + n;
}
function recordCast(key) {
  discover('art', key);
  meta.artsUsed = (meta.artsUsed || 0) + 1;
}
function freshAwake() {
  return { hits: 0, casts: 0, blocks: 0, used: {}, lock: 0 };
}
function readyLegend() {
  const a = G.awake,
    e = boss();
  if (
    a.lock > 0 ||
    G.p.cast ||
    G.p.dash ||
    G.p.hurt ||
    !G.enemies.some((t) => t.hp > 0 && abs(t.x - G.p.x) < W * 0.52)
  )
    return;
  return Object.keys(legends).find(
    (k, i) =>
      !a.used[k] && [a.hits >= 12, a.casts >= 3, a.blocks >= 3, a.hits >= 48, e && e.hp <= e.max * 0.25][i],
  );
}
const cutDuration = 3.45;
function tickCut(dt) {
  const a = G.awake;
  if (!G.cut) {
    const k = readyLegend();
    if (!k) return false;
    a.used[k] = true;
    G.cut = { k, t: 0, landed: false };
    discover('legend', k);
    G.artQueue = {};
    Sound.fx('ascend');
  }
  const cut = G.cut;
  cut.t += dt;
  if (!cut.landed && cut.t >= 2.62) {
    cut.landed = true;
    cut.damage = 0;
    Sound.fx('crash');
    const p = G.p,
      k = cut.k;
    G.bullets = G.bullets.filter((q) => q.kind !== 'dark');
    for (const e of G.enemies) {
      if (e.hp <= 0 || abs(e.x - p.x) > W * 0.7) continue;
      const before = e.hp;
      hit(e, legends[k][5], sign(e.x - p.x));
      cut.damage += before - max(0, e.hp);
      if (k === 'tide' && e.type !== 'boss') inflict(e, 'daze', 1.6);
      if (k === 'eclipse') e.mark = 8;
    }
    if (k === 'dawn') addEnergy(35);
    if (k === 'mirror') G.ward = 1;
    if (k === 'sky') {
      purify(true);
      heal(ceil(p.max * 0.15));
    }
  }
  if (cut.t >= cutDuration) {
    if (cut.damage > 0) G.finisher = { k: cut.k, damage: cut.damage, life: 1.55 };
    G.cut = null;
    a.lock = 12;
    G.p.immune = max(G.p.immune, 0.7);
  }
  return true;
}

const ENEMIES = {
  // hp, contact power, speed, height, attack trigger, anticipation
  slime: [34, 10, 39, 22, 60, 0.49],
  bat: [26, 10, 57, 23, 95, 0.42],
  oni: [84, 16, 40, 38, 64, 0.55],
  mage: [50, 12, 29, 34, 168, 0.67],
  boss: [510, 21, 43, 65, 112, 0.76],
};
// Species data is shared by the encounter director, combat, telegraphs and journal.
const beasts = {
  boar: {
    name: '赤鬃獠猪',
    desc: '霸体冲锋，击飞',
    stats: [91, 14, 53, 30, 142, 0.59],
    duration: 0.46,
    hex: 'crack',
    gift: 'blade',
    color: '#ffad56',
  },
  cap: {
    name: '紫伞菇',
    desc: '抛射毒孢，离开落点',
    stats: [48, 8, 24, 30, 196, 0.56],
    duration: 0.29,
    hex: 'poison',
    gift: 'clean',
    color: '#bbff67',
  },
  drum: {
    name: '铜鼓狸',
    desc: '击鼓护友，眩晕',
    stats: [66, 9, 38, 34, 170, 0.61],
    duration: 0.38,
    hex: 'weak',
    gift: 'pulse',
    color: '#ffd268',
  },
  stag: {
    name: '琉璃雪鹿',
    desc: '双列落冰，冻结',
    stats: [82, 14, 49, 43, 201, 0.72],
    duration: 0.35,
    hex: 'mud',
    gift: 'mist',
    color: '#80ffff',
  },
  moth: {
    name: '梦魇蛾',
    desc: '追踪光球，石化',
    stats: [48, 10, 42, 24, 184, 0.52],
    duration: 0.3,
    hex: 'leak',
    gift: 'focus',
    color: '#ef97ff',
    fly: true,
  },
  shell: {
    name: '玄冰甲兽',
    desc: '霸体地震，石化',
    stats: [98, 15, 34, 32, 89, 0.71],
    duration: 0.33,
    hex: 'heavy',
    gift: 'iron',
    color: '#88bfff',
  },
  scorpion: {
    name: '地狱钩蝎',
    desc: '脚下突刺，击飞',
    stats: [84, 15, 48, 29, 181, 0.74],
    duration: 0.34,
    hex: 'wound',
    gift: 'drain',
    color: '#ff7575',
  },
  wheel: {
    name: '焚轮鬼面',
    desc: '火轮折返，留意身后',
    stats: [72, 12, 39, 34, 180, 0.52],
    duration: 0.44,
    hex: 'ash',
    gift: 'flame',
    color: '#ff893a',
  },
  raven: {
    name: '烬羽鸦',
    desc: '三向火羽，穿隙闪避',
    stats: [58, 11, 62, 27, 178, 0.53],
    duration: 0.34,
    hex: 'blind',
    gift: 'keen',
    color: '#ff668c',
    fly: true,
  },
};
for (const [id, b] of Object.entries(beasts)) ENEMIES[id] = b.stats;
function beastCast(e) {
  const b = beasts[e.type],
    y = e.y - e.h * 0.66;
  const aim = Math.atan2(e.ty - y, e.tx - e.x);
  function orb(x, y, vx, vy, extra = {}) {
    G.bullets.push({
      x,
      y,
      vx,
      vy,
      depth: e.depth,
      kind: 'dark',
      species: e.type,
      life: 2.6,
      dmg: e.power,
      ...extra,
    });
  }
  burst(e.x, y, b.color, 9);
  Sound.fx(e.type === 'drum' || e.type === 'shell' ? 'hit' : 'slash2');
  switch (e.type) {
    case 'cap': {
      const time = 0.76;
      orb(e.x, y, (e.tx - e.x) / time, (-7 - y) / time - 190 * time, { gravity: 380 });
      break;
    }
    case 'drum':
      for (const ally of G.enemies)
        if (ally !== e && ally.hp > 0 && abs(ally.x - e.x) <= 135) {
          ally.barrier = 3.5;
          fx('ring', ally.x, ally.y - 14, 0.32, b.color, { r: 28 });
        }
      for (const dir of [-1, 1]) orb(e.x, -8, dir * 160, 0);
      break;
    case 'stag':
      for (const offset of [0, -65 * e.dir]) orb(e.tx + offset, -128, 0, 263);
      break;
    case 'moth':
      orb(e.x, y, cos(aim) * 123, sin(aim) * 123, { track: 0.72 });
      break;
    case 'shell':
      fx('ring', e.x, -9, 0.35, b.color, { r: 78 });
      tremor(3);
      break;
    case 'wheel':
      orb(e.x, -17, e.dir * 265, 0, { accel: -e.dir * 198, life: 2.8 });
      break;
    case 'raven':
      for (const delta of [-0.29, 0, 0.29]) orb(e.x, y, cos(aim + delta) * 164, sin(aim + delta) * 164);
      break;
    case 'scorpion':
      burst(e.tx, -4, b.color, 18);
      break;
  }
}

// Eight 250 m stretches. Keep the original ten world units per metre.
const L = 20000,
  GATE = 100 + L + 94,
  stretch = 2500;
const roadStart = (r = G) => r.origin ?? r.stage * 2580;
const arenaGate = () => roadStart() + (G.segment == null ? 2260 : GATE);

let G = null,
  mode = 'title',
  effects = [],
  shake = 0,
  freeze = 0,
  flash = 0;
const input = { x: 0, depth: 0, attack: false, jump: 0, dash: 0, cast: 0, strike: 0 };
// Stable keys are also used in saved runs. Durations use simulation time.
const blessingTime = 300;
const blessings = {
  blade: ['赤锋', 'sword', blessingTime, '所有伤害提高 15%'],
  tempo: ['疾刃', 'wind', blessingTime, '普攻速度提高 18%'],
  keen: ['慧眼', 'eye', blessingTime, '暴击率提高 16 个百分点'],
  iron: ['金身', 'shield', blessingTime, '受到的伤害降低 20%'],
  stride: ['逐风', 'dash', blessingTime, '移动速度提高 15%'],
  reach: ['长虹', 'bow', blessingTime, '普攻距离增加 20'],
  mist: ['雾隐', 'moon', blessingTime, '闪避冷却缩短 25%'],
  pulse: ['灵涌', 'ring', blessingTime, '每秒获得 3 灵力'],
  spring: ['甘露', 'plus', blessingTime, '每秒恢复 1 体力'],
  flow: ['凝气', 'drop', blessingTime, '普攻命中额外 +3 灵力'],
  focus: ['明镜', 'clock', blessingTime, '技能冷却加速 30%'],
  flame: ['天狐', 'fire', blessingTime, '狐火绝技伤害提高 35%'],
  spark: ['雷心', 'bolt', blessingTime, '天雷伤害提高 50%'],
  wall: ['玄武', 'shell', blessingTime, '镜返格挡窗口延长 1 秒'],
  bloom: ['花信', 'flower', blessingTime, '回春多恢复 15% 体力'],
  cure: ['药师', 'heart', blessingTime, '所有治疗量提高 30%'],
  harvest: ['招财', 'coin', blessingTime, '拾取每枚金币额外 +1'],
  magnet: ['引星', 'star', blessingTime, '金币吸取距离增加 95'],
  study: ['悟道', 'book', blessingTime, '击败小怪额外获得 1 经验'],
  drain: ['饮血', 'fang', blessingTime, '每次击杀恢复 5 体力'],
  surge: ['怒潮', 'wave', blessingTime, '半血以下增伤 30%'],
  finish: ['破军', 'axe', blessingTime, '敌血低于 30% 时增伤 25%'],
  echo: ['余响', 'bell', blessingTime, '连击保持时间延长 2 秒'],
  third: ['断岳', 'peak', blessingTime, '第三段普攻伤害提高 35%'],
  thorns: ['荆棘', 'thorn', blessingTime, '受击反击近敌 1.5 倍伤害'],
  gale: ['流羽', 'feather', blessingTime, '敌方飞弹减速 30%'],
  soul: ['留火', 'sun', blessingTime, '释放狐火后保留 20 灵力'],
  grace: ['神佑', 'wing', blessingTime, '受击无敌延长 0.4 秒'],
  frost: ['寒印', 'snow', blessingTime, '天雷易伤持续时间延长 3 秒'],
  counter: ['回锋', 'turn', blessingTime, '镜返反击伤害提高 60%'],
  combo: ['乘势', 'go', blessingTime, '达到 8 连击后伤害提高 20%'],
  clean: ['净莲', 'lotus', blessingTime, '免疫新减益'],
};
const afflictions = {
  weak: ['衰竭', 'sword', 9, '所有伤害降低 12%'],
  slow: ['迟刃', 'wind', 9, '普攻速度降低 12%'],
  blind: ['障目', 'eye', 10, '暴击率降低 9 个百分点'],
  crack: ['裂甲', 'shield', 8, '受到的伤害提高 15%'],
  mud: ['泥沼', 'dash', 7, '移动速度降低 12%'],
  short: ['折锋', 'bow', 8, '普攻距离减少 8'],
  heavy: ['缚足', 'moon', 9, '闪避冷却延长 20%'],
  leak: ['漏灵', 'ring', 8, '每秒流失 2 灵力'],
  poison: ['蚀骨', 'drop', 6, '每秒失去 1 体力，最低保留 1 点'],
  dull: ['散气', 'wave', 10, '普攻命中少获得 2 灵力'],
  lock: ['封印', 'clock', 10, '主动技能冷却速度降低 25%'],
  ash: ['残焰', 'fire', 10, '狐火绝技伤害降低 20%'],
  static: ['雷噬', 'bolt', 10, '天雷伤害降低 20%'],
  wound: ['重创', 'heart', 9, '所有治疗量降低 25%'],
  breakChain: ['断势', 'bell', 10, '连击保持时间缩短 1 秒'],
  fragile: ['惊惶', 'wing', 8, '受伤后无敌时间缩短 0.15 秒'],
  rush: ['疾矢', 'feather', 9, '敌方飞弹移动速度提高 20%'],
  drainHit: ['夺魄', 'fang', 10, '每次受伤额外失去 8 灵力'],
};
const sealsBook = { ...blessings, ...afflictions };
const afflicted = () => Object.keys(G.marks).some((k) => afflictions[k]);
const hasMark = (k) => (G.marks[k] ? 1 : 0);
function grantMark(k, announce = true, purchased = false) {
  const bad = !!afflictions[k];
  if (bad && hasMark('clean')) return;
  const [name, , time] = sealsBook[k];
  const group = Object.keys(G.marks).filter((id) => !G.paid.includes(id) && !!afflictions[id] === bad);
  if (!purchased && !hasMark(k) && group.length >= (bad ? 2 : 5)) {
    const shortest = group.reduce((a, b) => (G.marks[a] <= G.marks[b] ? a : b));
    delete G.marks[shortest];
  }
  G.marks[k] = time;
  discover('mark', k);
  if (announce) float((bad ? '− ' : '+ ') + name, G.p.x, G.p.y - 66, bad ? '#ff808c' : '#80ffd3', 11);
}
function rewardMark(bad = false) {
  const pool = Object.keys(bad ? afflictions : blessings).filter(
    (k) => !hasMark(k) && (!G.arena || !['magnet', 'harvest', 'study', 'drain'].includes(k)),
  );
  grantMark(choice(pool));
}
function purify(all = false) {
  for (const k in G.marks)
    if (afflictions[k]) {
      delete G.marks[k];
      if (!all) break;
    }
}
function tickMarks(dt) {
  const p = G.p;
  for (const k in G.marks) {
    const old = G.marks[k],
      left = max(0, old - dt);
    if (ceil(old - 1e-8) > ceil(left - 1e-8)) {
      if (k === 'spring') heal(1);
      if (k === 'pulse') addEnergy(3);
      if (k === 'leak') p.energy = max(0, p.energy - 2);
      if (k === 'poison') p.hp = max(1, p.hp - 1);
    }
    if (left < 1e-8) {
      delete G.marks[k];
      G.paid = G.paid.filter((id) => id !== k);
      G.orderDelay = 0;
    } else G.marks[k] = left;
  }
  if (G.contract > 0) {
    G.contract -= dt;
    if (G.contract < 1e-8) {
      G.contract = 0;
      if (G.renew && !signContract()) {
        G.renew = false;
        hint('金币不足 · 契约未续费，已购增益仍有效');
      }
    }
  }
  if (G.orders.length && (G.orderDelay -= dt) <= 1e-8) fillOrders();
}

const player = () => G.p;
const skill = (k) => G.skills[k] || 0;
const xpNeed = () => min(40, 3 + 5 * (G.level - 1));
const boss = () => G.enemies.find((e) => e.type === 'boss' && e.hp > 0);
const region = () => G.stage % 3;
const reach = () => 54 + skill('reach') * 14 + 20 * hasMark('reach') - 8 * hasMark('short');
function distance(r = G) {
  if (!r) return 0;
  const travelled = r.arena ? L : clamp(r.far - roadStart(r) - 100, 0, L);
  return floor((r.stage * L + travelled) / 10);
}
const dashCD = () => (1.25 - skill('fire') * 0.12) * (1 - 0.25 * hasMark('mist') + 0.2 * hasMark('heavy'));
const damageBase = () =>
  16 * (1 + G.strength * 0.025 + merit(1) / 100 + skill('power') * 0.22 + (heroId() === 2 ? 0.06 : 0) + G.boons * 0.16);
const choice = (arr) => arr[floor(random() * arr.length)];

const styles = [
  [
    '破军',
    'sword',
    '优先强化连斩、暴击和剑气',
    'power flow lucky wave thunder reach fire drain shell ice full aura',
  ],
  [
    '灵术',
    'bolt',
    '优先强化冰锥、落雷和狐火',
    'ice thunder aura fire power flow lucky wave drain shell full reach',
  ],
  [
    '坚守',
    'shield',
    '优先强化减伤、体力和回复',
    'shell drain full reach ice power flow lucky thunder wave aura fire',
  ],
];
const bonds = [
  ['风雷斩', 'flow', 'thunder', '落雷每 3 次近战命中触发'],
  ['冰火诀', 'ice', 'aura', '冰锥命中回复 5 点灵力'],
  ['金刚心', 'shell', 'full', '体力低于一半时额外减伤 25%'],
];
const bonded = (i) => !!(skill(bonds[i][1]) && skill(bonds[i][2]));
const baseCrit = () => 0.09 + 0.14 * skill('lucky');
const critChance = () => baseCrit() + 0.16 * hasMark('keen') - 0.09 * hasMark('blind');
const baseSpeed = () => 1 + (heroId() === 3 ? 0.06 : 0) + merit(2) / 100 + G.haste * 0.02 + 0.2 * skill('flow');
const attackSpeed = () => baseSpeed() * (1 + 0.18 * hasMark('tempo') - 0.12 * hasMark('slow'));
const moveSpeed = () => (127 * (1 + (heroId() === 1 ? 0.06 : 0) + merit(0) / 100 + G.agility * 0.02) + 6 * skill('flow')) * (1 + 0.15 * hasMark('stride') - 0.12 * hasMark('mud'));
const reduction = () =>
  1 -
  (heroId() === 4 ? 0.95 : 1) *
  (1 - merit(4) / 100) *
  (1 - 0.01 * G.defense) *
  (1 - 0.2 * hasMark('iron') + 0.15 * hasMark('crack')) *
    (1 - 0.12 * skill('shell')) *
    (bonded(2) && G.p.hp < G.p.max / 2 ? 0.75 : 1);
const strikeDamage = () =>
  damageBase() *
  (1 +
    (G.p.fury > 0 ? 0.25 : 0) +
    0.15 * hasMark('blade') -
    0.12 * hasMark('weak') +
    (G.p.hp < G.p.max / 2 ? 0.3 * hasMark('surge') : 0) +
    (G.streak >= 8 ? 0.2 * hasMark('combo') : 0)) *
  (G.oil ? 1.18 : 1) *
  (G.boost > 0 ? 1.6 : 1);
function autoChoice() {
  if (mode === 'camp') {
    if (pendingStudy()) return 'study-' + preferredArt();
    const ratio = G.p.hp / G.p.max;
    if (ratio < (meta.style === 2 ? 0.86 : 0.55)) return 'rest';
    return meta.style === 1 && G.p.energy < 50 ? 'gift' : 'edge';
  }
  const priority = styles[meta.style || 0][3].split(' ');
  const pick =
    G.p.hp < G.p.max * 0.35 && G.cards.includes('full') ? 'full' : priority.find((k) => G.cards.includes(k));
  return 'pick' + G.cards.indexOf(pick);
}
// A wave owns a fixed exit. Knockback and charging enemies cannot drag it forward.
function roadGuard() {
  if (G.arena) return null;
  let guard = null;
  for (const e of G.enemies)
    if (e.hp > 0 && (!guard || e.exit < guard.exit)) guard = e;
  return guard;
}
function pilot() {
  const p = G.p,
    king = boss();
  const cmd = { x: 1, attack: false, strike: 0, jump: 0, dash: 0, cast: 0 };
  let danger = false,
    nearby = 0,
    nearest = Infinity;
  for (const e of G.enemies) {
    if (e.hp <= 0) continue;
    const d = abs(p.x - e.x);
    nearest = min(nearest, d);
    if (d < 145) nearby++;
    if (
      e.state === 'windup' &&
      e.t < 0.09 &&
      d < (e.move === 'rush' ? 125 : 83) &&
      !['rain', 'mage'].includes(e.move)
    )
      danger = true;
    if (
      e.state === 'windup' &&
      e.t < 0.13 &&
      ((e.move === 'boar' && d < 145) || (e.move === 'scorpion' && abs(p.x - e.tx) < 24))
    )
      danger = true;
    if (
      !equipped('dash') &&
      e.state === 'windup' &&
      e.t < 0.21 &&
      ['slam', 'rush', 'oni', 'boar', 'shell'].includes(e.move) &&
      d < 145
    )
      danger = true;
    if (e.state === 'attack' && ['rush', 'boar'].includes(e.move) && d < 68) danger = true;
  }
  const target = king || roadGuard();
  if (target) {
    const dx = target.x - p.x;
    cmd.x = abs(dx) > 30 ? sign(dx) : 0;
  }
  for (const q of G.bullets)
    if (q.kind === 'dark' && abs(q.x + q.vx * 0.12 - p.x) < 23 && abs(q.y + q.vy * 0.12 - p.y + 17) < 28)
      danger = true;
  const spike = G.arena ? undefined : G.traps.find((x) => x > p.x - 18);
  const approach = spike - p.x;
  if (approach < moveSpeed() * 0.71 && approach > 0 && !p.jumps) cmd.jump = 1;
  else if (approach < 72 && p.jumps === 1 && p.vy > -48) cmd.jump = 1;
  // Approach high pickups even between traps. Stay below them through the second jump.
  let prize;
  if (!G.arena && !G.cut) {
    const lead = moveSpeed() * 0.55;
    for (const q of G.items) {
      if (q.dead || q.drop || q.magnet || q.y > -57 || q.x < p.x - 75 ||
          q.x > p.x + lead || q.x > target?.exit + 15) continue;
      if (!prize || q.x < prize.x) prize = q;
    }
    if (prize) {
      const dx = prize.x - p.x;
      cmd.x = abs(dx) < 7 ? 0 : sign(dx);
      if (!p.jumps || (p.jumps === 1 && p.vy > -60 && prize.y < -84)) cmd.jump = 1;
    }
  }
  if (!cmd.jump) {
    if (
      equipped('cast') &&
      p.energy >= 100 &&
      (king || nearby >= 2 || (nearby && meta.style === 1) || (danger && nearby))
    )
      cmd.cast = 1;
    else if (equipped('dash') && danger && p.immune <= 0 && !p.cd && !(approach < 141)) cmd.dash = 1;
    else if (danger && !p.jumps && !p.immune) cmd.jump = 1;
  }
  if (king?.warn > 0 && king.warn < 0.2 && abs(p.x - king.target) < 105) {
    danger = true;
    if (!p.jumps && !cmd.dash && !p.immune) cmd.jump = 1;
  }
  if (danger && !p.immune && !G.guard && !G.cool.lift && !cmd.dash && !cmd.cast) useArt('lift');
  if (prize) {
    cmd.cast = cmd.dash = 0;
    cmd.attack = nearest < reach() + 20;
    return cmd;
  }
  if (p.hp < p.max * 0.62) useArt('mend');
  if (nearest < 125 && (king || nearby > 1)) useArt('storm');
  if (danger && !p.immune && !G.guard && useArt('guard')) cmd.dash = cmd.jump = 0;
  // Use crowd control on the road. Save the original boss rotation and pacing.
  if (!king && !cmd.cast && !cmd.dash && !p.cast && !p.dash && !p.hurt) {
    if (danger && nearest < 95 && !G.guard && !G.cool.glaze) useArt('glaze');
    else if (nearby >= 2 && nearest > 52 && !G.cool.pull) useArt('pull');
    else if (
      nearest < 51 &&
      !G.cool.lift &&
      G.enemies.some((e) => e.hp > 0 && (e.x - p.x) * p.dir >= 0 && abs(e.x - p.x) < 51)
    )
      useArt('lift');
    else if (
      nearest > 85 &&
      nearest < 158 &&
      !G.cool.bladeArc &&
      G.enemies.some((e) => e.hp > 0 && (e.x - p.x) * p.dir > 0 && abs(e.x - p.x) < 158)
    )
      useArt('bladeArc');
  }
  if (nearest < 80 && !p.cast && !p.dash && !p.hurt) {
    for (const k of G.deck) if (techniques[k] && !G.cool[k] && useArt(k)) break;
  }
  cmd.attack = nearest < reach() + 20;
  return cmd;
}

const arts = {
  lift: ['上挑', 'lift', 2.4, '起手招架并挑空身前小怪，可接普攻追击'],
  bladeArc: ['月弧斩', 'moon', 5, '向前挥出穿透剑气'],
  pull: ['引星诀', 'ring', 11, '牵引周围小怪，打断蓄力'],
  glaze: ['霜华阵', 'snow', 16, '冻结近敌 1.8 秒，首领改为易伤 3 秒'],
  storm: ['天雷', 'bolt', 12, '雷击眩晕 0.95 秒，易伤 5 秒'],
  guard: ['镜返', 'shield', 9, '格挡 2 秒，首次受击反击并回复 20 灵力'],
  mend: ['回春', 'plus', 25, '回复 32% 体力，净化减益与附近飞弹'],
  dash: ['瞬闪', 'dash', 1.25, '穿过攻击可净化减益，瞬闪成功获得霸体'],
  cast: ['狐火', 'fire', 0, '满灵力释放，全屏清弹并击飞近敌'],
  tempest: ['千羽回岚', 'feather', 11, '五重回旋斩，末段击飞'],
  comet: ['贯日一线', 'sword', 10, '向前贯穿斩，眩晕 1.15 秒'],
  berserk: ['赤霞燃身', 'sun', 19, '冲击近敌，霸体 3 秒，增伤 25% 持续 7 秒'],
  rupture: ['熔脉崩裂', 'axe', 12, '两段裂地击飞，半血以下威力提高 60%'],
  leech: ['绯莲汲魂', 'drop', 17, '四次汲取，每段命中回复 3.5% 体力'],
  grave: ['冥碑葬阵', 'peak', 15, '升起石碑，石化周围敌人 1.65 秒'],
  haunt: ['夜行百影', 'eye', 14, '原地留下五轮影阵，末段眩晕'],
  shade: ['幽步三重', 'wing', 10, '短暂无敌，三段影斩挑空目标'],
  lotus: ['净世钟鸣', 'bell', 16, '净化自身减益，三次震波后眩晕'],
  titan: ['山神降临', 'shell', 21, '霸体 5 秒，石化贴身敌人'],
  fissure: ['腾龙断岳', 'thorn', 12, '前方连续三次爆破，命中眩晕'],
  wheel: ['轮转星河', 'star', 14, '五重旋涡向前推进，终点石化'],
};
const paths = [
  ['流光', '#8becff', ['dash', 'bladeArc', 'guard', 'tempest', 'comet']],
  ['赤焰', '#ff9678', ['cast', 'mend', 'berserk', 'rupture', 'leech']],
  ['幽冥', '#d99aff', ['pull', 'glaze', 'grave', 'haunt', 'shade']],
  ['震岳', '#ffda7c', ['storm', 'lotus', 'titan', 'fissure', 'wheel']],
];
const repertoire = paths.flatMap((path) => path[2]);
const combatStates = {
  armor: ['霸体', 'shield', '抵抗硬直、击飞与控制，仍会受伤'],
  air: ['击飞', 'lift', '浮空中无法行动'],
  daze: ['眩晕', 'star', '暂时无法行动'],
  stone: ['石化', 'peak', '无法行动，受到伤害提高 20%'],
  frost: ['冻结', 'snow', '暂时冻结在原地'],
  fury: ['狂战', 'fire', '所有伤害提高 25%'],
  resolve: ['定心', 'lotus', '短暂免疫连续控制'],
};
const disabled = (a) => a.air > 0 || a.stone > 0 || a.daze > 0 || a.frost > 0;
const protectedBody = (a) => a.armor > 0 || a.type === 'boss';
function inflict(a, id, seconds) {
  if (!id || a.hp <= 0) return false;
  const positive = id === 'armor' || id === 'fury';
  if (!positive && (a.armor > 0 || a.resolve > 0 || disabled(a) || (a === G.p && hasMark('clean'))))
    return false;
  if (!positive && a.type === 'boss') {
    a.mark = max(a.mark || 0, 3);
    return false;
  }
  if (!positive) {
    if (a === G.p) {
      a.atk = a.chain = a.vx = 0;
      if (id === 'air') a.vy = -254;
      a.resolve = seconds + 1.25;
      G.artQueue = {};
    } else {
      a.push = a.stun = a.pullTime = 0;
      a.airBase = a.type === 'bat' || beasts[a.type]?.fly ? -29 : 0;
      a.y = a.airBase;
      startEnemyMove(a, 'recover', 0.25);
    }
  }
  a[id] = max(a[id] || 0, seconds);
  if (id === 'air') a.airTime = seconds;
  float(combatStates[id][0], a.x, a.y - (a.h || 32) - 18, positive ? '#ffd36b' : '#c3d4ff');
  return true;
}
function tickStates(a, dt) {
  for (const id in combatStates)
    if (a[id] > 0) {
      a[id] = max(0, a[id] - dt);
      if (id === 'air' && a !== G.p) {
        const f = 1 - a.air / (a.airTime || 0.65);
        a.y = (a.airBase || 0) - 144 * f * (1 - f);
      }
    }
}
function clearStates() {
  for (const id in combatStates) G.p[id] = 0;
  G.echoes = [];
}
const equipped = (k) => k === 'lift' || G.deck.includes(k);
const rankBonus = (k) => max(0, (G.ranks[k] || 1) - 1);
const artCD = (k) => arts[k][2] * (1 - 0.06 * rankBonus(k));
const pendingStudy = () => G.lessons > 0 && repertoire.some((k) => !G.ranks[k]);
function studyArt(k) {
  if (!repertoire.includes(k) || G.ranks[k] || G.lessons < 1) return false;
  G.lessons--;
  G.ranks[k] = 1;
  const slot = G.deck.indexOf(null);
  if (slot >= 0) G.deck[slot] = k;
  discover('art', k);
  return true;
}
function equipArt(k, slot) {
  if (!G.ranks[k] || !repertoire.includes(k) || !Number.isInteger(slot) || slot < 0 || slot >= 4)
    return false;
  const before = G.deck.indexOf(k);
  if (before === slot) G.deck[slot] = null;
  else {
    if (before >= 0) G.deck[before] = G.deck[slot];
    G.deck[slot] = k;
  }
  G.artQueue = {};
  return true;
}
const attributes = {
  strength: ['力量', '攻击 +2.5%'],
  vitality: ['体魄', '体力 +6'],
  agility: ['身法', '移速 +2%', 20],
  haste: ['迅击', '攻速 +2%', 20],
  defense: ['坚韧', '减伤 +1%', 25],
};
function train(k) {
  if (G.points <= 0) return false;
  if (k === 'vitality') {
    G.p.max += 6;
    G.p.hp += 6;
    G.vitality++;
  } else if (Object.hasOwn(attributes, k) && G[k] < (attributes[k][2] ?? Infinity)) G[k]++;
  else if (G.ranks[k] && G.ranks[k] < 5) G.ranks[k]++;
  else return false;
  G.points--;
  return true;
}
function preferredArt() {
  const order = [
    ['tempest', 'guard', 'comet', 'berserk'],
    ['storm', 'wheel', 'glaze', 'cast'],
    ['mend', 'titan', 'lotus', 'leech'],
  ][meta.style || 0];
  return [...order, ...repertoire].find((k) => !G.ranks[k]);
}
// Timed strikes share the simulation clock and survive a save during a combo.
const techniques = {
  // radius, damage per pulse, number, delay, effect, tint, control on final pulse
  tempest: [94, 1.15, 5, 0.11, 'crescent', '#83f7ff', 'air'],
  comet: [168, 5.8, 1, 0, 'edge', '#ffe495', 'daze'],
  berserk: [78, 2, 1, 0, 'blood', '#ff534e'],
  rupture: [122, 2.4, 2, 0.28, 'quake', '#ff713e', 'air'],
  leech: [115, 1.1, 4, 0.21, 'blood', '#ff567d'],
  grave: [131, 3.8, 1, 0, 'quake', '#af96ff', 'stone'],
  haunt: [94, 1.55, 5, 0.32, 'shadow', '#d28bff', 'daze'],
  shade: [132, 1.65, 3, 0.14, 'shadow', '#9a8bff', 'air'],
  lotus: [118, 1.6, 3, 0.26, 'echo', '#ffed9c', 'daze'],
  titan: [85, 3.5, 1, 0, 'quake', '#ffe38a', 'stone'],
  fissure: [152, 2, 3, 0.17, 'quake', '#ffba41', 'daze'],
  wheel: [95, 1.35, 5, 0.16, 'vortex', '#92eeff', 'stone'],
};
function tickTechniques(dt) {
  for (const q of G.echoes) {
    if (G.end || (q.wait -= dt) > 0) continue;
    const [r, power, n, delay, shape, col, state] = techniques[q.k];
    const p = G.p;
    const x =
      q.k === 'fissure'
        ? q.x + q.dir * (34 + q.i * 52)
        : q.k === 'wheel'
          ? q.x + q.dir * q.i * 27
          : q.k === 'haunt'
            ? q.x
            : p.x;
    const radius = q.k === 'fissure' ? 48 : r;
    fx('form', x, -17, 0.34, col, { k: shape, r: radius, n: q.i, art: q.k });
    if (q.k === 'shade') fx('ghost', x + (q.i % 2 ? 40 : -40), 0, 0.23, col, { dir: q.i % 2 ? -1 : 1 });
    if (q.k === 'comet') fx('bolt', x + q.dir * 80, -12, 0.34, col);
    if (!q.i || q.i === n - 1) Sound.fx('slash3');
    let drained = false;
    for (const e of G.enemies) {
      if (e.hp <= 0 || abs(e.x - x) > radius || (q.k === 'comet' && (e.x - x) * q.dir < -16)) continue;
      hit(e, power * (q.k === 'rupture' && p.hp < p.max * 0.5 ? 1.6 : 1), sign(e.x - x) || q.dir);
      if (q.k === 'leech' && !drained) {
        heal(ceil(p.max * 0.035));
        drained = true;
      }
      if (state && (q.i === n - 1 || q.k === 'fissure'))
        inflict(e, state, state === 'air' ? 0.65 : state === 'stone' ? 1.65 : 1.15);
    }
    q.i++;
    q.wait = delay;
  }
  G.echoes = G.echoes.filter((q) => q.i < techniques[q.k][2]);
}

// Each school contains eight purchasable marks. Paid marks share the normal cap.
const stalls = [
  ['锋刃', { blade: 18, tempo: 18, keen: 16, reach: 10, third: 13, combo: 14, finish: 14, surge: 12 }],
  ['守心', { iron: 16, spring: 12, clean: 15, grace: 12, thorns: 12, gale: 10, cure: 10, drain: 8 }],
  ['灵术', { pulse: 12, flow: 12, focus: 18, flame: 14, spark: 14, frost: 10, soul: 12, bloom: 12 }],
  ['行旅', { stride: 8, mist: 10, magnet: 6, harvest: 20, study: 12, echo: 6, wall: 8, counter: 12 }],
];
const prices = Object.assign({}, ...stalls.map(([, goods]) => goods));
const contractCost = 10;
const stallLimit = () => G.contract > 0 ? 4 : 2;
const stallCount = (i) => G.paid.filter((id) => Object.hasOwn(stalls[i][1], id)).length;
function signContract() {
  if (G.contract > 0 || meta.bank < contractCost) return false;
  meta.bank -= contractCost;
  G.contract = blessingTime;
  G.renew = true;
  return true;
}
function fillOrders() {
  for (const k of G.orders) buyMark(k);
  G.orderDelay = 1;
}
function toggleOrder(k) {
  if (!Object.hasOwn(prices, k)) return;
  const i = G.orders.indexOf(k);
  if (i < 0) {
    G.orders.push(k);
    fillOrders();
  } else G.orders.splice(i, 1);
}
function buyMark(k) {
  if (!Object.hasOwn(prices, k) || hasMark(k) || meta.bank < prices[k]) return false;
  const group = stalls.findIndex(([, goods]) => Object.hasOwn(goods, k));
  if (stallCount(group) >= stallLimit()) return false;
  grantMark(k, false, true);
  G.paid.push(k);
  meta.bank -= prices[k];
  return true;
}
// Trigger, cooldown, geometry, damage per pulse, number of pulses.
const forms = {
  crescent: ['绯月十字', 'sword', '第三段普攻命中', '交叉斩击两次', 6, '#ff577d', 65, 0.84, 2],
  shadow: ['夜行三影', 'moon', '普攻暴击', '残影追斩三次', 10, '#c691ff', 52, 0.58, 3],
  vortex: ['归墟引', 'wind', '附近有两名敌人', '聚拢小怪并绞击三次', 13, '#68eaff', 142, 0.7, 3],
  quake: ['坠星裂地', 'peak', '二段跳落地', '震荡地面并击晕小怪', 7, '#ffb44c', 106, 2.1, 1],
  echo: ['回雪拔刃', 'feather', '瞬闪成功', '环斩并清除附近飞弹', 5, '#b3fffd', 153, 2.5, 1],
  blood: ['赤魄燃心', 'fang', '受伤后体力低于三成', '吸取体力，每轮回复 4 点', 38, '#ff4860', 190, 1.3, 3],
  fox: ['千灯剑雨', 'fire', '释放狐火', '五轮落剑追击敌群', 18, '#ffbb64', 225, 0.52, 5],
  edge: ['万象一线', 'star', '累计命中 20 次普攻', '贯穿斩，残血目标伤害翻倍', 0, '#fff2a1', 240, 3, 1],
};
function invoke(k, x = G.p.x) {
  const d = forms[k];
  if (
    G.end ||
    G.fallen ||
    G.p.hp <= 0 ||
    G.formCD[k] > 0 ||
    !G.enemies.some((e) => e.hp > 0 && abs(e.x - x) <= d[6])
  )
    return;
  G.formCD[k] = d[4];
  G.formCounts[k] = (G.formCounts[k] || 0) + 1;
  G.pulses.push({ k, x, n: 0, wait: 0.04 });
  discover('form', k);
  G.feed.unshift({ k, life: 2.25 });
  G.feed.length = min(G.feed.length, 4);
}
function tickForms(dt) {
  for (const k in G.formCD) G.formCD[k] = max(0, G.formCD[k] - dt);
  const p = G.p;
  if (!G.formCD.vortex && G.enemies.filter((e) => e.hp > 0 && abs(e.x - p.x) <= 142).length >= 2)
    invoke('vortex');
  for (const q of G.pulses) {
    if (G.end || (q.wait -= dt) > 0) continue;
    const { k, x, n } = q,
      [, , , , , color, r, power] = forms[k];
    const foes = G.enemies.filter((e) => e.hp > 0 && abs(e.x - x) <= r);
    if (!n) {
      Sound.fx(k === 'quake' || k === 'edge' ? 'crit' : 'slash3');
      tremor(k === 'edge' ? 5 : 2);
    }
    if (k === 'echo') G.bullets = G.bullets.filter((b) => b.kind !== 'dark' || abs(b.x - x) > r);
    if (k === 'blood' && foes.length) heal(4);
    if (k !== 'fox') fx('form', x, -17, 0.32, color, { k, r, n });
    for (const e of foes) {
      const dir = sign(e.x - p.x) || p.dir;
      if (k === 'fox') fx('form', e.x, e.y - 15, 0.27, color, { k, r, n });
      if (k === 'shadow') fx('ghost', e.x + (n % 2 ? 34 : -34), e.y, 0.24, color, { dir: n % 2 ? -1 : 1 });
      hit(e, power * (k === 'edge' && e.hp < e.max * 0.3 ? 2 : 1), dir);
      if (!protectedBody(e) && e.hp > 0) {
        if (k === 'vortex') {
          e.x += (x - e.x) * 0.42;
          e.push = 0;
          e.stun = 0.2;
        }
        if (k === 'quake') inflict(e, 'daze', 0.85);
      }
    }
    q.n++;
    q.wait = 0.15;
  }
  G.pulses = G.pulses.filter((q) => q.n < forms[q.k][8]);
}
function useArt(key) {
  const p = G.p;
  if (
    !arts[key] ||
    !equipped(key) ||
    disabled(p) ||
    key === 'dash' ||
    key === 'cast' ||
    G.cool[key] > 0 ||
    G.end ||
    G.fallen
  )
    return false;
  const targets = G.enemies.filter((e) => e.hp > 0 && abs(e.x - p.x) < W * 0.65);
  if (techniques[key]) {
    if (key === 'berserk') {
      inflict(p, 'armor', 3);
      inflict(p, 'fury', 7);
    }
    if (key === 'titan') inflict(p, 'armor', 5);
    if (key === 'lotus') purify(true);
    if (key === 'shade') p.immune = max(p.immune, 0.53);
    G.echoes.push({ k: key, x: p.x, dir: p.dir, i: 0, wait: 0 });
  } else if (key === 'bladeArc') {
    G.bullets.push({
      kind: 'wave',
      depth: p.depth,
      x: p.x,
      y: p.y - 20,
      vx: 355 * p.dir,
      vy: 0,
      life: 1.04,
      dmg: 2.6,
      ids: [],
    });
    fx('slash', p.x, p.y - 18, 0.21, '#b3fff8', { dir: p.dir, r: 57, combo: 2 });
    Sound.fx('slash2');
  } else if (key === 'lift') {
    const dir = sign(input.x) || p.dir;
    p.dir = dir;
    p.lift = 0.26;
    inflict(p, 'armor', 0.31);
    fx('lift', p.x, p.y - 14, 0.27, '#ffb44d', { dir });
    Sound.fx('slash3');
    for (const e of targets) {
      const dx = (e.x - p.x) * dir;
      if (dx < -14 || dx > 64 || abs(e.y - p.y) > 65 || !withinLane(e, 16)) continue;
      hit(e, 1.8, dir);
      inflict(e, 'air', 0.65);
    }
  } else if (key === 'pull' || key === 'glaze') {
    const ice = key === 'glaze',
      r = ice ? 104 : 157;
    const near = targets.filter((e) => abs(e.x - p.x) <= r);
    if (!near.length) {
      hint('范围内没有敌人', 0.8);
      return false;
    }
    if (ice) fx('ring', p.x, -12, 0.42, '#94faff', { r });
    else fx('form', p.x, -12, 0.4, '#da9aff', { k: 'vortex', n: 0, r });
    Sound.fx(ice ? 'gem' : 'cast');
    for (const e of near) {
      const side = sign(e.x - p.x) || p.dir;
      hit(e, ice ? 2.2 : 1.4, side);
      if (e.type === 'boss') {
        if (ice) inflict(e, 'frost', 1.8);
      } else if (e.hp > 0) {
        if (ice) {
          inflict(e, 'frost', 1.8);
        } else {
          if (protectedBody(e)) continue;
          e.pullTo = p.x + side * 28;
          e.pullTime = 0.28;
          e.stun = 0;
          e.push = 0;
          if (!e.air) e.y = e.type === 'bat' || beasts[e.type]?.fly ? -29 : 0;
          startEnemyMove(e, 'recover', 0.46);
        }
      }
    }
  } else if (key === 'storm') {
    if (!targets.length) return false;
    for (const e of targets) {
      fx('bolt', e.x, e.y - 16, 0.46, '#b49aff');
      hit(e, 3.8 * (1 + 0.5 * hasMark('spark') - 0.2 * hasMark('static')), sign(e.x - p.x));
      inflict(e, 'daze', 0.95);
      e.mark = 5 + 3 * hasMark('frost');
    }
    tremor(4);
    Sound.fx('cast');
  } else if (key === 'guard') {
    inflict(p, 'armor', 2);
    G.guard = 2 + hasMark('wall');
    fx('ring', p.x, p.y - 20, 0.32, '#8bdfff', { r: 34 });
    Sound.fx('gem');
  } else {
    if (p.hp === p.max && !afflicted()) return false;
    purify(true);
    heal(ceil(p.max * (0.32 + 0.15 * hasMark('bloom'))));
    G.bullets = G.bullets.filter((q) => q.kind !== 'dark' || hypot(q.x - p.x, q.y - p.y + 18) > 90);
    fx('ring', p.x, p.y - 18, 0.38, '#74ffae', { r: 90 });
    Sound.fx('heal');
  }
  if (key !== 'lift') float(arts[key][0], p.x, p.y - 48, paths.find((path) => path[2].includes(key))[1], 9);
  G.cool[key] = artCD(key);
  recordCast(key);
  return true;
}
// Estimate sustained damage once on entry. New purchases, timed bursts and
// skillful play can shorten the fight; health never follows damage in combat.
const bossScale = () => min(5, G.stage + 1) / 5;
function bossHealth(scale = bossScale()) {
  const swings = baseSpeed() * (1.25 + skill('wave') * 0.3 + skill('thunder') * (bonded(0) ? 0.41 : 0.24));
  const spells = 0.79 + min(0.48, skill('aura') * 0.14) + (skill('ice') ? 0.49 + skill('ice') * 0.25 : 0);
  const deckPower = G.deck.reduce((total, id) => {
    if (!id) return total;
    const tech = techniques[id];
    return (
      total +
      (tech
        ? (tech[1] * tech[2]) / artCD(id)
        : { storm: 0.35, cast: 0.65, bladeArc: 0.41, glaze: 0.17, pull: 0.1 }[id] || 0)
    );
  }, 0);
  const potential = damageBase() * (1 + baseCrit()) * (swings + spells + deckPower);
  return round(((potential * 0.82 + 16 + min(G.stage, 12) * 3) * 365) / 100) * 100 * scale;
}
const lordTraits = [
  ['玄甲', 'shield', '受到伤害降低 8%'],
  ['霜风', 'snow', '飞弹速度提高 15%'],
  ['炎心', 'fire', '攻击伤害提高 10%'],
  ['召雷', 'bolt', '周期性召唤三道雷击'],
  ['狂怒', 'fang', '缩短蓄力、收招和召雷间隔'],
  ['易伤', 'sword', '受到伤害提高 30%'],
];
const lordPower = (e) => (e.type === 'boss' && region() === 2 ? round(e.power * 1.1) : e.power);
const fates = {
  immortal: { name: '不死之躯', glyph: 'lotus', color: '#79f4d0', life: true, text: '倒下后原地复活<br>恢复全部体力' },
  banner: { name: '人皇幡', glyph: 'banner', color: '#ff9386', power: true, text: '每击败一名敌人<br>本局伤害 +1' },
  genius: { name: '天才少年', glyph: 'feather', color: '#96caff', pilot: true, text: '自动走位与战斗<br>自动选择技能' },
  all: { name: '我全要', glyph: 'crown', color: '#ffdb75', life: true, power: true, pilot: true, text: '每击杀伤害 +1<br>自动战斗与选技' },
};
// Existing journeys keep their original revival and pilot permissions.
const legacyFate = { name: '旧日旅程', life: true, pilot: true };
const fate = (run = G) => fates[run.fate] || legacyFate;
const bannerBonus = () => fate().power ? G.kills : 0;
function prepareBattle() {
  if (G.segment == null && !G.arena) G.segment = 0;
  // Older saves can have surviving enemies beyond the backtracking limit.
  for (const e of G.enemies) {
    if (G.arena || e.exit != null) continue;
    e.exit = min(arenaGate() - 95, max(G.far, e.x + 72));
    e.x = clamp(e.x, e.exit - 235, e.exit - 8);
  }
  if (!fate().pilot) G.auto = false;
  G.ranks ??= { lift: 1 };
  G.deck ??= [null, null, null, null];
  G.lessons ??= min(20, G.bosses || 0);
  G.points ??= max(0, G.level - 1) + max(0, (G.bosses || 0) - 20);
  for (const k in attributes) G[k] ??= 0;
  G.echoes ??= [];
  G.awake ??= freshAwake();
  G.feed ??= [];
  G.marks ??= {};
  G.cool ??= {};
  G.guard ??= 0;
  G.paid ??= [];
  G.contract ??= 0;
  G.renew ??= false;
  G.orders ??= [];
  G.orderDelay ??= 0;
  G.formCD ??= {};
  G.pulses ??= [];
  G.formCounts ??= {};
  G.artQueue = {};
  const e = boss();
  // Scale a saved encounter once, retaining its damage and phase rewards.
  if (e && e.scale == null) {
    e.scale = bossScale();
    e.power = max(1, round(e.power * e.scale));
    if (e.phase) {
      const ratio = e.hp / e.max;
      e.max = round(e.max * e.scale);
      e.hp = max(1, round(e.max * ratio));
    }
  }
  if (e && !e.phase) {
    const ratio = e.hp / e.max;
    e.max = bossHealth();
    e.hp = max(1, round(e.max * ratio));
    e.phase = ratio > 0.7 ? 1 : ratio > 0.35 ? 2 : 3;
  }
}
function battleTick(dt) {
  const p = G.p;
  G.guard = max(0, G.guard - dt);
  for (const key in arts) {
    G.cool[key] = max(0, (G.cool[key] || 0) - dt * (1 + 0.3 * hasMark('focus') - 0.25 * hasMark('lock')));
    if (G.artQueue[key]) {
      useArt(key);
      delete G.artQueue[key];
    }
  }
  const e = boss();
  if (!e) return;
  if (e.phase < 3 && e.hp / e.max <= (e.phase === 1 ? 0.7 : 0.35)) {
    e.phase++;
    rewardMark();
    e.seq = 0;
    G.bullets = G.bullets.filter((q) => q.kind !== 'dark');
    startEnemyMove(e, 'recover', 2.4);
    G.coins += 20;
    meta.bank += 20;
    hint((e.phase === 2 ? '二阶段 · 召雷' : '三阶段 · 狂怒') + '　+20 金币 · 可购买增益', 3);
    Sound.fx('chest');
    burst(e.x, -32, '#ffb928', 20);
  }
  if (e.phase >= 2) {
    e.pulse = (e.pulse ?? 9) - dt;
    if (e.pulse <= 0) {
      e.pulse = e.phase === 3 ? 7 : 11;
      e.warn = 1.35;
      e.target = p.x;
      Sound.fx('warning');
    }
    if (e.warn > 0) {
      e.warn -= dt;
      if (e.warn <= 0) {
        for (const dx of [-83, 0, 83]) {
          const x = e.target + dx;
          fx('bolt', x, 0, 0.32, '#ff465b');
          if (abs(p.x - x) < 18) hurt(lordPower(e), sign(p.x - e.x));
        }
      }
    }
  }
}

function newRun(binding = 'immortal') {
  const hp = 100 + merit(3);
  G = {
    ranks: { lift: 1 },
    deck: [null, null, null, null],
    lessons: 0,
    points: 0,
    strength: 0,
    vitality: 0,
    agility: 0,
    haste: 0,
    defense: 0,
    echoes: [],
    awake: freshAwake(),
    feed: [],
    marks: {},
    fate: binding,
    auto: !!fates[binding].pilot,
    cool: {},
    guard: 0,
    artQueue: {},
    paid: [],
    contract: 0,
    renew: false,
    orders: [],
    orderDelay: 0,
    formCD: {},
    pulses: [],
    formCounts: {},
    rerolls: 0,
    p: {
      x: 100,
      y: 0,
      depth: 0,
      vx: 0,
      vy: 0,
      dir: 1,
      hp,
      max: hp,
      energy: 25,
      jumps: 0,
      dash: 0,
      cd: 0,
      atk: 0,
      combo: 0,
      chain: 0,
      cast: 0,
      hurt: 0,
      immune: 0,
      ice: 0,
    },
    far: 100,
    cam: 100 - W * 0.282,
    age: 0,
    stage: 0,
    level: 1,
    xp: 0,
    kills: 0,
    coins: 0,
    bosses: 0,
    medalHp: merit(3),
    skills: {},
    boons: 0,
    streak: 0,
    longest: 0,
    streakTime: 0,
    hits: 0,
    enemies: [],
    bullets: [],
    items: [],
    serial: 0,
    arena: false,
    end: 0,
    hint: '',
    hintTime: 0,
    guide: 0,
    boost: 0,
    ward: 0,
    fallen: 0,
  };
  fillStage();
  meta.runs++;
  grantMark(choice(['focus', 'spark', 'wall', 'bloom', 'frost', 'counter']), false);
  grantMark(choice(['magnet', 'study', 'harvest', 'drain']), false);
}
function spawn(type, x, exit = x + 72) {
  const [hp, power, speed, h] = ENEMIES[type],
    lv = G.stage;
  const maxHP = round(hp * (1 + lv * 0.43 + lv * lv * 0.06));
  const e = {
    id: ++G.serial,
    exit,
    type,
    x,
    depth: 0,
    y: type === 'bat' ? -42 : beasts[type]?.fly ? -29 : 0,
    h: type === 'boss' ? [65, 74, 82][region()] : h,
    dir: -1,
    hp: maxHP,
    max: maxHP,
    power: round(power * (1 + lv * (type === 'boss' ? 0.075 : 0.16))),
    speed: speed * min(1.42, 1 + lv * 0.043),
    state: 'wait',
    t: 0,
    cd: 0.35,
    stun: 0,
    flash: 0,
    push: 0,
    seq: 0,
  };
  G.enemies.push(e);
  return e;
}
function item(type, x, y = -14, vx = 0, vy = 0) {
  G.items.push({ type, x, y, vx, vy, seed: random() * 6.28, drop: !!vy });
}
function fillStage() {
  G.origin = G.stage * L;
  G.seals = 0;
  G.revive = false;
  G.traps = [];
  G.hunted = {};
  populateStretch(0);
}
function populateStretch(index) {
  G.segment = index;
  const start = roadStart() + index * stretch;
  const patterns = [
    [
      ['slime'],
      ['slime', 'slime'],
      ['cap', 'slime'],
      ['boar'],
      ['bat', 'drum'],
      ['oni', 'cap'],
      ['boar', 'drum', 'mage'],
    ],
    [
      ['oni', 'moth'],
      ['stag', 'slime'],
      ['shell', 'bat'],
      ['mage', 'moth'],
      ['shell', 'stag'],
      ['moth', 'oni', 'bat'],
      ['shell', 'mage'],
    ],
    [
      ['raven', 'oni'],
      ['scorpion', 'slime', 'slime'],
      ['wheel', 'bat'],
      ['oni', 'scorpion'],
      ['slime', 'wheel', 'raven'],
      ['raven', 'mage', 'oni'],
      ['scorpion', 'wheel'],
    ],
  ];
  const waves = [...patterns[region()]];
  if (G.stage || index)
    for (let n = waves.length - 1; n > 0; n--) {
      const j = floor(random() * (n + 1));
      [waves[j], waves[n]] = [waves[n], waves[j]];
    }
  for (let i = 0; i < 7; i++) {
    const x = start + 325 + 252 * i + round(random() * 32);
    const exit = x + 48 * (waves[i].length - 1) + 72;
    waves[i].forEach((type, j) => spawn(type, x + 48 * j, exit));
    if (G.stage > 2 && i % 2 === 0) spawn(choice(['slime', 'bat', 'oni']), x + 182);
    if (i === 2 || i === 5) item('chest', x + 157, -10);
    else if (i !== 4) {
      const high = i > 0 && random() < 0.63;
      for (let j = 0; j < 5; j++) item('coin', x - 158 + j * 24, high ? -32 - 49 * sin((j * PI) / 4) : -17);
      if (high) item(choice(['heart', 'blue', 'fury']), x - 110, -105);
    }
  }
  for (const anchor of [716, 1220, 1974]) {
    const x = start + anchor + round(random() * 18);
    G.traps.push(x);
    if (!index) item('seal', x, -106);
    else item(choice(['coin', 'heart', 'blue', 'fury']), x, -106);
    for (const dir of [-1, 1]) {
      item('coin', x + dir * 27, -79);
      item('coin', x + dir * 54, -47);
    }
  }
  item('heart', start + 2112, -18);
}
function hint(text, time = 2) {
  G.hint = text;
  G.hintTime = time;
}
function fx(type, x, y, life, color, attrs = {}) {
  if (type === 'slash' || type === 'lift' || type === 'ghost') y += G.p.depth || 0;
  effects.push({ type, x, y, life, total: life, color, ...attrs });
}
function float(text, x, y, color = '#fff0ad', size = 10) {
  fx('text', x, y, 0.74, color, { text, size, vx: random() * 16 - 8, vy: -32 });
}
function burst(x, y, color, n = 8, speed = 110) {
  for (let i = 0; i < n; i++) {
    let a = random() * 6.28,
      v = random() * speed;
    fx('spark', x, y, 0.16 + random() * 0.35, random() < 0.22 ? '#fffbd9' : color, {
      vx: v * cos(a),
      vy: v * sin(a) - 24,
      g: 170,
      r: 1 + floor(random() * 2),
    });
  }
}
function dust(x, y) {
  for (let i = 0; i < 6; i++)
    fx('dust', x, y, 0.22 + random() * 0.15, '#ffdea4', {
      vx: random() * 70 - 35,
      vy: -random() * 27,
      r: random() * 3 + 1,
    });
}
function tremor(n) {
  shake = max(shake, n);
}
function addEnergy(n) {
  const p = player(),
    old = p.energy;
  p.energy = min(100, old + n);
  if (p.energy === 100 && old < 100) {
    Sound.fx('gem');
    float(equipped('cast') ? '绝技就绪' : '灵力护体', p.x, p.y - 52, '#82ffff', 9);
  }
}
function heal(n) {
  const p = player(),
    amt = min(p.max - p.hp, round(n * (1 + 0.3 * hasMark('cure') - 0.25 * hasMark('wound'))));
  if (amt > 0) {
    p.hp += amt;
    float('+' + amt, p.x, p.y - 41, '#77ffb6');
    burst(p.x, p.y - 20, '#45ffc0');
  }
}
function collect(q) {
  const p = player(),
    { x, y, type } = q;
  q.dead = true;
  if (type === 'coin') {
    G.coins += 1 + hasMark('harvest');
    meta.bank += 1 + hasMark('harvest');
    Sound.fx('coin');
    burst(x, y, '#ffce3c', 4, 64);
    return;
  }
  burst(x, y, '#ffb643', 15);
  if (type === 'seal') {
    G.seals++;
    rewardMark();
    G.coins += 10;
    meta.bank += 10;
    addEnergy(25);
    Sound.fx('learn');
    if (G.seals === 3) {
      if (!fate().life) {
        G.p.hp = G.p.max;
        addEnergy(100);
        hint('三符归一 · 体力与灵力已满');
      } else {
        G.revive = true;
        hint('三符归一 · 下次瞬间复生并回满灵力');
      }
    } else hint('御符 ' + G.seals + ' / 3　·　灵力 +25　金币 +10', 1.65);
    fx('ring', x, y, 0.45, '#ffe365', { r: 44 });
  } else if (type === 'chest') {
    Sound.fx('chest');
    G.xp += 2;
    rewardMark();
    for (let i = 0; i < 8; i++) item('coin', x, y, random() * 124 - 62, -100 - random() * 123);
    item(choice(['heart', 'fury', 'blue', 'ward']), x, y, 40, -236);
    float('经验 +2', x, y - 32, '#d7adff');
  } else if (type === 'heart') {
    if (p.hp === p.max) {
      addEnergy(18);
      float('灵力 +18', x, y - 25, '#76efff');
    } else heal(25);
    Sound.fx('heal');
  } else if (type === 'blue') {
    addEnergy(40);
    Sound.fx('gem');
    float('灵力 +40', x, y - 21, '#88ffff');
  } else if (type === 'fury') {
    G.boost = 8;
    Sound.fx('learn');
    float('赤焰 · 伤害提升', x, y - 22, '#ffae60');
  } else {
    G.ward = 1;
    Sound.fx('gem');
    float('护盾', x, y - 22, '#9bfbfa');
  }
}
function lootStep(dt) {
  const p = player();
  for (const q of G.items) {
    if (q.dead || abs(q.x - p.x) > 350) continue;
    const dx = p.x - q.x,
      dy = p.y - 18 - q.y,
      d = hypot(dx, dy);
    if (q.drop) {
      q.vy += 640 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.y >= -11) {
        q.y = -11;
        q.drop = false;
      }
      if (q.vy < -40) continue;
    }
    const r =
      q.type === 'coin'
        ? 43 + 95 * hasMark('magnet') + skill('reach') * 15
        : q.type === 'chest'
          ? 21
          : q.type === 'seal'
            ? 26
            : 32;
    if (d <= 21) {
      collect(q);
      continue;
    }
    if (d < r || q.magnet) {
      q.magnet = true;
      q.drop = false;
      q.x += dx * dt * 14;
      q.y += dy * dt * 14;
    }
  }
  G.items = G.items.filter((q) => !q.dead && q.x > G.far - 550);
}

function hit(e, mult = 1, dir = 1, melee = false) {
  if (e.hp <= 0) return;
  const p = player(),
    crit = random() < critChance();
  const armored = e.type === 'shell' && e.state !== 'recover' && (p.x - e.x) * e.dir > 0;
  const amt = max(
    1,
    round(
      strikeDamage() *
        (e.type === 'boss' && region() === 0 ? 0.92 : 1) *
        (armored ? 0.48 : 1) *
        (e.stone > 0 ? 1.2 : 1) *
        (e.barrier > 0 ? 0.6 : 1) *
        (e.hp < e.max * 0.3 ? 1 + 0.25 * hasMark('finish') : 1) *
        (e.mark > 0 ? 1.3 : 1) *
        mult *
        (crit ? 2 : 1),
    ),
  ) + bannerBonus();
  e.hp -= amt;
  // Phase transitions grant separate rewards at 70% and 35%.
  if (e.type === 'boss' && e.hp > 0) {
    const band = ceil((e.hp * 10) / e.max);
    if (band !== 7 && band < ceil(((e.hp + amt) * 10) / e.max)) rewardMark();
  }
  e.flash = 0.11;
  const heavy = e.type === 'boss',
    big = ['oni', 'boar', 'shell'].includes(e.type);
  if (!heavy && !protectedBody(e) && e.state !== 'attack') {
    e.push = dir * (big ? 36 : 78);
    e.stun = big ? 0.055 : 0.13;
  }
  const x = e.x,
    y = e.y - e.h * 0.55;
  burst(x, y, crit ? '#ff8b18' : '#ffe681', crit ? 12 : 6);
  fx('impact', x, y, 0.14, crit ? '#ff9825' : '#ffd555');
  if (!G.cut)
    float(
      amt + (crit ? '!' : ''),
      x + random() * 13 - 6,
      e.y - e.h - 7,
      crit ? '#ffd228' : '#fffce1',
      crit ? 14 : 10,
    );
  if (melee) {
    freeze = max(freeze, crit ? 0.065 : 0.038);
    tremor(crit ? 3 : 1.55);
    Sound.fx(crit ? 'crit' : 'hit');
    addEnergy(7 + 3 * hasMark('flow') - 2 * hasMark('dull'));
    G.hits++;
    G.awake.hits++;
    if (p.combo === 3) invoke('crescent', e.x);
    if (crit) invoke('shadow', e.x);
    if (G.hits % 20 === 0) invoke('edge');
  }
  meta.hits = (meta.hits || 0) + 1;
  G.streak++;
  G.streakTime = 2.15 + 2 * hasMark('echo') - hasMark('breakChain');
  G.longest = max(G.longest, G.streak);
  if (e.hp <= 0) {
    G.kills++;
    meta.kills = (meta.kills || 0) + 1;
    discover('foe', heavy ? 'boss' + region() : e.type);
    G.xp += heavy ? 0 : (big ? 3 : 2) + hasMark('study');
    heal(skill('drain') * 2 + 5 * hasMark('drain'));
    addEnergy(6);
    burst(x, y, '#cc60ff', heavy ? 56 : 17, heavy ? 200 : 107);
    fx('ring', x, y, 0.28, '#ffdfa7', { r: heavy ? 93 : 28 });
    if (!heavy) {
      if ((G.kills - G.bosses) % 3 === 0) rewardMark();
      const beast = beasts[e.type];
      if (beast && !G.hunted?.[e.type]) {
        (G.hunted ??= {})[e.type] = true;
        if (hasMark(beast.gift)) rewardMark();
        else grantMark(beast.gift);
      }
      Sound.fx('kill');
      for (let i = 0; i < (big ? 5 : 3); i++) item('coin', x, y, random() * 77 - 38, -90 - random() * 64);
      if (random() < 0.15) item(choice(['heart', 'blue', 'ward', 'fury']), x, y, 0, -184);
    } else {
      G.bosses++;
      meta.bosses = (meta.bosses || 0) + 1;
      if (G.bosses <= 20) G.lessons++;
      else G.points++;
      G.end = 1.35;
      G.bullets = [];
      G.coins += 40;
      meta.bank += 40;
      Sound.fx('bosskill');
      freeze = 0.13;
      flash = 0.4;
      tremor(7);
      float('+40 金币', x, y - 16, '#ffe466', 14);
    }
  }
  if (melee && skill('thunder') && G.hits % (bonded(0) ? 3 : 5) === 0) {
    fx('bolt', x, y, 0.37, '#a995ff');
    tremor(3);
    G.enemies.forEach((v) => {
      if (abs(v.x - x) < 110) hit(v, 1.4 * skill('thunder'), p.dir);
    });
  }
}
function hurt(dmg, dir, hex, control) {
  const p = player();
  if ((G.guard > 0 || (p.lift > 0.03 && !p.immune)) && !G.end && p.hp > 0) {
    const rising = !G.guard;
    G.guard = 0;
    G.awake.blocks++;
    p.immune = max(p.immune, 0.65);
    addEnergy(20);
    Sound.fx('parry');
    float(rising ? '上挑招架' : '镜返', p.x, p.y - 49, '#8cfaff');
    fx('ring', p.x, p.y - 17, 0.32, '#66f8ff', { r: 118 });
    for (const e of G.enemies)
      if (abs(e.x - p.x) < 175) hit(e, (rising ? 1 : 3) * (1 + 0.6 * hasMark('counter')), sign(e.x - p.x));
    return;
  }
  if (p.dash > 0) {
    if (!p.perfect) {
      p.perfect = true;
      inflict(p, 'armor', 1);
      G.awake.blocks++;
      invoke('echo');
      purify();
      p.cd *= 0.4;
      addEnergy(20);
      Sound.fx('parry');
      float('瞬闪', p.x, p.y - 46, '#77ffff', 12);
      fx('ring', p.x, p.y - 17, 0.3, '#66f8ff', { r: 55 });
      freeze = 0.075;
    }
    return;
  }
  if (p.immune > 0 || p.hp <= 0 || G.end) return;
  if (G.ward || (!equipped('cast') && p.energy >= 100)) {
    if (G.ward) G.ward = 0;
    else {
      p.energy = 0;
      float('灵力护体', p.x, p.y - 48, '#94faff');
    }
    p.immune = 0.75;
    Sound.fx('parry');
    fx('ring', p.x, p.y - 17, 0.25, '#75eaff', { r: 42 });
    return;
  }
  const amt = max(1, round(dmg * (1 - reduction()) * (p.stone > 0 ? 1.2 : 1)));
  p.hp = max(0, p.hp - amt);
  if (p.hp > 0) {
    if (p.hp < p.max * 0.3) invoke('blood');
    if (hasMark('drainHit')) p.energy = max(0, p.energy - 8);
    if (hasMark('thorns')) for (const e of G.enemies) if (abs(e.x - p.x) < 115) hit(e, 1.5, sign(e.x - p.x));
    G.wounds = (G.wounds || 0) + 1;
    if (hex) grantMark(hex);
    else if (G.wounds % 2 === 0) rewardMark(true);
  }
  if (p.armor > 0) {
    p.immune = 0.75;
  } else {
    p.hurt = 0.18;
    p.immune = 0.82 + 0.4 * hasMark('grace') - 0.15 * hasMark('fragile');
    p.vx = dir * 135;
    p.vy = -101;
    p.atk = 0;
    p.chain = 0;
    inflict(p, control, control === 'air' ? 0.64 : control === 'stone' ? 0.92 : 0.62);
  }
  G.streak = 0;
  freeze = 0.065;
  tremor(4);
  burst(p.x, p.y - 18, '#ff5233', 15);
  float('−' + amt, p.x, p.y - 45, '#ff7755', 13);
  addEnergy(10);
  Sound.fx('hurt');
  if (!p.hp) {
    if (!fate().life) return finish();
    G.fallen = G.revive ? 0.01 : 0.74;
    save();
  }
}
function reviveHere() {
  const p = player(),
    blessed = G.revive;
  G.fallen = 0;
  clearStates();
  G.pulses = [];
  purify(true);
  G.revive = false;
  p.hp = p.max;
  p.vx = p.vy = p.dash = p.cd = p.atk = p.chain = p.combo = p.hurt = p.cast = p.jumps = 0;
  p.immune = 3;
  G.bullets = [];
  // Stagger the attackers, keeping their health and the road seal intact.
  for (const e of G.enemies)
    if (e.type !== 'boss' && abs(e.x - p.x) <= 220) {
      e.y = e.type === 'bat' || beasts[e.type]?.fly ? -32 : 0;
      startEnemyMove(e, 'recover', 1);
    }
  G.traps = G.traps.filter((x) => abs(x - p.x) > 23);
  const king = boss();
  if (king) {
    const gate = arenaGate();
    king.warn = 0;
    king.x = p.x < gate + 40 ? gate + 196 : gate - 115;
    king.y = king.push = 0;
    startEnemyMove(king, 'recover', 2);
  }
  if (blessed) addEnergy(100);
  flash = 0.4;
  Sound.fx('learn');
  hint(blessed ? '御符复生 · 灵力已满 · 无敌 3 秒' : '原地复生 · 无敌 3 秒', 3);
  fx('ring', p.x, p.y - 20, 0.6, '#ffe480', { r: 220 });
  save();
}
// Ground depth stays independent of jump height. Enemies commit to a lane on windup.
const withinLane = (e, radius) => abs((G.p.depth || 0) - (e.depth || 0)) <= radius;
function swing() {
  const p = player(),
    r = reach() + (p.combo === 3 ? 8 : 0);
  fx('slash', p.x, p.y - 18, 0.155, p.combo === 3 ? '#ffc653' : '#88efff', { dir: p.dir, r, combo: p.combo });
  for (const e of G.enemies) {
    const dx = (e.x - p.x) * p.dir,
      dy = e.y - e.h * 0.5 - p.y + 18;
    if (
      withinLane(e, 16) &&
      dx >= -19 &&
      dx <= r + e.h * 0.33 &&
      abs(dy) < 27 + e.h * 0.5 + skill('reach') * 3
    )
      hit(e, p.combo === 3 ? 1.72 * (1 + 0.35 * hasMark('third')) : p.combo === 2 ? 1.15 : 1, p.dir, true);
  }
  if (p.combo === 3 && skill('wave')) {
    G.bullets.push({
      x: p.x,
      y: p.y - 20,
      vx: 320 * p.dir,
      vy: 0,
      kind: 'wave',
      depth: p.depth,
      life: 0.87,
      dmg: skill('wave') * 1.25,
      ids: [],
    });
  }
}
function heroStep(dt, controls) {
  const p = player(),
    x = controls.x;
  for (const k of ['hurt', 'immune', 'chain', 'cd', 'ice']) p[k] = max(0, p[k] - dt);
  const depth = G.auto ? -sign(p.depth || 0) : controls.depth || 0;
  p.lift = max(0, (p.lift || 0) - dt);
  const oldDepth = p.depth || 0;
  p.depth = clamp(oldDepth + depth * 61 * dt, -12, 12);
  if (G.auto && abs(p.depth) < 0.6) p.depth = 0;
  p.sideStep = abs(p.depth - oldDepth) > 0.01;
  if (skill('aura')) addEnergy(skill('aura') * 3 * dt);
  if (skill('ice') && !p.ice) {
    const target = G.enemies
      .filter((e) => abs(p.x - e.x) < 220 && e.hp > 0)
      .sort((a, b) => abs(a.x - p.x) - abs(b.x - p.x))[0];
    if (target) {
      p.ice = 2.1 / (1 + skill('ice') * 0.5);
      G.bullets.push({
        kind: 'ice',
        x: p.x,
        y: p.y - 32,
        vx: p.dir * 100,
        vy: -100,
        target: target.id,
        life: 1.7,
        dmg: 1.22,
      });
    }
  }
  if (!p.dash && !p.cast && !p.hurt) {
    if (controls.cast > 0 && equipped('cast') && p.energy >= 100) {
      p.energy = 20 * hasMark('soul');
      p.cast = 0.58;
      p.atk = 0;
      p.immune = max(p.immune, 0.95);
      p.vx = 0;
      p.vy = 0;
      Sound.fx('cast');
      burst(p.x, p.y - 22, '#66edff', 20);
      controls.cast = 0;
    } else if (controls.dash > 0 && equipped('dash') && !p.cd) {
      if (x) p.dir = sign(x);
      p.perfect = false;
      p.dash = 0.19;
      p.cd = dashCD() * (1 - 0.06 * rankBonus('dash'));
      recordCast('dash');
      p.atk = 0;
      p.vy = 0;
      p.immune = max(p.immune, 0.28);
      p.dashIds = [];
      Sound.fx('dash');
      controls.dash = 0;
      dust(p.x, p.y);
    } else {
      if (controls.jump > 0 && p.jumps < 2) {
        p.vy = p.jumps ? -249 : -304;
        p.jumps++;
        controls.jump = 0;
        Sound.fx('jump');
        if (p.jumps === 2) fx('ring', p.x, p.y, 0.22, '#b3fffb', { r: 22 });
        else dust(p.x, 0);
      }
      if (!p.atk) {
        if (x) p.dir = sign(x);
        if (controls.attack || controls.strike > 0) {
          p.combo = p.chain ? (p.combo % 3) + 1 : 1;
          const near = G.enemies.filter(
            (e) => e.hp > 0 && abs(e.x - p.x) < reach() + 16 && abs(e.y - p.y) < 61,
          );
          if (near.length && !near.some((e) => (e.x - p.x) * p.dir >= 0))
            p.dir = sign(near[0].x - p.x) || p.dir;
          p.atk = p.duration = [0, 0.29, 0.28, 0.43][p.combo] / attackSpeed();
          p.chain = p.duration + 0.36;
          p.struck = false;
          controls.strike = 0;
          Sound.fx('slash' + p.combo);
        }
      }
      let speed = x * moveSpeed() * (p.atk ? 0.88 : 1);
      if (
        p.atk &&
        G.enemies.some(
          (e) =>
            e.hp > 0 &&
            withinLane(e, 11) &&
            abs(e.y - p.y) < 52 &&
            (e.x - p.x) * sign(speed) > 0 &&
            (e.x - p.x) * sign(speed) < 32,
        )
      )
        speed = 0;
      p.vx += (speed - p.vx) * min(1, dt * (x ? 22 : 30));
    }
  }
  if (p.cast) {
    if (p.cast > 0.35 && p.cast - dt <= 0.35) {
      G.bullets = G.bullets.filter((q) => q.kind !== 'dark');
      for (const e of G.enemies)
        if (abs(e.x - p.x) < W * 0.63) {
          inflict(e, 'air', 0.65);
          hit(
            e,
            5.2 * (1 + 0.12 * rankBonus('cast')) * (1 + 0.35 * hasMark('flame') - 0.2 * hasMark('ash')),
            sign(e.x - p.x),
          );
          fx('bolt', e.x, e.y - 16, 0.46, '#78ffff');
        }
      recordCast('cast');
      G.awake.casts++;
      invoke('fox');
      fx('ring', p.x, p.y - 18, 0.46, '#56efff', { r: 230 });
      flash = 0.25;
      tremor(6);
      freeze = 0.07;
    }
    p.cast = max(0, p.cast - dt);
  } else if (p.dash) {
    p.vx = 465 * p.dir;
    if (floor(p.dash * 120) % 3 === 0) fx('ghost', p.x, p.y, 0.2, '#83fbf7', { dir: p.dir });
    if (skill('fire'))
      for (const e of G.enemies) {
        if (abs(e.x - p.x) < 24 && abs(e.y - p.y) < 42 && !p.dashIds.includes(e.id)) {
          p.dashIds.push(e.id);
          hit(e, skill('fire') * 1.45, p.dir);
        }
      }
    p.dash = max(0, p.dash - dt);
    if (!p.dash) p.vx = p.dir * 120;
  } else {
    if (p.atk) {
      p.atk = max(0, p.atk - dt);
      if (!p.struck && p.atk <= p.duration * 0.69) {
        swing();
        p.struck = true;
      }
    }
    p.vy += 814 * dt;
    p.y += p.vy * dt;
    if (p.y >= 0) {
      if (p.vy > 188) {
        dust(p.x, 0);
        Sound.fx('land');
      }
      if (p.jumps === 2) invoke('quake');
      p.y = p.vy = p.jumps = 0;
    }
  }
  const gate = arenaGate();
  const exit = roadGuard()?.exit ?? gate + 196;
  p.x = clamp(p.x + dt * p.vx, G.arena ? gate - 115 : max(roadStart() + 15, G.far - 330), exit);
  if (!G.arena && p.x > G.far) meta.travel = (meta.travel || 0) + min(p.x, gate - 94) - G.far;
  G.far = max(G.far, p.x);
  for (const k of ['jump', 'dash', 'cast', 'strike']) controls[k] = max(0, controls[k] - dt);
}
function shoot(e, angle, speed) {
  G.bullets.push({
    x: e.x,
    y: e.y - e.h * 0.66,
    vx: cos(angle) * speed,
    vy: sin(angle) * speed,
    kind: 'dark',
    depth: e.depth,
    life: 2.55,
    dmg: lordPower(e),
  });
}
function startEnemyMove(e, state, duration) {
  e.state = state;
  e.time = e.t = duration;
}
function enemyStep(e, dt) {
  if (e.hp <= 0) return;
  const p = player(),
    dx = p.x - e.x,
    d = abs(dx),
    king = e.type === 'boss',
    bat = e.type === 'bat';
  const beast = beasts[e.type];
  if (e.barrier > 0) e.barrier -= dt;
  if (!king && d > W * 0.75) return;
  e.mark = max(0, (e.mark || 0) - dt);
  const stats = ENEMIES[e.type],
    rage = king && e.phase === 3;
  e.flash = max(0, e.flash - dt);
  tickStates(e, dt);
  if (disabled(e)) return;
  if (e.pullTime > 0) {
    e.x += (e.pullTo - e.x) * min(1, dt / e.pullTime);
    e.depth = p.depth || 0;
    e.pullTime -= dt;
  }
  e.x += e.push * dt;
  e.push *= 0.86;
  if (e.stun > 0) {
    e.stun -= dt;
    return;
  }
  e.cd -= dt;
  e.t -= dt;
  if (e.state === 'wait' || e.state === 'run') {
    e.dir = sign(dx) || e.dir;
    if (bat) e.y = -38 + sin(G.age * 4 + e.id) * 6;
    if (beast?.fly) e.y = -30 + sin(G.age * 5 + e.id) * 5;
    if (!king && d > (beast ? max(160, stats[4] + 18) : e.type === 'mage' ? 218 : 157)) {
      e.state = 'wait';
      return;
    }
    const lane = e.depth || 0;
    e.depth = lane + clamp((p.depth || 0) - lane, -dt * 36, dt * 36);
    if (e.cd <= 0 && (d < stats[4] || king) && withinLane(e, 5)) {
      const cycle = [
        ['slam', 'rush', 'rain', 'rush'],
        ['rain', 'rush', 'rain', 'slam'],
        ['rush', 'slam', 'rush', 'rain'],
      ];
      e.move = king ? cycle[region()][e.seq++ % 4] : e.type;
      if (e.move === 'slam' && d > 95) e.move = 'rush';
      if (['boar', 'shell', 'rush', 'slam'].includes(e.move)) inflict(e, 'armor', stats[5] + 0.4);
      e.embers = false;
      e.ax = e.x;
      e.ay = e.y;
      e.tx = p.x;
      e.ty = p.y - 12;
      if (king || e.type === 'oni' || e.type === 'scorpion' || e.type === 'boar') Sound.fx('warning');
      startEnemyMove(e, 'windup', stats[5] * (rage ? 0.72 : 1));
    } else if (d > stats[4] * 0.54) {
      e.state = 'run';
      e.x += e.dir * e.speed * dt;
    } else e.state = 'wait';
  } else if (e.state === 'windup') {
    if (e.t <= 0) {
      const dur =
        beast?.duration ??
        { slime: 0.38, bat: 0.37, oni: 0.33, mage: 0.25, slam: 0.34, rush: 0.42, rain: 0.45 }[e.move];
      startEnemyMove(e, 'attack', dur);
      e.ax = e.x;
      e.ay = e.y;
      if (beast) beastCast(e);
      if (e.move === 'mage' || e.move === 'rain') {
        const angle = Math.atan2(e.ty - (e.y - e.h * 0.66), e.tx - e.x);
        const n = king ? (rage ? 3 : 2) : 0;
        for (let i = -n; i <= n; i++) shoot(e, angle + i * 0.245, king ? 146 : 118);
        if (king)
          for (let i = region() === 1 ? -2 : -1; i <= (region() === 1 ? 2 : 1); i++) {
            G.bullets.push({
              x: e.tx + i * 79,
              y: -157,
              vx: 0,
              vy: 168,
              kind: 'dark',
              life: 1.55,
              dmg: lordPower(e),
            });
          }
      }
      if (e.move === 'slam') {
        tremor(5);
        Sound.fx('hit');
        for (const dir of [-1, 1]) shoot({ ...e, h: 14 }, dir === 1 ? 0 : PI, 146);
        fx('ring', e.x, -9, 0.35, '#ff553b', { r: 85 });
        burst(e.x, -8, '#ff4532', 22);
      }
    }
  } else if (e.state === 'attack') {
    const f = clamp(1 - e.t / e.time, 0, 1);
    let r = 21,
      h = e.h * 0.5 + 14;
    if (e.move === 'boar') {
      e.x = e.ax + e.dir * 178 * f;
      r = 24;
      h = 26;
      if (floor(e.t * 120) % 6 === 0) dust(e.x - e.dir * 18, 0);
    } else if (e.move === 'scorpion') {
      r = 19;
      h = 38;
    } else if (e.move === 'shell') {
      r = 78;
      h = 26;
    } else if (e.move === 'slime') {
      e.x = e.ax + e.dir * 68 * f;
      e.y = -sin(PI * f) * 25;
    } else if (bat) {
      e.x = e.ax + e.dir * 116 * f;
      e.y = e.ay + sin(PI * f) * (e.ty - e.ay + 6);
    } else if (e.move === 'oni') {
      e.x = e.ax + e.dir * 46 * sin(f * 1.57);
      r = 39;
    } else if (e.move === 'rush') {
      e.x = clamp(e.ax + e.dir * 210 * f, arenaGate() - 119, arenaGate() + 200);
      r = 35;
      h = 42;
      if (random() < 0.4) burst(e.x, -4, '#ff4924', 2, 45);
      if (region() === 2 && f > 0.3 && !e.embers) {
        e.embers = true;
        for (let i = 0; i < 4; i++)
          G.bullets.push({
            x: e.x + e.dir * i * 48,
            y: -128,
            vx: 0,
            vy: 130,
            kind: 'dark',
            life: 1.55,
            dmg: lordPower(e),
          });
      }
    } else if (e.move === 'slam') {
      r = 85;
      h = 39;
    } else r = 0;
    const ex = e.move === 'scorpion' ? e.tx : e.x + (e.move === 'oni' ? e.dir * 15 : 0);
    if (
      (['slam', 'shell', 'scorpion'].includes(e.move) || withinLane(e, king ? 15 : 10)) &&
      abs(p.x - ex) < r &&
      abs(p.y - 17 - e.y + e.h * 0.5) < h
    )
      hurt(
        lordPower(e),
        sign(p.x - ex) || e.dir,
        beast?.hex,
        { oni: 'daze', boar: 'air', shell: 'stone', scorpion: 'air', slam: 'air', rush: 'daze' }[e.move],
      );
    if (e.t <= 0) {
      if (!bat && !beast?.fly) e.y = 0;
      startEnemyMove(e, 'recover', king ? (rage ? 0.32 : 0.57) : 0.58);
    }
  } else if (e.t <= 0) {
    e.state = 'wait';
    e.cd = king ? 0.35 : 0.58;
  }
}
function bulletStep(q, dt) {
  q.life -= dt;
  if (q.kind === 'ice') {
    const e = G.enemies.find((v) => v.id === q.target && v.hp > 0);
    if (!e) {
      q.life = 0;
      return;
    }
    const a = Math.atan2(e.y - e.h * 0.5 - q.y, e.x - q.x);
    q.vx = cos(a) * 260;
    q.vy = sin(a) * 260;
    if (hypot(q.x - e.x, q.y - e.y + e.h * 0.5) < 15) {
      hit(e, q.dmg, sign(q.vx));
      if (bonded(1)) addEnergy(5);
      q.life = 0;
    }
  }
  const speed =
    q.kind === 'dark'
      ? (1 - 0.3 * hasMark('gale') + 0.2 * hasMark('rush')) * (G.arena && region() === 1 ? 1.15 : 1)
      : 1;
  if (q.species) {
    const delta = dt * speed;
    if (q.track > 0) {
      q.track -= delta;
      q.depth = (q.depth || 0) + clamp((G.p.depth || 0) - (q.depth || 0), -delta * 30, delta * 30);
      const a = Math.atan2(G.p.y - 17 - q.y, G.p.x - q.x);
      q.vx += (cos(a) * 123 - q.vx) * delta * 5;
      q.vy += (sin(a) * 123 - q.vy) * delta * 5;
    }
    if (q.gravity) q.vy += q.gravity * delta;
    if (q.accel) q.vx += q.accel * delta;
  }
  q.x += q.vx * dt * speed;
  q.y += q.vy * dt * speed;
  if (q.kind === 'wave') {
    for (const e of G.enemies) {
      if (!q.ids.includes(e.id) && abs(q.x - e.x) < 17 && abs(q.y - e.y + e.h * 0.5) < 44) {
        q.ids.push(e.id);
        hit(e, q.dmg, sign(q.vx));
      }
    }
  }
  if (q.kind === 'dark') {
    const p = player();
    const narrow = q.species === 'wheel' || q.species === 'raven' || q.species === 'moth';
    if ((!narrow || withinLane(q, 11)) && abs(p.x - q.x) < 14 && abs(p.y - 17 - q.y) < 21) {
      hurt(
        q.dmg,
        sign(q.vx) || sign(p.x - q.x) || 1,
        beasts[q.species]?.hex,
        { stag: 'frost', moth: 'stone', drum: 'daze' }[q.species],
      );
      q.life = 0;
    }
    if (q.y >= 0) {
      burst(q.x, 0, '#ff5746', 4);
      q.life = 0;
    }
  }
}
function beginArena(gate) {
  G.arena = true;
  G.echoes = [];
  G.pulses = [];
  G.enemies = [];
  G.bullets = [];
  const e = spawn('boss', gate + 123);
  prepareBattle();
  e.cd = 1.15;
  burst(e.x, -22, '#ff7432', 26);
  Sound.scene('boss');
  Sound.fx('warning');
  tremor(3);
  hint('红光预警时，跳跃或闪避', 2.2);
}
function nextStage() {
  G.stage++;
  clearStates();
  G.finisher = null;
  G.awake = freshAwake();
  G.feed = [];
  purify(true);
  G.oil = false;
  G.pulses = [];
  G.formCD = {};
  G.cool = {};
  G.guard = 0;
  G.streak = 0;
  G.streakTime = 0;
  G.arena = false;
  G.end = 0;
  G.bullets = [];
  G.items = [];
  G.enemies = [];
  effects = [];
  shake = flash = 0;
  const p = player();
  p.depth = p.lift = 0;
  p.x = G.stage * L + 100;
  p.vx = p.vy = p.y = p.jumps = p.dash = p.atk = p.hurt = p.cast = p.cd = 0;
  p.dir = 1;
  p.chain = 0;
  G.cam = p.x - W * 0.28;
  G.far = p.x;
  p.immune = 1.25;
  rewardMark();
  fillStage();
  hint('第 ' + (G.stage + 1) + ' 境  ·  ' + regions[region()]);
}
const rerollPrice = 5;
function rerollCards() {
  if (mode !== 'level' || !G.cards || G.rerolls >= 5 || meta.bank < rerollPrice) return false;
  const fresh = offer(G.cards);
  if (!fresh.length) return false;
  G.cards = [...fresh, ...G.cards].slice(0, G.cards.length);
  G.rerolls++;
  meta.bank -= rerollPrice;
  return true;
}
function offer(exclude = []) {
  const eligible = Object.keys(abilities).filter(
    (key) => !exclude.includes(key) && (key !== 'fire' || G.ranks.dash) && skill(key) < abilities[key][3],
  );
  const cards = [];
  while (eligible.length && cards.length < 3)
    cards.push(...eligible.splice(floor(random() * eligible.length), 1));
  return cards;
}
function learn(k) {
  const before = bonds.map((_, i) => bonded(i));
  G.skills[k] = skill(k) + 1;
  discover('skill', k);
  bonds.forEach(([name, , , desc], i) => {
    if (!before[i] && bonded(i)) hint(name + ' · ' + desc, 3);
  });
  if (k === 'full') {
    player().max += 20;
    heal(40);
  }
  G.cards = null;
  burst(player().x, player().y - 16, abilities[k][2], 22);
}
function instructions() {
  const p = player();
  if (G.stage || G.arena || G.hintTime > 0 || meta.runs > 1) return;
  const keyboard = !touchMode;
  if (G.guide === 0) {
    hint(keyboard ? '方向键移动　·　按住普攻连斩' : '左侧摇杆移动　·　按住刀键连斩', 3.3);
    G.guide++;
  } else if (G.guide === 1 && p.x > 445) {
    hint(keyboard ? '连按跳跃二段跳　·　收集空中御符' : '连按跳跃键二段跳　·　收集空中御符', 3.5);
    G.guide++;
  } else if (G.guide === 2 && equipped('cast') && p.energy >= 100) {
    hint(keyboard ? '灵力已满　·　释放狐火绝技' : '灵力已满　·　点击蓝色狐火', 3);
    G.guide++;
  }
}
function step(dt) {
  if (G.cut) {
    tickCut(dt);
    return;
  }
  const p = player();
  if (freeze > 0) {
    freeze -= dt;
    return;
  }
  if (G.finisher && (G.finisher.life -= dt) <= 0) G.finisher = null;
  shake = max(0, shake - dt * 15);
  flash = max(0, flash - dt);
  for (const a of effects) {
    a.life -= dt;
    if (a.vx !== undefined) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.vy += (a.g || 0) * dt;
    }
  }
  effects = effects.filter((a) => a.life > 0);
  if (G.fallen) {
    G.fallen = max(0, G.fallen - dt);
    if (!G.fallen) reviveHere();
    return;
  }
  if (G.end) {
    G.end = max(0, G.end - dt);
    if (!G.end) changeMode('camp');
    return;
  }
  if (!disabled(p) && tickCut(dt)) return;
  G.awake.lock = max(0, G.awake.lock - dt);
  while (G.feed.length && G.feed[G.feed.length - 1].life <= 0) G.feed.pop();
  for (const notice of G.feed) notice.life -= dt;
  G.age += dt;
  tickMarks(dt);
  G.hintTime -= dt;
  G.boost = max(0, G.boost - dt);
  if ((G.streakTime -= dt) <= 0) G.streak = 0;
  tickStates(p, dt);
  tickTechniques(dt);
  tickForms(dt);
  if (G.end) return;
  battleTick(dt);
  if (p.hp <= 0 || G.fallen || G.end) return;
  if (!G.auto) instructions();
  if (disabled(p)) {
    input.strike = input.jump = input.cast = input.dash = 0;
    p.hurt = max(0.02, p.hurt);
    heroStep(dt, { x: 0, depth: 0, jump: 0, dash: 0, cast: 0, strike: 0 });
  } else heroStep(dt, G.auto ? pilot() : input);
  const gate = arenaGate();
  if (!G.arena && p.x >= gate - 94 && !roadGuard()) beginArena(gate);
  else if (
    !G.arena &&
    (G.segment + 1) * stretch < L &&
    G.far >= roadStart() + (G.segment + 1) * stretch - W
  ) {
    G.traps = G.traps.filter((x) => x > G.far - 400);
    populateStretch(G.segment + 1);
  }
  // Leave extra room for the action buttons on the right of a boss arena.
  const guard = roadGuard();
  const target = G.arena ? gate + 40 - W / 2 + min(24, W * 0.046)
    : guard && guard.x < p.x ? (guard.x + p.x - W) / 2
    : p.x - W * (p.dir === 1 ? 0.285 : 0.4);
  G.cam += (target - G.cam) * min(1, dt * (G.arena ? 4.6 : 8.5));
  G.cam = clamp(G.cam, p.x - W * 0.78, p.x - W * 0.14);
  G.enemies = G.enemies.filter((e) => e.hp > 0);
  if (G.end) return;
  for (const e of G.enemies) {
    enemyStep(e, dt);
    if (!G.arena) e.x = clamp(e.x, e.exit - 235, e.exit - 8);
  }
  for (const q of G.bullets) bulletStep(q, dt);
  G.bullets = G.bullets.filter((q) => q.life > 0);
  if (!G.arena && p.hp > 0) {
    for (const x of G.traps) {
      if (abs(x - p.x) < 23 && p.y > -12) hurt(14 + G.stage * 3, sign(p.vx) || 1);
    }
  }
  if (p.hp <= 0) return;
  lootStep(dt);
  if (G.xp >= xpNeed() && !G.end && !(G.finisher?.life > 0.75)) {
    G.xp -= xpNeed();
    G.level++;
    meta.levels = (meta.levels || 0) + 1;
    G.rerolls = 0;
    G.points++;
    G.cards = offer();
    if (G.cards.length) {
      Sound.fx('level');
      changeMode('level');
    } else {
      G.boons++;
      heal(15);
      hint('修行精进 · 伤害提升');
    }
  }
}
