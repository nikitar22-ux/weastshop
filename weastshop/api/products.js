const { getItems } = require('./_items');
module.exports = async (req, res) => {
  try {
    const items = await getItems();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=30');
    res.status(200).json(items);
  } catch (e) {
    console.error(e);
    res.status(500).end();
  }
};
