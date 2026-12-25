// Крок 1 (без receipt): повертає реквізити й суму. Крок 2 (зі скріном): надсилає замовлення власнику.
const { call, checkInitData, sendPhotoFile } = require('./_tg');
const { makeCode } = require('./_pay');
const { getItems } = require('./_items');
const { getCard } = require('./_card');

const TEXTS = {
  uk: ['Замовлення прийнято! Перевіримо оплату й напишемо вам.', 'Замовлення прийнято! Реквізити напишемо вам особисто.'],
  ru: ['Заказ принят! Проверим оплату и напишем вам.', 'Заказ принят! Реквизиты напишем вам лично.'],
  en: ['Order received! We will check the payment and message you.', 'Order received! We will send you the payment details.']
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const b = req.body || {};
  const user = checkInitData(b.initData || '');
  if (!user) return res.status(401).end();
  const f = k => String(b[k] || '').replace(/\s+/g, ' ').trim().slice(0, k === 'note' ? 200 : 80);
  const ids = Array.isArray(b.ids) ? b.ids : [];
  const items = (await getItems()).filter(p => !p.sold && ids.includes(p.id));
  if (!items.length || items.length !== ids.length) return res.status(409).end();
  if (!['firstName', 'lastName', 'phone', 'city', 'branch'].every(f)) return res.status(400).end();
  // Суму рахує сервер. 0 означає, що ціни ще не вказані.
  const amount = items.some(p => p.priceUah == null) ? 0 : items.reduce((s, p) => s + p.priceUah, 0);
  const code = makeCode(user.id, amount);
  const { card, holder } = await getCard();

  if (b.step !== 'confirm') return res.status(200).json({ card, holder, amount, code });

  const data = String(b.receipt || '').replace(/^data:image\/jpeg;base64,/, '');
  const receipt = Buffer.from(data, 'base64');
  const isJpeg = receipt.length > 100 && receipt[0] === 0xff && receipt[1] === 0xd8;
  if (card && !isJpeg) return res.status(400).end();

  const sum = amount ? `${amount} ₴` : '? ₴';
  const text = [`Замовлення ${code}`,
    ...items.map(p => `• ${p.title} — ${p.priceUah ?? '?'} ₴\n  продано: /sold_${p.id}`),
    `Разом: ${sum}`, '',
    `Отримувач: ${[f('lastName'), f('firstName'), f('middleName')].filter(Boolean).join(' ')}`,
    `Телефон: ${f('phone')}`,
    `Нова пошта: ${f('city')}, ${f('branch')}`,
    ...(f('note') ? [`Коментар: ${f('note')}`] : []),
    `Telegram: ${user.username ? '@' + user.username : 'id ' + user.id}${f('telegram') ? ' / ' + f('telegram') : ''}`].join('\n');
  const chat = process.env.ADMIN_CHAT_ID;
  if (!isJpeg) await call('sendMessage', { chat_id: chat, text });
  else if (text.length <= 1024) await sendPhotoFile(chat, receipt, text);
  else {
    await sendPhotoFile(chat, receipt, `Скрін оплати, замовлення ${code}`);
    await call('sendMessage', { chat_id: chat, text: text.slice(0, 4000) });
  }
  const [paid, later] = TEXTS[b.lang] || TEXTS.uk;
  await call('sendMessage', { chat_id: user.id, text: `${isJpeg ? paid : later}\n${code}\n${sum}` }).catch(() => {});
  res.status(200).json({ ok: true, code, amount });
};
