const KEY = 'endless-road-fox-v8';
const initial = {
  bank: 0,
  style: 0,
  best: 0,
  runs: 0,
  kills: 0,
  bosses: 0,
  combo: 0,
  outfit: [0, 0, 0, 0, 0],
  musicVol: 50,
  sfxVol: 50,
  music: true,
  sfx: true,
  shake: false,
  muted: false,
};
let meta = initial,
  checkpoint = null,
  storage = true;
function validRun(run) {
  return run?.state?.p && Object.hasOwn(fates, run.state.fate) &&
    ['run', 'level', 'camp'].includes(run.mode);
}
try {
  const saved = window.Realm ? {meta:JSON.parse(localStorage.getItem('road-prefs'))} : JSON.parse(localStorage.getItem(KEY));
  if (saved?.meta) {
    meta = { ...initial, ...saved.meta };
    // A bad cosmetic slot must not prevent the rest of the save from loading.
    meta.outfit = wardrobe.map((group,slot)=>{
      const id=meta.outfit?.[slot];
      return Number.isInteger(id) && id>=0 && id<group.length-2 ? id : 0;
    });
    if (validRun(saved.run)) checkpoint = saved.run;
  }
} catch {
  storage = false;
}

const home = $('#home'),
  play = $('#play'),
  overlay = $('#overlay'),
  panel = $('.panel');
const stick = $('#stick'),
  nub = $('#nub'),
  stickArea = $('#stickArea');
let keymap = loadBindings(meta.bindings);
$('#arts').innerHTML = ['lift', ...slotKeys.slice(0, 4)]
  .map((id, i) => `<button hidden class="slot${i}" data-act="${id}"><i></i><b></b></button>`)
  .join('');
const skillButtons = [...document.querySelectorAll('#arts button')];
const actButtons = [...document.querySelectorAll('#actions button')];
for (const el of actButtons) el.append(document.createElement('kbd'));
refreshKeys();
const keys = new Set(),
  pointers = new Map();
let stickId = null,
  stickX = 0,
  stickY = 0,
  stickInput = 0,
  touchMode = matchMedia('(pointer:coarse)').matches;
let page = '',
  toastTimer,
  ready = false,
  lastSaved = 0;

function save() {
  if (window.Realm) return Realm.settings();
  if (G && (G.p.hp > 0 || G.fallen) && ['run', 'pause', 'level', 'camp'].includes(mode))
    checkpoint = { state: G, mode: mode === 'pause' ? 'run' : mode };
  window.ScoreCloud?.capture(G);
  const gained = updateMedals(checkpoint?.state);
  if (gained.length) toast('成就达成 · ' + gained[0] + (gained.length > 1 ? ' 等 ' + gained.length + ' 项' : ''));
  if (!storage) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ meta, run: checkpoint }));
  } catch {
    storage = false;
    toast('存储不可用，进度仅保留在本页');
  }
}
function toast(text) {
  const el = $('#toast');
  el.hidden = false;
  el.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 1700);
}
function finish() {
  window.ScoreCloud?.capture(G, true);
  recordBest(G);
  checkpoint = null;
  changeMode('over');
}
function audioSettings() {
  Sound.set(meta.music && !meta.muted, meta.sfx && !meta.muted, meta.musicVol / 100, meta.sfxVol / 100);
  $('[data-cmd="mute"]').innerHTML = icon(meta.muted || (!meta.music && !meta.sfx) ? 'off' : 'on');
}
function fullscreenIcon() {
  const el = $('[data-cmd="full"]');
  el.hidden = !document.fullscreenEnabled && !document.webkitFullscreenEnabled;
  el.innerHTML = icon(document.fullscreenElement || document.webkitFullscreenElement ? 'small' : 'full');
}
async function toggleScreen() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement)
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      const root = document.documentElement;
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      if (screen.orientation?.lock) screen.orientation.lock('landscape').catch(() => {});
    }
  } catch {
    toast('浏览器暂不支持全屏');
  }
}
function fade() {
  const veil = $('#veil');
  veil.style.transition = 'none';
  veil.style.opacity = '1';
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      veil.style.transition = '';
      veil.style.opacity = '0';
    }),
  );
}
function changeMode(next) {
  window.Realm?.changed(next);
  if (next !== 'run') window.ScoreCloud?.capture(G, true);
  // A level picker interrupts motion. Track held keys until keyup, even in a menu.
  if (!((mode === 'run' && next === 'level') || (mode === 'level' && next === 'run'))) resetInput();
  else input.jump = input.strike = input.dash = input.cast = 0;
  mode = next;
  if (next === 'camp' && pendingStudy())
    pathIndex = paths.findIndex((path) => path[2].includes(preferredArt()));
  if (next === 'pause') selectedSlot = max(0, G.deck.indexOf(null));
  home.hidden = next !== 'title';
  play.hidden = next !== 'run';
  if (next === 'title') {
    $('.start span').innerHTML = (checkpoint ? '继续旅程' : '开始旅程') + icon('go');
    G = null;
    effects = [];
    freeze = shake = flash = 0;
  }
  if (G) preloadSky(G.stage);
  if (next === 'camp') preloadSky(G.stage + 1);
  if (next === 'run') hud();
  const scene =
    { title: 'title', camp: 'rest', pause: 'pause', over: 'over' }[next] || (G.arena ? 'boss' : 'road');
  Sound.scene(scene);
  show(['title', 'run'].includes(next) ? '' : next);
  save();
}
function embark(binding) {
  if (window.Realm) {
    if (binding || checkpoint) return Realm.send(binding ? 'fate-' + binding : 'continue');
    return show('fate');
  }
  if (binding) {
    effects = [];
    freeze = shake = flash = 0;
    newRun(binding);
    window.ScoreCloud?.begin(G);
    changeMode('run');
  } else if (checkpoint) {
    restoreRun(checkpoint.state);
    updateMedals(G);
    G.cam = G.arena ? arenaGate() + 40 - W / 2 : G.p.x - W * 0.28;
    if (G.fallen) reviveHere();
    if (checkpoint.mode === 'run' && !G.cut) G.p.immune = max(G.p.immune, 0.75);
    changeMode(checkpoint.mode);
  } else {
    return show('fate');
  }
  fade();
  Sound.fx('start');
}
const btn = (cmd, label, style = 'sub', more = '') =>
  '<button class="' + style + '" data-cmd="' + cmd + '" ' + more + '>' + label + '</button>';
const row = (...elements) => '<div class="row">' + elements.join('') + '</div>';
const lineRow = (a, b) => '<div class="line">' + a + b + '</div>';
const score = (a, b) => '<div>' + a + '<strong>' + b + '</strong></div>';
const panelTitle = (title, body, close = true) =>
  '<h2>' + title + '</h2>' + (close ? btn('back', icon('close'), 'tool', 'aria-label="返回"') : '') + body;
const card = (cmd, name, glyph, color, desc, rank = '') =>
  btn(
    cmd,
    '<i>' + icon(glyph) + '</i><h3>' + name + rank + '</h3><p>' + desc + '</p>',
    'option',
    'style="--color:' + color + '"',
  );
const inventory = () =>
  '<div class="inventory">' +
  Object.entries(G.skills)
    .map(([k, n]) => {
      const [name, glyph, col] = abilities[k];
      return '<i style="color:' + col + '">' + icon(glyph) + name + ' ×' + n + '</i>';
    })
    .join('') +
  '</div>';
