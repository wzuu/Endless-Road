'use strict';

// Shared by the browser, the Workers API and the authoritative game server.
// Keep the public nickname format narrow and check normalized variants for evasion.
const nicknameRules = [
  {
    pattern: /官方|管理[员員]|[系係][统統]|客服|運營|运营|版主|服主|站[长長]|审核[员員]|審核[員员]|開發者|开发者|警官|公安|民警|政[府務务]|網警|网警|国[家傢]机关|國[家傢]機關|admin|moderator|support|staff|official|system|webmaster|^gm$|^无名剑客$|^無名劍客$/,
    message: '请勿使用官方、管理或系统保留名称',
  },
  {
    pattern: /加[微群vVqQ]|加我|私聊我|联系我|聯繫我|扫码|掃碼|进群|進群|代充|代练|代練|刷[榜單单]|卖[号號]|賣[号號]|收[号號]|买[号號]|買[号號]|外挂|外掛|脚本出售|腳本出售|工作室接[单單]|低价充值|低價充值|博彩|赌[博場场]|賭[博場场]|网赌|網賭|娱乐城|娛樂城|返利|投资群|投資群|借贷群|借貸群|http|www|tiktokshop|telegram群/,
    message: '昵称含广告、引流或违规交易信息，请更换',
  },
  {
    pattern: /傻[逼比必屄]|煞笔|煞筆|沙[币幣逼]|装逼|裝逼|操你[妈媽]|[草艹曹]你[妈媽]|干你[妈媽]|幹你[媽妈]|你[妈媽][死逼]|死[妈媽]|狗[杂雜]种|狗[雜杂]種|贱[人货貨]|賤[人貨货]|畜生|杂种|雜種|fuck|fuk|shit|bitch|bastard|asshole|dickhead|cunt|^sb$|^cnm$|^nmsl$|^tmd$|shabi|caonima/,
    message: '昵称含侮辱、辱骂或骚扰用语，请更换',
  },
  {
    pattern: /色情|裸[聊照]|约炮|約炮|援交|卖淫|賣淫|嫖娼|强奸|強姦|轮奸|輪姦|幼[女童]色情|恋童|戀童|成人[片影]|黄[片网網]|黃[片網]|做愛|做爱|淫[乱亂]|泄露裸照|洩露裸照|porn|hentai|pedophile|rapist|childporn|onlyfans|sexting/,
    message: '昵称含露骨、性骚扰或性剥削内容，请更换',
  },
  {
    pattern: /支那|黑鬼|[种種]族清洗|民族清洗|白人至上|种族优越|種族優越|纳粹|納粹|希特勒|恐怖组织|恐怖組織|圣战组织|聖戰組織|伊斯兰国|伊斯蘭國|三k党|三k黨|nigger|faggot|heilhitler|whitepower|neonazi|kkk$/,
    message: '昵称含仇恨、歧视或极端主义内容，请更换',
  },
  {
    pattern: /去死吧|逼[你他她]自[杀殺]|鼓励自[杀殺]|鼓勵自[殺杀]|杀光[你他她]|殺光[你他她]|炸死你|杀你全家|殺你全家|屠杀学校|屠殺學校|贩毒|販毒|售毒|买毒|買毒|制毒|製毒|卖枪|賣槍|制枪|製槍|洗钱|洗錢|人肉搜索|开盒|開盒|盗号|盜號|诈骗|詐騙|killyourself|killurself|^kys$|doxx|swatting/,
    message: '昵称含威胁、自伤鼓动或违法行为相关内容，请更换',
  },
];

function nicknameError(value) {
  if (typeof value !== 'string' || !/^[\p{Unified_Ideograph}A-Za-z0-9_]{2,12}$/u.test(value))
    return '限 2～12 个汉字、英文字母、数字或下划线';
  const compact = value.normalize('NFKC').toLowerCase().replaceAll('_', '');
  if (!/[\p{Unified_Ideograph}a-z]/u.test(compact)) return '昵称至少包含一个汉字或英文字母';
  if (/1[3-9]\d{9}|(?:qq|wx|vx|wechat|weixin|tg|电[话話]|手機|手机|微[信訊讯])\d{4,}|\d{4,}(?:qq|wx|vx|wechat|weixin|tg)|(?:qq|wx|vx|wechat|weixin|telegram|微[信訊讯])(?:号|號|id)/.test(compact))
    return '请勿在昵称中公开联系方式或账号信息';
  const leet = {'0':'o','1':'i','2':'z','3':'e','4':'a','5':'s','6':'g','7':'t','8':'b','9':'g'};
  const folded = compact.replace(/[0-9]/g, digit => leet[digit]);
  const letters = compact.replace(/[0-9]/g, '');
  const variants = [compact, letters, folded];
  // Repeated letters or characters must not turn a prohibited word into an allowed one.
  for (const variant of [...variants]) variants.push(variant.replace(/(.)\1+/gu, '$1'));
  for (const {pattern, message} of nicknameRules)
    if (variants.some(variant => pattern.test(variant))) return message;
  return '';
}

// Existing unsafe names may have been persisted before the current rules.
// Derive a harmless public label without changing the player's stored identity.
nicknameError.display = (value, playerId) => {
  if (!nicknameError(value)) return value;
  if (!Number.isSafeInteger(playerId) || playerId <= 0) return '无名旅人';
  return '无名剑客' + String(playerId).slice(-8);
};
if (typeof module !== 'undefined') module.exports = nicknameError;
