const { call, checkInitData } = require('./_tg');
const products = require('../products.json');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { initData = '', ids = [], name, phone, address, lang } = req.body || {};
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
      `Telegram: ${user.username ? '@' + user.username : 'id ' + user.id}`].join('\n')
  });
  res.status(200).json({ ok: true });
};
