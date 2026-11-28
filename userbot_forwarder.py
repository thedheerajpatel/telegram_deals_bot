import os
import re
import urllib.parse
from telethon import TelegramClient, events
from telethon.sessions import StringSession

# Telegram User API Credentials
API_ID = int(os.getenv("TELEGRAM_API_ID", "35485943"))
API_HASH = os.getenv("TELEGRAM_API_HASH", "e4f203b0d1782bece32c6c4506cc3602")
SESSION_STRING = os.getenv("TELEGRAM_SESSION_STRING", "")

# Destination channel to post loot deals
DESTINATION_CHANNEL = "@LootBazaarOfficialIn"

# Affiliate Tags
AMAZON_TAG = os.getenv("AMAZON_AFFILIATE_TAG", "dheeraj141105-21")
EARNKARO_USER_ID = os.getenv("EARNKARO_USER_ID", "1107065")

def convert_link(url):
    """
    Replaces any affiliate tag with user's Amazon Tag or EarnKaro Tracking Link
    """
    lower = url.lower()

    # Amazon Link
    if "amazon." in lower or "amzn." in lower:
        try:
            parsed = urllib.parse.urlparse(url)
            query = urllib.parse.parse_qs(parsed.query)
            query['tag'] = [AMAZON_TAG]
            new_query = urllib.parse.urlencode(query, doseq=True)
            return urllib.parse.urlunparse(parsed._replace(query=new_query))
        except:
            sep = "&" if "?" in url else "?"
            return f"{url}{sep}tag={AMAZON_TAG}"

    # Flipkart Link
    if "flipkart.com" in lower or "fkrt." in lower:
        sep = "&" if "?" in url else "?"
        return f"{url}{sep}affid=rohanpouri&affExtParam2={EARNKARO_USER_ID}"

    # Myntra / Ajio / Other Stores via EarnKaro Linkredirect
    retailer_id = "2468" # Myntra
    if "ajio" in lower:
        retailer_id = "3178"
    encoded = urllib.parse.quote(url)
    return f"https://trackingv3.linkredirect.in/visitretailer/{retailer_id}?id={EARNKARO_USER_ID}&url={encoded}"

def process_message_text(text):
    if not text:
        return text

    # Find all HTTP URLs
    url_pattern = r"(https?://[^\s]+)"
    
    def replacer(match):
        orig_url = match.group(0)
        # Avoid replacing telegram channel links
        if "t.me/" in orig_url or "telegram.me/" in orig_url:
            return f"https://t.me/LootBazaarOfficialIn"
        return convert_link(orig_url)

    new_text = re.sub(url_pattern, replacer, text)

    # Replace source channel mentions/handles with our channel
    new_text = re.sub(r"@[a-zA-Z0-9_]+", "@LootBazaarOfficialIn", new_text)

    # Add our branded signature
    footer = "\n\n━━━━━━━━━━━━━━\n🔔 Join @LootBazaarOfficialIn for 24x7 Loot Alerts!"
    return new_text.strip() + footer

# Initialize Client
client = TelegramClient(StringSession(SESSION_STRING), API_ID, API_HASH)

@client.on(events.NewMessage)
async def handler(event):
    # Only listen to messages with links
    text = event.raw_text or ""
    if not ("http://" in text or "https://" in text):
        return

    # Check if message is from the source channels (or any joined deal channel)
    chat = await event.get_chat()
    chat_title = getattr(chat, 'title', '') or getattr(chat, 'username', '')
    print(f"📥 New deal received from: {chat_title}")

    # Process and convert text
    updated_text = process_message_text(text)

    # Forward to our channel with original media if available
    try:
        if event.media:
            await client.send_file(DESTINATION_CHANNEL, event.media, caption=updated_text)
        else:
            await client.send_message(DESTINATION_CHANNEL, updated_text, link_preview=False)
        print("✅ Deal successfully converted and auto-posted to @LootBazaarOfficialIn!")
    except Exception as e:
        print(f"❌ Error posting deal: {e}")

if __name__ == "__main__":
    print("🚀 Telethon Auto-Forwarder listener starting...")
    client.start()
    client.run_until_disconnected()
