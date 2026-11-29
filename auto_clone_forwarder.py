import os
import re
import urllib.parse
import urllib.request
import requests
from telethon import TelegramClient, events
from telethon.sessions import StringSession

API_ID = int(os.getenv("TELEGRAM_API_ID", "35485943"))
API_HASH = os.getenv("TELEGRAM_API_HASH", "e4f203b0d1782bece32c6c4506cc3602")

SESSION_STRING = os.getenv("TELEGRAM_SESSION_STRING", "")
if not SESSION_STRING and os.path.exists("session_string.txt"):
    with open("session_string.txt") as f:
        SESSION_STRING = f.read().strip()

DESTINATION_CHANNEL = "@LootBazaarOfficialIn"
SOURCE_CHANNEL_ID = -1001377787914

AMAZON_TAG = os.getenv("AMAZON_AFFILIATE_TAG", "dheeraj141105-21")
EARNKARO_USER_ID = os.getenv("EARNKARO_USER_ID", "1107065")

print(f"🚀 Initializing Telethon Client for channel: {SOURCE_CHANNEL_ID}...")
client = TelegramClient(StringSession(SESSION_STRING), API_ID, API_HASH)

def resolve_and_replace_link(url):
    clean_url = url.strip()
    try:
        r = requests.head(clean_url, allow_redirects=True, timeout=5, headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        })
        final_url = r.url or clean_url
    except Exception:
        final_url = clean_url

    lower = final_url.lower()

    # 1. Amazon Link: Clean short official format https://amazon.in/dp/ASIN?tag=dheeraj141105-21
    if "amazon." in lower or "amzn." in lower:
        # Extract ASIN (10 characters)
        asin_match = re.search(r'/(?:dp|gp/product)/([A-Z0-9]{10})', final_url)
        if asin_match:
            asin = asin_match.group(1)
            return f"https://www.amazon.in/dp/{asin}?tag={AMAZON_TAG}"
        try:
            parsed = urllib.parse.urlparse(final_url)
            q = urllib.parse.parse_qs(parsed.query)
            q['tag'] = [AMAZON_TAG]
            new_q = urllib.parse.urlencode(q, doseq=True)
            return urllib.parse.urlunparse(parsed._replace(query=new_q))
        except:
            sep = "&" if "?" in final_url else "?"
            return f"{final_url}{sep}tag={AMAZON_TAG}"

    # 2. Flipkart Link: Direct clean Flipkart URL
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

    lines = clean.split('\n')
    new_lines = []

    for line in lines:
        line_trimmed = line.strip()
        if not line_trimmed:
            new_lines.append("")
            continue

        # Pattern: "Label : https://..." or "Product Name @price https://..."
        matched = re.search(r"^(.*?)(?::|–|-|\s)\s*(https?://[^\s]+)$", line_trimmed)
        if matched and matched.group(1).strip():
            label = matched.group(1).strip()
            raw_url = matched.group(2).strip()
            aff_url = resolve_and_replace_link(raw_url)
            
            store_label = "BUY NOW"
            if "amazon" in aff_url.lower():
                store_label = "Amazon"
            elif "mynt" in aff_url.lower() or "/2468" in aff_url:
                store_label = "Myntra"
            elif "flipkart" in aff_url.lower() or "/2276" in aff_url:
                store_label = "Flipkart"
            elif "ajio" in aff_url.lower() or "/3178" in aff_url:
                store_label = "Ajio"

            new_lines.append(f"🛍️ **{label}** 👉 [{store_label} Loot Deal]({aff_url})")

        elif "http://" in line_trimmed or "https://" in line_trimmed:
            # Lines that are standalone URLs or contain URLs
            url_match = re.search(r"https?://[^\s]+", line_trimmed)
            if url_match:
                raw_url = url_match.group(0)
                aff_url = resolve_and_replace_link(raw_url)
                prefix_text = line_trimmed.replace(raw_url, '').strip()

                store_label = "Amazon" if "amazon" in aff_url.lower() else ("Flipkart" if "flipkart" in aff_url.lower() else "Official Store")
                button_text = f"🛒 👉 [{store_label} Deal Link]({aff_url})"
                
                if prefix_text:
                    new_lines.append(f"{prefix_text}\n{button_text}")
                else:
                    new_lines.append(button_text)
        else:
            new_lines.append(line_trimmed)

    header = "🔥 **LOOT BAZAAR DEALS ALERT!** 🔥\n\n"
    body = "\n".join(new_lines).strip()
    footer = "\n\n━━━━━━━━━━━━━━\n🔔 **Join @LootBazaarOfficialIn for 24x7 Loot Alerts!**"

    return header + body + footer

@client.on(events.NewMessage(chats=SOURCE_CHANNEL_ID))
async def handle_new_loot(event):
    text = event.raw_text or ""
    if not text:
        return

    print("📥 [NEW DEAL DETECTED] From Source Channel!")
    formatted_text = transform_post(text)

    try:
        if event.media:
            await client.send_file(DESTINATION_CHANNEL, event.media, caption=formatted_text, parse_mode='md')
        else:
            await client.send_message(DESTINATION_CHANNEL, formatted_text, parse_mode='md', link_preview=False)
        print("✅ [AUTO-FORWARDED] Clean hyperlinked deal posted to @LootBazaarOfficialIn!")
    except Exception as e:
        print(f"❌ Error sending message: {e}")

async def main():
    while True:
        try:
            await client.start()
            me = await client.get_me()
            print(f"✅ Connected as: {me.first_name} (@{me.username})")
            print(f"🎧 Listening to channel ID {SOURCE_CHANNEL_ID} with clean official buttons...")
            await client.run_until_disconnected()
        except Exception as e:
            print(f"⚠️ Connection dropped ({e}). Retrying in 10 seconds...")
            await asyncio.sleep(10)

if __name__ == "__main__":
    import asyncio
    asyncio.run(main())
