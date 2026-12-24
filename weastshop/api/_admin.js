// Керування товарами з чату власника: фото з підписом, /list, /del_ID
const { call } = require('./_tg');
const { parse } = require('./_post');
const { readCatalog, writeCatalog, putPhoto, del } = require('./_items');

const HELP = `Щоб додати річ, надішліть (або перешліть) фото з підписом, наприклад:

Куртка Carhartt
Розмір: L
Ціна: 1800 грн / 45$
Стан 9/10, без дефектів

Перший рядок — назва. Кілька фото одним альбомом теж можна.
/list — список речей і видалення`;

const fileOf = m => m.photo ? m.photo[m.photo.length - 1].file_id
  : m.document?.mime_type === 'image/jpeg' ? m.document.file_id : null;

async function download(fileId) {
  const f = await call('getFile', { file_id: fileId });
  const r = await fetch(`https://api.telegram.org/file/bot${process.env.BOT_TOKEN}/${f.file_path}`);
  if (!r.ok) throw new Error('download ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}

async function admin(m) {
  const say = text => call('sendMessage', { chat_id: m.chat.id, text });
  const text = m.text || '';

  if (text.startsWith('/help') || text.startsWith('/add')) return say(HELP);

  if (text.startsWith('/list')) {
    const { items } = await readCatalog();
    if (!items.length) return say('Поки що жодної речі.\n\n' + HELP);
    const rows = items.map(p => `${p.title} — ${p.priceUah ?? '?'} ₴\nвидалити: /del_${p.id}`);
    for (let i = 0; i < rows.length; i += 30) await say(rows.slice(i, i + 30).join('\n\n'));
    return;
  }

  const rm = text.match(/^\/del[_ ]+(\w+)/);
  if (rm) {
    const catalog = await readCatalog();
    const item = catalog.items.find(p => p.id === rm[1]);
    if (!item) return say('Такої речі вже немає. /list');
    catalog.items = catalog.items.filter(p => p !== item);
    await writeCatalog(catalog);
    await del(item.imgs).catch(() => {});
    return say(`Видалено з сайту: ${item.title}`);
  }

  const fileId = fileOf(m);
  if (!fileId) {
    if (m.video || m.animation) return say('Поки приймаю тільки фото.\n\n' + HELP);
    return say(HELP);
  }
  const group = m.media_group_id;
  const id = 'p' + (group || m.message_id);
  if (!group && !m.caption) return say('Додайте підпис до фото.\n\n' + HELP);

  const url = await putPhoto(`${id}-${m.message_id}`, await download(fileId));
  const catalog = await readCatalog();
  let item = catalog.items.find(p => p.id === id);
  // Фото з альбому, які прийшли раніше за підпис, чекають тут
  const waiting = catalog.extra[id] || [];
  const imgs = item ? item.imgs : waiting;
  if (!imgs.includes(url)) imgs.push(url);

  let added = null;
  if (m.caption) {
    const data = parse(m.caption);
    if (!data.title) return say('У підписі немає назви.\n\n' + HELP);
    // Головним стає фото з підписом
    const list = [url, ...imgs.filter(u => u !== url)];
    added = { id, ...data, img: url, imgs: list };
    catalog.items = [added, ...catalog.items.filter(p => p.id !== id)];
    delete catalog.extra[id];
  } else if (item) {
    item.img = item.img || imgs[0];
  } else {
    catalog.extra = Object.fromEntries([...Object.entries(catalog.extra).filter(([k]) => k !== id), [id, imgs]].slice(-10));
  }
  await writeCatalog(catalog);

  if (added) {
    const warn = [];
    if (added.priceUah == null) warn.push('не бачу ціну в гривнях (напишіть, наприклад, «1800 грн»)');
    if (added.priceUsd == null) warn.push('немає ціни в доларах — англійською буде ціна в гривнях');
    await say([`Додано на сайт: ${added.title}`,
      `Ціна: ${added.priceUah ?? '?'} ₴${added.priceUsd != null ? ' / $' + added.priceUsd : ''}`,
      `Розмір: ${added.size}`,
      ...(warn.length ? ['', 'Увага: ' + warn.join('; ') + '.'] : []),
      '', `Видалити: /del_${id}`].join('\n'));
  }
}
module.exports = { admin };
