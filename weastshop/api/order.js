const { call, checkInitData } = require('./_tg');
const products = require('../products.json');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { initData = '', ids = [], name, phone, address, lang, pay, note } = req.body || {};
  const user = checkInitData(initData);
  if (!user) return res.status(401).end();
  const items = products.filter(p => Array.isArray(ids) && ids.includes(p.id));
  if (!items.length || !name || !phone || !address) return res.status(400).end();
  const price = p => lang === 'en' ? '$' + (p.priceUsd ?? '?') : (p.priceUah ?? '?') + ' ₴';
  const cut = s => String(s).slice(0, 150);
  await call('sendMessage', {
    chat_id: process.env.ADMIN_CHAT_ID,
    text: ['🆕 Замовлення',
      ...items.map(p => `• ${p.title} — ${price(p)} (${p.id})`),
      '', `Ім'я: ${cut(name)}`, `Телефон: ${cut(phone)}`, `Доставка: ${cut(address)}`,
      `Оплата: ${pay === 'cod' ? 'при отриманні' : 'переказ на картку'}`,
      ...(note ? [`Коментар: ${cut(note)}`] : []),
      `Telegram: ${user.username ? '@' + user.username : 'id ' + user.id}`].join('\n')
  });
  // Реквізити покупцю. Картка зберігається лише в налаштуваннях Vercel (PAY_CARD).
  if (pay !== 'cod' && process.env.PAY_CARD) {
    const texts = {
      uk: 'Дякуємо за замовлення! Ми підтвердимо наявність і суму. Картка для переказу:',
      ru: 'Спасибо за заказ! Мы подтвердим наличие и сумму. Карта для перевода:',
      en: 'Thanks for your order! We will confirm availability and the total. Card for the transfer:'
    };
    await call('sendMessage', { chat_id: user.id, text: `${texts[lang] || texts.uk}\n${process.env.PAY_CARD}` }).catch(() => {});
  }
  res.status(200).json({ ok: true });
};
