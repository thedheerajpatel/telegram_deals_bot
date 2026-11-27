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

// Cache of posted deal IDs to prevent duplicates
const postedDealIds = new Set();

/**
 * EarnKaro Affiliate Link Builder
 */
export function makeAffiliateLink(targetUrl, merchantId = null) {
  const lower = (targetUrl || '').toLowerCase();
  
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

  let retailerId = merchantId || '2543';
  if (lower.includes('amazon') || lower.includes('amzn.')) retailerId = '2543';
  if (lower.includes('myntra') || lower.includes('myntr.')) retailerId = '2468';
  if (lower.includes('ajio') || lower.includes('ajiio.')) retailerId = '3178';

  const encodedUrl = encodeURIComponent(targetUrl);
  return `https://trackingv3.linkredirect.in/visitretailer/${retailerId}?id=${earnkaroUserId}&url=${encodedUrl}`;
}

/**
 * High-Converting SEO Optimized Telegram Caption with Hashtags
 */
export function formatLootPost(deal) {
  const title = deal.title || "Special Loot Offer!";
  const startingPrice = deal.price ? `₹${deal.price}` : "";
  const originalPrice = deal.originalPrice ? `~₹${deal.originalPrice}~` : "";
  const discount = deal.discount ? `(${deal.discount} OFF)` : "";
  const store = deal.store ? `🛍️ *Store:* ${deal.store}\n` : "";
  const profitText = deal.profit ? `⚡ *Verified Top Deal:* ${deal.profit}\n` : "";
  const affiliateUrl = deal.affiliateUrl;

  let priceSection = "";
  if (startingPrice) {
    priceSection = `💰 *Starting At:* ${startingPrice} ${originalPrice} ${discount}\n`;
  }

  return `🔥 *MEGA LOOT ALERT!* 🔥\n\n` +
         `📦 *${title}*\n\n` +
         priceSection +
         store +
         profitText +
         `\n⚡ *Hurry, Grab Before Stock Runs Out!* 👇\n` +
         `🛒 *Direct Link:* [CLICK HERE TO BUY](${affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for 24x7 Loot Alerts!\n\n` +
         `#Loot #Deals #OnlineShopping #AmazonOffers #FlipkartSale #AjioSale #MyntraLoot`;
}

/**
 * Send message with disabled preview
 */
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

/**
 * Send Photo post with fallback to clean text
 */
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

/**
 * Autopilot: Fetch Top Trending Live Deals from EarnKaro
 */
export async function fetchLiveEarnKaroDeals() {
  try {
    const url = "https://earnkaro.com/top-selling-products/today-best-deals";
    const res = await axios.get(url, {
      headers: {
        'Cookie': 'customerType=existing; X-PPS-Status=signed; RID=1107065',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    const match = res.data.match(/id="__NEXT_DATA__"[^>]*>([^<]+)<\/script>/);
    if (!match) return [];

    const json = JSON.parse(match[1]);
    const items = json?.props?.pageProps?.data || [];

    const deals = [];
    for (const item of items) {
      const attr = item.attributes;
      if (!attr) continue;

      let affLink = attr.cashback_url;
      if (affLink.includes('id=')) {
        affLink = affLink.replace(/id=[^&]*/, `id=${earnkaroUserId}`);
      } else {
        affLink = `${affLink}${earnkaroUserId}`;
      }

      deals.push({
        id: item.id,
        title: attr.name,
        price: attr.category_price_starting_from,
        profit: attr.category_earn_text,
        store: attr.merchant_name || attr.brand,
        imageUrl: attr.image_url,
        affiliateUrl: affLink
      });
    }

    return deals;
  } catch (err) {
    console.error("Error fetching EarnKaro deals:", err.message);
    return [];
  }
}

/**
 * Autopilot Loop: Automatically post new deals at intervals
 */
async function runAutopilotCycle() {
  try {
    console.log("🔄 Autopilot: Checking for fresh trending deals...");
    const deals = await fetchLiveEarnKaroDeals();
    console.log(`Found ${deals.length} deals from EarnKaro.`);

    for (const deal of deals) {
      if (!postedDealIds.has(deal.id)) {
        postedDealIds.add(deal.id);
        const postText = formatLootPost(deal);

        console.log(`🚀 Autopilot Posting: ${deal.title}`);
        if (deal.imageUrl) {
          await sendTelegramPhoto(channelId, deal.imageUrl, postText);
        } else {
          await sendTelegramMessage(channelId, postText);
        }

        // Wait 15 minutes between automated posts so channel doesn't spam users
        break;
      }
    }
  } catch (e) {
    console.error("Autopilot error:", e.message);
  }
}

// Start Autopilot (Runs every 30 minutes)
setInterval(runAutopilotCycle, 30 * 60 * 1000);
// Trigger once immediately on startup
setTimeout(runAutopilotCycle, 5000);

/**
 * Long Polling for Interactive Forwarding & Commands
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

        // Callback Query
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

        // Messages
        if (update.message) {
          const msg = update.message;
          const chatId = msg.chat.id;
          const text = msg.text || msg.caption || '';

          if (text.startsWith('/start')) {
            await sendTelegramMessage(
              chatId,
              `👋 *Welcome to Loot Bazaar Bot Manager!*\n\n` +
              `🤖 *Autopilot Mode:* ACTIVE ✅\n` +
              `Bot automatically fetches trending 70-90% loot offers and posts them to @LootBazaarOfficialIn.\n\n` +
              `🔗 *Manual Forwarding:*\n` +
              `Koi bhi custom Amazon, Flipkart, Myntra, Ajio product link yahan bhejein, bot turant EarnKaro affiliate link bana kar dega!\n\n` +
              `*Commands:*\n` +
              `• /autopilot - Manually trigger 1 instant trending deal\n` +
              `• /test - Test post`
            );
            continue;
          }

          if (text.startsWith('/autopilot')) {
            await runAutopilotCycle();
            await sendTelegramMessage(chatId, `⚡ Autopilot cycle triggered! Fresh deal posted to ${channelId}.`);
            continue;
          }

          if (text.startsWith('/test')) {
            const testDeal = {
              title: "Puma Men's Regular Fit Casual T-Shirt",
              price: "349",
              originalPrice: "1499",
              discount: "76%",
              store: "Myntra",
              imageUrl: "https://asset22.ckassets.com/resources/image/staticpage_images/myntradc71-1787573337.png",
              affiliateUrl: makeAffiliateLink("https://www.myntra.com/tshirts/puma", "2468")
            };
            const postText = formatLootPost(testDeal);
            await sendTelegramPhoto(channelId, testDeal.imageUrl, postText);
            await sendTelegramMessage(chatId, `✅ Test post successfully sent to ${channelId}!`);
            continue;
          }

          // Convert link forwarded by user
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

console.log("🚀 Loot Bazaar Bot is active with Autopilot & SEO Hashtags...");
pollUpdates();
