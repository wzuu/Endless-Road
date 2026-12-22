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

test('Nickname moderation rejects evasion, abuse, impersonation and private contact details', () => {
  const check = require('../nickname.js');
  const blocked = [
    '官__方', '4Dm1n', '系0統', '无名剑客123', 'f_u_c_k', 'fuuuck',
    'F0ld_5hit', '操_你_媽', '加_群123', '加微88888', 'QQ123456',
    '星13912345678', '博彩VIP', '賣_號', '販_毒', 'h3ntai', 'n1gg3r',
    '白人至上', '殺你全家', 'K1llurself', '<img>', '星\u200b夜', '星\u202e夜',
    'ＶＩＰ', '12345', '__',
  ];
  for (const name of blocked) assert.ok(check(name), name);
  for (const name of ['星夜', '斩妖剑客', '不死之躯', '鬼将猎人', '青丘狐仙', '无限旅程',
    '𠮷祥', 'A_1', 'BlueFox', '旅人6b311d2f', '玩家123456', 'abcdefghijkl'])
    assert.equal(check(name), '', name);
  assert.equal(check.display('官__方', 43), '无名剑客43');
  assert.equal(check.display('青丘狐仙', 43), '青丘狐仙');
});
