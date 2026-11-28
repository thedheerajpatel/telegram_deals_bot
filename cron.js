import 'dotenv/config';
import axios from 'axios';

const token = process.env.TELEGRAM_BOT_TOKEN;
const channelId = process.env.TELEGRAM_CHANNEL_ID;
const earnkaroUserId = process.env.EARNKARO_USER_ID || '1107065';
const amazonTag = process.env.AMAZON_AFFILIATE_TAG || 'dheeraj141105-21';

if (!token || !channelId) {
  console.error("Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL_ID");
  process.exit(1);
}

const TELEGRAM_API = `https://api.telegram.org/bot${token}`;

/**
 * 6 Diverse Deal Feeds to ensure endless high-discount inventory
 */
const DEAL_FEEDS = [
  'https://earnkaro.com/top-selling-products/today-best-deals',
  'https://earnkaro.com/product/electronics',
  'https://earnkaro.com/product/men-fashion',
  'https://earnkaro.com/product/women-fashion',
  'https://earnkaro.com/product/beauty',
  'https://earnkaro.com/product/home-kitchen'
];

/**
 * High-Converting Marketing Angles & Copywriting Templates
 */
const TEMPLATES = [
  // 1. FLASH SALE / FOMO Hook
  (d) => `🚨 *BIGGEST PRICE DROP TODAY!* 🚨\n\n` +
         `💥 *${d.title}*\n\n` +
         (d.price ? `💰 *Steal Deal:* ₹${d.price}\n` : '') +
         `🛍️ *Platform:* ${d.store}\n` +
         `⚡ *Status:* All-time lowest price recorded! 🔥\n` +
         `⏳ *Deal Alert:* Stock khatam hone se pehle grab karo!\n\n` +
         `🛒 *Direct Link:* [CLICK HERE TO BUY](${d.affiliateUrl})\n\n` +
         `🔗 *Direct URL:* ${d.affiliateUrl}\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Lightning Fast Deals!\n\n` +
         `#PriceDrop #StealDeal #FlashSale #OnlineShopping`,

  // 2. SECRET LOOT / 90% DISCOUNT Hook
  (d) => `🔥 *MEGA LOOT OFFER LIVE!* 🔥\n\n` +
         `📦 *Product:* ${d.title}\n\n` +
         (d.price ? `💵 *Grab at just:* ₹${d.price} Only! 😱\n` : '') +
         `🏪 *Store:* ${d.store}\n` +
         `📉 *Discount Alert:* Huge discount applied right now!\n` +
         `🏃‍♂️ *Hurry up:* Price kisi bhi time wapas badh sakta hai!\n\n` +
         `👉 *Buy Online:* [CLICK HERE TO ORDER](${d.affiliateUrl})\n\n` +
         `🔗 *Direct URL:* ${d.affiliateUrl}\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Non-Stop Loots!\n\n` +
         `#LootOffer #MegaDiscount #AmazonDeals #FlipkartLoot`,

  // 3. URGENT / LIMITED STOCK Hook
  (d) => `⚡ *LIMITED TIME FLASH DEAL!* ⚡\n\n` +
         `🎯 *${d.title}*\n\n` +
         (d.price ? `🏷️ *Special Offer Price:* ₹${d.price}\n` : '') +
         `🛒 *Store:* ${d.store}\n` +
         `⚠️ *Warning:* High Demand Item - Fast selling out!\n` +
         `📦 *Order Link:* [TAP HERE TO GRAB NOW](${d.affiliateUrl})\n\n` +
         `🔗 *Direct URL:* ${d.affiliateUrl}\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Daily 80% to 90% Off Deals @LootBazaarOfficialIn\n\n` +
         `#FlashDeals #LimitedOffer #ShopNow #BestPrice`,

  // 4. SMART BUYER / STEAL DEAL Hook
  (d) => `😱 *UNBELIEVABLE PRICE CRASH!* 😱\n\n` +
         `🛍️ *Deal:* ${d.title}\n\n` +
         (d.price ? `💸 *Lowest Price:* ₹${d.price}\n` : '') +
         `🏪 *Verified on:* ${d.store}\n` +
         `✨ *Pro Tip:* Aise price drops saal me ek-do baar hi aate hain!\n\n` +
         `🔗 *Instant Buy Link:* [CLICK HERE TO BUY](${d.affiliateUrl})\n\n` +
         `🔗 *Direct URL:* ${d.affiliateUrl}\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Verified Lowest Prices!\n\n` +
         `#PriceCrash #StealOffer #ShoppingIndia #LootDeals`
];

