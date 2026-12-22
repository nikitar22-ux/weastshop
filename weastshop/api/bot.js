const { call, secret } = require('./_tg');
module.exports = async (req, res) => {
  if (req.headers['x-telegram-bot-api-secret-token'] !== secret()) return res.status(401).end();
  const m = req.body?.message;
  if (m?.text?.startsWith('/start')) {
    const url = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
    await call('sendPhoto', {
      chat_id: m.chat.id,
      photo: `${url}/img/banner.jpg`,
      caption: 'Вітаємо в нашому архіві.\n\nУ каталозі все, що є в наявності. Замовлення оформлюється в кілька дотиків.',
      reply_markup: { inline_keyboard: [[{ text: '🛍 Відкрити каталог', web_app: { url } }]] }
    });
  } else if (m?.text?.startsWith('/id')) {
    await call('sendMessage', { chat_id: m.chat.id, text: `ID цього чату: ${m.chat.id}` });
  }
  res.status(200).end();
};
