// Каталог товарів, доданих через бота. Лежить одним файлом catalog.json у Vercel Blob.
const { get, put, del, list } = require('@vercel/blob');
const base = require('../products.json');
const { tidy } = require('./_post');

// Перезаписаний файл у публічному Blob до хвилини віддається старим із кешу. Тому бот
// пише кожну версію каталогу під новим імʼям (db/...), а catalog.json лишається копією для сайту.
const FILE = 'catalog.json';
// Фото у тому порядку, в якому їх надіслали: номер повідомлення є в імені файлу. Перше стає обкладинкою.
const msgNo = url => Number(String(url).match(/-(\d+)\.jpg(?:$|\?)/)?.[1] || 0);
const inOrder = imgs => [...imgs].sort((a, b) => msgNo(a) - msgNo(b));
const ordered = item => {
  if (!item.imgs?.length) return item;
  const imgs = inOrder(item.imgs);
  return { ...item, imgs, img: imgs[0] };
};
const empty = () => ({ items: [], extra: {} });
const json = async url => {
  const r = await get(url, { access: 'public' });
  return r ? new Response(r.stream).json() : null;
};
const save = (name, body) => put(name, body, {
  access: 'public', contentType: 'application/json', allowOverwrite: true, cacheControlMaxAge: 60
});

// Свіжа версія, для бота. Вебхук має max_connections: 1, тому записи не перетинаються.
async function readCatalog() {
  const { blobs } = await list({ prefix: 'db/' });
  const versions = blobs.sort((a, b) => b.pathname.localeCompare(a.pathname));
  const catalog = (versions.length ? await json(versions[0].url) : await json(FILE)) || empty();
  Object.defineProperty(catalog, 'old', { value: versions.map(v => v.url) });
  return catalog;
}

async function writeCatalog(catalog) {
  const body = JSON.stringify(catalog);
  await save(`db/${Date.now()}.json`, body);
  await save(FILE, body);
  if (catalog.old?.length) await del(catalog.old).catch(() => {});
}

// Повертає речам фото з альбомів, які загубилися через старий кеш
async function repair() {
  const catalog = await readCatalog();
  const { blobs } = await list({ prefix: 'img/' });
  const msg = b => Number(b.pathname.match(/-(\d+)\.jpg$/)?.[1] || 0);
  let fixed = 0;
  for (const item of catalog.items) {
    const lost = blobs.filter(b => b.pathname.startsWith(`img/${item.id}-`) && !item.imgs.includes(b.url))
      .sort((a, b) => msg(a) - msg(b)).map(b => b.url);
    if (lost.length) { item.imgs.push(...lost); fixed += lost.length; }
  }
  if (fixed) await writeCatalog(catalog);
  return fixed;
}

async function getItems() {
  const { items } = (await json(FILE)) || empty();
  // Спочатку те, що в наявності, далі продане
  const all = [...items.map(ordered), ...base].map(tidy);
  return [...all.filter(p => !p.sold), ...all.filter(p => p.sold)];
}

const putPhoto = async (name, data) =>
  (await put(`img/${name}.jpg`, data, { access: 'public', contentType: 'image/jpeg', allowOverwrite: true })).url;

module.exports = { readCatalog, writeCatalog, getItems, repair, putPhoto, del, inOrder };
