// Розбір підпису під фото: назва, ціна, розмір, заміри, категорія, опис, солд.
const CATS = [
  ['jeans', /джинс|jeans|штан|брюк|pants|шорт/i],
  ['jackets', /куртк|jacket|бомбер|вітровк|ветровк|пальт|жилет/i],
  ['hoodies', /худі|худи|hoodie|толстовк|світшот|свитшот|кофт|светр|свитер|zip/i],
  ['tshirts', /футболк|t-?shirt|майк|лонгслів|лонгслив|сорочк|рубашк/i],
  ['shoes', /кросів|кроссов|кеди|кеды|взутт|обув|черевик|ботинк|sneaker/i]
];
const MEASURES = [
  ['waist', 'пояс|талія|талия|waist'],
  ['length', 'длина|довжина|length'],
  ['hem', 'выход|вихід|низ|штанина|leg opening|hem'],
  ['shoulders', 'плечи|плечі|shoulders'],
  ['chest', 'пахи|ширина|груди|грудь|chest|pit to pit'],
  ['sleeve', 'рукава|рукав|sleeve'],
  ['insole', 'стелька|устілка|insole'],
  ['condition', 'состояние|стан|condition']
].map(([key, words]) => [key, new RegExp(`^(?:${words})(?![\\p{L}])\\s*[:\\-–—=]?\\s*(\\d.{0,30})$`, 'iu')]);

const SOLD = /(?<![\p{L}])#?(?:sold(?: ?out)?|солд|продано|продана|проданы|продані|проданий|проданный)(?![\p{L}])!?/giu;
const SIZE = /(?:розмір|размер|size|р-р)(?![\p{L}])\s*[:\-–—]?\s*([^\n,;|]{1,30})/iu;
const PRICE_LINE = /^(?:(?:ціна|цена|price)(?![\p{L}])|\$?\s*\d[\d ]*\s*(?:грн|гривен|гривень|₴|\$|uah|usd)|\d{3,5}$)/iu;
// Службові рядки з постів: контакти, хештеги, «за покупкой»
const JUNK = /@[a-z0-9_]{3,}|^#|t\.me\/|https?:\/\/|^(?:за покупк|для покупк|по покупк|по вопросам|по питанням|купить|купити|писать|пиши)/iu;
const SIZE_LINE = /^(?:розмір|размер|size|р-р)(?![\p{L}])/iu;

const num = m => m ? Number((m[1] || m[2] || m[3]).replace(/[^\d]/g, '')) || null : null;

// Ділить рядки опису на заміри та решту тексту
function split(lines) {
  const meas = [], rest = [];
  for (const line of lines) {
    if (JUNK.test(line) || PRICE_LINE.test(line) || SIZE_LINE.test(line)) continue;
    const hit = MEASURES.find(([, re]) => re.test(line));
    if (hit) meas.push({ k: hit[0], v: line.match(hit[1])[1].trim() });
    else rest.push(line);
  }
  return { meas, desc: rest.join('\n').slice(0, 800) };
}

function parse(caption) {
  const raw = String(caption)
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[<>]/g, '').replace(/"/g, '”');
  const sold = new RegExp(SOLD.source, 'iu').test(raw);
  const lines = raw.replace(SOLD, '').split('\n').map(s => s.trim()).filter(s => /[\p{L}\p{N}]/u.test(s));
  const all = lines.join('\n');
  const first = lines.findIndex(l => !JUNK.test(l) && !PRICE_LINE.test(l) && !SIZE_LINE.test(l));
  const title = first < 0 ? '' : lines[first].slice(0, 80);
  const size = all.match(SIZE);
  return {
    title,
    sold,
    priceUah: num(all.match(/(\d[\d ]{0,6})\s*(?:грн|гривен|гривень|₴|uah)|(?:ціна|цена|price)\s*[:\-–—]?\s*(\d[\d ]{0,6})(?![\d ]*\$)|^(\d{3,5})$/im)),
    priceUsd: num(all.match(/\$\s*(\d{1,5})|(\d{1,5})\s*(?:\$|usd)/i)),
    size: size ? size[1].trim() : '—',
    cat: (CATS.find(([, re]) => re.test(title)) || CATS.find(([, re]) => re.test(all)) || ['other'])[0],
    ...split(lines.filter((_, i) => i !== first))
  };
}

// Речі, додані раніше, ще мають заміри та службові рядки в описі
const tidy = item => item.meas ? item : { ...item, ...split(String(item.desc || '').split('\n').filter(Boolean)) };

const isSoldWord = text => new RegExp(`^\\s*(?:${SOLD.source})\\s*$`, 'iu').test(text);

module.exports = { parse, tidy, isSoldWord };
