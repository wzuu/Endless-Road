// The identity and outbox live outside every save slot. Only the eight score fields leave the game.
const Board = (() => {
  const remote = window.Realm;
  const api = remote ? '/api/v1' : 'https://endlessroad.3kkk.cn/api/v1';
  const prefix = 'endless-road-leaderboard-';
  const identity = prefix + 'player-v1', pending = prefix + 'pending-v1:', option = prefix + 'disabled';
  const metrics = { distance: '最远旅程', kills: '斩妖榜', bossKills: '鬼将榜' };
  const integer = n => Number.isSafeInteger(n) && n >= 0;
  const validName = s => typeof s === 'string' && /^[\p{Script=Han}A-Za-z0-9_]{2,12}$/u.test(s);
  const uuid = () => crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g,
    c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> (+c / 4)).toString(16));
  const memory = new Map();
  let persistent = true;
  function read(key) {
    if (persistent) {
      try {
        const value = JSON.parse(localStorage.getItem(key));
        memory.set(key, value);
        return value;
      } catch (error) {
        if (error instanceof SyntaxError) return null;
        persistent = false;
      }
    }
    return memory.get(key);
  }
  function write(key, value) {
    if (value == null) memory.delete(key);
    else memory.set(key, value);
    if (!persistent) return;
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch { persistent = false; }
  }
  function validScore(score) {
    return typeof score?.runId === 'string' && /^[a-f0-9-]{36}$/i.test(score.runId) &&
      integer(score.sequence) && score.sequence > 0 && Object.hasOwn(fates,score.fate) &&
      [score.distance,score.kills,score.bossKills,score.playTime,score.revives].every(integer) &&
      Object.keys(score).length === 8;
  }
  function outbox() {
    let keys = [...memory.keys()];
    if (persistent) {
      try { keys = Object.keys(localStorage); } catch { persistent = false; }
    }
    return keys.filter(k => k.startsWith(pending)).map(read).filter(q => q?.owner === player.owner && validScore(q.score));
  }
  // An offline first launch gets a local owner before the server assigns a playerId.
  let player = read(identity);
  if (!remote && !player?.owner) {
    player = { owner: uuid() };
    write(identity, player);
  }
  const enabled = () => remote ? remote.profile.joined : !read(option);
  const offline = () => navigator.onLine === false;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function exclusive(name, job) {
    const key = prefix + name;
    if (navigator.locks) return navigator.locks.request(key, job);
    // Short storage lease for browsers without Web Locks.
    const id = uuid();
    while (read(key)?.until > Date.now()) await sleep(200);
    write(key, {id, until: Date.now() + 12000});
    await sleep(40);
    if (read(key)?.id !== id) return exclusive(name, job);
    try { return await job(); }
    finally { if (read(key)?.id === id) write(key, null); }
  }
  const messages = {
    400: '榜单参数有误', 401: '凭证失效，请重建身份', 409: '旅程进度冲突，请开启新旅程',
    422: '本次成绩未通过校验', 429: '请求频繁，请稍后再试',
  };
  function errorText(error) {
    return offline() ? '网络未连接，联网后自动同步' : messages[error?.status] || '天地榜暂时无法访问';
  }
  const failure = status => Object.assign(new Error('Board request failed'), {status});
  async function request(path, method = 'GET', body, auth = true, keepalive = false) {
    if (offline()) throw failure(0);
    const headers = {};
    const token = player.token;
    if (auth && !remote) {
      if (!token) throw failure(401);
      headers.Authorization = 'Bearer ' + token;
    }
    const data = body && JSON.stringify(body);
    if (data) {
      if (new TextEncoder().encode(data).length > 4096) throw failure(400);
      headers['Content-Type'] = 'application/json';
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(api + path, { method, headers, body: data, keepalive,
        signal: controller.signal, credentials: remote ? 'same-origin' : 'omit', redirect: 'error', cache: 'no-store' });
      if (!response.ok) {
        if (!remote && response.status === 401 && token === player.token) {
          player = {...player, invalid: true, token: null};
          if (read(identity)?.owner === player.owner) write(identity, player);
        }
        throw failure(response.status);
      }
      return response.status === 204 ? null : await response.json();
    } finally { clearTimeout(timeout); }
  }

  let registration, retryTimer, failures = 0, retryAt = 0, warning = '';
  function retry() {
    if (offline() || player.invalid || retryTimer) return;
    const delay = Math.min(300000, 2000 * 2 ** failures++);
    retryAt = Date.now() + delay;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      flush();
    }, delay);
  }
  function register() {
    if (!registration) registration = exclusive('registration', async () => {
      player = read(identity) || player;
      if (player.invalid || player.token || offline() || Date.now() < retryAt) return;
      const data = await request('/players', 'POST', null, false);
      if (!integer(data?.playerId) || !validName(data.nickname) || typeof data.token !== 'string' || !data.token)
        throw failure(502);
      player = { owner: player.owner, playerId: data.playerId, nickname: data.nickname, token: data.token };
      write(identity, player);
      warning = '';
      failures = 0;
    }).finally(() => { registration = null; });
    return registration;
  }
  async function rename(nickname) {
    if (!validName(nickname)) throw new Error('限 2～12 个汉字、字母、数字或下划线');
    if (Date.now() < player.renameAt) throw failure(429);
    const owner = player.owner;
    const data = await request('/players/me', 'PATCH', {nickname});
    if (owner !== player.owner || player.invalid) throw failure(401);
    if (data?.nickname !== undefined && !validName(data.nickname)) throw failure(502);
    player = {...player, nickname: data?.nickname || nickname, renameAt: Date.now() + 86400000};
    if (remote) Object.assign(remote.profile, player);
    else write(identity, player);
  }

  function stats(r) {
    return {fate: r.fate, distance: distance(r), kills: r.kills, bossKills: r.bosses,
      playTime: Math.floor(r.age + 1e-8), revives: r.rank.revives};
  }
  function begin(r) {
    player = read(identity) || player;
    const prior = r.rank;
    r.rank = {runId: uuid(), sequence: 0, revives: prior?.revives || 0,
      owner: prior?.owner || player.owner, start: r.age};
    r.rank.last = JSON.stringify(stats(r));
  }
  let timer, draining, again = false;
  function submit(r, urgent = false) {
    const info = r?.rank;
    if (!info || info.owner !== player.owner || !enabled() || player.invalid || r.age <= info.start) return;
    const values = stats(r), signature = JSON.stringify(values);
    const key = pending + info.runId, previous = read(key);
    if (signature !== info.last) {
      const sequence = Math.max(info.sequence, previous?.score?.sequence || 0) + 1;
      const score = {runId: info.runId, sequence, ...values};
      if (!validScore(score)) return;
      if (!previous && outbox().length >= 64) {
        warning = '待同步旅程已满，请联网后再试';
        return;
      }
      if (previous && previous.owner !== player.owner) return;
      info.sequence = sequence;
      info.last = signature;
      write(key, {owner: player.owner, score});
    } else if (!previous) return;
    clearTimeout(timer);
    if (urgent) return flush(true);
    timer = setTimeout(flush, 350);
  }
  function flush(keepalive = false) {
    clearTimeout(timer);
    if (draining) { again = true; return draining; }
    if (offline() || player.invalid || Date.now() < retryAt) return Promise.resolve();
    draining = drain(keepalive).catch(() => {
      warning = player.token ? '本地成绩等待同步' : '身份注册失败，稍后重试';
      retry();
    }).finally(() => {
      draining = null;
      if (again) { again = false; timer = setTimeout(flush, 350); }
    });
    return draining;
  }
  async function drain(keepalive) {
    if (!player.token) await register();
    if (!player.token || !enabled()) return;
    for (const entry of outbox()) {
      if (entry.blocked || !enabled() || !player.token) continue;
      const id = entry.score.runId, key = pending + id;
      await exclusive('sync-' + id, async () => {
        const q = read(key);
        if (!validScore(q?.score) || q.blocked || !enabled() || q.owner !== player.owner || read(identity)?.owner !== q.owner) return;
        try {
          const ack = await request('/runs/sync', 'POST', q.score, true, keepalive);
          if (typeof ack?.accepted !== 'boolean' || !integer(ack.sequence) || ack.sequence < q.score.sequence)
            throw failure(502);
          const latest = read(key);
          if (latest?.owner !== q.owner) return;
          const rank = currentRun()?.rank;
          if (rank?.runId === id && rank.sequence < ack.sequence) {
            rank.sequence = ack.sequence;
            save();
          }
          if (latest.score.sequence === q.score.sequence) write(key, null);
          else if (latest.score.sequence <= ack.sequence) {
            latest.score.sequence = ack.sequence + 1;
            write(key, latest);
          }
          failures = 0;
          warning = '';
        } catch (error) {
          if (![400,409,422].includes(error.status)) throw error;
          if (read(key)?.score.sequence === q.score.sequence) write(key, {...q, blocked:error.status});
          warning = errorText(error);
        }
      });
    }
  }
  function currentRun() { return G || checkpoint?.state; }
  let initialized = false;
  function init() {
    if (remote) { player=remote.profile; return; }
    if (initialized) return;
    initialized = true;
    window.addEventListener('storage', e => {
      if (e.key === identity) player = read(identity) || {owner:uuid()};
      if (e.key === option || e.key === identity) { showProfile(); if (active()) notice(status()); }
    });
    window.addEventListener('online', () => {
      retryAt = 0;
      clearTimeout(retryTimer);
      retryTimer = null;
      if (active()) refresh();
      else flush();
    });
    window.addEventListener('offline', () => { if (active()) refresh(); });
    flush();
  }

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
    get('[data-task=edit]').textContent = player.invalid ? '重建身份' : '修改昵称';
    get('[data-task=edit]').disabled = !remote && !player.invalid && !player.token;
    get('[data-task=toggle]').textContent = enabled() ? '参榜 · 开' : '参榜 · 关';
  }
  function notice(text) {
    if (active()) get('.rankNotice').textContent = text;
  }
  function status() {
    const run = currentRun();
    if (!enabled()) return '已停止上传，已上传纪录不会自动删除';
    if (player.invalid) return messages[401];
    if (offline()) return errorText();
    if (!persistent) return '本机存储不可用，身份与成绩仅保留在本页';
    if (remote) return run && !remote.rated ? '手动读档旅程不参榜' : '云端认证 · 每 24 小时可改名一次';
    if (run && run.rank?.owner !== player.owner) return '旧旅程仅限本地，请开启新旅程登榜';
    const queue = outbox(), rejected = queue.find(q=>q.blocked);
    if (rejected) return messages[rejected.blocked];
    if (warning || queue.length) return warning || '本地成绩等待同步';
    return '每 24 小时可改名一次 · 关闭参榜不会删除已上传纪录';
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
    const data = await request('/leaderboard' + (mine ? '/me' : '') + '?' + params, 'GET', null, mine);
    if (data?.metric !== m || data.fate !== (f || null) || !Array.isArray(data.items) ||
        data.items.length > 100 || !data.items.every(item => integer(item?.rank) && item.rank > 0 &&
          integer(item.playerId) && validName(item.nickname) && Object.hasOwn(fates, item.fate) &&
          (!f || item.fate === f) && integer(item.score) && (!mine || item.playerId === player.playerId)))
      throw failure(502);
    return data.items;
  }
  async function refresh(sync = true) {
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
    if (sync && !remote) {
      submit(currentRun());
      // An unavailable upload service must not prevent public reads.
      await Promise.race([flush(), sleep(2000)]);
    }
    if (!valid()) return;
    showProfile();
    notice(status());
    const publicRows = query(metric, fateFilter, false).then(items => {
      if (!valid()) return;
      if (!items.length) list.textContent = '暂无人登榜';
      else list.replaceChildren(...items.map(item => rankRow(item)));
    }).catch(error => { if (valid()) list.textContent = errorText(error); });
    if (!remote && !player.token) mine.textContent = player.invalid ? messages[401] : '身份尚未就绪 · 请稍后刷新';
    else {
      try {
        const [item] = await query(metric, fateFilter, true);
        if (!valid()) return;
        if (item) mine.replaceChildren(rankRow(item, true));
        else mine.textContent = '尚未上榜 · 踏上旅程，留下你的名字';
      } catch (error) {
        if (valid()) { mine.textContent = errorText(error); showProfile(); }
      }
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
        refresh(false);
      } else if (d.task === 'refresh') refresh();
      else if (d.task === 'toggle') {
        if (remote) {
          remote.profile.joined=!enabled();
          remote.send('participate',remote.profile.joined);
        } else write(option, enabled());
        showProfile();
        if (enabled()) refresh();
        else notice(status());
      } else if (d.task === 'cancel') { editing(false); notice(status()); }
      else if (d.task === 'edit') {
        if (!player.invalid) { editing(true); notice('支持汉字、字母、数字和下划线 · 每 24 小时一次'); }
        else if (button.textContent !== '确认重建') {
          button.textContent = '确认重建';
          notice('将获得新编号，原身份的旅程不会转移');
        } else {
          player = {owner:uuid()};
          write(identity, player);
          refresh();
        }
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
        refresh(false);
        notice('昵称已修改');
      } catch (error) {
        if (!form.isConnected) return;
        if (player.invalid) { editing(false); showProfile(); }
        notice(error.status === 429 ? '昵称修改冷却中，请满 24 小时再试' :
          !validName(field.value) ? '限 2～12 个汉字、字母、数字或下划线' : errorText(error));
      } finally { button.disabled = false; }
    };
    refresh();
  }
  return {init, begin, submit, layout, open};
})();
