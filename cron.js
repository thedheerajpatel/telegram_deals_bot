import 'dotenv/config';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const token = process.env.TELEGRAM_BOT_TOKEN;
const channelId = process.env.TELEGRAM_CHANNEL_ID;
const earnkaroUserId = process.env.EARNKARO_USER_ID || '1107065';
const amazonTag = process.env.AMAZON_AFFILIATE_TAG || 'dheeraj141105-21';
const ENABLE_META_AUTOMATION = process.env.ENABLE_META_AUTOMATION === 'true';

if (!token || !channelId) {
  console.error("Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL_ID");
  process.exit(1);
}

const TELEGRAM_API = `https://api.telegram.org/bot${token}`;
const FINANCE_FINDER_URL = 'https://freejobdekho.in/finance/';
const FINANCE_IST_HOURS = [10, 14, 19]; // 10 AM, 2 PM, 7 PM IST daily spotlight slots

const DEAL_FEEDS = [
  'https://earnkaro.com/product/electronics',
  'https://earnkaro.com/product/accessories',
  'https://earnkaro.com/product/bags-luggage',
  'https://earnkaro.com/product/men-footwear',
  'https://earnkaro.com/product/women-footwear',
  'https://earnkaro.com/product/home-kitchen',
  'https://earnkaro.com/product/men-fashion',
  'https://earnkaro.com/product/women-fashion',
  'https://earnkaro.com/product/beauty',
  'https://earnkaro.com/product/health-personal-care',
];

