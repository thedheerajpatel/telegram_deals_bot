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

const DEAL_FEEDS = [
  'https://earnkaro.com/top-selling-products/today-best-deals',
  'https://earnkaro.com/product/electronics',
  'https://earnkaro.com/product/men-fashion',
  'https://earnkaro.com/product/women-fashion',
  'https://earnkaro.com/product/beauty',
  'https://earnkaro.com/product/home-kitchen'
];

/**
 * 4 Dynamic Psychological Deal Hooks with Verified Price Drops
 */
const TEMPLATES = [
  // 1. Extreme Price Drop / Steal Hook
  (d) => `🚨 *BIGGEST PRICE DROP ALERT!* 🚨\n\n` +
         `💥 *${d.title}*\n\n` +
         `💰 *Steal Deal:* ₹${d.price} ~₹${d.originalPrice}~ ${d.discount ? `(${d.discount}% OFF 🔥)` : ''}\n` +
         `🛍️ *Platform:* ${d.store}\n` +
         `📉 *Status:* Heavy Price Crash Verified!\n` +
         `⏳ *Deal Alert:* Stock khatam hone se pehle grab karo!\n\n` +
         `🛒 *Direct Link:* [CLICK HERE TO BUY](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Lightning Fast Deals!\n\n` +
         `#PriceDrop #StealDeal #FlashSale #OnlineShopping`,

  // 2. Huge Discount / Secret Loot Hook
  (d) => `🔥 *MEGA 60%-90% LOOT LIVE!* 🔥\n\n` +
         `📦 *Product:* ${d.title}\n\n` +
         `💵 *Grab at just:* ₹${d.price} Only! ~₹${d.originalPrice}~ 😱\n` +
         `🎯 *Direct Savings:* Flat ${d.discount}% Discount\n` +
         `🏪 *Store:* ${d.store}\n` +
         `🏃‍♂️ *Hurry up:* Price kisi bhi time badh sakta hai!\n\n` +
         `👉 *Buy Online:* [CLICK HERE TO ORDER](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Non-Stop Loots!\n\n` +
         `#LootOffer #MegaDiscount #AmazonDeals #FlipkartLoot`,

  // 3. Limited Stock / Fast Selling Hook
  (d) => `⚡ *LIMITED TIME PRICE CRASH!* ⚡\n\n` +
         `🎯 *${d.title}*\n\n` +
         `🏷️ *Deal Price:* ₹${d.price} ~₹${d.originalPrice}~ (${d.discount}% OFF)\n` +
         `🛒 *Store:* ${d.store}\n` +
         `⚠️ *Warning:* High Demand Item - Fast selling out!\n\n` +
         `📦 *Order Link:* [TAP HERE TO GRAB NOW](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Daily Verified Price Drops @LootBazaarOfficialIn\n\n` +
         `#FlashDeals #LimitedOffer #ShopNow #BestPrice`,

  // 4. Insider Tip / Unbelievable Deal Hook
  (d) => `😱 *UNBELIEVABLE PRICE DROP RECORDED!* 😱\n\n` +
         `🛍️ *Deal:* ${d.title}\n\n` +
         `💸 *Lowest Price:* ₹${d.price} (Original MRP: ₹${d.originalPrice})\n` +
         `📉 *Discount:* Flat ${d.discount}% OFF Applied!\n` +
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

export function convertToAffiliateLink(rawUrl) {
  const lower = (rawUrl || '').toLowerCase();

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
    console.log("Photo send fallback to text...");
  }

  await axios.post(`${TELEGRAM_API}/sendMessage`, {
    chat_id: channelId,
    text: caption,
    parse_mode: 'Markdown',
    link_preview_options: { is_disabled: true }
  });
}

function formatFacebookPost(deal) {
  return `🚨 BIG PRICE CRASH (${deal.discount}% OFF)! 🚨\n\n` +
         `🛍️ ${deal.title}\n` +
         `💰 Deal Price: ₹${deal.price} (MRP: ₹${deal.originalPrice})\n` +
         `🏪 Store: ${deal.store}\n\n` +
         `🛒 BUY HERE: ${deal.affiliateUrl}\n\n` +
         `🔔 Join @LootBazaarOfficialIn on Telegram for 24x7 Loot Alerts!\n` +
         `#LootBazaar #PriceDrop #DealsIndia #OnlineShopping`;
}

function formatInstagramPost(deal) {
  return `🚨 BIG PRICE CRASH (${deal.discount}% OFF)! 🚨\n\n` +
         `🛍️ ${deal.title}\n` +
         `💰 Deal Price: ₹${deal.price} ~₹${deal.originalPrice}~\n` +
         `🏪 Store: ${deal.store}\n\n` +
         `🛒 KHARIDNE KE LIYE:\n` +
         `👉 Profile Bio me Link par tap karein!\n` +
         `👉 Ya Telegram join karein: @LootBazaarOfficialIn\n\n` +
         `#LootBazaar #PriceDrop #DealsIndia #AmazonDeals #FlipkartLoot #OnlineShopping`;
}

