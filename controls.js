// One physical key per action. Store only key codes, never UI strings or held state.
const keyGroups = [
  [
    '移动与操作',
    {
      up: ['向上', 'ArrowUp'],
      down: ['向下', 'ArrowDown'],
      left: ['向左', 'ArrowLeft'],
      right: ['向右', 'ArrowRight'],
      lift: ['上挑', 'KeyZ'],
      attack: ['连斩', 'KeyX'],
      jump: ['跳跃', 'KeyC'],
      auto: ['自动战斗', 'KeyT'],
      pick0: ['选第一张', 'Digit1'],
      pick1: ['选第二张', 'Digit2'],
      pick2: ['选第三张', 'Digit3'],
      reroll: ['换一批', 'Digit4'],
    },
  ],
  [
    '主动技能',
    {
      dash: ['槽位 1', 'KeyA'],
      guard: ['槽位 2', 'KeyS'],
      storm: ['槽位 3', 'KeyD'],
      cast: ['槽位 4', 'KeyF'],
      bladeArc: ['槽位 1 · 副键', 'KeyQ'],
      pull: ['槽位 2 · 副键', 'KeyW'],
      glaze: ['槽位 3 · 副键', 'KeyE'],
      mend: ['槽位 4 · 副键', 'KeyR'],
    },
  ],
  [
    '战斗面板',
    {
      profile: ['角色属性', 'KeyM'],
      skills: ['技能联动', 'KeyL'],
      manuals: ['主动技能', 'KeyK'],
      forms: ['被动剑谱', 'KeyJ'],
      marks: ['当前状态', 'KeyV'],
      book: ['状态图鉴', 'KeyN'],
      market: ['增益商店', 'KeyB'],
      traits: ['首领状态', 'KeyY'],
      pause: ['暂停继续', 'KeyP'],
      training: ['属性加点', 'Digit0'],
      bindingCard: ['本局命格', 'Minus'],
      tactics: ['自动策略', 'Equal'],
    },
  ],
  [
    '系统面板',
    {
      settings: ['游戏设置', 'KeyO'],
      bindings: ['按键设置', 'KeyI'],
      help: ['操作指南', 'KeyH'],
      gallery: ['收藏图鉴', 'KeyG'],
      slots: ['游戏存档', 'KeyU'],
      record: ['旅途记录', 'Digit5'],
      achievements: ['旅途成就', 'Digit6'],
      shareLink: ['分享链接', 'Digit7'],
      story: ['故事卷轴', 'Digit8'],
      wardrobe: ['行装阁', 'Digit9'],
      ...((globalThis.Realm || globalThis.ScoreCloud) ? { board: ['天地榜', 'BracketLeft'] } : {}),
    },
  ],
];
// Keep the saved action IDs as primary and secondary bindings for four slots.
const slotKeys = Object.keys(keyGroups[1][1]);
const slotAction = (id) => (slotKeys.includes(id) ? slotKeys[slotKeys.indexOf(id) % 4] : id);
const actionsById = Object.assign({}, ...keyGroups.map((group) => group[1]));
const validCode = (code) =>
  typeof code === 'string' &&
  /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right)|Numpad[0-9]|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash|Backquote)$/.test(
    code,
  );
function loadBindings(saved = {}) {
  const mapping = {};
  for (const [id, [, fallback]] of Object.entries(actionsById)) {
    let code = saved?.[id] ?? fallback;
    // A previous custom layout may already use the newly assigned key.
    if (id === 'board' && !saved?.board && Object.values(mapping).includes(code)) {
      code = Object.values(actionsById).map(([, key]) => key).find(key => !Object.values(mapping).includes(key));
    }
    if (!validCode(code) || Object.values(mapping).includes(code)) return loadBindings();
    mapping[id] = code;
  }
  return mapping;
}
function keyLabel(id) {
  const code = keymap[id];
  return (
    {
      ArrowUp: '↑',
      ArrowDown: '↓',
      ArrowLeft: '←',
      ArrowRight: '→',
      Space: '空格',
      ShiftLeft: '左Shift',
      ShiftRight: '右Shift',
      Minus: '-',
      Equal: '=',
      BracketLeft: '[',
      BracketRight: ']',
      Semicolon: ';',
      Quote: "'",
      Comma: ',',
      Period: '.',
      Slash: '/',
      Backslash: '\\',
      Backquote: '`',
    }[code] || code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num')
  );
}
const actionFor = (code) => Object.keys(keymap).find((id) => keymap[id] === code);
let keyTab = 0,
  captureKey = '',
  quickPage = '';
