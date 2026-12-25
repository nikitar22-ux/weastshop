const { parsePage } = require('./_reviews');
const CHANNEL = 'weastshop11';

module.exports = async (req, res) => {
  try {
    const all = new Map();
    let before = '';
    // Сторінка віддає близько 20 постів, тому гортаємо назад
    for (let page = 0; page < 15; page++) {
      const r = await fetch(`https://t.me/s/${CHANNEL}${before}`);
      if (!r.ok) throw new Error('t.me ' + r.status);
      const html = await r.text();
      for (const x of parsePage(html, CHANNEL)) all.set(x.id, x);
      const ids = [...html.matchAll(new RegExp(`data-post="${CHANNEL}/(\\d+)"`, 'gi'))].map(m => Number(m[1]));
      const min = Math.min(...ids);
      if (!ids.length || min <= 1 || before === `?before=${min}`) break;
      before = `?before=${min}`;
    }
    if (!all.size) throw new Error('no reviews parsed');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=900, stale-while-revalidate=86400');
    res.status(200).json([...all.values()].sort((a, b) => b.id - a.id));
  } catch (e) {
    console.error(e);
    res.status(502).end();
  }
};