function runStats() {
  return (
    '<div class="stats">' +
    score('路程', distance() + ' m') +
    score('击败', G.kills) +
    score('持有金币', meta.bank) +
    score('最高连击', G.longest) +
    '</div>'
  );
}
let chapter = 0, tier = 0, fitting = window.Regalia ? 5 : 1, preview = 0;
function achievements() {
  const progress = awardProgress();
  const tabs = chapters.map(([name, glyph, stat], i) =>
    btn('chapter-' + i, icon(glyph) + name + '<small>' + stat + ' +' + merit(i) +
      (i === 3 ? '' : '%') + '</small>', 'chapter', 'aria-pressed="' + (i === chapter) + '"'),
  ).join('');
  const [, , stat, amount, goals] = chapters[chapter];
  const rows = goals.map(([name, desc, key, base], j) => {
    const done = meta.medalGoals[goalId(chapter,j,tier)];
    const [counter, verb, unit] = totals[key];
    const target = base * tiers[tier];
    const value = min(progress[tier ? counter : key] || 0, target);
    return '<div class="goal' + (done ? ' earned' : '') + '">' + icon(done ? 'medal' : 'ring') +
      '<strong>' + name + '</strong><span>' + (tier ? '累计' + verb + ' ' + target + ' ' + unit : desc) +
      '</span><b>' + (done ? '已达成' : value + ' / ' + target) +
      '</b><i style="width:' + (value / target * 100) + '%"></i></div>';
  }).join('');
  const note = tier ? (unlocked(chapter,tier) ? '已解锁' : '本章本档达成任一项解锁') +
    '　' + wardrobe[chapter][0] + ' · ' + wardrobe[chapter][tier+2] :
    '本章每项 ' + stat + ' +' + amount + (chapter === 3 ? '' : '%') + '　·　所有旅程共享';
  return panelTitle('旅途成就　' + Object.keys(meta.medalGoals).length + ' / 125',
    '<div class="chapters">' + tabs + '</div><div class="tiers">' +
    tiers.map((n,i)=>btn('tier-'+i, i ? '×'+n : '基础', 'school'+(i===tier?' selected':''))).join('') +
    '</div>' + rows + '<p>' + note + '</p>');
}
function wardrobePanel() {
  if (window.Regalia) return Regalia.panel(fitting,preview);
  const group = wardrobe[fitting], worn = meta.outfit[fitting] === preview;
  const open = unlocked(fitting,preview);
  const tabs = wardrobe.map(([name],i)=>btn('fit-'+i,name,'school'+(i===fitting?' selected':''))).join('');
  const entries = group.slice(2).map((name,i)=>btn('try-'+i,name +
    '<small>' + (i===meta.outfit[fitting]?'已穿戴':unlocked(fitting,i)?'已解锁':'×'+tiers[i]+' · 未解锁') +
    '</small>', 'garment'+(preview===i?' selected':''))).join('');
  return panelTitle('行装阁','<div class="tiers">'+tabs+'</div><div class="closet"><div><canvas width="112" height="76" id="model"></canvas><p>' +
    group[preview+2] + '　' + (fitting===1 ? heroTraits[preview] : '外观') + '</p></div><div>'+entries+'</div></div>' +
    '<p>' + (open ? '穿戴后立即生效，所有旅程共享' : '达成「'+chapters[fitting][0]+'」×'+tiers[preview]+' 任一成就解锁') + '</p>' +
    row(btn('wear',worn?'已穿戴':open?'穿戴':'仅预览','primary',!open||worn?'disabled':'')));
}
function paintModel() {
  const canvas = $('#model');
  if (!canvas) return;
  if (window.Regalia) return Regalia.paint(canvas,fitting,preview,T);
  const ctx=canvas.getContext('2d'), look=[...meta.outfit];
  look[fitting]=preview;
  ctx.clearRect(0,0,112,76);
  Actors.hero(ctx,58,62,1,'idle',0,T,look);
}
function dress() {
  Actors.dress(meta.outfit);
  const fox=$('#fox');
  const scale=window.PixelHD?.active?2:1;
  fox.width=fox.height=32*scale;
  const ctx=fox.getContext('2d');
  ctx.scale(scale,scale);
  Actors.portrait(ctx,0,0);
}
let choiceTime = 0, suggested = '';
function manual() {
  if (G?.auto) {
    G.auto = false;
    hint('已切回手动', 1.2);
    save();
  }
}
function togglePilot() {
  if (!G || !['run', 'camp', 'level', 'pause'].includes(mode)) return;
  if (!fate().pilot) return toast('本局为手动战斗');
  resetInput();
  G.auto = !G.auto;
  G.guide = 3;
  hint(G.auto ? '自动战斗 · 触碰摇杆或招式即可接管' : '已切回手动');
  save();
  if (page) show(page);
}
function profile() {
  const p = player();
  const info = [
    ['体力', p.hp + ' / ' + p.max],
    ['灵力', floor(p.energy) + ' / 100'],
    ['经验', G.xp + ' / ' + xpNeed()],
    ['首斩伤害', round(strikeDamage()) + bannerBonus()],
    ['暴击率', round(100 * critChance()) + '%'],
    ['攻速', round(attackSpeed() * 100) + '%'],
    ['总减伤', round(reduction() * 100) + '%'],
    [
      '闪避冷却',
      equipped('dash') ? (dashCD() * (1 - 0.06 * rankBonus('dash'))).toFixed(2) + ' 秒' : '未装配',
    ],
    ['移动速度', (moveSpeed() / 10).toFixed(1) + ' m/s'],
  ];
  return panelTitle('角色属性',
    '<p>' + wardrobe[1][heroId()+2] + '　等级 ' + G.level + '　可用属性点 ' + G.points + '</p>' +
    '<div class="numbers">' + info.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('') +
    '</div><div class="statSummary">' + Object.entries(attributes).map(([k,[name]])=>
      '<span>'+name+'<b>'+G[k]+'</b></span>').join('') + '</div>');
}
function trainingPanel() {
  return panelTitle('属性加点　剩余 ' + G.points, Object.entries(attributes).map(([k,[title,effect,limit]])=>{
    const cap = G[k] >= limit;
    return lineRow('<b>'+title+'　'+G[k]+(limit?'/'+limit:'')+'</b><span>'+effect+'</span>',
      btn('stat-'+k,cap?'已满':'＋ 1','sub',G.points&&!cap?'':'disabled'));
  }).join(''));
}
function tacticsPanel() {
  return panelTitle('自动策略', styles.map(([name,glyph,desc],i)=>
    lineRow('<div class="info"><i>'+icon(glyph)+'</i><div>'+name+'<small>'+desc+'</small></div></div>',
      btn('plan'+i,meta.style===i?'已选':'选择',meta.style===i?'sub active':'sub'))).join(''));
}
function fatePanel() {
  const f = fate();
  return panelTitle('本局命格', '<div class="fateCard" style="--color:'+f.color+'">'+icon(f.glyph)+
    '<h3>'+f.name+'</h3><p>'+f.text+'</p><strong>'+(f.life?'无限复活':'死亡即结束')+'</strong></div>' +
    '<p>'+(f.power?'当前每次命中额外伤害 +'+bannerBonus()+'　':'')+(f.pilot?'可切换自动战斗':'手动战斗')+'</p>');
}
function skillList() {
  return panelTitle(
    '技能联动',
    '<p>两项技能各习得一级即可激活</p>' +
      bonds
        .map(
          ([name, a, b, desc], i) =>
            '<div class="bond ' +
            (bonded(i) ? 'lit' : '') +
            '"><b>' +
            name +
            '</b><span>' +
            [a, b].map((k) => abilities[k][0] + (skill(k) ? ' ✓' : '')).join(' + ') +
            '</span><small>' +
            desc +
            '</small></div>',
        )
        .join('') +
      inventory() +
      '',
  );
}
function choiceTools() {
  choiceTime = G.auto ? (mode === 'level' ? 3 : pendingStudy() ? 8 : 4) : 0;
  suggested = G.auto ? autoChoice() : '';
  const reroll = mode === 'level' && Object.keys(abilities).some(k => !G.cards.includes(k) &&
    (k !== 'fire' || G.ranks.dash) && skill(k)<abilities[k][3]);
  return row(
    reroll ? btn('reroll', '换一批 · '+rerollPrice+' 金币　'+G.rerolls+'/5　余额 '+meta.bank, 'link',
      G.rerolls >= 5 || meta.bank < rerollPrice ? 'disabled' : '') : '',
    G.auto
      ? btn('auto', '停止自动', 'link') + `<b id="timer">${choiceTime} 秒后选择</b>`
      : fate().pilot ? btn('auto', '开启自动', 'link') : '',
  );
}
function acknowledge(k, cmd) {
  const chosen = panel.querySelector('[data-cmd="' + cmd + '"]');
  const box = chosen.getBoundingClientRect();
  const [x,y] = point({clientX:box.left+box.width/2,clientY:box.top+box.height/2});
  if (!window.Realm) learn(k);
  Sound.fx('learn');
  changeMode('run');
  const feed = $('#feed');
  const dx = feed.offsetLeft / parseFloat(document.documentElement.style.fontSize) + 32;
  const dy = feed.offsetTop / parseFloat(document.documentElement.style.fontSize) + 9;
  const flight = document.createElement('div');
  flight.className = 'flight';
  flight.style.cssText = 'left:'+x+'rem;top:'+y+'rem;--tone:'+abilities[k][2];
  flight.inert = true;
  chosen.classList.remove('preferred');
  flight.append(chosen);
  play.append(flight);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anim = flight.animate([
    {transform:'scale(1)',opacity:1},
    {transform:'scale(1.05)',offset:.28,opacity:1},
    {transform:'translate('+(dx-x)+'rem,'+(dy-y)+'rem) scale(.14)',opacity:0}
  ],{duration:reduced?0:680,easing:'ease-in-out',fill:'forwards'});
  const run = G, rank = skill(k);
  anim.onfinish = () => {
    flight.remove();
    if (G !== run) return;
    G.feed.unshift({k,rank,life:2.25});
    G.feed.length = min(G.feed.length,4);
  };
}
function tickChoice(dt) {
  if (!ready || !G?.auto || !['level', 'camp'].includes(mode) || document.hidden || !document.hasFocus()) return;
  choiceTime -= dt;
  if (choiceTime <= 0) {
    if (window.Realm) choiceTime=3;
    command(suggested);
  }
  else
    setText(
      $('#timer'),
      ceil(choiceTime) +
        ' 秒后选择' +
        (suggested.startsWith('study-') ? ' · ' + arts[suggested.slice(6)][0] : ''),
    );
}

