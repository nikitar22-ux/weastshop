// Відкрити один раз після деплою: /api/setup
const { call, secret } = require('./_tg');
module.exports = async (req, res) => {
  try {
    const url = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
    await call('setWebhook', { url: `${url}/api/bot`, secret_token: secret(), allowed_updates: ['message'] });
    await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Каталог', web_app: { url } } });
    res.status(200).send('OK: бот налаштований');
  } catch (e) {
    res.status(500).send(e.message);
  }
};
