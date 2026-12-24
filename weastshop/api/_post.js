// Розбір підпису під фото: назва, ціна, розмір, категорія, опис.
const CATS = [
  ['jeans', /джинс|jeans|штан|брюк|pants|шорт/i],
  ['jackets', /куртк|jacket|бомбер|вітровк|ветровк|пальт|жилет/i],
  ['hoodies', /худі|худи|hoodie|толстовк|світшот|свитшот|кофт|светр|свитер|zip/i],
  ['tshirts', /футболк|t-?shirt|майк|лонгслів|лонгслив|сорочк|рубашк/i],
  ['shoes', /кросів|кроссов|кеди|кеды|взутт|обув|черевик|ботинк|sneaker/i]
];
const num = m => m ? Number((m[1] || m[2]).replace(/[^\d]/g, '')) || null : null;

function parse(caption) {
  const text = String(caption)
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[<>]/g, '').replace(/"/g, '”');
  const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
  const all = lines.join('\n');
  const size = all.match(/(?:розмір|размер|size|р-р)(?![\p{L}])\s*[:\-–—]?\s*([^\n,;|]{1,30})/iu);
  return {
    title: (lines[0] || '').slice(0, 80),
    priceUah: num(all.match(/(\d[\d ]{0,6})\s*(?:грн|гривен|гривень|₴|uah)|(?:ціна|цена|price)\s*[:\-–—]?\s*(\d[\d ]{0,6})(?![\d ]*\$)/i)),
    priceUsd: num(all.match(/\$\s*(\d{1,5})|(\d{1,5})\s*(?:\$|usd)/i)),
    size: size ? size[1].trim() : '—',
    cat: (CATS.find(([, re]) => re.test(all)) || ['other'])[0],
    // Рядки з розміром і ціною вже показані окремо
    desc: lines.slice(1).filter(l => !/^(?:(?:розмір|размер|size|р-р|ціна|цена|price)(?![\p{L}])|\$?\s*\d[\d ]*\s*(?:грн|₴|\$|uah|usd))/iu.test(l)).join('\n').slice(0, 800)
  };
}
module.exports = { parse };
