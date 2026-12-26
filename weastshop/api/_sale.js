// Знижки: у речі лишається стара ціна (oldUah), а priceUah стає новою, тому кошик і замовлення рахують її самі.
// Нова ціна («800», «800 грн») або відсоток («-20%», «20%»), за бажанням зі словом «скидка»/«знижка» попереду
function parseSale(text) {
  const m = String(text).trim().match(/^(?:(?:скидка|знижка|sale)\s*[:\-–—]?\s*)?[-–—−]?\s*(\d[\d ]*)\s*(%|грн|₴|uah)?\.?$/iu);
  if (!m) return null;
  const n = Number(m[1].replace(/ /g, ''));
  return m[2] === '%' ? { percent: n } : { price: n };
}

// Повертає текст помилки або null, якщо знижку застосовано
function setSale(item, value) {
  const base = item.oldUah ?? item.priceUah;
  if (base == null) return 'У цієї речі немає ціни, тому знижку не поставити.';
  if (value.percent != null && !(value.percent > 0 && value.percent < 100)) return 'Відсоток має бути від 1 до 99.';
  const price = value.percent != null ? Math.round(base * (1 - value.percent / 100)) : value.price;
  if (!(price > 0 && price < base)) return `Нова ціна має бути меншою за ${base} ₴.`;
  const baseUsd = item.oldUsd ?? item.priceUsd;
  item.oldUah = base;
  item.priceUah = price;
  if (baseUsd != null) {
    item.oldUsd = baseUsd;
    item.priceUsd = Math.max(1, Math.round(baseUsd * price / base));
  }
  return null;
}

function clearSale(item) {
  if (item.oldUah == null) return false;
  item.priceUah = item.oldUah;
  if (item.oldUsd != null) item.priceUsd = item.oldUsd;
  delete item.oldUah;
  delete item.oldUsd;
  return true;
}
module.exports = { parseSale, setSale, clearSale };
