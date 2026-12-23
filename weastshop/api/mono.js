// Monobank надсилає сюди кожну операцію по картці. Реагуємо лише на перекази з кодом замовлення.
const { call } = require('./_tg');
const { readCode, monoKey } = require('./_pay');
module.exports = async (req, res) => {
  if (!process.env.MONO_PERSONAL_TOKEN || req.query.key !== monoKey()) return res.status(401).end();
  if (req.method !== 'POST') return res.status(200).end();
  const item = req.body?.data?.statementItem;
  const order = item && item.amount > 0 && readCode(`${item.comment || ''} ${item.description || ''}`);
  if (order) {
    const got = item.amount / 100;
    const full = order.amount > 0 && got >= order.amount;
    const status = full ? '✅ ОПЛАЧЕНО' : order.amount ? `⚠️ Неповна оплата (треба ${order.amount} ₴)` : '💰 Надійшов переказ, звірте суму';
    await call('sendMessage', { chat_id: process.env.ADMIN_CHAT_ID, text: `${status}\n${order.code}\nСума: ${got} ₴` }).catch(() => {});
    await call('sendMessage', {
      chat_id: order.userId,
      text: full ? `✅ Оплату отримано (${got} ₴). Замовлення ${order.code} готуємо до відправки.` : `💰 Отримали ${got} ₴ за замовленням ${order.code}. Перевіримо й напишемо вам.`
    }).catch(() => {});
  }
  res.status(200).end();
};
