// Відгуки з відкритої сторінки каналу t.me/s/<канал>. Беремо тільки пересланні повідомлення покупців.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#'
  ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
  : ENT[e] ?? m);
const plain = html => decode(html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
  .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u{20E3}\u{FE0F}\u{200D}]/gu, '').replace(/[ \t]+/g, ' ').trim();

function parsePage(html, channel) {
  return html.split(/(?=<div class="tgme_widget_message_wrap)/).flatMap(block => {
    const id = block.match(new RegExp(`data-post="${channel}/(\\d+)"`, 'i'))?.[1];
    if (!id || !block.includes('tgme_widget_message_forwarded_from')) return [];
    const body = block.match(/<div class="tgme_widget_message_text js-message_text"[^>]*>([\s\S]*?)<\/div>/);
    const photo = block.match(/tgme_widget_message_photo_wrap[^>]*background-image:url\('([^']+)'\)/);
    const text = body ? plain(body[1]) : '';
    return text || photo ? [{ id: Number(id), text, photo: photo?.[1] || null }] : [];
  });
}
module.exports = { parsePage };
