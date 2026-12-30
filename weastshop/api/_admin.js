// Керування товарами з чату власника: фото з підписом, /list, /del_ID
const { call } = require('./_tg');
const { parse, isSoldWord } = require('./_post');
const { getCard, setCard, parseCard } = require('./_card');
const { parseSale, setSale, clearSale } = require('./_sale');
const { readCatalog, writeCatalog, putPhoto, del, inOrder } = require('./_items');

const HELP = `Щоб додати річ, надішліть (або перешліть) фото з підписом, наприклад:

Jack and Jones straight jeans
пояс 42-43
длина 111
выход 22
1200 грн

Перший рядок — назва. Заміри, розмір і ціну бот розпізнає сам, контакти та хештеги прибирає. Кілька фото одним альбомом теж можна.

Продано: дайте відповідь «солд» на пост із фото (або на повідомлення бота).
/list — список речей
/sale — знижки: стара ціна закреслиться, поруч буде нова
/card — номер картки для оплати`;

const priceText = p => `${p.priceUah ?? '?'} ₴${p.oldUah != null ? ` (було ${p.oldUah} ₴)` : ''}`;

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

  const cardCmd = text.match(/^\/(?:card|karta|карта|картка)(?:@\w+)?(?![\p{L}\d])([\s\S]*)$/iu);
  if (cardCmd) {
    const how = 'Щоб змінити, напишіть: /card і номер, за бажанням імʼя отримувача. Наприклад:\n/card 0000 0000 0000 0000 Микита Р.';
    if (!cardCmd[1].trim()) {
      const { card, holder } = await getCard();
      return say(card ? `Зараз покупці бачать:\n${card}\n${holder}\n\n${how}` : `Картку ще не додано.\n\n${how}`);
    }
    const data = parseCard(cardCmd[1]);
    if (!data) return say('Схоже, номер із помилкою. Перевірте цифри.\n\n' + how);
    await setCard(data);
    return say(`Збережено. Покупці тепер бачать:\n${data.card}\n${data.holder}`);
  }

  if (text.startsWith('/list')) {
    const { items } = await readCatalog();
    if (!items.length) return say('Поки що жодної речі.\n\n' + HELP);
    const rows = items.map(p => `${p.sold ? '[СОЛД] ' : ''}${p.title} — ${priceText(p)}\n${p.sold ? 'повернути: /return_' : 'продано: /sold_'}${p.id}\n${p.sold ? '' : `знижка: /sale_${p.id}\n`}видалити: /del_${p.id}`);
    for (let i = 0; i < rows.length; i += 25) await say(rows.slice(i, i + 25).join('\n\n'));
    return;
  }

  // Знижки: /sale, /sale_ID, /sale_ID 800, /sale_ID -20%, /unsale_ID або відповідь ціною на пост чи повідомлення бота
  const saleCmd = text.match(/^\/(sale|unsale)(?:@\w+)?(?:[_ ]+(p\w+))?(?:@\w+)?(?:\s+([\s\S]+))?$/i);
  const answered = m.reply_to_message;
  const replyIds = [...new Set([...(answered?.text || '').matchAll(/\/(?:sale|unsale|del|sold|return)_(\w+)/g)].map(x => x[1]))];
  const replyId = replyIds.length === 1 ? replyIds[0] : answered?.photo ? 'p' + (answered.media_group_id || answered.message_id) : null;
  const replyValue = !saleCmd && replyId && parseSale(text);
  if (saleCmd || replyValue) {
    const id = saleCmd ? saleCmd[2] || replyId : replyId;
    const off = saleCmd?.[1].toLowerCase() === 'unsale';
    const catalog = await readCatalog();
    if (!id) {
      const list = catalog.items.filter(p => !p.sold && (!off || p.oldUah != null));
      if (!list.length) return say(off ? 'Зараз немає речей зі знижкою.' : 'Немає речей у наявності.');
      const rows = list.map(p => `${p.title} — ${priceText(p)}\n${off ? '' : `знижка: /sale_${p.id}`}${p.oldUah != null ? `${off ? '' : '\n'}прибрати знижку: /unsale_${p.id}` : ''}`);
      for (let i = 0; i < rows.length; i += 25) await say((i ? '' : 'Виберіть річ:\n\n') + rows.slice(i, i + 25).join('\n\n'));
      return;
    }
    const item = catalog.items.find(p => p.id === id);
    if (!item) return say('Такої речі не знайшов. /sale');
    if (off) {
      if (!clearSale(item)) return say(`На цю річ немає знижки: ${item.title}`);
      await writeCatalog(catalog);
      return say(`Знижку прибрано: ${item.title}\nЦіна: ${priceText(item)}\nНова знижка: /sale_${id}`);
    }
    if (saleCmd && !saleCmd[3]) {
      return call('sendMessage', {
        chat_id: m.chat.id,
        text: `${item.title}\nЗараз: ${priceText(item)}\n\nНадішліть у відповідь нову ціну (800) або відсоток (-20%).\n/sale_${id}`,
        reply_markup: { force_reply: true, input_field_placeholder: '800 або -20%' }
      });
    }
    const value = replyValue || parseSale(saleCmd[3]);
    const error = value ? setSale(item, value) : 'Не зрозумів ціну. Приклад: 800 або -20%.';
    if (error) return say(`${error}\n/sale_${id}`);
    await writeCatalog(catalog);
    return say(`Знижка на сайті: ${item.title}\n${item.oldUah} ₴ → ${item.priceUah} ₴\nПрибрати знижку: /unsale_${id}`);
  }

  // Команда /sold_ID, /return_ID, /del_ID або відповідь «солд» на пост чи повідомлення бота
  let [, action, target] = text.match(/^\/(del|sold|return)[_ ]+(\w+)/) || [];
  const reply = m.reply_to_message;
  if (!action && isSoldWord(text)) {
    action = 'sold';
    target = reply?.text?.match(/\/(?:del|sold|return)_(\w+)/)?.[1]
      || (reply?.photo && 'p' + (reply.media_group_id || reply.message_id));
    if (!target) return say('Дайте відповідь «солд» на фото речі або виберіть її в /list');
  }
  if (action) {
    const catalog = await readCatalog();
    const item = catalog.items.find(p => p.id === target);
    if (!item) return say('Такої речі не знайшов. /list');
    if (action === 'del') {
      catalog.items = catalog.items.filter(p => p !== item);
      await writeCatalog(catalog);
      await del(item.imgs).catch(() => {});
      return say(`Видалено з сайту: ${item.title}`);
    }
    item.sold = action === 'sold';
    await writeCatalog(catalog);
    return say(item.sold ? `Солд: ${item.title}\nПовернути в наявність: /return_${item.id}` : `Знову в наявності: ${item.title}\nПродано: /sold_${item.id}`);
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
    // Переслали пост «солд» про річ, яка вже є на сайті: позначаємо її, а не дублюємо
    const same = data.sold && catalog.items.find(p => !p.sold && p.id !== id && p.title.toLowerCase() === data.title.toLowerCase());
    if (same) {
      same.sold = true;
      delete catalog.extra[id];
      await writeCatalog(catalog);
      await del(imgs).catch(() => {});
      return say(`Солд: ${same.title}\nПовернути в наявність: /return_${same.id}`);
    }
    // Обкладинка — перше фото альбому, навіть якщо підпис стоїть під іншим
    const list = inOrder(imgs);
    added = { id, ...data, img: list[0], imgs: list };
    catalog.items = [added, ...catalog.items.filter(p => p.id !== id)];
    delete catalog.extra[id];
  } else if (item) {
    item.imgs = inOrder(imgs);
    item.img = item.imgs[0];
  } else {
    catalog.extra = Object.fromEntries([...Object.entries(catalog.extra).filter(([k]) => k !== id), [id, imgs]].slice(-10));
  }
  await writeCatalog(catalog);

  if (added) {
    const warn = [];
    if (added.priceUah == null) warn.push('не бачу ціну в гривнях (напишіть, наприклад, «1800 грн»)');
    const names = { waist: 'пояс', length: 'довжина', hem: 'вихід', shoulders: 'плечі', chest: 'пахви', sleeve: 'рукав', insole: 'устілка', condition: 'стан' };
    await say([`Додано ${added.sold ? 'в солд' : 'на сайт'}: ${added.title}`,
      `Ціна: ${added.priceUah ?? '?'} ₴${added.priceUsd != null ? ' / $' + added.priceUsd : ''}`,
      ...(added.size !== '—' ? [`Розмір: ${added.size}`] : []),
      ...added.meas.map(x => `${names[x.k]}: ${x.v}`),
      ...(warn.length ? ['', 'Увага: ' + warn.join('; ') + '.'] : []),
      '', added.sold ? `Повернути в наявність: /return_${id}` : `Продано: /sold_${id}`, ...(added.sold ? [] : [`Знижка: /sale_${id}`]), `Видалити: /del_${id}`].join('\n'));
  }
}
module.exports = { admin };
