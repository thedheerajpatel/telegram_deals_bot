import 'dotenv/config';
import axios from 'axios';

const token = process.env.TELEGRAM_BOT_TOKEN;
const channelId = process.env.TELEGRAM_CHANNEL_ID;
const earnkaroUserId = process.env.EARNKARO_USER_ID || '1107065';
const amazonTag = process.env.AMAZON_AFFILIATE_TAG || 'dheeraj141105-21';

if (!token) {
  console.error("Missing TELEGRAM_BOT_TOKEN in .env");
  process.exit(1);
}

const TELEGRAM_API = `https://api.telegram.org/bot${token}`;

/**
 * Smart Link Converter:
 * Amazon -> Direct Official Amazon Tag (dheeraj141105-21)
 * Flipkart/Myntra/Ajio -> EarnKaro Tracked Link
 */
export function makeAffiliateLink(targetUrl) {
  const lower = (targetUrl || '').toLowerCase();

  // Direct Amazon Associate Tracking
  if (lower.includes('amazon.') || lower.includes('amzn.')) {
    try {
      const u = new URL(targetUrl);
      u.searchParams.set('tag', amazonTag);
      return u.toString();
    } catch {
      const sep = targetUrl.includes('?') ? '&' : '?';
      return `${targetUrl}${sep}tag=${amazonTag}`;
    }
  }

  // Flipkart direct link with EarnKaro publisher params
  if (lower.includes('flipkart.com') || lower.includes('dl.flipkart.com')) {
    try {
      const u = new URL(targetUrl);
      u.searchParams.set('affid', 'rohanpouri');
      u.searchParams.set('affExtParam2', earnkaroUserId);
      return u.toString();
    } catch {
      const sep = targetUrl.includes('?') ? '&' : '?';
      return `${targetUrl}${sep}affid=rohanpouri&affExtParam2=${earnkaroUserId}`;
    }
  }

  // Myntra / Ajio via EarnKaro tracking
  let retailerId = '2468';
  if (lower.includes('ajio') || lower.includes('ajiio.')) retailerId = '3178';

  const encodedUrl = encodeURIComponent(targetUrl);
  return `https://trackingv3.linkredirect.in/visitretailer/${retailerId}?id=${earnkaroUserId}&url=${encodedUrl}`;
}

const TEMPLATES = [
  (d) => `🚨 *BIGGEST PRICE DROP TODAY!* 🚨\n\n` +
         `💥 *${d.title}*\n\n` +
         (d.price ? `💰 *Steal Deal:* ₹${d.price}\n` : '') +
         `🛍️ *Platform:* ${d.store}\n` +
         `⚡ *Status:* All-time lowest price recorded! 🔥\n` +
         `⏳ *Deal Alert:* Stock khatam hone se pehle grab karo!\n\n` +
         `🛒 *Direct Link:* [CLICK HERE TO BUY](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Lightning Fast Deals!\n\n` +
         `#PriceDrop #StealDeal #FlashSale #OnlineShopping`,

  (d) => `🔥 *MEGA LOOT OFFER LIVE!* 🔥\n\n` +
         `📦 *Product:* ${d.title}\n\n` +
         (d.price ? `💵 *Grab at just:* ₹${d.price} Only! 😱\n` : '') +
         `🏪 *Store:* ${d.store}\n` +
         `📉 *Discount Alert:* Huge discount applied right now!\n` +
         `🏃‍♂️ *Hurry up:* Price kisi bhi time wapas badh sakta hai!\n\n` +
         `👉 *Buy Online:* [CLICK HERE TO ORDER](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Non-Stop Loots!\n\n` +
         `#LootOffer #MegaDiscount #AmazonDeals #FlipkartLoot`,

  (d) => `⚡ *LIMITED TIME FLASH DEAL!* ⚡\n\n` +
         `🎯 *${d.title}*\n\n` +
         (d.price ? `🏷️ *Special Offer Price:* ₹${d.price}\n` : '') +
         `🛒 *Store:* ${d.store}\n` +
         `⚠️ *Warning:* High Demand Item - Fast selling out!\n` +
         `📦 *Order Link:* [TAP HERE TO GRAB NOW](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Daily 80% to 90% Off Deals @LootBazaarOfficialIn\n\n` +
         `#FlashDeals #LimitedOffer #ShopNow #BestPrice`,

  (d) => `😱 *UNBELIEVABLE PRICE CRASH!* 😱\n\n` +
         `🛍️ *Deal:* ${d.title}\n\n` +
         (d.price ? `💸 *Lowest Price:* ₹${d.price}\n` : '') +
         `🏪 *Verified on:* ${d.store}\n` +
         `✨ *Pro Tip:* Aise price drops saal me ek-do baar hi aate hain!\n\n` +
         `🔗 *Instant Buy Link:* [CLICK HERE TO BUY](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Verified Lowest Prices!\n\n` +
         `#PriceCrash #StealOffer #ShoppingIndia #LootDeals`
];