function cleanMarkdownText(str) {
  return String(str || '').replace(/[*_`[\]]/g, '').trim();
}

function normalizeTitleKey(title) {
  return String(title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
}

function cleanStoreName(merchant, brand) {
  const raw = (merchant || '').trim();
  const map = [
    [/myntra/i, 'Myntra'],
    [/ajio/i, 'AJIO'],
    [/flipkart/i, 'Flipkart'],
    [/amazon/i, 'Amazon'],
    [/tata\s*cliq/i, 'Tata CLiQ'],
    [/nykaa/i, 'Nykaa'],
    [/meesho/i, 'Meesho'],
    [/mamaearth/i, 'Mamaearth'],
    [/boat/i, 'boAt'],
    [/bellavita/i, 'Bella Vita'],
  ];
  for (const [pattern, clean] of map) {
    if (pattern.test(raw)) return clean;
  }
  if (raw) return raw.replace(/\s+(new|direct|store\s*\d*)$/i, '').trim();
  return (brand || 'Verified Store').trim();
}

function isBannerPlaceholder(itemId, title, original, current) {
  if ((itemId || '').toLowerCase().includes('catcard')) return true;
  if (original === 100 && current === 50) return true;
  if (/^(flat|upto|min)\s+\d+%?\s+off\s+on|\bunder\s+rs\.?\s*\d+|\bstarting\s+from\s+rs|\bbuy\s+any\s+\d/i.test(title || '')) {
    return true;
  }
  return false;
}

const TEMPLATES = [
  (d) => `🚨 *BIGGEST PRICE DROP ALERT!* 🚨\n\n` +
         `💥 *${cleanMarkdownText(d.title)}*\n\n` +
         `💰 *Steal Deal:* ₹${d.price} ~₹${d.originalPrice}~ (${d.discount}% OFF 🔥)\n` +
         `🛍️ *Platform:* ${cleanMarkdownText(d.store)}\n` +
         `📉 *Status:* Heavy Price Crash Verified!\n` +
         `⏳ *Deal Alert:* Stock khatam hone se pehle grab karo!\n\n` +
         `🛒 *Direct Link:* [CLICK HERE TO BUY](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Lightning Fast Deals!\n` +
         `#PriceDrop #StealDeal #FlashSale`,

  (d) => `🔥 *MEGA ${d.discount}% OFF LOOT LIVE!* 🔥\n\n` +
         `📦 *Product:* ${cleanMarkdownText(d.title)}\n\n` +
         `💵 *Grab at just:* ₹${d.price} Only! ~₹${d.originalPrice}~ 😱\n` +
         `🎯 *Direct Savings:* Flat ${d.discount}% Discount\n` +
         `🏪 *Store:* ${cleanMarkdownText(d.store)}\n` +
         `🏃‍♂️ *Hurry up:* Price kisi bhi time badh sakta hai!\n\n` +
         `👉 *Buy Online:* [CLICK HERE TO ORDER](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Non-Stop Loots!\n` +
         `#LootOffer #MegaDiscount #DealsIndia`,

  (d) => `⚡ *LIMITED TIME PRICE CRASH!* ⚡\n\n` +
         `🎯 *${cleanMarkdownText(d.title)}*\n\n` +
         `🏷️ *Deal Price:* ₹${d.price} ~₹${d.originalPrice}~ (${d.discount}% OFF)\n` +
         `🛒 *Store:* ${cleanMarkdownText(d.store)}\n` +
         `⚠️ *Warning:* High Demand Item - Fast selling out!\n\n` +
         `📦 *Order Link:* [TAP HERE TO GRAB NOW](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Daily Verified Price Drops @LootBazaarOfficialIn\n` +
         `#FlashDeals #LimitedOffer #BestPrice`,

  (d) => `😱 *UNBELIEVABLE PRICE DROP RECORDED!* 😱\n\n` +
         `🛍️ *Deal:* ${cleanMarkdownText(d.title)}\n\n` +
         `💸 *Lowest Price:* ₹${d.price} (MRP: ₹${d.originalPrice})\n` +
         `📉 *Discount:* Flat ${d.discount}% OFF Applied!\n` +
         `🏪 *Verified on:* ${cleanMarkdownText(d.store)}\n\n` +
         `🔗 *Instant Buy Link:* [CLICK HERE TO BUY](${d.affiliateUrl})\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Verified Lowest Prices!\n` +
         `#PriceCrash #StealOffer #LootDeals`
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

  if (lower.includes('trackingv3.linkredirect.in')) {
    try {
      const u = new URL(rawUrl);
      u.searchParams.set('id', earnkaroUserId);
      return u.toString();
    } catch {
      return rawUrl.includes('id=')
        ? rawUrl.replace(/id=[^&]*/, `id=${earnkaroUserId}`)
        : `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}id=${earnkaroUserId}`;
    }
  }

  let retailerId = '2468';
  if (lower.includes('ajio') || lower.includes('ajiio.')) retailerId = '3178';
  const encoded = encodeURIComponent(rawUrl);
  return `https://trackingv3.linkredirect.in/visitretailer/${retailerId}?id=${earnkaroUserId}&url=${encoded}`;
}

async function getRecentlyPostedKeys() {
  const keys = new Set();
  if (!ENABLE_META_AUTOMATION) return keys;
  const igUserId = process.env.INSTAGRAM_BUSINESS_ID;
  const pageToken = process.env.FACEBOOK_PAGE_TOKEN;
  if (!igUserId || !pageToken) return keys;

  try {
    const res = await axios.get(`https://graph.facebook.com/v22.0/${igUserId}/media`, {
      params: { fields: 'caption', limit: 25, access_token: pageToken },
      timeout: 8000,
    });
    for (const post of res.data?.data || []) {
      const cap = post.caption || '';
      for (const line of cap.split('\n')) {
        const cleaned = line.replace(/^[^a-zA-Z0-9]+/, '').trim();
        if (cleaned.length > 10 && !cleaned.startsWith('BIG PRICE') && !cleaned.startsWith('Deal Price')) {
          keys.add(normalizeTitleKey(cleaned));
        }
      }
    }
  } catch (err) {
    console.log("Dedup check skipped:", err.message);
  }
  return keys;
}

async function sendTelegramPost(deal, caption) {
  const inlineKeyboard = [
    [{ text: `🛒 GRAB DEAL (${deal.discount}% OFF - ₹${deal.price}) 👉`, url: deal.affiliateUrl }],
  ];
  if (deal.price >= 999) {
    inlineKeyboard.push([
      { text: `🛡️ No-CIBIL Card & ₹0-Balance Account`, url: `${FINANCE_FINDER_URL}?offer=fd-backed-no-cibil-card&need=no-cibil` },
    ]);
  }
  inlineKeyboard.push([
    { text: `⚡ Share Loot`, url: `https://t.me/share/url?url=https://t.me/LootBazaarOfficialIn&text=${encodeURIComponent(`🔥 ${deal.title} at ₹${deal.price} (${deal.discount}% OFF)!`)}` },
  ]);
  const replyMarkup = { inline_keyboard: inlineKeyboard };

  try {
    if (deal.imageUrl) {
      await axios.post(`${TELEGRAM_API}/sendPhoto`, {
        chat_id: channelId,
        photo: deal.imageUrl,
        caption,
        parse_mode: 'Markdown',
        reply_markup: replyMarkup,
      });
      return;
    }
  } catch (err) {
    console.log("Telegram photo send fallback to text:", err.response?.data?.description || err.message);
  }

  await axios.post(`${TELEGRAM_API}/sendMessage`, {
    chat_id: channelId,
    text: caption,
    parse_mode: 'Markdown',
    link_preview_options: { is_disabled: true },
    reply_markup: replyMarkup,
  });
}

function getSeoProfile(deal) {
  const blob = `${deal.title} ${deal.store}`.toLowerCase();
  const storeTag = deal.store.replace(/[^a-zA-Z0-9]/g, '');

  const categories = [
    {
      re: /headphone|earbud|airdope|speaker|power\s*bank|watch|smartwatch|charger|cable|mouse|keyboard|usb|bluetooth|trimmer/,
      niche: 'budget tech & electronics deals in India',
      tags: ['#TechDealsIndia', '#BudgetGadgets', '#TechLoot', '#GadgetFinds'],
    },
    {
      re: /jewel|pearl|necklace|earring|bangle|bracelet|ring|bag|backpack|wallet|clutch|sunglass|belt/,
      niche: 'affordable accessories & jewellery deals India',
      tags: ['#FashionFindsIndia', '#BudgetAccessories', '#StyleUnderBudget', '#StealDeals'],
    },
    {
      re: /shoe|sneaker|sandal|slipper|loafer|boot|heel|flip\s*flop|footwear|running/,
      niche: 'branded footwear offers & sneaker deals India',
      tags: ['#FootwearDeals', '#BudgetShoesIndia', '#SneakerDeals', '#ShoeOffers'],
    },
    {
      re: /perfume|parfum|deodorant|serum|cream|moisturizer|sunscreen|face\s*wash|shampoo|makeup|lipstick|butter|lotion/,
      niche: 'skincare, perfume & grooming loot offers India',
      tags: ['#SkincareIndia', '#BeautyDealsIndia', '#PerfumeOffers', '#GroomingDeals'],
    },
    {
      re: /kurta|shirt|t-shirt|tshirt|jean|dress|top|saree|hoodie|jacket|trouser|pant|ethnic|denim/,
      niche: 'affordable fashion & clothing price drops India',
      tags: ['#BudgetFashionIndia', '#OutfitFinds', '#FashionSteals', '#DailyDealsIndia'],
    },
    {
      re: /decor|frame|lamp|bottle|flask|kitchen|bedsheet|pillow|curtain|vase|flower|storage|organizer/,
      niche: 'budget home decor & kitchen finds India',
      tags: ['#HomeDecorIndia', '#KitchenFinds', '#BudgetHome', '#HomeSteals'],
    },
  ];

  const matched = categories.find((c) => c.re.test(blob)) || {
    niche: 'verified daily online shopping deals India',
    tags: ['#DealsIndia', '#StealDealsIndia', '#BudgetFinds', '#ShoppingOffers'],
  };

  const storeHashtag = storeTag ? `#${storeTag}Deals` : '#OnlineShoppingIndia';
  return {
    niche: matched.niche,
    hashtags: ['#LootBazaarIndia', storeHashtag, ...matched.tags, '#PriceDropAlert', '#ReelsIndia'].join(' '),
    fbHashtags: ['#LootBazaarIndia', storeHashtag, matched.tags[0], matched.tags[1]].join(' '),
  };
}

function pickSocialHook(deal) {
  const ceil = Math.ceil((deal.price + 1) / 100) * 100;
  const hooks = [
    `Wait for the price drop 🤯 (${deal.discount}% OFF on ${deal.store}!)`,
    `Branded ${deal.store} loot under ₹${ceil}! 🔥 Only ₹${deal.price} right now`,
    `Don't pay ₹${deal.originalPrice} ❌ Grab this at just ₹${deal.price}!`,
    `Secret ${deal.discount}% OFF deal live right now! ⚡ Stock limited`,
  ];
  return hooks[Math.floor(Math.random() * hooks.length)];
}

function formatFacebookCaption(deal) {
  const seo = getSeoProfile(deal);
  const hook = pickSocialHook(deal);
  return `${hook}\n\n` +
         `🛍️ ${deal.title}\n` +
         `💰 Deal Price: ₹${deal.price} (MRP: ₹${deal.originalPrice} — Save ₹${deal.originalPrice - deal.price}!)\n` +
         `🏪 Verified Store: ${deal.store}\n\n` +
         `🛒 BUY NOW: ${deal.affiliateUrl}\n\n` +
         `⚡ Daily ${seo.niche} 👉 https://t.me/LootBazaarOfficialIn\n` +
         `💾 Save & Share this Reel before the price jumps back up!\n\n` +
         `${seo.fbHashtags}`;
}

function formatInstagramCaption(deal) {
  const seo = getSeoProfile(deal);
  const hook = pickSocialHook(deal);
  return `${hook}\n\n` +
         `🛍️ ${deal.title}\n` +
         `💸 Today's Loot Price: ₹${deal.price} (Actual MRP: ₹${deal.originalPrice})\n` +
         `🏪 Platform: ${deal.store}\n\n` +
         `🛒 HOW TO BUY IN 5 SECONDS:\n` +
         `1️⃣ Click the link in our Profile BIO 🔗\n` +
         `2️⃣ Or search "@LootBazaarOfficialIn" on Telegram for 1-click buy buttons!\n\n` +
         `📌 Save this Reel before the offer expires & follow @lootbazaarindiaofficial for daily ${seo.niche}!\n\n` +
         `${seo.hashtags}`;
}

function generateReelVideo(deal, outPath) {
  try {
    execFileSync('python3', [
      path.join(__dirname, 'reel_maker.py'),
      '--title', deal.title,
      '--price', String(deal.price),
      '--original-price', String(deal.originalPrice),
      '--discount', String(deal.discount),
      '--store', deal.store,
      '--image-url', deal.imageUrl || '',
      '--out', outPath,
    ], { stdio: 'inherit', timeout: 60000 });
    return fs.existsSync(outPath);
  } catch (err) {
    console.error("Reel generator error:", err.message);
    return false;
  }
}

function generateFinanceReelVideo(offer, outPath) {
  try {
    const points = [offer.benefit1, offer.benefit2, offer.benefit3].filter(Boolean).join('|');
    execFileSync('python3', [
      path.join(__dirname, 'reel_maker.py'),
      '--mode', 'finance',
      '--title', offer.headline,
      '--badge', offer.badge || 'VERIFIED OFFER',
      '--points', points,
      '--out', outPath,
    ], { stdio: 'inherit', timeout: 60000 });
    return fs.existsSync(outPath);
  } catch (err) {
    console.error("Finance reel generator error:", err.message);
    return false;
  }
}

async function sendFacebookPost(deal, reelPath, customCaption = null) {
  if (!ENABLE_META_AUTOMATION) {
    console.log("Facebook automation paused (ENABLE_META_AUTOMATION != true); skipping.");
    return;
  }
  const pageId = process.env.FACEBOOK_PAGE_ID;
  const pageToken = process.env.FACEBOOK_PAGE_TOKEN;
  if (!pageId || !pageToken) return;

  const caption = customCaption || formatFacebookCaption(deal);

  // 1. Try Publishing as Facebook Reel (highest organic reach!)
  if (reelPath && fs.existsSync(reelPath)) {
    try {
      const videoBuf = fs.readFileSync(reelPath);
      const initRes = await axios.post(`https://graph.facebook.com/v22.0/${pageId}/video_reels`, {
        upload_phase: 'start',
        access_token: pageToken,
      });
      const { video_id, upload_url } = initRes.data;

      await axios.post(upload_url, videoBuf, {
        headers: {
          Authorization: `OAuth ${pageToken}`,
          offset: '0',
          file_size: String(videoBuf.length),
          'Content-Type': 'application/octet-stream',
        },
        maxBodyLength: Infinity,
      });

      await axios.post(`https://graph.facebook.com/v22.0/${pageId}/video_reels`, {
        upload_phase: 'finish',
        video_id,
        video_state: 'PUBLISHED',
        description: caption,
        access_token: pageToken,
      });
      console.log("✅ Successfully posted Reel to Facebook Page!");
      return;
    } catch (err) {
      console.log("Facebook Reel failed, falling back to Photo/Feed:", err.response?.data?.error?.message || err.message);
    }
  }

  // 2. Fallback: Photo Post -> Text Feed Post
  try {
    if (deal.imageUrl) {
      await axios.post(`https://graph.facebook.com/v22.0/${pageId}/photos`, {
        url: deal.imageUrl,
        caption,
        access_token: pageToken,
      });
      console.log("✅ Successfully posted Photo to Facebook Page!");
      return;
    }
  } catch (err) {
    console.log("Facebook Photo failed, falling back to text feed:", err.response?.data?.error?.message || err.message);
  }

  try {
    await axios.post(`https://graph.facebook.com/v22.0/${pageId}/feed`, {
      message: caption,
      access_token: pageToken,
    });
    console.log("✅ Successfully posted Text Deal to Facebook Page!");
  } catch (err) {
    console.error("Facebook Post Error:", err.response?.data?.error?.message || err.message);
  }
}

async function sendInstagramPost(deal, reelPath, customCaption = null) {
  if (!ENABLE_META_AUTOMATION) {
    console.log("Instagram automation paused (ENABLE_META_AUTOMATION != true); skipping.");
    return;
  }
  const igUserId = process.env.INSTAGRAM_BUSINESS_ID;
  const pageToken = process.env.FACEBOOK_PAGE_TOKEN;
  if (!igUserId || !pageToken) return;

  const caption = customCaption || formatInstagramCaption(deal);

  // 1. Try Publishing as Instagram Reel (primary growth engine!)
  if (reelPath && fs.existsSync(reelPath)) {
    try {
      const videoBuf = fs.readFileSync(reelPath);
      const initRes = await axios.post(`https://graph.facebook.com/v22.0/${igUserId}/media`, {
        media_type: 'REELS',
        upload_type: 'resumable',
        caption,
        share_to_feed: true,
        access_token: pageToken,
      });
      const { id: creationId, uri } = initRes.data;

      await axios.post(uri, videoBuf, {
        headers: {
          Authorization: `OAuth ${pageToken}`,
          offset: '0',
          file_size: String(videoBuf.length),
          'Content-Type': 'application/octet-stream',
        },
        maxBodyLength: Infinity,
      });

      for (let i = 0; i < 15; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const st = await axios.get(`https://graph.facebook.com/v22.0/${creationId}`, {
          params: { fields: 'status_code', access_token: pageToken },
        });
        if (st.data?.status_code === 'FINISHED') break;
        if (st.data?.status_code === 'ERROR') throw new Error('IG Reel processing error');
      }

      await axios.post(`https://graph.facebook.com/v22.0/${igUserId}/media_publish`, {
        creation_id: creationId,
        access_token: pageToken,
      });
      console.log("✅ Successfully posted Reel to Instagram!");
      return;
    } catch (err) {
      console.log("Instagram Reel failed, falling back to photo:", err.response?.data?.error?.message || err.message);
    }
  }

  // 2. Fallback: Static Photo
  if (!deal.imageUrl) return;
  try {
    const containerRes = await axios.post(`https://graph.facebook.com/v22.0/${igUserId}/media`, {
      image_url: deal.imageUrl,
      caption,
      access_token: pageToken,
    });
    const creationId = containerRes.data?.id;
    if (creationId) {
      await new Promise((r) => setTimeout(r, 3000));
      await axios.post(`https://graph.facebook.com/v22.0/${igUserId}/media_publish`, {
        creation_id: creationId,
        access_token: pageToken,
      });
      console.log("✅ Successfully posted Photo to Instagram!");
    }
  } catch (err) {
    console.error("Instagram Post Error:", err.response?.data?.error?.message || err.message);
  }
}

async function fetchFeedDeals(feedUrl) {
  const res = await axios.get(feedUrl, {
    headers: {
      Cookie: 'customerType=existing; X-PPS-Status=signed; RID=1107065',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
    timeout: 12000,
  });

  const match = res.data.match(/id="__NEXT_DATA__"[^>]*>([^<]+)<\/script>/);
  if (!match) return [];

  const json = JSON.parse(match[1]);
  const items = json?.props?.pageProps?.data || [];
  const qualified = [];

  for (const item of items) {
    const attr = item.attributes;
    if (!attr || !attr.name || !attr.image_url || !attr.cashback_url) continue;

    const priceObj = attr.price || {};
    const original = priceObj.original_price ? Math.round(parseFloat(priceObj.original_price)) : 0;
    const current = priceObj.discounted_price ? Math.round(parseFloat(priceObj.discounted_price)) : 0;
    let discount = priceObj.discount_percentage ? Math.round(parseFloat(priceObj.discount_percentage)) : 0;
    if (!discount && original > current && current > 0) {
      discount = Math.round(((original - current) / original) * 100);
    }

    if (isBannerPlaceholder(item.id, attr.name, original, current)) continue;
    if (current < 99 || original <= current || discount < 45) continue;

    qualified.push({
      id: item.id,
      title: attr.name.trim(),
      price: current,
      originalPrice: original,
      discount,
      store: cleanStoreName(attr.merchant_name, attr.brand),
      imageUrl: attr.image_url,
      cashback_url: attr.cashback_url,
    });
  }
  return qualified;
}

function getIstTimeInfo(nowMs = Date.now()) {
  const istDate = new Date(nowMs + 5.5 * 60 * 60 * 1000);
  return {
    istHour: istDate.getUTCHours(),
    istMin: istDate.getUTCMinutes(),
    istDay: istDate.getUTCDate(),
  };
}

function loadFinanceOffers() {
  const fp = path.join(__dirname, 'finance_offers.json');
  if (!fs.existsSync(fp)) return [];
  return JSON.parse(fs.readFileSync(fp, 'utf-8'));
}

function resolveFinanceApplyUrl(offer) {
  if (offer.directUrl && /^https?:\/\//i.test(offer.directUrl.trim())) {
    return offer.directUrl.trim();
  }
  return offer.defaultFinderUrl || FINANCE_FINDER_URL;
}

function formatFinanceTelegramPost(offer, applyUrl) {
  return `💳 *SMART MONEY & CARD ALERT!* 💳\n\n` +
         `✨ *${cleanMarkdownText(offer.headline)}*\n` +
         `${cleanMarkdownText(offer.hook)}\n\n` +
         `✅ ${cleanMarkdownText(offer.benefit1)}\n` +
         `✅ ${cleanMarkdownText(offer.benefit2)}\n` +
         `✅ ${cleanMarkdownText(offer.benefit3)}\n\n` +
         `👉 *Check Eligibility & Apply:* [${cleanMarkdownText(offer.ctaLabel)}](${applyUrl})\n` +
         `🧮 *Compare All Cards & 0-Balance Accounts:* ${FINANCE_FINDER_URL}\n\n` +
         `━━━━━━━━━━━━━━\n` +
         `🔔 Join @LootBazaarOfficialIn for Verified Deals & Money Hacks!\n` +
         `#RuPayCreditCard #ZeroBalanceAccount #LootBazaarIndia`;
}

function formatFinanceSocialCaption(offer, applyUrl, forInstagram = false) {
  const actionLine = forInstagram
    ? `🛒 HOW TO APPLY IN 60 SECONDS:\n1️⃣ Comment "CARD" or tap the Link in Profile BIO 🔗\n2️⃣ Or open ${FINANCE_FINDER_URL}\n3️⃣ Join @LootBazaarOfficialIn on Telegram for direct apply links!`
    : `👉 CHECK ELIGIBILITY & APPLY: ${applyUrl}\n🧮 Compare All Options: ${FINANCE_FINDER_URL}\n⚡ Daily Deals & Money Hacks 👉 https://t.me/LootBazaarOfficialIn`;

  return `${offer.hook}\n\n` +
         `💳 ${offer.headline} (${offer.badge})\n` +
         `✅ ${offer.benefit1}\n` +
         `✅ ${offer.benefit2}\n` +
         `✅ ${offer.benefit3}\n\n` +
         `${actionLine}\n\n` +
         `#LootBazaarIndia #CreditCardIndia #ZeroBalanceAccount #UPIRewards #PersonalFinanceIndia`;
}

async function runFinanceSpotlight(recentKeys, istInfo, dryRun = false) {
  const offers = loadFinanceOffers();
  if (offers.length === 0) return false;

  const fresh = offers.filter((o) => !recentKeys.has(normalizeTitleKey(o.headline)));
  const pool = fresh.length > 0 ? fresh : offers;
  const slotIdx = (istInfo.istDay + istInfo.istHour) % pool.length;
  const offer = pool[slotIdx];
  const applyUrl = resolveFinanceApplyUrl(offer);

  const tgCaption = formatFinanceTelegramPost(offer, applyUrl);
  const fbCaption = formatFinanceSocialCaption(offer, applyUrl, false);
  const igCaption = formatFinanceSocialCaption(offer, applyUrl, true);
  const reelPath = path.join(__dirname, 'finance_reel.mp4');

  console.log(`Finance Spotlight Selected: ${offer.headline} -> ${applyUrl}`);
  const hasReel = (ENABLE_META_AUTOMATION || dryRun) ? generateFinanceReelVideo(offer, reelPath) : false;

  if (dryRun) {
    console.log("[DRY RUN] Finance Reel generated:", hasReel, reelPath);
    console.log("[DRY RUN] Telegram Caption:\n" + tgCaption);
    if (fs.existsSync(reelPath)) fs.unlinkSync(reelPath);
    return true;
  }

  try {
    await axios.post(`${TELEGRAM_API}/sendMessage`, {
      chat_id: channelId,
      text: tgCaption,
      parse_mode: 'Markdown',
      link_preview_options: { is_disabled: true },
      reply_markup: {
        inline_keyboard: [
          [{ text: `💳 ${offer.ctaLabel} 👉`, url: applyUrl }],
          [{ text: `🧮 Open Card, Account & Loan Finder`, url: FINANCE_FINDER_URL }],
        ],
      },
    });
    console.log("✅ Successfully posted Finance Spotlight to Telegram!");

    await sendFacebookPost({ imageUrl: '' }, hasReel ? reelPath : null, fbCaption);
    await sendInstagramPost({ imageUrl: '' }, hasReel ? reelPath : null, igCaption);
    return true;
  } finally {
    if (fs.existsSync(reelPath)) fs.unlinkSync(reelPath);
  }
}

async function run() {
  const args = new Set(process.argv.slice(2));
  const dryRunFinance = args.has('--dry-run-finance');
  const forceFinance = args.has('--finance') || dryRunFinance;
  const istInfo = getIstTimeInfo();

  if (forceFinance || (FINANCE_IST_HOURS.includes(istInfo.istHour) && istInfo.istMin < 30)) {
    const recentKeys = dryRunFinance ? new Set() : await getRecentlyPostedKeys();
    const handled = await runFinanceSpotlight(recentKeys, istInfo, dryRunFinance);
    if (handled) return;
  }

  const shuffled = [...DEAL_FEEDS].sort(() => Math.random() - 0.5).slice(0, 3);
  console.log("Scanning feeds for genuine non-duplicate price drops:", shuffled);

  const [recentKeys, ...feedResults] = await Promise.all([
    getRecentlyPostedKeys(),
    ...shuffled.map((u) => fetchFeedDeals(u).catch(() => [])),
  ]);

  const allDeals = feedResults.flat();
  const freshDeals = allDeals.filter((d) => !recentKeys.has(normalizeTitleKey(d.title)));
  const pool = freshDeals.length > 0 ? freshDeals : allDeals;

  if (pool.length === 0) {
    console.log("No qualified genuine deals found in this cycle; skipping post to protect quality.");
    return;
  }

  // Sort by highest discount first, then pick randomly from top 6 best deals for variety
  pool.sort((a, b) => b.discount - a.discount);
  const topCandidates = pool.slice(0, Math.min(6, pool.length));
  const selectedDeal = topCandidates[Math.floor(Math.random() * topCandidates.length)];

  selectedDeal.affiliateUrl = convertToAffiliateLink(selectedDeal.cashback_url);
  console.log(`Posting Verified Deal: ${selectedDeal.title} | ₹${selectedDeal.price} (MRP ₹${selectedDeal.originalPrice}, ${selectedDeal.discount}% OFF) | Store: ${selectedDeal.store}`);

  const caption = formatLootPost(selectedDeal);
  const reelPath = path.join(__dirname, 'deal_reel.mp4');

  try {
    await sendTelegramPost(selectedDeal, caption);
    console.log("✅ Successfully posted deal to Telegram!");

    const hasReel = ENABLE_META_AUTOMATION ? generateReelVideo(selectedDeal, reelPath) : false;
    await sendFacebookPost(selectedDeal, hasReel ? reelPath : null);
    await sendInstagramPost(selectedDeal, hasReel ? reelPath : null);
  } finally {
    if (fs.existsSync(reelPath)) {
      fs.unlinkSync(reelPath);
    }
  }
}

run().catch((err) => {
  console.error("Cron Error:", err.message);
  process.exit(1);
});
