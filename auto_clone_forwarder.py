import os
import re
import urllib.parse
import urllib.request
import requests
from telethon import TelegramClient, events
from telethon.sessions import StringSession

# Telegram User API Credentials
API_ID = int(os.getenv("TELEGRAM_API_ID", "35485943"))
API_HASH = os.getenv("TELEGRAM_API_HASH", "e4f203b0d1782bece32c6c4506cc3602")

# Read session string
SESSION_STRING = os.getenv("TELEGRAM_SESSION_STRING", "")
if not SESSION_STRING and os.path.exists("session_string.txt"):
    with open("session_string.txt") as f:
        SESSION_STRING = f.read().strip()

# Target channel to post
DESTINATION_CHANNEL = "@LootBazaarOfficialIn"

# Source channel to clone from: "TrendyLoot - Shopping deals & offers" (-1001377787914)
SOURCE_CHANNEL_ID = -1001377787914

# Affiliate credentials
AMAZON_TAG = os.getenv("AMAZON_AFFILIATE_TAG", "dheeraj141105-21")
EARNKARO_USER_ID = os.getenv("EARNKARO_USER_ID", "1107065")

print(f"🚀 Initializing Telethon Client for channel: {SOURCE_CHANNEL_ID}...")
client = TelegramClient(StringSession(SESSION_STRING), API_ID, API_HASH)

def resolve_and_replace_link(url):
    """
    Unshorten any short link (amzn.to, bit.ly, mynt.ro) and replace affiliate tags
    """
    clean_url = url.strip()
    try:
        # Resolve redirect to get original destination URL
        r = requests.head(clean_url, allow_redirects=True, timeout=5, headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        })
        final_url = r.url or clean_url
    except Exception as e:
        final_url = clean_url

    lower = final_url.lower()

    # 1. Amazon Link Replacement
    if "amazon." in lower or "amzn." in lower:
        try:
            parsed = urllib.parse.urlparse(final_url)
            q = urllib.parse.parse_qs(parsed.query)
            q['tag'] = [AMAZON_TAG]
            new_q = urllib.parse.urlencode(q, doseq=True)
            return urllib.parse.urlunparse(parsed._replace(query=new_q))
        except:
            sep = "&" if "?" in final_url else "?"
            return f"{final_url}{sep}tag={AMAZON_TAG}"

    # 2. Flipkart Link Replacement
    if "flipkart.com" in lower or "fkrt." in lower:
        sep = "&" if "?" in final_url else "?"
        return f"{final_url}{sep}affid=rohanpouri&affExtParam2={EARNKARO_USER_ID}"

    # 3. Myntra / Ajio / Other Stores via EarnKaro linkredirect
    retailer_id = "2468"
    if "ajio" in lower:
        retailer_id = "3178"
    encoded = urllib.parse.quote(final_url)
    return f"https://trackingv3.linkredirect.in/visitretailer/{retailer_id}?id={EARNKARO_USER_ID}&url={encoded}"

def transform_post(text):
    if not text:
        return text

    # Remove competitor channel links and usernames
    clean = re.sub(r"https?://t\.me/[^\s]+", "", text)
    clean = re.sub(r"@[a-zA-Z0-9_]+", "", clean)

    # Find and convert all affiliate URLs
    def replace_match(m):
        raw = m.group(0)
        return resolve_and_replace_link(raw)

    converted_text = re.sub(r"https?://[^\s]+", replace_match, clean)

    # Add Loot Bazaar Branding & Footer
    header = "🔥 *LOOT BAZAAR DEALS ALERT!* 🔥\n\n"
    footer = "\n\n━━━━━━━━━━━━━━\n🔔 Join @LootBazaarOfficialIn for 24x7 Loot Alerts!"
    
    return header + converted_text.strip() + footer

@client.on(events.NewMessage(chats=SOURCE_CHANNEL_ID))
async def handle_new_loot(event):
    text = event.raw_text or ""
    if not text:
        return

    print("📥 [NEW DEAL DETECTED] From Source Channel!")
    formatted_text = transform_post(text)

    try:
        if event.media:
            await client.send_file(DESTINATION_CHANNEL, event.media, caption=formatted_text)
        else:
            await client.send_message(DESTINATION_CHANNEL, formatted_text, link_preview=False)
        print("✅ [AUTO-FORWARDED] Successfully posted to @LootBazaarOfficialIn with your affiliate tags!")
    except Exception as e:
        print(f"❌ Error sending message: {e}")

async def main():
    await client.start()
    me = await client.get_me()
    print(f"✅ Connected as: {me.first_name} (@{me.username})")
    print(f"🎧 Listening to channel ID {SOURCE_CHANNEL_ID}...")
    await client.run_until_disconnected()

if __name__ == "__main__":
    import asyncio
    asyncio.run(main())