let bookPage = 0, markPage = 0;
function sealIcon(k, seconds) {
  const [name, glyph, time] = sealsBook[k];
  return `<i class="sigil ${afflictions[k] ? 'curse' : G.paid.includes(k) ? 'paid' : ''}" title="${name}" style="--pct:${(100 * seconds) / time}%">${icon(glyph)}<b>${ceil(seconds)}</b></i>`;
}
function relics() {
  return [
    G.ward && ['shield', '护盾一次'],
    G.revive && ['heart', '御符复生'],
    G.boost > 0 && ['fire', '赤焰 +60% · ' + ceil(G.boost) + '秒'],
  ].filter(Boolean);
}
function playerStates() {
  const p = G.p;
  return [
    ...Object.entries(combatStates)
      .filter(([id]) => p[id] > 0)
      .map(([id, [name, glyph, desc]]) => [glyph, name + ' ' + p[id].toFixed(1) + '秒 · ' + desc, id]),
    !equipped('cast') && p.energy >= 100 && ['shield', '灵力护体 · 满灵力抵挡一次伤害'],
    G.guard > 0 && ['turn', '镜返 ' + ceil(G.guard) + '秒'],
    p.immune > 0 && ['wing', '无敌 ' + p.immune.toFixed(1) + '秒'],
    ...relics(),
  ].filter(Boolean);
}
function markHud() {
  const el = $('#markBar'),
    items = [
      ...playerStates(),
      ...Object.keys(G.marks).map((k) => [
        sealsBook[k][1],
        sealsBook[k][0] + ' ' + ceil(G.marks[k]) + '秒',
        k,
      ]),
    ];
  const stamp = items.join('|');
  if (el.dataset.stamp === stamp) return;
  el.dataset.stamp = stamp;
  const rows = [];
  for (let i = 0; i < items.length; i += 10)
    rows.push(
      '<span>' +
        items
          .slice(i, i + 10)
          .map(([glyph, title, k]) => {
            const cls =
              afflictions[k] || ['air', 'daze', 'frost', 'stone'].includes(k)
                ? 'bad'
                : G.paid.includes(k)
                  ? 'paid'
                  : combatStates[k]
                    ? 'state'
                    : '';
            return `<i class="${cls}" title="${title}">${icon(glyph)}</i>`;
          })
          .join('') +
        '</span>',
    );
  el.innerHTML = rows.join('') || icon('book') + ' 状态';
  el.setAttribute('aria-label', '查看状态 ' + items.map((item) => item[1]).join(' '));
}
function markPanel() {
  const pool = bookPage > 4 ? afflictions : blessings;
  const start = ((bookPage - 1) % 4) * 8;
  const ids = bookPage ? Object.keys(pool).slice(start, start + 8) : Object.keys(G.marks);
  const pages = ceil(ids.length / 8);
  if (!bookPage && markPage >= pages) markPage = 0;
  const title = bookPage ? (bookPage > 4 ? '减益' : '增益') + '图鉴 · ' + bookPage + ' / 7' : '当前状态' + (pages > 1 ? ' · ' + (markPage + 1) + ' / ' + pages : '');
  const entries = (bookPage ? ids : ids.slice(markPage * 8, markPage * 8 + 8))
    .map((k) => {
      const [name, , time, desc] = sealsBook[k];
      return `<div>${sealIcon(k, bookPage ? time : G.marks[k])}<div><strong>${name}</strong> · ${afflictions[k] ? '减益' : G.paid.includes(k) ? '已购' : '增益'}<small>${desc}</small></div></div>`;
    })
    .join('');
  const guide = bookPage
    ? '数字为剩余秒数 · 随机增益最多五种，已购增益独立计算'
    : '未装狐火时，满灵力抵挡一次攻击　·　上挑起手可招架';
  const extra =
    !bookPage && playerStates().length
      ? '<p class="relicText">' +
        playerStates()
          .map((v) => v[1])
          .join('　') +
        '</p>'
      : '';
  return panelTitle(
    title,
    extra +
      '<div class="sealGrid">' +
      (entries || '<p>暂无限时状态</p>') +
      '</div><p>' +
      guide +
      '</p>' +
      (bookPage
        ? row(btn('prevBook', '上一页'), btn('marks', '当前状态', 'primary'), btn('nextBook', '下一页'))
        : row(pages > 1 ? btn('moreMarks', '下一页') : '', btn('nextBook', '状态图鉴'), btn('resume', '继续旅程', 'primary'))),
  );
}

let stall = 0;
function marketPanel() {
  const tabs = stalls.map(([title], i) =>
    btn('stall' + i, title + ' ' + stallCount(i) + '/' + stallLimit(), 'sub' + (i === stall ? ' active' : '')),
  ).join('');
  const full = stallCount(stall) >= stallLimit();
  const cells = Object.keys(stalls[stall][1]).map((k) => {
    const [name, , time, desc] = blessings[k], cost = prices[k], left = G.marks[k];
    const auto = G.orders.includes(k);
    const status = left ? (G.paid.includes(k) ? '已购' : '奖励') : auto ? '待购' : '';
    const canBuy = !left && !full && meta.bank >= cost;
    return '<div>' + sealIcon(k, left || time) +
      '<div><strong>' + name + '</strong> ' + status + '<small>' + desc + '</small></div>' +
      btn('order-' + k, icon('coin') + cost, 'sub' + (canBuy ? ' active' : ''), canBuy ? '' : 'disabled') +
      btn('autoBuy-' + k, auto ? '自动 ✓' : '自动', 'sub repeat', 'aria-label="' + name + '自动购买" aria-pressed="' + auto + '"') +
      '</div>';
  }).join('');
  const contract = G.contract > 0;
  const label = contract ? (G.renew ? '停止续费' : '恢复续费') : '签约扩容';
  const note = contract
    ? '全类契约 · 剩 ' + ceil(G.contract) + ' 秒 · ' + (G.renew ? '到期自动扣 10 金币' : '到期停止续费')
    : '全类契约 · 每类 2 → 4 格 · 签约扣 10 金币，每 5 分钟自动续费';
  return panelTitle(
    '增益商店　' + icon('coin') + ' ' + meta.bank,
    '<div class="tabs">' + tabs + '</div><div class="sealGrid">' + cells +
    '</div><div class="deal">' + note +
    btn('contract', label, 'sub active', contract || meta.bank >= contractCost ? '' : 'disabled') +
    '</div><p>每份持续 5 分钟 · 开启自动即尝试购买，到期按开启顺序补购</p>' +
    row(btn('tonic', '回复 30 体力 · ' + icon('coin') + '10', 'sub', G.p.hp >= G.p.max ? 'disabled' : ''), btn('resume', '继续旅程', 'primary')),
  );
}
function formPanel() {
  const cells = Object.entries(forms)
    .map(([k, [name, glyph, trigger, desc, cd, color]]) => {
      const left = ceil(G.formCD[k] || 0);
      return `<div><i style="color:${color}">${icon(glyph)}</i><div><strong>${name}</strong>　${left ? '冷却 ' + left + ' 秒' : '已触发 ' + (G.formCounts[k] || 0) + ' 次'}<small>${trigger} · ${desc}</small></div></div>`;
    })
    .join('');
  return panelTitle(
    '被动剑谱',
    '<div class="sealGrid">' +
      cells +
      '</div><p>范围内有敌人时自动触发　·　普攻命中 ' +
      (G.hits % 20) +
      ' / 20</p>' +
      '',
  );
}

const slotKey = (i) => KEY + '-slot-' + i;
let slots = [null, null, null],
  pending,
  category = 0,
  folio = 0;
