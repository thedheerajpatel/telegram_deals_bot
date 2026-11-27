import 'dotenv/config';
import axios from 'axios';

const token = process.env.TELEGRAM_BOT_TOKEN;
const channelId = process.env.TELEGRAM_CHANNEL_ID;
const earnkaroUserId = process.env.EARNKARO_USER_ID || '1107065';

if (!token) {
  console.error("Missing TELEGRAM_BOT_TOKEN in .env");
  process.exit(1);
}

const TELEGRAM_API = `https://api.telegram.org/bot${token}`;

/**
 * EarnKaro retailer IDs
 */
function getRetailerId(url) {
  const lower = url.toLowerCase();
  if (lower.includes('amazon') || lower.includes('amzn.')) return 2543;
  if (lower.includes('flipkart') || lower.includes('fkrt.')) return 2276;
  if (lower.includes('myntra') || lower.includes('myntr.')) return 2468;
  if (lower.includes('ajio') || lower.includes('ajiio.')) return 3178;
  return 2543; // Default Amazon/General
}

/**
 * Generate EarnKaro link
 */
export function makeAffiliateLink(targetUrl) {
  const retailerId = getRetailerId(targetUrl);
  const encodedUrl = encodeURIComponent(targetUrl);
  return `https://trackingv3.linkredirect.in/visitretailer/${retailerId}?id=${earnkaroUserId}&url=${encodedUrl}`;
}

/**
 * Format deal message
 */
export function formatLootPost(deal) {
  const title = deal.title || "Special Loot Offer!";
  const price = deal.price ? `₹${deal.price}` : "";
  const originalPrice = deal.originalPrice ? `~₹${deal.originalPrice}~` : "";
  const discount = deal.discount ? `(${deal.discount} OFF)` : "";
  const store = deal.store ? `🛍️ *Store:* ${deal.store}\n` : "";
  const affiliateUrl = deal.affiliateUrl;

  let priceSection = "";
  if (price) {
    priceSection = `💰 *Deal Price:* ${price} ${originalPrice} ${discount}\n`;
  }

  return `🔥 *MEGA LOOT DEAL!* 🔥\n\n` +
         `📦 *${title}*\n\n` +
         priceSection +
         store +
         `\n⚡ *Hurry, Grab Before Price Increases!* 👇\n` +
         `🛒 *Direct Link:* [CLICK HERE TO BUY](${affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for 24x7 Loot Alerts!`;
}

/**
 * Send message to Telegram
 */
export async function sendTelegramMessage(chat_id, text, reply_markup = null) {
  try {
    const payload = {
      chat_id,
      text,
      parse_mode: 'Markdown',
      disable_web_page_preview: false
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

/**
 * Send photo with caption
 */
export async function sendTelegramPhoto(chat_id, photoUrl, caption) {
  try {
    const res = await axios.post(`${TELEGRAM_API}/sendPhoto`, {
      chat_id,
      photo: photoUrl,
      caption,
      parse_mode: 'Markdown'
    });
    return res.data;
  } catch (err) {
    console.error("Telegram Photo Error:", err.response ? err.response.data : err.message);
    // Fallback to text message
    return sendTelegramMessage(chat_id, caption);
  }
}

// Extract URLs from text
export function extractUrls(text) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  return text.match(urlRegex) || [];
}

/**
 * Long Polling for Bot Interactions
 */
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

        // Callback Query (Buttons)
        if (update.callback_query) {
          const cq = update.callback_query;
          const data = cq.data;
          if (data.startsWith('POST_')) {
            const dealKey = data.replace('POST_', '');
            const deal = pendingDeals.get(dealKey);
            if (deal) {
              const postText = formatLootPost(deal);
              await sendTelegramMessage(channelId, postText);
              await axios.post(`${TELEGRAM_API}/answerCallbackQuery`, {
                callback_query_id: cq.id,
                text: "Deal Posted Successfully! 🎉"
              });
              await sendTelegramMessage(cq.message.chat.id, `✅ Deal has been posted to ${channelId}!`);
              pendingDeals.delete(dealKey);
            }
          }
          continue;
        }

        // Messages
        if (update.message) {
          const msg = update.message;
          const chatId = msg.chat.id;
          const text = msg.text || msg.caption || '';

          if (text.startsWith('/start')) {
            await sendTelegramMessage(
              chatId,
              `👋 *Welcome to Loot Bazaar Bot Manager!*\n\n` +
              `Aap mujhe kisi bhi product ka raw link (Amazon, Flipkart, Myntra, Ajio) bhejein.\n` +
              `Main use turant aapke *EarnKaro Affiliate Link* me convert karke @LootBazaarOfficialIn par post karne ke liye button dunga!\n\n` +
              `*Test Command:* Type /test to send a test loot deal.`
            );
            continue;
          }

          if (text.startsWith('/test')) {
            const testDeal = {
              title: "Noise Pulse 2 Max 1.85\" Bluetooth Calling Smart Watch",
              price: "1199",
              originalPrice: "5999",
              discount: "80%",
              store: "Amazon",
              affiliateUrl: makeAffiliateLink("https://www.amazon.in/dp/B0B5L5115S")
            };
            const postText = formatLootPost(testDeal);
            await sendTelegramMessage(channelId, postText);
            await sendTelegramMessage(chatId, `✅ Test post successfully sent to ${channelId}!`);
            continue;
          }

          // Check if message contains URLs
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
              `🔗 *Converted Affiliate Deal Ready!*\n\n${previewText}`,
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

console.log("🚀 Loot Bazaar Bot is active and running...");
pollUpdates();
