'use strict';
// Used by the cloud page and by the PATCH handler. Count Unicode code points.
function nicknameError(value) {
  if (typeof value !== 'string' || !/^[\p{Unified_Ideograph}A-Za-z0-9_]{2,12}$/u.test(value))
    return '限 2～12 个汉字、英文字母、数字或下划线';
  const compact = value.normalize('NFKC').toLowerCase().replaceAll('_', '');
  if (!compact || /^\d+$/.test(compact)) return '昵称至少包含一个汉字或英文字母';
  const name = compact.replace(/[0-9]/g, '');
  const folded = compact.replace(/0/g,'o').replace(/1/g,'i').replace(/4/g,'a').replace(/3/g,'e');
  const reserved = /官方|管理[员員]|[系係][统統]|客服|運營|运营|版主|admin|moderator|support|^gm$|^无名剑客$/;
  if (reserved.test(name) || reserved.test(folded)) return '请勿使用官方、管理或系统保留名称';
  if (/加微|加群|代充|刷榜|卖号|賣號|外挂|外掛|傻逼|操你妈|fuck|shit/.test(name))
    return '昵称含广告或不当用语，请更换';
  return '';
}
if (typeof module !== 'undefined') module.exports = nicknameError;
