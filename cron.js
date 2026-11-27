import 'dotenv/config';
import axios from 'axios';

const token = process.env.TELEGRAM_BOT_TOKEN;
const channelId = process.env.TELEGRAM_CHANNEL_ID;
const earnkaroUserId = process.env.EARNKARO_USER_ID || '1107065';

if (!token || !channelId) {
  console.error("Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL_ID");
  process.exit(1);
}

const TELEGRAM_API = `https://api.telegram.org/bot${token}`;

export function formatLootPost(deal) {
  const title = deal.title || "Special Loot Offer!";
  const startingPrice = deal.price ? `₹${deal.price}` : "";
  const store = deal.store ? `🛍️ *Store:* ${deal.store}\n` : "";
  const profitText = deal.profit ? `⚡ *Verified Top Deal:* ${deal.profit}\n` : "";
  const affiliateUrl = deal.affiliateUrl;

  let priceSection = "";
  if (startingPrice) {
    priceSection = `💰 *Starting At:* ${startingPrice}\n`;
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
    console.log("Photo send failed, falling back to text...");
  }

  await axios.post(`${TELEGRAM_API}/sendMessage`, {
    chat_id: channelId,
    text: caption,
    parse_mode: 'Markdown',
    link_preview_options: { is_disabled: true }
  });
}

async function run() {
  console.log("Fetching live deals from EarnKaro...");
  const res = await axios.get("https://earnkaro.com/top-selling-products/today-best-deals", {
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
    console.log("No deals found.");
    return;
  }

  // Pick a random deal from the top trending list so each run posts a fresh deal
  const randomIndex = Math.floor(Math.random() * Math.min(items.length, 10));
  const item = items[randomIndex];
  const attr = item.attributes;

  let affLink = attr.cashback_url;
  if (affLink.includes('id=')) {
    affLink = affLink.replace(/id=[^&]*/, `id=${earnkaroUserId}`);
  } else {
    affLink = `${affLink}${earnkaroUserId}`;
  }

  const deal = {
    title: attr.name,
    price: attr.category_price_starting_from,
    profit: attr.category_earn_text,
    store: attr.merchant_name || attr.brand,
    imageUrl: attr.image_url,
    affiliateUrl: affLink
  };

  const caption = formatLootPost(deal);
  console.log("Posting deal to channel:", deal.title);
  await sendTelegramPost(deal.imageUrl, caption);
  console.log("Successfully posted deal via Cron!");
}

run().catch(err => {
  console.error("Cron Error:", err.message);
  process.exit(1);
});