for (let i = 0; !window.Realm && i < 3; i++) {
  try {
    const item = JSON.parse(localStorage.getItem(slotKey(i)));
    if (validRun(item?.run)) slots[i] = item;
  } catch {}
}
updateMedals(checkpoint?.state);
function slotPanel() {
  return panelTitle(
    '游戏存档',
    slots
      .map((item, i) => {
        const r = item?.run.state;
        const info = r
          ? fate(r).name + ' · 第 ' + (r.stage + 1) + ' 境 · Lv.' + r.level + ' · ' + distance(r) + ' m'
          : '空存档';
        return lineRow(
          '<div>存档 ' +
            (i + 1) +
            '　' +
            info +
            '<small>' +
            (item ? new Date(item.date).toLocaleString('zh-CN', { hour12: false }) : '尚未保存') +
            '</small></div>',
          '<div>' +
            btn('write' + i, item ? '覆盖' : '保存', 'sub', checkpoint ? '' : 'disabled') +
            btn('read' + i, '读取', 'sub active', item ? '' : 'disabled') +
            '</div>',
        );
      })
      .join('') +
      (window.Realm ? '<p>云端存档 · 手动读档后的旅程不参榜</p>' : (window.ScoreCloud ? '<p>手动读档后的旅程不参榜，自动续玩仍可参榜。</p>' : '<p>手动存档保存在当前浏览器，独立于自动续玩。</p>')) +
      row(btn('back', '返回'), btn('fresh', '新旅程', 'primary')),
  );
}
function slotCommand(cmd) {
  if (/^(read|write)[0-2]$/.test(cmd) || cmd === 'fresh') {
    pending = cmd;
    if (cmd.startsWith('write') && !slots[+cmd.at(-1)]) slotCommand('acceptSlot');
    else show('confirmSlot');
    return;
  }
  if (cmd !== 'acceptSlot' || !pending) return;
  const i = +pending.at(-1),
    op = pending;
  pending = null;
  if (window.Realm && op !== 'fresh') return Realm.send(op.slice(0,-1), i);
  if (op.startsWith('write')) {
    if (!checkpoint) return;
    try {
      save();
      const raw = JSON.stringify({ date: Date.now(), bank: meta.bank, run: checkpoint });
      localStorage.setItem(slotKey(i), raw);
      slots[i] = JSON.parse(raw);
      show('slots');
      toast('已保存至存档 ' + (i + 1));
    } catch {
      show('slots');
      toast('保存失败，请检查浏览器存储空间');
    }
    return;
  }
  if (op === 'fresh') {
    show('fate');
    return;
  }
  const snapshot = JSON.parse(JSON.stringify(slots[i]));
  meta.bank = snapshot.bank;
  checkpoint = snapshot.run;
  window.ScoreCloud?.disqualify(checkpoint.state);
  effects = [];
  freeze = flash = shake = 0;
  embark();
}
const foes = {
  slime: ['青团妖', 'drop', '贴地跳跃'],
  bat: ['暮翼蝠', 'wing', '空中突袭'],
  oni: ['赤角鬼', 'axe', '近身重击'],
  mage: ['幽灯术士', 'fire', '远程飞弹'],
};
for (const [id, b] of Object.entries(beasts))
  foes[id] = [b.name, 'star', b.desc + ' · ' + afflictions[b.hex][0] + ' · 首猎赠' + blessings[b.gift][0]];
