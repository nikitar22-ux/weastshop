// Відкрити один раз після деплою: /api/setup
const { call, secret } = require('./_tg');
module.exports = async (req, res) => {
  try {
    const url = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
    await call('setWebhook', { url: `${url}/api/bot`, secret_token: secret(), allowed_updates: ['message'] });
    await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Каталог', web_app: { url } } });
    const form = new FormData();
    form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://file' }));
    const img = await (await fetch(`${url}/img/avatar.jpg`)).blob();
    form.append('file', img, 'avatar.jpg');
    const r = await (await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/setMyProfilePhoto`, { method: 'POST', body: form })).json();
    res.status(200).send('OK: бот налаштований' + (r.ok ? ', аватарка встановлена' : ', аватарку встановіть через BotFather'));
  } catch (e) {
    res.status(500).send(e.message);
  }
};
