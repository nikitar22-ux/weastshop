const { call, secret } = require('./_tg');
const { admin } = require('./_admin');
module.exports = async (req, res) => {
  if (req.headers['x-telegram-bot-api-secret-token'] !== secret()) return res.status(401).end();
  const m = req.body?.message;
  if (m?.text?.startsWith('/start')) {
    const url = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
    const texts = {
      uk: ['Вітаємо в нашому магазині.\n\nУ каталозі все, що є в наявності. Замовлення оформлюється в кілька дотиків.', 'Відкрити каталог'],
      ru: ['Добро пожаловать в наш магазин.\n\nВ каталоге всё, что есть в наличии. Заказ оформляется в пару касаний.', 'Открыть каталог'],
      en: ['Welcome to our shop.\n\nEverything in stock is in the catalog. Ordering takes a few taps.', 'Open catalog']
    };
    const [caption, button] = texts[m.from?.language_code] || texts.uk;
    await call('sendPhoto', {
      chat_id: m.chat.id,
      photo: `${url}/img/banner.jpg`,
      caption,
      reply_markup: { inline_keyboard: [[{ text: button, web_app: { url } }]] }
    });
  } else if (m?.text?.startsWith('/id')) {
    await call('sendMessage', { chat_id: m.chat.id, text: `ID цього чату: ${m.chat.id}` });
  } else if (m && String(m.chat.id) === String(process.env.ADMIN_CHAT_ID)) {
    try {
      await admin(m);
    } catch (e) {
      console.error(e);
      await call('sendMessage', { chat_id: m.chat.id, text: `Не вийшло: ${e.message.slice(0, 200)}\nСпробуйте надіслати ще раз.` }).catch(() => {});
    }
  }
  res.status(200).end();
};
