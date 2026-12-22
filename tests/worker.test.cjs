const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {DatabaseSync} = require('node:sqlite');

test('Worker ranks unique players, handles retries and rejects rollback', async () => {
  const {default: worker} = await import('../worker/index.mjs');
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(path.join(__dirname, '../worker/migrations/0001_leaderboard.sql'), 'utf8'));
  const DB = {prepare(sql) {
    const query = sqlite.prepare(sql);
    const bind = (...params) => ({
      async first() { return query.get(...params) || null; },
      async all() { return {results:query.all(...params)}; }
    });
    return {...bind(), bind};
  }};
  async function call(route, method='GET', token, data, origin='https://wzuu.github.io') {
    const headers = {Origin:origin};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (data) headers['Content-Type'] = 'application/json';
    const response = await worker.fetch(new Request('https://test.invalid/api/v1'+route, {
      method, headers, body:data ? JSON.stringify(data) : undefined
    }), {DB});
    return {status:response.status, response, data:response.status===204 ? null : await response.json()};
  }
  assert.equal((await call('/health')).status, 200);
  assert.equal((await call('/leaderboard','OPTIONS')).response.headers.get('Access-Control-Allow-Origin'), 'https://wzuu.github.io');
  assert.equal((await call('/leaderboard','GET',null,null,'https://bad.invalid')).status,403);
  const a = (await call('/players','POST')).data, b = (await call('/players','POST')).data;
  const snapshot = {runId:crypto.randomUUID(), sequence:1, fate:'all', distance:100, kills:5,bossKills:1,playTime:40,revives:0};
  assert.equal((await call('/runs/sync','POST',null,snapshot)).status,401);
  assert.equal((await call('/runs/sync','POST',a.token,snapshot)).data.accepted,true);
  assert.equal((await call('/runs/sync','POST',a.token,snapshot)).data.accepted,false);
  assert.equal((await call('/runs/sync','POST',a.token,{...snapshot,sequence:2,distance:1})).status,409);
  assert.equal((await call('/runs/sync','POST',a.token,{...snapshot,sequence:2,bossKills:6})).status,422);
  assert.equal((await call('/runs/sync','POST',a.token,{...snapshot,sequence:2,distance:200})).status,200);
  await call('/runs/sync','POST',a.token,{...snapshot,runId:crypto.randomUUID(),fate:'banner', distance:150});
  await call('/runs/sync','POST',b.token,{...snapshot,runId:crypto.randomUUID(),distance:250});
  const board = (await call('/leaderboard?limit=1','GET',a.token)).data;
  assert.equal(board.items.length,1);
  assert.equal(board.items[0].playerId,b.playerId);
  assert.equal(board.mine.rank,2);
  assert.equal(board.mine.score,200);
  const filter = (await call('/leaderboard?fate=banner','GET',a.token)).data;
  assert.equal(filter.items.length,1);
  assert.equal(filter.mine.fate,'banner');
  for (const nickname of ['官__方','加微88888','f_u_c_k','星13912345678','殺你全家','n1gg3r']) {
    assert.equal((await call('/players/me','PATCH',a.token,{nickname})).status,400,nickname);
  }
  assert.equal((await call('/players/me','PATCH',a.token,{nickname:'剑客甲'})).status,200);
  assert.equal((await call('/players/me','PATCH',a.token,{nickname:'剑客乙'})).status,429);
  assert.equal((await call('/leaderboard/me','GET',a.token)).data.items[0].nickname,'剑客甲');
  // Simulate an earlier rule allowing a now prohibited name.
  sqlite.prepare('UPDATE players SET nickname=? WHERE id=?').run('加微88888',a.playerId);
  const sanitized = (await call('/leaderboard/me','GET',a.token)).data;
  assert.equal(sanitized.mine.nickname,'无名剑客'+a.playerId);
  assert.equal(sanitized.items[0].nickname,'无名剑客'+a.playerId);
  assert.equal(sqlite.prepare('SELECT nickname FROM players WHERE id=?').get(a.playerId).nickname,'加微88888');
  sqlite.close();
});
