// Каталог товарів, доданих через бота. Лежить одним файлом catalog.json у Vercel Blob.
const { get, put, del } = require('@vercel/blob');
const base = require('../products.json');
const { tidy } = require('./_post');

const FILE = 'catalog.json';

async function readCatalog() {
  const r = await get(FILE, { access: 'public', useCache: false });
  if (!r) return { items: [], extra: {} };
  return new Response(r.stream).json();
}

// Вебхук налаштований з max_connections: 1, тому записи не перетинаються.
const writeCatalog = catalog => put(FILE, JSON.stringify(catalog), {
  access: 'public', contentType: 'application/json', allowOverwrite: true, cacheControlMaxAge: 60
});

async function getItems() {
  const { items } = await readCatalog();
  // Спочатку те, що в наявності, далі продане
  const all = [...items, ...base].map(tidy);
  return [...all.filter(p => !p.sold), ...all.filter(p => p.sold)];
}

const putPhoto = async (name, data) =>
  (await put(`img/${name}.jpg`, data, { access: 'public', contentType: 'image/jpeg', allowOverwrite: true })).url;

module.exports = { readCatalog, writeCatalog, getItems, putPhoto, del };