export function formatLootPost(deal) {
  const randomIndex = Math.floor(Math.random() * TEMPLATES.length);
  return TEMPLATES[randomIndex](deal);
}

export async function sendTelegramMessage(chat_id, text, reply_markup = null) {
  try {
    const payload = {
      chat_id,
      text,
      parse_mode: 'Markdown',
      link_preview_options: {
        is_disabled: true
      }
    };
    if (reply_markup) {
      payload.reply_markup = reply_markup;
    }
    const res = await axios.post(`${TELEGRAM_API}/sendMessage`, payload);
    return res.data;
  } catch (err) {
    console.error("Telegram API Error:", err.response ? err.response.data : err.message);
    throw err;
  }
}

export async function sendTelegramPhoto(chat_id, photoUrl, caption, reply_markup = null) {
  try {
    const payload = {
      chat_id,
      photo: photoUrl,
      caption,
      parse_mode: 'Markdown'
    };
    if (reply_markup) {
      payload.reply_markup = reply_markup;
    }
    const res = await axios.post(`${TELEGRAM_API}/sendPhoto`, payload);
    return res.data;
  } catch (err) {
    return sendTelegramMessage(chat_id, caption, reply_markup);
  }
}

export function extractUrls(text) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  return text.match(urlRegex) || [];
}

let lastUpdateId = 0;
let pendingDeals = new Map();

async function pollUpdates() {
  while (true) {
    try {
      const res = await axios.get(`${TELEGRAM_API}/getUpdates`, {
        params: {
          offset: lastUpdateId + 1,
          timeout: 20
        }
      });

      const updates = res.data.result || [];
      for (const update of updates) {
        lastUpdateId = update.update_id;

        if (update.callback_query) {
          const cq = update.callback_query;
          const data = cq.data;
          if (data.startsWith('POST_')) {
            const dealKey = data.replace('POST_', '');
            const deal = pendingDeals.get(dealKey);
            if (deal) {
              const postText = formatLootPost(deal);
              if (deal.imageUrl) {
                await sendTelegramPhoto(channelId, deal.imageUrl, postText);
              } else {
                await sendTelegramMessage(channelId, postText);
              }
              await axios.post(`${TELEGRAM_API}/answerCallbackQuery`, {
                callback_query_id: cq.id,
                text: "Deal Posted Successfully! 🎉"
              });
              await sendTelegramMessage(cq.message.chat.id, `✅ Deal posted to ${channelId}!`);
              pendingDeals.delete(dealKey);
            }
          }
          continue;
        }

        if (update.message) {
          const msg = update.message;
          const chatId = msg.chat.id;
          const text = msg.text || msg.caption || '';

          if (text.startsWith('/start')) {
            await sendTelegramMessage(
              chatId,
              `👋 *Welcome to Loot Bazaar Bot Manager!*\n\n` +
              `🚀 *Dual Integration Active:*\n` +
              `• Amazon Official Associate ID: \`${amazonTag}\`\n` +
              `• EarnKaro User ID: \`${earnkaroUserId}\`\n\n` +
              `Koi bhi raw link bhejein, bot auto-detect karke highest profit affiliate link bana dega!`
            );
            continue;
          }

          const urls = extractUrls(text);
          if (urls.length > 0) {
            const rawUrl = urls[0];
            const affUrl = makeAffiliateLink(rawUrl);

            let store = "Online Store";
            const lower = rawUrl.toLowerCase();
            if (lower.includes('amazon')) store = "Amazon";
            else if (lower.includes('flipkart')) store = "Flipkart";
            else if (lower.includes('myntra')) store = "Myntra";
            else if (lower.includes('ajio')) store = "Ajio";

            const dealTitle = text.replace(rawUrl, '').trim() || "Exclusive Discount Deal";
            const deal = {
              title: dealTitle,
              store: store,
              affiliateUrl: affUrl
            };

            const dealKey = Date.now().toString();
            pendingDeals.set(dealKey, deal);

            const previewText = formatLootPost(deal);
            const replyMarkup = {
              inline_keyboard: [
                [
                  { text: '🚀 Post to Channel Now', callback_data: `POST_${dealKey}` }
                ]
              ]
            };

            await sendTelegramMessage(
              chatId,
              `🔗 *Affiliate Deal Ready!*\n\n${previewText}`,
              replyMarkup
            );
          }
        }
      }
    } catch (e) {
      console.error("Polling error:", e.message);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

console.log("🚀 Loot Bazaar Bot is running with Amazon + EarnKaro...");
pollUpdates();