lords.forEach((name, i) => (foes['boss' + i] = [name, ['thorn', 'snow', 'sun'][i], regions[i] + ' · 首领']));
const collections = [
  ['技能', 'skill', abilities, 4],
  ['主动', 'art', arts, 3],
  ['剑技', 'form', forms, 2],
  ['奥义', 'legend', legends, 3],
  ['增益', 'mark', blessings, 3],
  ['减益', 'mark', afflictions, 3],
  ['妖录', 'foe', foes, 2],
];
function gallery() {
  const [title, type, entries, desc] = collections[category],
    keys = Object.keys(entries),
    pages = ceil(keys.length / 8);
  const count = (k) => meta.journal?.[type + '/' + k] || 0;
  const tabs = collections
    .map(([label], i) => btn('tab' + i, label, 'sub' + (i === category ? ' active' : '')))
    .join('');
  const cells = keys
    .slice(folio * 8, folio * 8 + 8)
    .map((k) => {
      const data = entries[k],
        n = count(k);
      const info = type === 'legend' ? data[3] + ' · ' + data[4] : data[desc];
      const portrait =
        type === 'foe'
          ? '<canvas width="96" height="80" data-foe="' + k + '"></canvas>'
          : '<i>' + icon(data[1]) + '</i>';
      const current = checkpoint?.state.awake;
      const progress =
        type === 'legend' && current
          ? current.used[k]
            ? '本境已释放'
            : {
                tide: current.hits + '/12',
                mirror: current.blocks + '/3',
                dawn: current.casts + '/3',
                eclipse: current.hits + '/48',
                sky: '首领战',
              }[k]
          : '';
      return `<div class="${n ? 'lit' : 'unknown'}">${portrait}<div><strong>${data[0]}</strong>　${n ? '已发现' : '未发现'}　${progress}<small>${info}</small></div></div>`;
    })
    .join('');
  return panelTitle(
    '收藏图鉴 · ' + title,
    '<div class="tabs">' +
      tabs +
      '</div><div class="sealGrid">' +
      cells +
      '</div>' +
      row(
        pages > 1 ? btn('prevLeaf', '上一页') : '',
        btn('achievements', '旅途成就'),
        btn('back', '返回', 'primary'),
        pages > 1 ? btn('nextLeaf', '下一页 ' + (folio + 1) + '/' + pages) : '',
      ),
  );
}
const publicURL = window.Realm ? location.origin+'/' : 'https://wzuu.github.io/Endless-Road/';
async function shareGame() {
  const d = distance(checkpoint?.state ?? null);
  const text = d
    ? '我在《无尽之路》走了 ' + d + ' 米，你能走多远？'
    : '一起踏上《无尽之路》，体验横版像素冒险！';
  if (navigator.share)
    try {
      await navigator.share({ title: '无尽之路', text, url: publicURL });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  try {
    await navigator.clipboard.writeText(text + ' ' + publicURL);
    toast('试玩链接已复制');
  } catch {
    show('shareLink');
    $('#shareURL').select();
  }
}
function volumeRow(key, name) {
  const value = meta[key + 'Vol'];
  return lineRow(
    name,
    `<input type="range" min="0" max="100" step="1" value="${value}" aria-label="${name}音量" data-volume="${key}"><output>${value}%</output>` +
      btn(key, meta[key] && !meta.muted ? '开' : '关', 'sub'),
  );
}
panel.addEventListener('input', (e) => {
  const k = e.target.dataset.volume;
  if (!k) return;
  meta[k + 'Vol'] = Number(e.target.value);
  if (meta.muted) {
    meta.music = meta.sfx = false;
    meta.muted = false;
  }
  meta[k] = meta[k + 'Vol'] > 0;
  e.target.nextElementSibling.textContent = meta[k + 'Vol'] + '%';
  for (const key of ['music', 'sfx'])
    panel.querySelector('[data-cmd="' + key + '"]').textContent = meta[key] ? '开' : '关';
  audioSettings();
  save();
});
panel.addEventListener('change', (e) => {
  if (e.target.dataset.volume === 'sfx') Sound.fx('gem');
});
function feedHUD() {
  play.classList.toggle('cinema', !!G.cut);
  const feed = $('#feed'),
    stamp = G.feed.map(n => n.k + (n.rank || '')).join(',');
  if (feed.dataset.stamp !== stamp) {
    feed.dataset.stamp = stamp;
    feed.innerHTML = G.feed
      .map(({ k, rank }) => {
        const data = rank ? abilities[k] : forms[k];
        return '<div style="--ink:' + data[rank ? 2 : 5] + '">' + icon(data[1]) + data[0] +
          (rank ? ' · Lv.' + rank : '') + '</div>';
      })
      .join('');
  }
  G.feed.forEach(({ life }, i) => {
    const alpha = clamp(min(life * 2.7, (2.25 - life) * 7), 0, 1);
    feed.children[i].style.opacity = alpha;
    feed.children[i].style.transform = 'translateX(' + -15 * (1 - alpha) + 'rem)';
  });
}

let pathIndex = 0,
  selectedSlot = 0;
function skillPanel(draft) {
  const [title, tint, ids] = paths[pathIndex];
  const tabs = paths
    .map(([name, color, keys], i) =>
      btn(
        'path-' + i,
        name + ' ' + keys.filter((k) => G.ranks[k]).length + '/5',
        'school' + (i === pathIndex ? ' current' : ''),
        'style="--tone:' + color + '"',
      ),
    )
    .join('');
  const rows = ids
    .map((k, i) => {
      const [name, glyph, , desc] = arts[k],
        rank = G.ranks[k] || 0,
        slot = G.deck.indexOf(k);
      const ct =
        k === 'cast'
          ? '灵力 100'
          : +(k === 'dash' ? dashCD() * (1 - 0.06 * rankBonus(k)) : artCD(k)).toFixed(2) + ' 秒';
      const improve =
        rank && rank < 5
          ? btn('train-' + k, '＋', 'raise', G.points ? 'aria-label="强化' + name + '"' : 'disabled')
          : '';
      const action = !rank
        ? G.lessons
          ? btn(
              'study-' + k,
              (draft ? keyLabel(['pick0', 'pick1', 'pick2', 'reroll', 'record'][i]) + ' ' : '') + '习得',
              'acquire',
            )
          : '<small>未习得</small>'
        : draft
          ? '<small>已习得</small>'
          : btn(
              'equip-' + k,
              slot === selectedSlot ? '卸下' : slot >= 0 ? '换位' : '装配',
              slot === selectedSlot ? 'worn' : 'mount',
            );
      return `<div class="artLine ${rank ? 'known' : ''}"><i>${icon(glyph)}</i><div><strong>${name}</strong>　${rank ? 'Lv.' + rank + '　' : ''}${ct}<small>${desc}</small></div>${draft ? '' : improve}${action}</div>`;
    })
    .join('');
  const slots = G.deck
    .map((k, i) =>
      btn(
        'slot-' + i,
        '<b>' + keyLabel(slotKeys[i]) + '</b>' + (k ? arts[k][0] : '空位'),
        'equipSlot' + (i === selectedSlot ? ' selected' : ''),
      ),
    )
    .join('');
  const train = (id, text, cap = false) =>
    btn('train-' + id, text + (cap ? ' · 满级' : ' ＋'), 'train', G.points && !cap ? '' : 'disabled');
  const footer = draft
    ? '<p>每位首领可学一招　·　有空位时自动装配</p>'
    : '<div class="slotsRow">' +
      slots +
      '</div><div class="training">' +
      train('lift', '上挑 Lv.' + G.ranks.lift, G.ranks.lift >= 5) +
      btn('training', '属性加点 · 剩余 ' + G.points, 'train statLink') +
      '</div><p>先选槽位再装配　·　每级冷却 −6%，狐火每级增伤 12%</p>';
  return `<div class="studyHead"><strong>${draft ? '首领传承' : '剑技修行'}</strong><span>属性点 ${G.points}　可习得 ${G.lessons}</span>${draft ? '' : btn('resume', '继续战斗', 'mount') + btn('back', icon('close'), 'tool', 'aria-label="返回"')}</div>
 <div class="schools">${tabs}</div><div class="artRows" style="--tone:${tint}">${rows}</div>${footer}`;
}
function skillCommand(cmd) {
  const [action, value] = cmd.split('-');
  if (action === 'path') pathIndex = +value;
  else if (action === 'slot') selectedSlot = +value;
  else if (action === 'study' && studyArt(value)) {
    Sound.fx('learn');
    const slot = G.deck.indexOf(value);
    toast(
      '习得「' +
        arts[value][0] +
        '」' +
        (slot < 0 ? ' · 请在技能面板装配' : ' · 已装配 ' + keyLabel(slotKeys[slot])),
    );
    if (slot >= 0) selectedSlot = slot;
    if (pendingStudy()) pathIndex = paths.findIndex((path) => path[2].includes(preferredArt()));
  } else if (action === 'train' && train(value)) Sound.fx('gem');
  else if (action === 'equip' && equipArt(value, selectedSlot)) {
    Sound.fx('learn');
    const empty = G.deck.indexOf(null);
    if (empty >= 0) selectedSlot = empty;
  } else return false;
  save();
  show(page);
  return true;
}
function artHud() {
  const p = G.p;
  for (const [i, el] of skillButtons.entries()) {
    const k = i === 0 ? 'lift' : G.deck[i - 1];
    el.hidden = !k;
    if (!k) continue;
    if (el.dataset.skill !== k) {
      el.dataset.skill = k;
      el.querySelector('i').innerHTML = icon(arts[k][1]);
      el.setAttribute('aria-label', arts[k][0]);
      el.title = keyLabel(el.dataset.act) + ' · ' + arts[k][3];
      el.style.color = paths.find((path) => path[2].includes(k))?.[1] || '#ffe099';
    }
    const left = k === 'dash' ? p.cd : G.cool[k] || 0;
    const fill =
      k === 'cast'
        ? p.energy
        : 100 * (1 - left / (k === 'dash' ? dashCD() * (1 - 0.06 * rankBonus(k)) : artCD(k)));
    setText(el.querySelector('b'), left ? ceil(left) : '');
    el.classList.toggle('cooling', left > 0);
    el.classList.toggle('charged', k === 'cast' && p.energy >= 100);
    el.style.setProperty('--fill', round(clamp(fill, 0, 100)) + '%');
  }
  setText($('#openSkills span'), '剑技' + (G.points ? ' ＋' + G.points : ''));
}

const story = [
  ['壹', '落日之谷', '最后一盏灯',
    '太阳沉下去的那晚，妹妹把一枚铜铃系在我的狐面上。她说，天亮前回来，粥还热着。',
    '可那一夜，村里的更夫敲了四十九遍五更。河水停在桥下，山里的妖兽循着灯火，一户一户地找来。',
    '最后，只剩我家窗前那一点亮。我提起刀，沿着夕阳消失的方向走去。'],
  ['贰', '寒月之境', '雪里的脚印',
    '每走两千米，便有一位鬼将守在路口。斩断它的锁链，天边就多出一线金色。',
    '过了第二道关，雪地里出现了一串脚印。左脚浅，右脚深，和我一模一样。脚印尽头，冰里冻着一排狐面。',
    '我俯下身。每张面具的耳边，都系着一枚铜铃。'],
  ['叁', '烬火之城', '借来的黎明',
    '第三条锁链断了。城门背后，竟是村口那棵枫树。树干上刻着一行熟悉的字。「走完三境，便能为人间借来一天晨光。」',
    '我想起来了。太阳早已熄灭。每到黄昏，这条路便折回原处，收走我一天的记忆，等我再走一遍。',
    '风里传来妹妹的声音。她已经老了，正哄着孙女喝粥。我摸了摸铜铃，迎着落日，又往前走了一步。'],
];
let storyPage = 0;
function storyPanel() {
  const [chapter, place, title, ...paragraphs] = story[storyPage];
  const sky = skies[storyPage];
  const src = window.roadArt?.[sky] || 'art/' + sky + '.webp';
  return panelTitle('借来的黎明',
    '<article><div class="scrollSky" style="background-image:linear-gradient(transparent 35%,#150e27),url(' +
      src + ')"><span>卷' + chapter + '　' + place + '</span><strong>' + title + '</strong></div>' +
      paragraphs.map(text => '<p>' + text + '</p>').join('') + '</article>' +
      row(btn('prevStory', '上一页', 'sub', storyPage ? '' : 'disabled'),
        '<span>' + (storyPage + 1) + ' / ' + story.length + '</span>',
        btn(storyPage === story.length - 1 ? 'back' : 'nextStory',
          storyPage === story.length - 1 ? '合卷' : '下一页', 'primary')));
}
let beforeBoard;
function show(to) {
  if (to === 'board' && !window.Realm && !window.ScoreCloud) return;
  if (to === 'board' && page !== 'board') beforeBoard = {page, quickPage};
  if (to === 'wardrobe' && page !== 'wardrobe') preview = fitting===5 ? Regalia.selected() : meta.outfit[fitting];
  if (to === 'story' && page !== 'story') storyPage = 0;
  if (to !== quickPage) quickPage = '';
  if (to !== 'bindings') captureKey = '';
  home.inert = Boolean(to);
  if (!to) {
    page = '';
    overlay.hidden = true;
    panel.innerHTML = '';
    return;
  }
  page = to;
  let html = '';
  switch (page) {
    case 'board': html = Board.layout(); break;
    case 'wardrobe': html = wardrobePanel(); break;
    case 'bindingCard': html = fatePanel(); break;
    case 'training': html = trainingPanel(); break;
    case 'tactics': html = tacticsPanel(); break;
    case 'story':
      html = storyPanel();
      break;
    case 'fate':
      html = panelTitle(
        '选择本局命格',
        '<p>四选一　·　选定后本局不可更换</p><div class="choices">' +
          Object.entries(fates).map(([id, f], i) =>
            btn('fate-' + id,
              '<small>' + (i + 1) + '</small><i>' + icon(f.glyph) + '</i><h3>' + f.name +
              '</h3><p>' + f.text + '</p><b>' + (f.life ? '无限复活' : '死亡即结束') + '</b>',
              'option', 'style="--color:' + f.color + '"'),
          ).join('') + '</div>',
      );
      break;
    case 'traits':
      html = panelTitle(
        lords[region()] + ' · 当前状态',
        activeTraits(boss())
          .map(([name, glyph, desc]) =>
            lineRow(
              '<div class="info"><i>' +
                icon(glyph) +
                '</i><div>' +
                name +
                '<small>' +
                desc +
                '</small></div></div>',
              '',
            ),
          )
          .join('') + row(btn('resume', '继续战斗', 'primary')),
      );
      break;
    case 'marks':
      html = markPanel();
      break;
    case 'market':
      html = marketPanel();
      break;
    case 'forms':
      html = formPanel();
      break;
    case 'bindings':
      html = bindingsPanel();
      break;
    case 'manuals':
      html = skillPanel(false);
      break;
    case 'profile':
      html = profile();
      break;
    case 'skills':
      html = skillList();
      break;
    case 'pause':
      html = panelTitle(
        '旅途小憩',
        '<p>第 ' +
          (G.stage + 1) +
          ' 境 · ' +
          regions[region()] +
          '　 /　等级 ' +
          G.level +
          '</p>' +
          runStats() +
          '<div class="menuGrid">' + [
            ['profile','角色属性'],['training','属性加点'],['manuals','剑技修行'],['skills','技能联动'],
            ['forms','被动剑谱'],['bindingCard','本局命格'],['wardrobe','行装阁'],['achievements','旅途成就'],
            ['gallery','收藏图鉴'],...((window.Realm || window.ScoreCloud) ? [['board','天地榜']] : []),['story','故事卷轴'],['settings','游戏设置'],['slots','游戏存档'],
            ...(fate().pilot ? [['tactics','自动策略']] : []),['share','分享']
          ].map(([k,name])=>btn(k,name,'sub')).join('')+'</div>' +
          row(btn('home', '保存并返回'), btn('resume', '继续旅程', 'primary')),
        false,
      );
      break;
    case 'slots':
      html = slotPanel();
      break;
    case 'gallery':
      html = gallery();
      break;
    case 'shareLink':
      html = panelTitle(
        '分享游戏',
        '<p>复制以下试玩链接</p><input id="shareURL" readonly value="' +
          publicURL +
          '">' +
          row(btn('back', '返回')),
      );
      break;
    case 'confirmSlot':
      html = panelTitle(
        pending === 'fresh'
          ? '开启新旅程'
          : pending.startsWith('write')
            ? '覆盖存档 ' + (+pending.at(-1) + 1)
            : '读取存档 ' + (+pending.at(-1) + 1),
        '<p>' +
          (pending === 'fresh'
            ? '将替换自动续玩进度，保留金币、成就和手动存档。'
            : pending.startsWith('write')
              ? '该槽位的旧进度将被当前进度替换。'
              : '旅程和金币回到存档时刻。成就、收藏和设置保留。') +
          '</p>' +
          row(btn('back', '取消'), btn('acceptSlot', '确认', 'primary')),
      );
      break;
    case 'over':
      html = panelTitle(
        '旅程结束',
        '<p>第 ' +
          (G.stage + 1) +
          ' 境 · ' +
          regions[region()] +
          '　 /　最远 ' +
          meta.best +
          ' m</p>' +
          runStats() +
          '<p>' + fate().name + ' · 本局已结束，剩余金币已保留</p>' +
          row(btn('home', '返回标题'), btn('again', '再来一次', 'primary')) +
          row(btn('achievements', '旅途成就', 'link')),
        false,
      );
      break;
    case 'record': {
      const current = checkpoint?.state;
      const best = max(meta.best, current ? distance(current) : 0);
      html = panelTitle(
        '旅途记录',
        '<div class="stats">' +
          score('最远路程', best + ' m') +
          score('出发次数', meta.runs) +
          score('持有金币', meta.bank) +
          '</div>' +
          [
            ['累计击败', meta.kills],
            ['讨伐鬼将', meta.bosses],
            ['最高连击', max(meta.combo, current?.longest || 0)],
          ]
            .map(([a, b]) => lineRow(a, '<b>' + b + '</b>'))
            .join('') +
          (current
            ? row(btn('slots', '游戏存档'), btn(mode === 'pause' ? 'resume' : 'start', '继续旅程', 'primary'))
            : ''),
      );
      break;
    }
    case 'achievements':
      html = achievements();
      break;
    case 'settings':
      html = panelTitle(
        '游戏设置',
        (window.PixelHD ? PixelHD.options() : '') +
        volumeRow('music', '背景音乐') +
          volumeRow('sfx', '动作音效') +
          [['shake', '画面震动']]
            .map(([key, name]) => {
              const on = meta[key] && (key === 'shake' || !meta.muted);
              return lineRow(name, btn(key, on ? '开' : '关', 'sub' + (on ? ' active' : '')));
            })
            .join('') +
          (!$('.fullscreen').hidden ? lineRow('全屏显示', btn('full', '切换')) : '') +
          row(btn('bindings', '按键设置', 'primary')) +
          '<p style="margin-top:9rem">' +
          (storage ? '旅程进度自动保存在当前浏览器' : '存储不可用，进度仅保留在本页') +
          '</p>',
      );
      break;
    case 'help':
      html = panelTitle(
        '操作指南',
        [
          ['pad', '移动', '摇杆走位　/　' + ['up', 'down', 'left', 'right'].map(keyLabel).join(' ')],
          ['sword', '连斩', '按住刀键连续攻击　/　' + keyLabel('attack')],
          ['lift', '上挑', '挑空小怪，出招时可招架　/　' + keyLabel('lift')],
          ['jump', '二段跳', '跳起后再按一次　/　' + keyLabel('jump')],
          ['book', '剑技', '击败首领习得，升级加点　/　' + keyLabel('manuals')],
          ['fire', '技能槽', '最多装配四招　/　' + slotKeys.slice(0, 4).map(keyLabel).join(' ')],
        ]
          .map(([glyph, title, desc]) =>
            lineRow('<i>' + icon(glyph) + title + '</i>', '<span>' + desc + '</span>'),
          )
          .join('') +
          '<p>点击头像或按 ' +
          keyLabel('profile') +
          ' 查看属性　·　' +
          keyLabel('auto') +
          ' 自动战斗（天才少年或我全要）　·　' +
          keyLabel('bindings') +
          ' 按键设置</p>',
      );
      break;
    case 'level':
      html = panelTitle(
        '习得新技',
        '<p>等级 ' +
          G.level +
          '　·　属性点 +1　·　选择一项本局强化</p><div class="choices">' +
          G.cards
            .map((k, i) => {
              const [name, glyph, col, , desc] = abilities[k];
              return card('pick' + i, name, glyph, col, desc, ' <small>Lv.' + (skill(k) + 1) + '</small>');
            })
            .join('') +
          '</div>',
        false,
      );
      break;
    case 'camp':
      if (pendingStudy()) {
        html = skillPanel(true);
        break;
      }
      html = panelTitle(
        '鬼将已破',
        '<p>斩获 40 金币　·　择一祝福，前往' +
          regions[(G.stage + 1) % 3] +
          '</p><div class="choices">' +
          card('rest', '灵泉', 'heart', '#ff9884', '回满全部体力') +
          card('edge', '淬剑', 'sword', '#ffd66a', '本局伤害提升 16%') +
          card('gift', '神佑', 'shield', '#85ffff', '充满灵力并获得一层护盾') +
          '</div>',
        false,
      );
      break;
  }
  panel.className = 'panel ' + (page === 'help' ? 'guide' : page);
  if (page === 'manuals' || (page === 'camp' && pendingStudy())) panel.classList.add('academy');
  if (page === 'level' || page === 'camp') html += choiceTools();
  panel.innerHTML = html;
  for (const el of panel.querySelectorAll('canvas[data-foe]')) {
    const key = el.dataset.foe,
      isLord = key.startsWith('boss'),
      ctx = el.getContext('2d');
    if (window.PixelHD?.active) {
      el.width=192;el.height=160;ctx.scale(2,2);
    }
    ctx.translate(48, 74);
    const zoom = isLord ? 0.9 : key === 'slime' ? 2.6 : beasts[key] ? 1.43 : 1.55;
    ctx.scale(zoom, zoom);
    Actors.enemy(ctx, isLord ? 'boss' : key, 0, 0, 1, 'idle', 0, 0, isLord ? +key.at(-1) : 0);
  }
  if (G?.auto && (page === 'level' || page === 'camp'))
    panel.querySelector('[data-cmd="' + suggested + '"]')?.classList.add('preferred');
  overlay.hidden = false;
  if (page === 'board') Board.open(panel);
}
function back() {
  if (page === 'board' && !quickPage && beforeBoard?.page) {
    quickPage = beforeBoard.quickPage;
    show(beforeBoard.page);
    return;
  }
  if (quickPage === page && page) {
    changeMode('run');
    return;
  }
  if (page === 'bindings') {
    show('settings');
    return;
  }
  if (page === 'confirmSlot') {
    show('slots');
    return;
  }
  if (page === 'market' || page === 'marks' || page === 'traits') {
    changeMode('run');
    return;
  }
  if (mode === 'pause' || mode === 'over') {
    show(mode);
    return;
  }
  show('');
}
function pause() {
  if (mode !== 'run' || G.fallen || G.end) return;
  changeMode('pause');
}
function command(cmd) {
  if (window.Realm?.action(cmd)) return;
  if (window.PixelHD && cmd.startsWith('art-')) return PixelHD.choose(cmd.slice(4));
  if (page === 'fate') {
    if (cmd === 'back') return back();
    if (cmd.startsWith('fate-') && Object.hasOwn(fates, cmd.slice(5))) embark(cmd.slice(5));
    return;
  }
  if (page === 'bindings') {
    bindingCommand(cmd);
    return;
  }
  if (cmd === 'bindings') {
    show('bindings');
    return;
  }
  if ((page === 'manuals' || (page === 'camp' && pendingStudy())) && skillCommand(cmd)) return;
  if (cmd === 'share') {
    shareGame();
    return;
  }
  if (cmd === 'slots' || cmd === 'gallery') {
    category = folio = 0;
    show(cmd);
    return;
  }
  if (page === 'slots' || page === 'confirmSlot') {
    if (cmd !== 'back') {
      slotCommand(cmd);
      return;
    }
  }
  if (page === 'wardrobe' && cmd !== 'back') {
    if (cmd.startsWith('fit-')) {
      fitting=Number(cmd.slice(4));
      preview=fitting===5 ? Regalia.selected() : meta.outfit[fitting];
    } else if (cmd.startsWith('try-')) preview=Number(cmd.slice(4));
    else if (cmd==='inspect') return PixelHD.inspect(Regalia.previewLook(fitting,preview));
    else if (cmd==='pose') { Regalia.cycle(); return; }
    else if (cmd==='wear' && unlocked(fitting===5 ? 1 : fitting,preview)) {
      if (fitting===5) meta.outfit[1]=meta.outfit[3]=preview;
      else meta.outfit[fitting]=preview;
      dress();
      save();
      Sound.fx('learn');
    }
    show('wardrobe');
    return;
  }
  if (page === 'achievements' && cmd.startsWith('tier-')) {
    tier=+cmd.at(-1);
    show('achievements');
    return;
  }
  if (page === 'story' && (cmd === 'prevStory' || cmd === 'nextStory')) {
    storyPage = clamp(storyPage + (cmd === 'nextStory' ? 1 : -1), 0, story.length - 1);
    show('story');
    return;
  }
  if (page === 'achievements' && cmd.startsWith('chapter-')) {
    chapter = Number(cmd.slice(8));
    show('achievements');
    return;
  }
  if (page === 'gallery' && cmd === 'achievements') {
    chapter = [2, 2, 2, 4, 3, 3, 1][category];
    show('achievements');
    return;
  }
  if (page === 'gallery' && cmd !== 'back') {
    if (cmd.startsWith('tab')) {
      category = +cmd.at(-1);
      folio = 0;
    } else {
      const pages = ceil(Object.keys(collections[category][2]).length / 8);
      folio = (folio + pages + (cmd === 'nextLeaf' ? 1 : -1)) % pages;
    }
    show('gallery');
    return;
  }
  if (page === 'marks' && cmd === 'moreMarks') {
    markPage++;
    show('marks');
    return;
  }
  if (['marks', 'prevBook', 'nextBook'].includes(cmd)) {
    pause();
    if (mode === 'pause') {
      markPage = 0;
      bookPage = cmd === 'marks' ? 0 : cmd === 'nextBook' ? (bookPage % 7) + 1 : ((bookPage + 5) % 7) + 1;
      show('marks');
    }
    return;
  }
  if (cmd === 'market') {
    pause();
    if (mode === 'pause') show('market');
    return;
  }
  if (cmd === 'manuals' && mode === 'run') {
    openShortcut(cmd);
    return;
  }
  if ((cmd === 'manuals' || cmd === 'forms') && mode === 'pause') {
    show(cmd);
    return;
  }
  if (page === 'market' && cmd.startsWith('stall')) {
    stall = Number(cmd.slice(-1));
    show('market');
    return;
  }
  if (page === 'training' && cmd.startsWith('stat-')) {
    if (train(cmd.slice(5))) {
      Sound.fx('gem');
      save();
      show('training');
    }
    return;
  }
  if (page === 'market' && (cmd === 'contract' || /^(order|autoBuy)-/.test(cmd))) {
    if (cmd === 'contract') {
      if (G.contract > 0) G.renew = !G.renew;
      else if (signContract()) fillOrders();
    } else if (cmd.startsWith('autoBuy-')) toggleOrder(cmd.slice(8));
    else if (!buyMark(cmd.slice(6))) return;
    Sound.fx('buy');
    save();
    show('market');
    return;
  }
  Sound.start();
  if (!['start', 'again', 'mute'].includes(cmd)) Sound.fx('tap');
  switch (cmd) {
    case 'auto':
      togglePilot();
      break;
    case 'profile':
    case 'training':
    case 'bindingCard':
    case 'tactics':
    case 'skills':
      if (mode === 'run') openShortcut(cmd);
      else if (mode === 'pause') show(cmd);
      break;
    case 'wardrobe':
      show(cmd);
      break;
    case 'plan0':
    case 'plan1':
    case 'plan2':
      meta.style = Number(cmd.slice(-1));
      save();
      show('tactics');
      break;
    case 'reroll': {
      if (!rerollCards()) break;
      save();
      show('level');
      break;
    }
    case 'mute':
      if (!meta.music && !meta.sfx) {
        meta.music = meta.sfx = true;
        meta.musicVol ||= 50;
        meta.sfxVol ||= 50;
        meta.muted = false;
      } else meta.muted = !meta.muted;
      audioSettings();
      Sound.fx('tap');
      save();
      break;
    case 'full':
      toggleScreen();
      break;
    case 'music':
    case 'sfx':
    case 'shake':
      if (meta.muted && cmd !== 'shake') {
        meta.muted = false;
        meta.music = meta.sfx = false;
      }
      meta[cmd] = !meta[cmd];
      if (cmd !== 'shake' && meta[cmd] && !meta[cmd + 'Vol']) meta[cmd + 'Vol'] = 50;
      audioSettings();
      save();
      show('settings');
      break;
    case 'start':
      embark();
      break;
    case 'again':
      show('fate');
      break;
    case 'traits':
      if (boss() && !G.cut) {
        pause();
        if (mode === 'pause') show('traits');
      }
      break;
    case 'pause':
      pause();
      break;
    case 'resume':
      changeMode('run');
      break;
    case 'home':
      save();
      changeMode('title');
      fade();
      break;
    case 'back':
      back();
      break;
    case 'board':
    case 'story':
    case 'achievements':
    case 'record':
    case 'settings':
    case 'help':
      show(cmd);
      break;
    case 'tonic':
      if (mode !== 'pause' || page !== 'market' || G.p.hp >= G.p.max) break;
      if (meta.bank < 10) {
        toast('金币不足');
        break;
      }
      meta.bank -= 10;
      heal(30);
      save();
      Sound.fx('buy');
      show('market');
      break;
    case 'rest':
    case 'gift':
    case 'edge':
      if (mode !== 'camp' || pendingStudy()) return;
      if (cmd === 'rest') heal(G.p.max);
      if (cmd === 'gift') {
        G.p.energy = 100;
        G.ward = 1;
      }
      if (cmd === 'edge') G.boons++;
      nextStage();
      fade();
      Sound.fx('learn');
      changeMode('run');
      break;
    default:
      if (cmd.startsWith('pick') && mode === 'level') {
        const k = G.cards[+cmd.slice(-1)];
        if (k) {
          acknowledge(k, cmd);
        }
      }
  }
}
stage.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-cmd]');
  if (ready && b && !b.disabled && !b.closest('[hidden]') && (overlay.hidden || overlay.contains(b)))
    command(b.dataset.cmd);
});
function setText(el, text) {
  if (el.textContent !== String(text)) el.textContent = text;
}
const ui = { actions: $('#actions'), stick: $('#stick') };
for (const name of [
  '.hp>div',
  '.hp strong',
  '.energy>div',
  '.xp>div',
  '#level',
  '#meters',
  '#region',
  '#money strong',
  '#boss',
  '#boss span',
  '#traits',
  '#finisher',
  '#boss .bar>div',
  '#hint',
  '#streak',
])
  ui[name] = $(name);
