const { call, checkInitData } = require('./_tg');
const { makeCode } = require('./_pay');
const { getItems } = require('./_items');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { initData = '', ids = [], name, phone, address, note, lang } = req.body || {};
  const user = checkInitData(initData);
  if (!user) return res.status(401).end();
  const items = (await getItems()).filter(p => !p.sold && Array.isArray(ids) && ids.includes(p.id));
  if (!items.length || !name || !phone || !address) return res.status(400).end();
  // Суму рахує сервер. 0 означає, що ціни ще не вказані.
  const amount = items.some(p => p.priceUah == null) ? 0 : items.reduce((s, p) => s + p.priceUah, 0);
  const code = makeCode(user.id, amount);
  const card = process.env.PAY_CARD || '';
  const sum = amount ? `${amount} ₴` : '? ₴';
  const cut = s => String(s).slice(0, 150);
  await call('sendMessage', {
    chat_id: process.env.ADMIN_CHAT_ID,
    text: ['Замовлення ' + code,
      ...items.map(p => `• ${p.title} (${p.id}) — ${p.priceUah ?? '?'} ₴`),
      `Разом: ${sum}`, 'Оплата: повна, переказом на картку', '',
      `Ім'я: ${cut(name)}`, `Телефон: ${cut(phone)}`, `Доставка: ${cut(address)}`,
      ...(note ? [`Коментар: ${cut(note)}`] : []),
      `Telegram: ${user.username ? '@' + user.username : 'id ' + user.id}`].join('\n')
  });
  const texts = {
    uk: ['Замовлення прийнято! Оплата: повний переказ на картку.', 'Картка', 'Сума', 'Коментар до переказу (обовʼязково)', 'Реквізити напишемо вам особисто.'],
    ru: ['Заказ принят! Оплата: полный перевод на карту.', 'Карта', 'Сумма', 'Комментарий к переводу (обязательно)', 'Реквизиты напишем вам лично.'],
    en: ['Order received! Payment: full card transfer.', 'Card', 'Amount', 'Transfer comment (required)', 'We will send you the payment details.']
  };
  const [head, cardLabel, sumLabel, commentLabel, later] = texts[lang] || texts.uk;
  await call('sendMessage', {
    chat_id: user.id,
    text: card ? `${head}\n\n${cardLabel}: ${card}\n${sumLabel}: ${sum}\n${commentLabel}: ${code}` : `${head}\n${later}\n${code}`
  }).catch(() => {});
  res.status(200).json({ ok: true, code, card, amount });
};