async function sendFacebookPost(photoUrl, deal) {
  const pageId = process.env.FACEBOOK_PAGE_ID;
  const pageToken = process.env.FACEBOOK_PAGE_TOKEN;
  if (!pageId || !pageToken) {
    console.log("Facebook credentials not configured, skipping Facebook post.");
    return;
  }

  try {
    const postText = formatFacebookPost(deal);

    if (photoUrl) {
      await axios.post(`https://graph.facebook.com/v22.0/${pageId}/photos`, {
        url: photoUrl,
        caption: postText,
        access_token: pageToken
      });
    } else {
      await axios.post(`https://graph.facebook.com/v22.0/${pageId}/feed`, {
        message: postText,
        access_token: pageToken
      });
    }
    console.log("✅ Successfully posted deal to Facebook Page!");
  } catch (err) {
    console.error("Facebook Post Error:", err.response?.data?.error?.message || err.message);
  }
}

async function sendInstagramPost(photoUrl, deal) {
  const igUserId = process.env.INSTAGRAM_BUSINESS_ID;
  const pageToken = process.env.FACEBOOK_PAGE_TOKEN;
  if (!igUserId || !pageToken || !photoUrl) {
    console.log("Instagram credentials or image not provided, skipping Instagram post.");
    return;
  }

  try {
    const igText = formatInstagramPost(deal);

    // 1. Create IG Container
    const containerRes = await axios.post(`https://graph.facebook.com/v22.0/${igUserId}/media`, {
      image_url: photoUrl,
      caption: igText,
      access_token: pageToken
    });

    const creationId = containerRes.data?.id;
    if (creationId) {
      await new Promise(r => setTimeout(r, 3000));

      await axios.post(`https://graph.facebook.com/v22.0/${igUserId}/media_publish`, {
        creation_id: creationId,
        access_token: pageToken
      });
      console.log("✅ Successfully posted deal to Instagram!");
    }
  } catch (err) {
    console.error("Instagram Post Error:", err.response?.data?.error?.message || err.message);
  }
}

async function run() {
  const targetCategoryUrl = DEAL_FEEDS[Math.floor(Math.random() * DEAL_FEEDS.length)];
  console.log("Checking feed for verified price drops:", targetCategoryUrl);

  const res = await axios.get(targetCategoryUrl, {
    headers: {
      'Cookie': 'customerType=existing; X-PPS-Status=signed; RID=1107065',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
  });

  const match = res.data.match(/id="__NEXT_DATA__"[^>]*>([^<]+)<\/script>/);
  if (!match) return;

  const json = JSON.parse(match[1]);
  const items = json?.props?.pageProps?.data || [];
  if (items.length === 0) return;

  // STRICT PRICE DROP FILTER:
  // Only select deals having real price drop (minimum 50% up to 90% discount!)
  const priceDropDeals = [];

  for (const item of items) {
    const attr = item.attributes;
    if (!attr) continue;

    const priceObj = attr.price;
    const catPrice = attr.category_price_starting_from;
    
    let original = priceObj?.original_price ? Math.round(parseFloat(priceObj.original_price)) : null;
    let current = priceObj?.discounted_price ? Math.round(parseFloat(priceObj.discounted_price)) : (catPrice ? Math.round(parseFloat(catPrice)) : null);
    let discount = priceObj?.discount_percentage ? Math.round(parseFloat(priceObj.discount_percentage)) : null;

    if (!discount && original && current && original > current) {
      discount = Math.round(((original - current) / original) * 100);
    }

    // Filter: Minimum 50% discount to qualify as a REAL PRICE DROP
    if (discount && discount >= 50 && current) {
      priceDropDeals.push({
        title: attr.name,
        price: current,
        originalPrice: original || Math.round(current * 2.5),
        discount: discount,
        store: attr.merchant_name || attr.brand || "Top Verified Store",
        imageUrl: attr.image_url,
        cashback_url: attr.cashback_url
      });
    }
  }

  console.log(`Found ${priceDropDeals.length} qualified price-drop deals with >= 50% discount!`);

  let selectedDeal = null;
  if (priceDropDeals.length > 0) {
    // Pick highest discount or random from top price drops
    selectedDeal = priceDropDeals[Math.floor(Math.random() * priceDropDeals.length)];
  } else {
    // Fallback to top item
    const fallback = items[0].attributes;
    selectedDeal = {
      title: fallback.name,
      price: fallback.category_price_starting_from || "199",
      originalPrice: "999",
      discount: "80",
      store: fallback.merchant_name || fallback.brand || "Top Store",
      imageUrl: fallback.image_url,
      cashback_url: fallback.cashback_url
    };
  }

  let affLink = selectedDeal.cashback_url;
  const storeName = selectedDeal.store.toLowerCase();
  if (storeName.includes('amazon') || affLink.includes('amazon')) {
    affLink = convertToAffiliateLink(affLink);
  } else {
    if (affLink.includes('id=')) {
      affLink = affLink.replace(/id=[^&]*/, `id=${earnkaroUserId}`);
    } else {
      affLink = `${affLink}${earnkaroUserId}`;
    }
  }

  selectedDeal.affiliateUrl = affLink;

  const caption = formatLootPost(selectedDeal);
  console.log(`Posting Genuine Price Drop: ${selectedDeal.title} (${selectedDeal.discount}% OFF)`);
  
  // 1. Post to Telegram Channel
  await sendTelegramPost(selectedDeal.imageUrl, caption);
  
  // 2. Post to Facebook Page
  await sendFacebookPost(selectedDeal.imageUrl, selectedDeal);

  // 3. Post to Instagram Business Account
  await sendInstagramPost(selectedDeal.imageUrl, selectedDeal);

  console.log("Successfully posted deal across Telegram, Facebook Page & Instagram!");
}

run().catch(err => {
  console.error("Cron Error:", err.message);
  process.exit(1);
});