const autoButton = $('#auto');
function activeTraits(e) {
  const list = [
    lordTraits[region()],
    ...Object.keys(combatStates)
      .filter((k) => e[k] > 0)
      .map((k) => combatStates[k]),
  ];
  if (e.scale < 1) list.push(['初途', 'feather', '生命与伤害降低 ' + round((1 - e.scale) * 100) + '%']);
  if (e.phase >= 2) list.push(lordTraits[3]);
  if (e.phase >= 3) list.push(lordTraits[4]);
  if (e.mark > 0) list.push(lordTraits[5]);
  return list;
}
function hud() {
  feedHUD();
  markHud();
  autoButton.hidden = !fate().pilot;
  setText($('#fateBadge'), fate().name + (fate().power ? ' +' + bannerBonus() : ''));
  setText(autoButton.querySelector('span'), G.auto ? '自动中' : '自动战斗');
  autoButton.classList.toggle('enabled', !!G.auto);
  autoButton.setAttribute('aria-pressed', String(!!G.auto));
  const p = player(),
    e = boss();
  const bar = (selector, value) =>
    (ui[selector].style.transform = 'scaleX(' + clamp(value, 0, 1).toFixed(3) + ')');
  setText(ui['.hp strong'], p.hp + ' / ' + p.max);
  bar('.hp>div', p.hp / p.max);
  bar('.energy>div', p.energy / 100);
  bar('.xp>div', G.xp / xpNeed());
  setText(ui['#level'], 'Lv. ' + G.level);
  setText(ui['#meters'], distance());
  setText(ui['#region'], regions[region()]);
  setText(ui['#money strong'], meta.bank);
  seals.forEach((v, i) => v.classList.toggle('lit', i < G.seals && (G.seals !== 3 || G.revive)));
  if (e && ui['#boss'].hidden) preloadSky(G.stage + 1);
  ui['#boss'].hidden = !e;
  // Keep the fight readable if someone is forced against an arena wall.
  const left = min(p.x, e?.x ?? p.x) - G.cam,
    right = max(p.x, e?.x ?? p.x) - G.cam;
  ui.actions.classList.toggle('obscured', right > W - 168);
  ui.stick.classList.toggle('obscured', left < 81);
  if (e) {
    setText(
      ui['#boss span'],
      lords[region()] + ' · ' + ['', '壹', '贰', '叁'][e.phase] + '　' + Math.ceil(e.hp) + ' / ' + e.max,
    );
    bar('#boss .bar>div', e.hp / e.max);
    const traits = ui['#traits'],
      stamp = e.scale + '-' + region() + '-' + e.phase + '-' + (e.mark > 0) + '-' + (e.armor > 0);
    if (traits.dataset.stamp !== stamp) {
      traits.dataset.stamp = stamp;
      traits.innerHTML = activeTraits(e)
        .map(([name, glyph, desc]) => '<i title="' + name + ' · ' + desc + '">' + icon(glyph) + '</i>')
        .join('');
    }
  }
  const result = ui['#finisher'],
    summary = G.finisher;
  result.hidden = !summary;
  if (summary) {
    const [name, , color] = legends[summary.k];
    setText(result.firstElementChild, name + ' · 总伤害');
    setText(result.lastElementChild, summary.damage.toLocaleString('en-US'));
    result.style.setProperty('--tone', color);
    result.style.opacity = min(1, summary.life * 3);
  }
  setText(ui['#streak'], G.streak > 2 ? G.streak + ' 连击' : '');
  setText(ui['#hint'], G.hint);
  ui['#hint'].style.opacity = G.hintTime > 0 && !summary ? '1' : '0';
  artHud();
}

