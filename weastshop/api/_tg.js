const crypto = require('crypto');
const TOKEN = process.env.BOT_TOKEN;
const secret = () => crypto.createHash('sha256').update('hook:' + TOKEN).digest('hex');
async function call(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const j = await r.json();
  if (!j.ok) throw new Error(`${method}: ${j.description}`);
  return j.result;
}
// Перевірка, що запит справді прийшов із Telegram
function checkInitData(initData) {
  const p = new URLSearchParams(initData);
  const hash = p.get('hash');
  p.delete('hash');
  const str = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  if (crypto.createHmac('sha256', key).update(str).digest('hex') !== hash) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date')) > 86400) return null;
  return JSON.parse(p.get('user') || 'null');
}
module.exports = { call, secret, checkInitData };

// Фото з памʼяті (скрін оплати) надсилаємо напряму, ніде не зберігаючи
async function sendPhotoFile(chatId, buffer, caption) {
  const form = new FormData();
  form.set('chat_id', String(chatId));
  form.set('caption', caption);
  form.set('photo', new Blob([buffer], { type: 'image/jpeg' }), 'receipt.jpg');
  const j = await (await fetch(`https://api.telegram.org/bot${TOKEN}/sendPhoto`, { method: 'POST', body: form })).json();
  if (!j.ok) throw new Error(`sendPhoto: ${j.description}`);
  return j.result;
}
module.exports.sendPhotoFile = sendPhotoFile;
