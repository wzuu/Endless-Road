'use strict';
// Ranking scans use their own read-only connection, off the simulation thread.
const {Worker, isMainThread, parentPort, workerData} = require('node:worker_threads');
const {DatabaseSync} = require('node:sqlite');

if (!isMainThread) {
  const db = new DatabaseSync(workerData, {readOnly:true});
  const statements = new Map();
  parentPort.on('message', ({id, metric, fate, player}) => {
    try {
      if (!['distance','kills','bossKills'].includes(metric)) throw Error('metric');
      const key = metric + (fate ? ':fate' : '');
      if (!statements.has(key)) {
        // For a single fate the primary key already guarantees one row per player.
        const choices = fate
          ? `SELECT player,fate,${metric} AS score FROM best WHERE fate=? AND ${metric}>0`
          : `SELECT player,fate,score FROM (
               SELECT player,fate,${metric} AS score,
                 row_number() OVER(PARTITION BY player ORDER BY ${metric} DESC,fate) AS pick
               FROM best WHERE ${metric}>0) WHERE pick=1`;
        statements.set(key, db.prepare(`WITH choices AS (${choices}), ranks AS (
          SELECT row_number() OVER(ORDER BY score DESC,player) AS rank,player AS playerId,fate,score
          FROM choices)
          SELECT rank,playerId,nickname,fate,score FROM ranks JOIN players ON players.id=playerId
          WHERE rank<=100 OR playerId=? ORDER BY rank`));
      }
      const rows = statements.get(key).all(...(fate ? [fate,player] : [player]));
      parentPort.postMessage({id,rows});
    } catch { parentPort.postMessage({id,error:true}); }
  });
} else {
  module.exports = file => {
    let worker, sequence=0;
    const pending = new Map();
    function start() {
      const w = new Worker(__filename,{workerData:file});
      w.on('message', ({id,rows,error}) => {
        const job = pending.get(id);
        if (!job) return;
        pending.delete(id);
        if (error) job.reject(Error('Ranking query failed'));
        else job.resolve(rows);
      });
      w.on('error', error => console.error('Rankings:', error.message));
      w.on('exit', () => {
        worker = null;
        for (const job of pending.values()) job.reject(Error('Ranking worker stopped'));
        pending.clear();
      });
      return w;
    }
    return {
      async query(metric,fate,player) {
        if (pending.size >= 64) throw Error('Ranking queue full');
        worker ||= start();
        const id = ++sequence;
        return new Promise((resolve,reject) => {
          worker.postMessage({id,metric,fate,player});
          pending.set(id,{resolve,reject});
        });
      },
      close() { return worker?.terminate(); }
    };
  };
}