document.getElementById('seals').innerHTML = '<b></b><b></b><b></b>';
const seals = [...document.querySelectorAll('#seals b')];
function updateInput() {
  const down = new Set([...pointers.values(), ...[...keys].map((key) => slotAction(actionFor(key)))]);
  input.x = Number(down.has('right')) - Number(down.has('left')) || stickInput;
  input.depth = Number(down.has('down')) - Number(down.has('up')) || stickY;
  input.attack = down.has('attack');
  window.Realm?.controls();
  for (const el of actButtons) el.classList.toggle('pressed', down.has(el.dataset.act));
  nub.style.transform = 'translate(' + round(input.x * 14) + 'rem,' + round(input.depth * 14) + 'rem)';
}
function press(k) {
  if (window.Realm) return Realm.press(k);
  if (G.cut || disabled(G.p)) return;
  if (slotKeys.includes(k)) {
    k = G.deck[slotKeys.indexOf(k) % 4];
    if (!k) {
      hint('空槽位 · 击败首领后可习得剑技', 1);
      return;
    }
  }
  manual();
  if (arts[k] && k !== 'dash' && k !== 'cast') {
    if (G.cool[k] > 0) hint(arts[k][0] + '冷却中', 0.8);
    else if (k === 'mend' && G.p.hp === G.p.max && !afflicted()) hint('体力已满', 0.8);
    else if (k === 'storm' && !G.enemies.some((e) => e.hp > 0 && abs(e.x - G.p.x) < W * 0.65))
      hint('范围内没有敌人', 0.8);
    else G.artQueue[k] = true;
    return;
  }
  if (k === 'attack') input.strike = 0.16;
  else if (k === 'cast' && G.p.energy < 100) {
    hint('连斩积蓄灵力，蓝条满后释放', 1.45);
    Sound.fx('error');
  } else if (k) input[k] = 0.16;
}
function resetInput() {
  keys.clear();
  pointers.clear();
  stickId = null;
  stickInput = stickY = 0;
  stick.style.left = stick.style.bottom = '';
  input.strike = input.jump = input.dash = input.cast = 0;
  updateInput();
}
function point(e) {
  const u = parseFloat(document.documentElement.style.fontSize);
  return portrait ? [e.clientY / u, (innerWidth - e.clientX) / u] : [e.clientX / u, e.clientY / u];
}
function moveStick(e) {
  const [x, y] = point(e),
    dx = x - stickX,
    dy = y - stickOriginY,
    d = max(14, hypot(dx, dy));
  stickInput = abs(dx) < 2 ? 0 : clamp((dx / d) * 1.35, -1, 1);
  stickY = abs(dy / d) < 0.26 ? 0 : clamp(dy / d, -1, 1);
  updateInput();
}
let stickOriginY = 0;
stickArea.addEventListener('pointerdown', (e) => {
  if (mode !== 'run' || stickId !== null) return;
  e.preventDefault();
  manual();
  stickArea.setPointerCapture(e.pointerId);
  stickId = e.pointerId;
  const [x, y] = point(e),
    r = stick.getBoundingClientRect();
  const u = parseFloat(document.documentElement.style.fontSize);
  stickX = portrait ? (r.top + r.height / 2) / u : (r.left + r.width / 2) / u;
  stickOriginY = portrait ? (innerWidth - r.left - r.width / 2) / u : (r.top + r.height / 2) / u;
  if (hypot(x - stickX, y - stickOriginY) > 36) {
    stickX = clamp(x, 30, W * 0.46);
    stickOriginY = clamp(y, H * 0.34, H - 30);
    stick.style.left = stickX - 28.5 + 'rem';
    stick.style.bottom = H - stickOriginY - 28.5 + 'rem';
  }
  moveStick(e);
});
stickArea.addEventListener('pointermove', (e) => {
  if (e.pointerId === stickId) moveStick(e);
});
for (const el of actButtons)
  el.addEventListener('pointerdown', (e) => {
    if (mode !== 'run') return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, el.dataset.act);
    press(el.dataset.act);
    updateInput();
  });
