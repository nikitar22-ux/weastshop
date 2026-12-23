// Код замовлення містить покупця й суму, тому база даних не потрібна.
const crypto = require('crypto');
const sign = body => crypto.createHmac('sha256', 'order:' + process.env.BOT_TOKEN).update(body).digest('hex').slice(0, 4).toUpperCase();
const makeCode = (userId, amount) => {
  const body = `${userId.toString(36)}-${amount.toString(36)}`.toUpperCase();
  return `W-${body}-${sign(body)}`;
};
const readCode = text => {
  const m = String(text || '').toUpperCase().match(/W-([0-9A-Z]+)-([0-9A-Z]+)-([0-9A-F]{4})/);
  if (!m || sign(`${m[1]}-${m[2]}`) !== m[3]) return null;
  return { code: m[0], userId: parseInt(m[1], 36), amount: parseInt(m[2], 36) };
};
const monoKey = () => crypto.createHash('sha256').update('mono:' + process.env.MONO_PERSONAL_TOKEN).digest('hex');
module.exports = { makeCode, readCode, monoKey };
