// Відкрити один раз після деплою: /api/setup
const { call, secret } = require('./_tg');
const { monoKey } = require('./_pay');
const { repair } = require('./_items');
module.exports = async (req, res) => {
  try {
    const url = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
    await call('setWebhook', { url: `${url}/api/bot`, secret_token: secret(), allowed_updates: ['message'], max_connections: 1 });
    await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Каталог', web_app: { url } } });
    const form = new FormData();
    form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://file' }));
    const img = await (await fetch(`${url}/img/avatar.jpg`)).blob();
    form.append('file', img, 'avatar.jpg');
    const r = await (await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/setMyProfilePhoto`, { method: 'POST', body: form })).json();
    let mono = ', автоперевірка оплати вимкнена (немає MONO_PERSONAL_TOKEN)';
    if (process.env.MONO_PERSONAL_TOKEN) {
      const m = await fetch('https://api.monobank.ua/personal/webhook', {
        method: 'POST', headers: { 'X-Token': process.env.MONO_PERSONAL_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ webHookUrl: `${url}/api/mono?key=${monoKey()}` })
      });
      mono = m.ok ? ', автоперевірка оплати увімкнена' : `, monobank відповів ${m.status}: ${await m.text()}`;
    }
    const fixed = await repair();
    if (fixed) mono += `, повернуто фото: ${fixed}`;
    res.status(200).send(mono.slice(2) + '. ' + 'OK: бот налаштований' + (r.ok ? ', аватарка встановлена' : ', аватарку встановіть через BotFather'));
  } catch (e) {
    res.status(500).send(e.message);
  }
};