function release(e) {
  if (stickId === e.pointerId) {
    stickId = null;
    stickInput = stickY = 0;
    stick.style.left = stick.style.bottom = '';
  }
  pointers.delete(e.pointerId);
  updateInput();
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  window.addEventListener(type, release);
window.addEventListener(
  'pointerdown',
  (e) => {
    touchMode = e.pointerType !== 'mouse';
    if (touchMode) play.classList.remove('keyboard');
    if (ready) Sound.start();
  },
  { capture: true },
);
window.addEventListener('keydown', handleKey);
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  updateInput();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('blur', () => {
  resetInput();
  pause();
});
function saveOnLeave() {
  window.ScoreCloud?.capture(G, true);
  save();
}
window.addEventListener('pagehide', saveOnLeave);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    saveOnLeave();
    Sound.scene('pause');
  } else if (mode === 'title') Sound.scene('title');
  else if (mode === 'camp') Sound.scene('rest');
  else if (mode === 'level' || mode === 'run') Sound.scene(G.arena ? 'boss' : 'road');
});
window.addEventListener('resize', () => {
  resize();
  resetInput();
});
document.addEventListener('fullscreenchange', fullscreenIcon);
document.addEventListener('webkitfullscreenchange', fullscreenIcon);

const tick = 1 / 120;
let previous = 0,
  elapsed = 0;
function frame(now) {
  // A rendering exception must not cancel the next simulation frame.
  requestAnimationFrame(frame);
  const dt = min(0.08, (now - previous) / 1000);
  previous = now;
  T += dt;
  tickChoice(dt);
  if (page === "wardrobe") paintModel();
  // Menus freeze both world and simulation. Redraw if the viewport changed.
  if (mode !== 'run' && mode !== 'title' && frame.lastMode === mode && skyKey) return;
  frame.lastMode = mode;
  labels.clearRect(0, 0, labels.canvas.width, labels.canvas.height);
  c.clearRect(0, 0, W, H);
  if (mode === 'title') titleScene();
  else {
    if (mode === 'run') {
      if (window.Realm) Realm.frame();
      else if (!document.hidden) elapsed += dt;
      while (elapsed >= tick && mode === 'run') {
        step(tick);
        elapsed -= tick;
      }
      if (mode === 'run') {
        hud();
        if (!window.Realm && now - lastSaved > 1000) {
          save();
          lastSaved = now;
        }
      }
    } else elapsed = 0;
    renderRun();
  }
}
async function boot() {
  if (window.ScoreCloud) {
    $('.homeNav').insertAdjacentHTML('beforeend', '<b></b><button data-cmd="board">' + icon('podium') + '天地榜</button>');
    Board.init();
    void ScoreCloud.flush();
  }
  if (window.PixelHD) PixelHD.init();
  resize();
  audioSettings();
  fullscreenIcon();
  dress();
  await Promise.all([loadArt('sunset'), loadArt('maple'), loadArt('pines'), $('h1 img').decode()]);
  document.getElementById('veil').className = '';
  ready = true;
  changeMode('title');
  requestAnimationFrame(frame);
  window.Realm?.connect();
  fade();
}
boot().catch(() => toast('场景加载失败，请检查游戏资源并刷新'));
// While one finger is held on the stick, secondary touches may not emit click.
stage.addEventListener('pointerdown', (e) => {
  if (e.isPrimary || e.pointerType !== 'touch' || !ready) return;
  const target = e.target.closest('button[data-cmd]');
  if (!target || target.disabled || (!overlay.hidden && !overlay.contains(target))) return;
  e.preventDefault();
  command(target.dataset.cmd);
});
