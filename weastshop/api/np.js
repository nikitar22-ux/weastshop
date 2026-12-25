// Підказки міст і відділень Нової пошти. Якщо сервіс не відповість, покупець просто впише сам.
module.exports = async (req, res) => {
  const q = String(req.query.q || '').slice(0, 60);
  const city = String(req.query.city || '');
  const props = city ? { CityRef: city, FindByString: q, Limit: '20' } : { FindByString: q, Limit: '8' };
  try {
    const r = await fetch('https://api.novaposhta.ua/v2.0/json/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: process.env.NP_API_KEY || '', modelName: 'AddressGeneral', calledMethod: city ? 'getWarehouses' : 'getCities', methodProperties: props })
    });
    const j = await r.json();
    if (!j.success) throw new Error(JSON.stringify(j.errors));
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=86400');
    res.status(200).json(j.data.map(x => city ? { name: x.Description } : { name: x.Description, area: x.AreaDescription, ref: x.Ref }));
  } catch (e) {
    console.error(e);
    res.status(502).json([]);
  }
};
