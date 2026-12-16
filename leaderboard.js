const Board = (() => {
  const remote = window.Realm;
  const api = '/api/v1';
  let player;
  const enabled = () => remote.profile.joined;
  const offline = () => navigator.onLine === false;
  function init() { player = remote.profile; }
  const metrics = { distance: '最远旅程', kills: '斩妖榜', bossKills: '鬼将榜' };
  const integer = n => Number.isSafeInteger(n) && n >= 0;
  const validName = s => typeof s === 'string' && /^[\p{Script=Han}A-Za-z0-9_]{2,12}$/u.test(s);
  const messages = {
    400: '榜单参数有误', 401: '身份失效，请刷新页面', 429: '请求频繁，请稍后再试',
  };
  function errorText(error) {
    return offline() ? '网络未连接，请稍后刷新' : messages[error?.status] || '天地榜暂时无法访问';
  }
  const failure = status => Object.assign(new Error('Board request failed'), {status});
  async function request(path, method = 'GET', body) {
    if (offline()) throw failure(0);
    const headers = {};
    const data = body && JSON.stringify(body);
    if (data) {
      if (new TextEncoder().encode(data).length > 4096) throw failure(400);
      headers['Content-Type'] = 'application/json';
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(api + path, { method, headers, body: data,
        signal: controller.signal, credentials: 'same-origin', redirect: 'error', cache: 'no-store' });
      if (!response.ok) throw failure(response.status);
      return response.status === 204 ? null : await response.json();
    } finally { clearTimeout(timeout); }
  }
  async function rename(nickname) {
    const reason = nicknameError(nickname);
    if (reason) throw Error(reason);
    if (Date.now() < player.renameAt) throw failure(429);
    const current = player;
    const data = await request('/players/me', 'PATCH', {nickname});
    if (current !== player || data?.nickname !== nickname) throw failure(502);
    Object.assign(player, {nickname, renameAt: Date.now() + 86400000});
  }
  function currentRun() { return G || checkpoint?.state; }

  let root, metric = 'distance', fateFilter = '', revision = 0;
  const active = () => root?.isConnected && page === 'board';
  const get = selector => root.querySelector(selector);
  const tabs = (group, entries) => '<div class="rankTabs">' + entries.map(([id,text]) =>
    '<button class="school" data-' + group + '="' + id + '">' + text + '</button>').join('') + '</div>';
  function layout() {
    return panelTitle('天地榜', `
      <div id="ranks">
        ${tabs('metric', Object.entries(metrics))}
        ${tabs('filter', [['','全部'], ...Object.entries(fates).map(([id,f])=>[id,f.name])])}
        <div class="rankRow rankHead"><span>名次</span><span>玩家昵称</span><span>命格</span><span>成绩</span></div>
        <div class="rankList" tabindex="0" aria-label="榜单"></div>
        <div class="rankMine"></div>
        <div class="rankTools">
          <canvas width="32" height="32"></canvas>
          <div class="rankProfile"><strong></strong><small></small></div>
          <button data-task="edit">修改昵称</button>
          <button data-task="toggle"></button>
          <button data-task="refresh">刷新</button>
        </div>
        <form hidden><input aria-label="昵称" placeholder="2～12 字昵称" autocomplete="off" maxlength="24">
          <button type="submit">确认修改</button><button type="button" data-task="cancel">取消</button></form>
        <div class="rankNotice" role="status"></div>
      </div>`);
  }
  function showProfile() {
    if (!active()) return;
    get('strong').textContent = player.nickname || '无名旅人';
    get('small').textContent = player.playerId ? '编号 ' + player.playerId : '尚未获得编号';
    get('[data-task=toggle]').textContent = enabled() ? '参榜 · 开' : '参榜 · 关';
  }
  function notice(text) {
    if (active()) get('.rankNotice').textContent = text;
  }
  function status() {
    const run = currentRun();
    if (!enabled()) return '已停止上传，已上传纪录不会自动删除';
    if (offline()) return errorText();
    return run && !remote.rated ? '手动读档旅程不参榜' : '云端认证 · 每 24 小时可改名一次';
  }
  function rankRow(data, personal = false) {
    const row = document.createElement('div');
    row.className = 'rankRow';
    if (personal || data.playerId === player.playerId) row.classList.add('myRank');
    const score = data.score.toLocaleString('en-US') + (metric === 'distance' ? ' 米' : ' 名');
    const cells = [personal ? '第 ' + data.rank + ' 名' : data.rank, data.nickname, fates[data.fate].name, score];
    for (const text of cells) {
      const cell = document.createElement('span');
      cell.textContent = text;
      row.append(cell);
    }
    row.children[2].style.color = fates[data.fate].color;
    if (!personal && data.rank <= 3) {
      row.classList.add('place' + data.rank);
      row.firstChild.insertAdjacentHTML('afterbegin', icon(['','crown','star','shield'][data.rank]));
    }
    return row;
  }
  async function query(m, f, mine) {
    const params = new URLSearchParams({metric:m, limit:'100'});
    if (f) params.set('fate', f);
    const data = await request('/leaderboard' + (mine ? '/me' : '') + '?' + params);
    if (data?.metric !== m || data.fate !== (f || null) || !Array.isArray(data.items) ||
        data.items.length > 100 || !data.items.every(item => integer(item?.rank) && item.rank > 0 &&
          integer(item.playerId) && validName(item.nickname) && Object.hasOwn(fates, item.fate) &&
          (!f || item.fate === f) && integer(item.score) && (!mine || item.playerId === player.playerId)))
      throw failure(502);
    return data.items;
  }
  async function refresh() {
    const ticket = ++revision;
    const valid = () => active() && ticket === revision;
    for (const button of root.querySelectorAll('.rankTabs button'))
      button.setAttribute('aria-pressed', button.dataset.metric === metric || button.dataset.filter === fateFilter);
    const list = get('.rankList'), mine = get('.rankMine');
    list.scrollTop = 0;
    list.textContent = '正在查阅天地榜…';
    mine.textContent = '我的名次 · 查询中';
    showProfile();
    notice(status());
    const publicRows = query(metric, fateFilter, false).then(items => {
      if (!valid()) return;
      if (!items.length) list.textContent = '暂无人登榜';
      else list.replaceChildren(...items.map(item => rankRow(item)));
    }).catch(error => { if (valid()) list.textContent = errorText(error); });
    try {
      const [item] = await query(metric, fateFilter, true);
      if (!valid()) return;
      if (item) mine.replaceChildren(rankRow(item, true));
      else mine.textContent = '尚未上榜 · 踏上旅程，留下你的名字';
    } catch (error) {
      if (valid()) { mine.textContent = errorText(error); showProfile(); }
    }
    await publicRows;
  }
  function open(panel) {
    root = panel.querySelector('#ranks');
    const form = get('form'), field = get('input'), tools = get('.rankTools');
    Actors.portrait(get('canvas').getContext('2d'),0,0);
    function editing(on) {
      form.hidden = !on;
      tools.hidden = on;
      if (on) { field.value = player.nickname; field.select(); }
    }
    root.onclick = e => {
      const button = e.target.closest('button');
      if (!button) return;
      const d = button.dataset;
      if (d.metric || d.filter !== undefined) {
        metric = d.metric || metric;
        fateFilter = d.filter ?? fateFilter;
        refresh();
      } else if (d.task === 'refresh') refresh();
      else if (d.task === 'toggle') {
        const joined = !enabled();
        if (!remote.send('participate', joined)) return notice('连接已断开，请重连后再试');
        remote.profile.joined = joined;
        showProfile();
        if (enabled()) refresh();
        else notice(status());
      } else if (d.task === 'cancel') { editing(false); notice(status()); }
      else if (d.task === 'edit') {
        editing(true);
        notice('2～12 字，至少一个汉字或英文字母 · 每 24 小时一次');
      }
    };
    form.onsubmit = async e => {
      e.preventDefault();
      const button = form.querySelector('button');
      if (button.disabled) return;
      button.disabled = true;
      try {
        await rename(field.value);
        if (!form.isConnected) return;
        editing(false);
        refresh();
        notice('昵称已修改');
      } catch (error) {
        if (!form.isConnected) return;
        notice(error.status === 429 ? '昵称修改冷却中，请满 24 小时再试' :
          nicknameError(field.value) || (error.status === 400 ? '昵称不可用，请更换' : errorText(error)));
      } finally { button.disabled = false; }
    };
    refresh();
  }
  return {init, layout, open};
})();
