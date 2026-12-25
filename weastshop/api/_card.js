// Реквізити для оплати, які власник задає в боті командою /card.
// Кожен запис іде під новим випадковим імʼям, щоб не віддавався старий із кешу і файл не можна було вгадати.
const { put, get, list, del } = require('@vercel/blob');

async function versions() {
  const { blobs } = await list({ prefix: 'cfg/card-' });
  return blobs.sort((a, b) => b.pathname.localeCompare(a.pathname));
}
async function getCard() {
  const [latest] = await versions();
  if (latest) {
    const r = await get(latest.url, { access: 'public' });
    if (r) return new Response(r.stream).json();
  }
  return { card: process.env.PAY_CARD || '', holder: '' };
}
async function setCard(data) {
  const old = await versions();
  await put(`cfg/card-${Date.now()}.json`, JSON.stringify(data), { access: 'public', contentType: 'application/json', addRandomSuffix: true });
  if (old.length) await del(old.map(b => b.url)).catch(() => {});
}

const luhn = n => [...n].reverse().reduce((s, c, i) => s + (i % 2 ? (c * 2 > 9 ? c * 2 - 9 : c * 2) : +c), 0) % 10 === 0;
// «4441 1111 2222 3333 Імʼя» або IBAN «UA…»
function parseCard(text) {
  const iban = text.match(/^\s*(UA(?:\s*\d){27})(?!\d)\s*([\s\S]*)$/i);
  if (iban) return { card: iban[1].replace(/\s/g, '').toUpperCase(), holder: iban[2].trim().slice(0, 60) };
  const m = text.match(/^\s*(\d(?:[ -]?\d){12,18})(?![ -]?\d)\s*([\s\S]*)$/);
  if (!m) return null;
  const digits = m[1].replace(/\D/g, '');
  if (!luhn(digits)) return null;
  return { card: digits.replace(/(.{4})(?=.)/g, '$1 '), holder: m[2].trim().slice(0, 60) };
}
module.exports = { getCard, setCard, parseCard };
