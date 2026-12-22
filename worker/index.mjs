import nicknameError from '../nickname.js';

const fates = ['immortal', 'banner', 'genius', 'all'];
const metrics = ['distance', 'kills', 'bossKills'];
const fields = [...metrics, 'playTime', 'revives'];
const day = 86400000;
const httpError = status => Object.assign(new Error('Request rejected'), { status });
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
const digest = async token => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const statement = (db, sql, ...params) => db.prepare(sql).bind(...params);

async function body(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw httpError(400);
  const reader = request.body?.getReader();
  if (!reader) throw httpError(400);
  const decoder = new TextDecoder();
  let count = 0, text = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > 4096) { await reader.cancel(); throw httpError(413); }
      text += decoder.decode(value, { stream: true });
    }
    const data = JSON.parse(text + decoder.decode());
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw httpError(400);
    return data;
  } catch (error) { throw httpError(error.status || 400); }
}
async function authenticate(request, db, optional = false) {
  const auth = request.headers.get('Authorization');
  if (!auth && optional) return null;
  const token = /^Bearer ([a-f0-9]{64})$/.exec(auth || '')?.[1];
  if (!token) throw httpError(401);
  const player = await statement(db, 'SELECT id,nickname,changed FROM players WHERE digest=?', await digest(token)).first();
  if (!player) throw httpError(401);
  return player;
}
const profile = player => ({ playerId: player.id, nickname: nicknameError.display(player.nickname, player.id), renameAt: player.changed + day });

async function register(db) {
  const token = randomToken();
  const nickname = '旅人' + hex(crypto.getRandomValues(new Uint8Array(4)));
  const player = await statement(db, 'INSERT INTO players(digest,nickname) VALUES (?,?) RETURNING id,nickname,changed',
    await digest(token), nickname).first();
  return { ...profile(player), token };
}
async function sync(db, player, data) {
  const { runId, sequence, fate } = data;
  if (typeof runId !== 'string' || !/^[a-f0-9-]{36}$/.test(runId) ||
      !fates.includes(fate) || !Number.isSafeInteger(sequence) || sequence < 1 ||
      fields.some(field => !Number.isSafeInteger(data[field]) || data[field] < 0 || data[field] > 1000000000) ||
      data.bossKills > data.kills || data.distance > 100 + data.playTime * 100 ||
      data.kills > 10 + data.playTime * 10 || data.revives > 10 + data.playTime * 2) throw httpError(422);
  const result = await statement(db, `INSERT INTO runs
    (player,run_id,sequence,fate,distance,kills,bossKills,playTime,revives) VALUES (?,?,?,?,?,?,?,?,?)
    ON CONFLICT(player,run_id) DO UPDATE SET
      sequence=excluded.sequence,distance=excluded.distance,kills=excluded.kills,
      bossKills=excluded.bossKills,playTime=excluded.playTime,revives=excluded.revives
    WHERE excluded.sequence>runs.sequence AND excluded.fate=runs.fate
      AND excluded.distance>=runs.distance AND excluded.kills>=runs.kills
      AND excluded.bossKills>=runs.bossKills AND excluded.playTime>=runs.playTime AND excluded.revives>=runs.revives
    RETURNING sequence`, player.id, runId, sequence, fate, ...fields.map(field => data[field])).first();
  if (result) return { accepted: true, sequence: result.sequence };
  const existing = await statement(db, 'SELECT sequence,fate FROM runs WHERE player=? AND run_id=?', player.id, runId).first();
  if (existing?.fate === fate && existing.sequence >= sequence) return { accepted: false, sequence: existing.sequence };
  throw httpError(409);
}
async function ranking(db, url, player) {
  const metric = url.searchParams.get('metric') || 'distance';
  const fate = url.searchParams.get('fate');
  const limit = Number(url.searchParams.get('limit') || 100);
  if (!metrics.includes(metric) || (fate !== null && !fates.includes(fate)) ||
      !Number.isInteger(limit) || limit < 1 || limit > 100) throw httpError(400);
  const choices = fate
    ? `SELECT player,fate,${metric} AS score FROM best WHERE fate=? AND ${metric}>0`
    : `SELECT player,fate,score FROM (SELECT player,fate,${metric} AS score,
        row_number() OVER(PARTITION BY player ORDER BY ${metric} DESC,fate) AS pick
        FROM best WHERE ${metric}>0) WHERE pick=1`;
  const { results } = await statement(db, `WITH choices AS (${choices}), ranks AS (
    SELECT row_number() OVER(ORDER BY score DESC,player) AS rank,player AS playerId,fate,score FROM choices)
    SELECT rank,playerId,nickname,fate,score FROM ranks JOIN players ON id=playerId
    WHERE rank<=? OR playerId=? ORDER BY rank`, ...(fate ? [fate] : []), limit, player?.id || 0).all();
  for (const row of results) row.nickname = nicknameError.display(row.nickname, row.playerId);
  const mine = results.find(row => row.playerId === player?.id) || null;
  return { metric, fate, items: results.filter(row => row.rank <= limit), mine };
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const permitted = !origin || origin === 'https://wzuu.github.io' || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff' };
    if (origin && permitted) Object.assign(headers, {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '600',
    });
    const reply = (data, status = 200) => Response.json(data, { status, headers });
    if (!permitted) return reply({ error: 'Forbidden' }, 403);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const db = env.DB, url = new URL(request.url);
    const route = request.method + ' ' + url.pathname.replace(/^\/api\/v1(?=\/)/, '');
    try {
      if (route === 'GET /health') {
        await db.prepare('SELECT id FROM players LIMIT 1').first();
        return reply({ ok: true });
      }
      if (route === 'POST /players') return reply(await register(db), 201);
      if (route === 'GET /leaderboard') return reply(await ranking(db, url, await authenticate(request, db, true)));
      if (route === 'GET /leaderboard/me') {
        const result = await ranking(db, url, await authenticate(request, db));
        return reply({ ...result, items: result.mine ? [result.mine] : [] });
      }
      if (route === 'PATCH /players/me') {
        const player = await authenticate(request, db), { nickname } = await body(request);
        if (nicknameError(nickname)) throw httpError(400);
        const changed = Date.now();
        const result = await statement(db, 'UPDATE players SET nickname=?,changed=? WHERE id=? AND changed<=? RETURNING id,nickname,changed',
          nickname, changed, player.id, changed - day).first();
        if (!result) throw httpError(429);
        return reply(profile(result));
      }
      if (route === 'POST /runs/sync') return reply(await sync(db, await authenticate(request, db), await body(request)));
      return reply({ error: 'Not found' }, 404);
    } catch (error) {
      if (!error.status) console.error('Leaderboard request failed', error.message);
      return reply({ error: error.status ? 'Request rejected' : 'Service unavailable' }, error.status || 503);
    }
  },
};
