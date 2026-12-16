const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('Pages and offline bundle inputs exclude cloud code and score uploads', () => {
  const page = read('index.html');
  assert.doesNotMatch(page, /data-cmd="board"|leaderboard\.js|nickname\.js|realm\.js/);
  const scripts = [...page.matchAll(/<script src="([^"]+)"/g)].map(m => read(m[1]));
  assert.ok(scripts.length);
  for (const script of scripts) assert.doesNotMatch(script, /Board\.(submit|begin|init)|endlessroad\.3kkk\.cn|\/api\/v1/);
});

test('Legacy board binding is dropped locally and retained on cloud', () => {
  for (const cloud of [false, true]) {
    const env = cloud ? {Realm:{}} : {};
    const key = vm.runInNewContext(read('controls.js') + "\nloadBindings({board:'BracketLeft'}).board", env);
    assert.equal(key, cloud ? 'BracketLeft' : undefined);
  }
});
