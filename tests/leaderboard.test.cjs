const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('Online game loads the leaderboard and offline packs omit the network scripts', () => {
  const page = read('index.html');
  for (const script of ['score-cloud.js','nickname.js','leaderboard.js']) {
    assert.ok(page.includes('<script src="' + script + '"></script>'));
    assert.ok(read('tools/pack.py').includes('"' + script + '"'));
  }
  const ctx = { window: {}, location: {protocol:'file:'} };
  vm.runInNewContext(read('score-cloud.js'), ctx);
  assert.equal(ctx.window.ScoreCloud, null);
});
test('Leaderboard binding is enabled on static online and cloud builds', () => {
  for (const env of [{}, {Realm:{}}, {ScoreCloud:{}}]) {
    const key = vm.runInNewContext(read('controls.js') + "\nloadBindings({board:'BracketLeft'}).board", env);
    assert.equal(key, env.Realm || env.ScoreCloud ? 'BracketLeft' : undefined);
  }
});