function bindingsPanel() {
  const tabs = keyGroups.map(([name], i) =>
    btn('keytab-' + i, name, 'sub' + (keyTab === i ? ' active' : '')),
  );
  const cells = Object.entries(keyGroups[keyTab][1]).map(([id, [name]]) =>
    btn(
      'rebind-' + id,
      name + '<kbd>' + (captureKey === id ? '按键…' : keyLabel(id)) + '</kbd>',
      'keyCell' + (captureKey === id ? ' listening' : ''),
    ),
  );
  return panelTitle(
    '按键设置',
    row(...tabs) +
      '<div class="keyGrid">' +
      cells.join('') +
      '</div><p>' +
      (captureKey
        ? '「' + actionsById[captureKey][0] + '」按下新键或点另一个操作互换　·　Esc 取消'
        : '点击操作后按下新键　·　冲突时自动互换　·　即时保存') +
      '</p>' +
      row(btn('keyReset', '恢复默认'), btn('back', captureKey ? '取消' : '完成', 'primary')),
  );
}
function refreshKeys() {
  for (const button of actButtons) {
    const id = button.dataset.act;
    button.querySelector('kbd').textContent = keyLabel(id);
    button.title = keyLabel(id) + ' · ' + (arts[button.dataset.skill]?.[3] || actionsById[id][0]);
  }
  $('.portrait').title = '角色属性 · ' + keyLabel('profile');
  $('#auto').title = '自动战斗 · ' + keyLabel('auto');
}
function bindingCommand(cmd) {
  if (cmd === 'back') {
    if (captureKey) {
      captureKey = '';
      show('bindings');
    } else back();
    return;
  }
  if (captureKey && cmd.startsWith('rebind-')) {
    assignKey(keymap[cmd.slice(7)]);
    return;
  }
  if (cmd.startsWith('keytab-')) keyTab = Number(cmd.at(-1));
  if (cmd.startsWith('rebind-')) captureKey = cmd.slice(7);
  if (cmd === 'keyReset') {
    captureKey = '';
    keymap = loadBindings();
    meta.bindings = keymap;
    save();
    refreshKeys();
    toast('已恢复默认按键');
  }
  show('bindings');
}
function assignKey(code) {
  if (code === 'Escape') {
    bindingCommand('back');
    return;
  }
  if (!validCode(code)) {
    toast('请选择字母、数字、方向键、标点、Shift 或空格');
    return;
  }
  const other = actionFor(code);
  if (other && other !== captureKey) {
    keymap[other] = keymap[captureKey];
    toast('已与「' + actionsById[other][0] + '」交换按键');
  }
  keymap[captureKey] = code;
  captureKey = '';
  meta.bindings = keymap;
  save();
  refreshKeys();
  show('bindings');
}
function openShortcut(id) {
  if (!['run', 'pause', 'title'].includes(mode) || page === 'confirmSlot') return;
  if (mode === 'title' && !(id in keyGroups[3][1])) return;
  if (id === 'tactics' && !fate().pilot) return toast('本局为手动战斗');
  if (id === 'traits' && !boss()) {
    toast('首领战中可查看状态');
    return;
  }
  const target = id === 'book' ? 'marks' : id;
  if (target === 'board' && page === 'board') return back();
  if (page === target && (target !== 'marks' || Boolean(bookPage) === (id === 'book'))) {
    if (quickPage) back();
    else if (mode === 'pause') changeMode('run');
    else show('');
    return;
  }
  const fromGame = mode === 'run' || !!quickPage;
  if (mode === 'run') {
    pause();
    if (mode !== 'pause') return;
  }
  if (id === 'gallery') category = folio = 0;
  if (target === 'marks') {
    markPage = 0;
    bookPage = id === 'book' ? 1 : 0;
  }

  if (target !== 'board' || !page || mode === 'pause' && page === 'pause') quickPage = fromGame ? target : '';
  show(target);
}
function handleKey(e) {
  if (!ready || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
  if (page === 'board' && e.target.tagName === 'INPUT' && e.code !== 'Escape') return;
  const code = e.code,
    id = actionFor(code);
  if (captureKey) {
    e.preventDefault();
    if (!e.repeat) assignKey(code);
    return;
  }
  if (e.target?.matches?.('input') && code !== 'Escape' && (!id || code.startsWith('Arrow'))) return;
  if (page === 'fate') {
    const digit = /^(?:Digit|Numpad)([1-4])$/.exec(code);
    if (!digit && code !== 'Escape') return;
    e.preventDefault();
    if (!e.repeat) command(digit ? 'fate-' + Object.keys(fates)[+digit[1] - 1] : 'back');
    return;
  }
  if (!id && code !== 'Escape' && code !== 'Enter') return;
  if (code === 'Enter' && document.activeElement?.tagName === 'BUTTON') return;
  e.preventDefault();
  if (e.repeat) return;
  touchMode = false;
  play.classList.add('keyboard');
  Sound.start();
  if (code === 'Escape' || id === 'pause') {
    if (mode === 'run') pause();
    else if (page === 'pause') command('resume');
    else if (page && !['over', 'level', 'camp'].includes(page)) back();
    return;
  }
  if (code === 'Enter') {
    if (mode === 'title' && !page) command('start');
    else if (page === 'pause') command('resume');
    else if (page === 'over') command('again');
    else if (mode === 'camp' && pendingStudy()) command('study-' + preferredArt());
    return;
  }
  if (mode === 'run' && G.cut) return;
  if (id === 'auto' && ['run', 'level', 'camp'].includes(mode)) {
    command('auto');
    return;
  }
  if (page === 'story' && (id === 'left' || id === 'right')) {
    command(id === 'left' ? 'prevStory' : 'nextStory');
    return;
  }
  if (page === 'manuals' && (id === 'left' || id === 'right')) {
    command('path-' + ((pathIndex + (id === 'left' ? 3 : 1)) % 4));
    return;
  }
  if (page === 'manuals' && slotKeys.includes(id)) {
    command('slot-' + (slotKeys.indexOf(id) % 4));
    return;
  }
  if (mode === 'camp' && pendingStudy()) {
    if (id === 'left' || id === 'right') command('path-' + ((pathIndex + (id === 'left' ? 3 : 1)) % 4));
    const pick = ['pick0', 'pick1', 'pick2', 'reroll', 'record'].indexOf(id);
    if (pick >= 0) command('study-' + paths[pathIndex][2][pick]);
    return;
  }
  if (mode === 'camp' || mode === 'level') {
    if (id.startsWith('pick')) {
      const i = +id.at(-1);
      if (mode === 'camp') command(['rest', 'edge', 'gift'][i]);
      else if (G.cards[i]) command(id);
    } else if (id === 'reroll' && panel.querySelector('[data-cmd=reroll]')) command(id);
    return;
  }
  if (id in keyGroups[2][1] || id in keyGroups[3][1]) {
    openShortcut(id);
    return;
  }
  if (mode !== 'run' || id.startsWith('pick') || id === 'reroll') return;
  keys.add(code);
  if (['left', 'right', 'up', 'down'].includes(id)) manual();
  else press(id);
  updateInput();
}
