// The static game keeps local simulation and saves. Only opted-in score summaries leave the browser.
window.ScoreCloud = (() => {
  if (window.Realm || !['http:', 'https:'].includes(location.protocol)) return null;
  const API = window.roadLeaderboardAPI || 'https://endlessroad-rank.3kkk.cn/api/v1';
  const KEY = 'road-leaderboard-v1';
  const empty = {nickname:'无名旅人', playerId:null, renameAt:0, joined:false};
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const profile = {...empty, ...saved.profile};
  let token = typeof saved.token === 'string' ? saved.token : '';
  let queue = saved.queue && typeof saved.queue === 'object' ? saved.queue : {};
  let pending, retryAt = 0, lastCapture = 0;
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify({profile, token, queue})); } catch {}
  }
  async function request(path, method = 'GET', body) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(API + path, {method, headers,
        body:body ? JSON.stringify(body) : undefined, signal:controller.signal,
        credentials:'omit', cache:'no-store', redirect:'error'});
      if (!response.ok) throw Object.assign(new Error('Board request failed'), {status:response.status});
      return await response.json();
    } finally { clearTimeout(timeout); }
  }
  async function participate(joined) {
    if (joined && !token) {
      const data = await request('/players', 'POST');
      if (!Number.isSafeInteger(data.playerId) || !/^[a-f0-9]{64}$/.test(data.token))
        throw Error('Invalid player registration');
      token = data.token;
      Object.assign(profile, {playerId:data.playerId,nickname:data.nickname,renameAt:data.renameAt});
    }
    profile.joined = joined;
    if (!joined) {
      queue = {};
      const run = G || checkpoint?.state;
      if (run?.boardRun) delete run.boardRun.lastScore;
    }
    persist();
  }
  function begin(run) {
    if (crypto.randomUUID) run.boardRun = {id:crypto.randomUUID(), sequence:0, revives:0};
    lastCapture = 0;
  }
  function disqualify(run) { delete run.boardRun; }
  function revived(run) { if (run.boardRun) run.boardRun.revives++; }
  function capture(run, force = false) {
    const rank = run?.boardRun;
    if (!profile.joined || !rank || !token) return;
    const now = Date.now();
    if (!force && now - lastCapture < 30000) return;
    lastCapture = now;
    const previous = queue[rank.id];
    const data = {runId:rank.id, sequence:Math.max(rank.sequence, previous?.sequence || 0) + 1, fate:run.fate,
      distance:distance(run), kills:run.kills, bossKills:run.bosses,
      playTime:Math.floor(run.age), revives:rank.revives};
    if (!data.distance && !data.kills && !data.bossKills) return;
    const signature = [data.distance, data.kills, data.bossKills, data.playTime, data.revives].join('/');
    if (rank.lastScore === signature || (previous && ['distance','kills','bossKills','playTime','revives'].every(key => previous[key] === data[key]))) return;
    rank.sequence = data.sequence;
    rank.lastScore = signature;
    queue[rank.id] = data;
    persist();
    void flush();
  }
  async function flush() {
    if (pending) return pending;
    if (!profile.joined || !token || navigator.onLine === false || Date.now() < retryAt) return;
    pending = (async () => {
      for (const item of Object.values(queue)) {
        if (!profile.joined) break;
        try {
          await request('/runs/sync', 'POST', item);
        } catch (error) {
          if (![409,422].includes(error.status)) {
            retryAt = Date.now() + 30000;
            break;
          }
        }
        if (queue[item.runId]?.sequence === item.sequence) delete queue[item.runId];
        persist();
      }
    })();
    try { await pending; } finally { pending = null; }
  }
  addEventListener('online', () => { retryAt = 0; void flush(); });
  setInterval(() => void flush(), 30000);
  return {profile, request, participate, capture, begin, disqualify, revived, flush,
    persist, get rated() { return !!(G || checkpoint?.state)?.boardRun; }};
})();