export function formatLootPost(deal) {
  const randomIndex = Math.floor(Math.random() * TEMPLATES.length);
  return TEMPLATES[randomIndex](deal);
}

export function convertToAffiliateLink(rawUrl) {
  const lower = (rawUrl || '').toLowerCase();

  // Direct Amazon Official Tag
  if (lower.includes('amazon.') || lower.includes('amzn.')) {
    try {
      const u = new URL(rawUrl);
      u.searchParams.set('tag', amazonTag);
      return u.toString();
    } catch {
      const sep = rawUrl.includes('?') ? '&' : '?';
      return `${rawUrl}${sep}tag=${amazonTag}`;
    }
  }

  // Flipkart Direct EarnKaro Tag
  if (lower.includes('flipkart.com') || lower.includes('dl.flipkart.com')) {
    try {
      const u = new URL(rawUrl);
      u.searchParams.set('affid', 'rohanpouri');
      u.searchParams.set('affExtParam2', earnkaroUserId);
      return u.toString();
    } catch {
      const sep = rawUrl.includes('?') ? '&' : '?';
      return `${rawUrl}${sep}affid=rohanpouri&affExtParam2=${earnkaroUserId}`;
    }
  }

  // Myntra / Ajio / Other stores via EarnKaro tracking
  let retailerId = '2468';
  if (lower.includes('ajio') || lower.includes('ajiio.')) retailerId = '3178';
  const encoded = encodeURIComponent(rawUrl);
  return `https://trackingv3.linkredirect.in/visitretailer/${retailerId}?id=${earnkaroUserId}&url=${encoded}`;
}

async function sendTelegramPost(photoUrl, caption) {
  try {
    if (photoUrl) {
      await axios.post(`${TELEGRAM_API}/sendPhoto`, {
        chat_id: channelId,
        photo: photoUrl,
        caption: caption,
        parse_mode: 'Markdown'
      });
      return;
    }
  } catch (err) {
    console.log("Photo send fallback to text message...");
  }

  await axios.post(`${TELEGRAM_API}/sendMessage`, {
    chat_id: channelId,
    text: caption,
    parse_mode: 'Markdown',
    link_preview_options: { is_disabled: true }
  });
}

async function run() {
  // Randomly select one category feed each run to maintain high variety
  const targetCategoryUrl = DEAL_FEEDS[Math.floor(Math.random() * DEAL_FEEDS.length)];
  console.log("Fetching live deals from:", targetCategoryUrl);

  const res = await axios.get(targetCategoryUrl, {
    headers: {
      'Cookie': 'customerType=existing; X-PPS-Status=signed; RID=1107065',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
  });

  const match = res.data.match(/id="__NEXT_DATA__"[^>]*>([^<]+)<\/script>/);
  if (!match) {
    console.log("Could not find __NEXT_DATA__");
    return;
  }

  const json = JSON.parse(match[1]);
  const items = json?.props?.pageProps?.data || [];
  if (items.length === 0) {
    console.log("No deals found in category.");
    return;
  }

  // Pick a fresh deal
  const randomIndex = Math.floor(Math.random() * items.length);
  const item = items[randomIndex];
  const attr = item.attributes;

  let affLink = attr.cashback_url;
  const merchantName = (attr.merchant_name || attr.brand || '').toLowerCase();

  if (merchantName.includes('amazon') || affLink.includes('amazon')) {
    affLink = convertToAffiliateLink(affLink);
  } else {
    if (affLink.includes('id=')) {
      affLink = affLink.replace(/id=[^&]*/, `id=${earnkaroUserId}`);
    } else {
      affLink = `${affLink}${earnkaroUserId}`;
    }
  }

  const deal = {
    title: attr.name,
    price: attr.category_price_starting_from,
    store: attr.merchant_name || attr.brand || "Top Verified Store",
    imageUrl: attr.image_url,
    affiliateUrl: affLink
  };

  const caption = formatLootPost(deal);
  console.log("Posting deal to channel:", deal.title);
  await sendTelegramPost(deal.imageUrl, caption);
  console.log("Successfully posted deal!");
}

run().catch(err => {
  console.error("Cron Error:", err.message);
  process.exit(1);
});
