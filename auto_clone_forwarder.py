import asyncio
import json
import os
import re
import tempfile
import urllib.parse
import requests
from telethon import TelegramClient, events
from telethon.sessions import StringSession

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def load_env_file():
    env_path = os.path.join(BASE_DIR, ".env")
    if not os.path.exists(env_path):
        return
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())


load_env_file()

API_ID = int(os.getenv("TELEGRAM_API_ID", "35485943"))
API_HASH = os.getenv("TELEGRAM_API_HASH", "e4f203b0d1782bece32c6c4506cc3602")

SESSION_STRING = os.getenv("TELEGRAM_SESSION_STRING", "")
if not SESSION_STRING and os.path.exists(os.path.join(BASE_DIR, "session_string.txt")):
    with open(os.path.join(BASE_DIR, "session_string.txt"), "r", encoding="utf-8") as f:
        SESSION_STRING = f.read().strip()

BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
DESTINATION_CHANNEL = os.getenv("TELEGRAM_CHANNEL_ID", "@LootBazaarOfficialIn")
SOURCE_CHANNEL_ID = -1001377787914

AMAZON_TAG = os.getenv("AMAZON_AFFILIATE_TAG", "dheeraj141105-21")
EARNKARO_USER_ID = os.getenv("EARNKARO_USER_ID", "1107065")
FB_PAGE_ID = os.getenv("FACEBOOK_PAGE_ID", "")
FB_PAGE_TOKEN = os.getenv("FACEBOOK_PAGE_TOKEN", "")
ENABLE_META_AUTOMATION = os.getenv("ENABLE_META_AUTOMATION", "false").lower() == "true"

seen_message_ids = set()

print(f"🚀 Initializing Telethon Client for channel: {SOURCE_CHANNEL_ID}...")
client = TelegramClient(StringSession(SESSION_STRING), API_ID, API_HASH)


def resolve_and_replace_link(url: str) -> str:
    clean_url = url.strip()
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
    final_url = clean_url
    try:
        r = requests.head(clean_url, allow_redirects=True, timeout=6, headers=headers)
        if r.status_code >= 400 or r.url == clean_url:
            r2 = requests.get(clean_url, allow_redirects=True, timeout=6, stream=True, headers=headers)
            final_url = r2.url or final_url
            r2.close()
        else:
            final_url = r.url or final_url
    except Exception:
        pass

    lower = final_url.lower()

    # 1. Amazon Link -> Strip competitor params and attach clean tag
    if "amazon." in lower or "amzn." in lower:
        asin_match = re.search(r"/(?:dp|gp/product)/([A-Z0-9]{10})", final_url)
        if asin_match:
            return f"https://www.amazon.in/dp/{asin_match.group(1)}?tag={AMAZON_TAG}"
        try:
            parsed = urllib.parse.urlparse(final_url)
            q = urllib.parse.parse_qs(parsed.query)
            q.pop("linkCode", None)
            q.pop("ref", None)
            q["tag"] = [AMAZON_TAG]
            return urllib.parse.urlunparse(parsed._replace(query=urllib.parse.urlencode(q, doseq=True)))
        except Exception:
            sep = "&" if "?" in final_url else "?"
            return f"{final_url}{sep}tag={AMAZON_TAG}"

    # 2. Flipkart Link -> Strip competitor affid params and inject ours cleanly
    if "flipkart.com" in lower or "fkrt." in lower:
        try:
            parsed = urllib.parse.urlparse(final_url)
            q = urllib.parse.parse_qs(parsed.query)
            q.pop("affExtParam1", None)
            q["affid"] = ["rohanpouri"]
            q["affExtParam2"] = [EARNKARO_USER_ID]
            return urllib.parse.urlunparse(parsed._replace(query=urllib.parse.urlencode(q, doseq=True)))
        except Exception:
            sep = "&" if "?" in final_url else "?"
            return f"{final_url}{sep}affid=rohanpouri&affExtParam2={EARNKARO_USER_ID}"

    # 3. Other stores (Myntra / Ajio / Tata CLiQ etc.) via EarnKaro redirect
    retailer_id = "2468"
    if "ajio" in lower:
        retailer_id = "3178"
    encoded = urllib.parse.quote(final_url, safe="")
    return f"https://trackingv3.linkredirect.in/visitretailer/{retailer_id}?id={EARNKARO_USER_ID}&url={encoded}"


def transform_post(text: str):
    """Returns (telegram_markdown_text, plain_social_text, primary_affiliate_url)."""
    if not text:
        return "", "", None

    clean = re.sub(r"https?://t\.me/[^\s]+", "", text)
    clean = re.sub(r"@[a-zA-Z0-9_]+", "", clean)

    lines = clean.split("\n")
    tg_lines = []
    fb_lines = []
    primary_url = None

    for line in lines:
        line_trimmed = line.strip()
        if not line_trimmed:
            tg_lines.append("")
            fb_lines.append("")
            continue

        matched = re.search(r"^(.*?)(?::|–|-|\s)\s*(https?://[^\s]+)$", line_trimmed)
        if matched and matched.group(1).strip():
            label = matched.group(1).strip()
            raw_url = matched.group(2).strip()
            aff_url = resolve_and_replace_link(raw_url)
            if not primary_url:
                primary_url = aff_url

            store_label = "BUY NOW"
            if "amazon" in aff_url.lower():
                store_label = "Amazon"
            elif "mynt" in aff_url.lower() or "/2468" in aff_url:
                store_label = "Myntra"
            elif "flipkart" in aff_url.lower() or "/2276" in aff_url:
                store_label = "Flipkart"
            elif "ajio" in aff_url.lower() or "/3178" in aff_url:
                store_label = "Ajio"

            tg_lines.append(f"🛍️ **{label}** 👉 [{store_label} Loot Deal]({aff_url})")
            fb_lines.append(f"🛍️ {label} 👉 {aff_url}")

        elif "http://" in line_trimmed or "https://" in line_trimmed:
            url_match = re.search(r"https?://[^\s]+", line_trimmed)
            if url_match:
                raw_url = url_match.group(0)
                aff_url = resolve_and_replace_link(raw_url)
                if not primary_url:
                    primary_url = aff_url

                store_label = "Amazon" if "amazon" in aff_url.lower() else ("Flipkart" if "flipkart" in aff_url.lower() else "Official Store")
                prefix_text = line_trimmed.replace(raw_url, "").strip()
                btn_txt = f"🛒 👉 [{store_label} Deal Link]({aff_url})"
                tg_lines.append(f"{prefix_text}\n{btn_txt}" if prefix_text else btn_txt)
                fb_lines.append(f"{prefix_text}\n🛒 {aff_url}" if prefix_text else f"🛒 {aff_url}")
        else:
            tg_lines.append(line_trimmed)
            fb_lines.append(line_trimmed)

    header = "🔥 **LOOT BAZAAR FLASH ALERT!** 🔥\n\n"
    footer = "\n\n━━━━━━━━━━━━━━\n🔔 **Join @LootBazaarOfficialIn for 24x7 Loot Alerts!**"
    tg_text = header + "\n".join(tg_lines).strip() + footer

    fb_header = "🔥 LIMITED-TIME LOOT ALERT! 🔥\n\n"
    store_tag = "#AmazonDealsIndia" if "amazon" in (primary_url or "").lower() else ("#FlipkartLoot" if "flipkart" in (primary_url or "").lower() else "#DealsIndia")
    fb_footer = (
        "\n\n💾 Save & Share before stock runs out!"
        "\n⚡ Faster 24x7 Loot Alerts 👉 https://t.me/LootBazaarOfficialIn"
        f"\n#LootBazaarIndia {store_tag} #PriceDropIndia #OnlineShoppingOffers"
    )
    fb_text = fb_header + "\n".join(fb_lines).strip() + fb_footer

    return tg_text, fb_text, primary_url


def post_via_bot_api(tg_text: str, photo_path: str | None, primary_url: str | None) -> bool:
    """Post to Telegram via Bot API with native inline CTA buttons."""
    if not BOT_TOKEN:
        return False

    # Telegram Bot MarkdownV1 uses *bold* instead of **bold**
    bot_text = tg_text.replace("**", "*")
    reply_markup = None
    if primary_url:
        reply_markup = {
            "inline_keyboard": [
                [{"text": "🛒 GRAB LOOT DEAL NOW 👉", "url": primary_url}]
            ]
        }

    try:
        if photo_path and os.path.exists(photo_path) and len(bot_text) <= 1020:
            data = {
                "chat_id": DESTINATION_CHANNEL,
                "caption": bot_text,
                "parse_mode": "Markdown",
            }
            if reply_markup:
                data["reply_markup"] = json.dumps(reply_markup)
            with open(photo_path, "rb") as img_f:
                res = requests.post(
                    f"https://api.telegram.org/bot{BOT_TOKEN}/sendPhoto",
                    data=data,
                    files={"photo": img_f},
                    timeout=15,
                )
            if not res.ok:
                data.pop("parse_mode", None)
                data["caption"] = bot_text.replace("*", "")
                with open(photo_path, "rb") as img_f:
                    res = requests.post(
                        f"https://api.telegram.org/bot{BOT_TOKEN}/sendPhoto",
                        data=data,
                        files={"photo": img_f},
                        timeout=15,
                    )
            return res.ok
        elif not photo_path:
            payload = {
                "chat_id": DESTINATION_CHANNEL,
                "text": bot_text,
                "parse_mode": "Markdown",
                "link_preview_options": {"is_disabled": True},
            }
            if reply_markup:
                payload["reply_markup"] = reply_markup
            res = requests.post(
                f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage",
                json=payload,
                timeout=15,
            )
            if not res.ok:
                payload.pop("parse_mode", None)
                payload["text"] = bot_text.replace("*", "")
                res = requests.post(
                    f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage",
                    json=payload,
                    timeout=15,
                )
            return res.ok
    except Exception as e:
        print(f"Bot API fallback triggered: {e}")
    return False


def post_to_facebook_page(fb_text: str, photo_path: str | None):
    if not ENABLE_META_AUTOMATION or not FB_PAGE_ID or not FB_PAGE_TOKEN:
        return
    try:
        if photo_path and os.path.exists(photo_path):
            with open(photo_path, "rb") as img_f:
                r = requests.post(
                    f"https://graph.facebook.com/v22.0/{FB_PAGE_ID}/photos",
                    data={"caption": fb_text, "access_token": FB_PAGE_TOKEN},
                    files={"source": img_f},
                    timeout=20,
                )
            if r.ok:
                print("✅ [FB] Cross-posted cloned deal with photo to Facebook Page!")
                return
        r = requests.post(
            f"https://graph.facebook.com/v22.0/{FB_PAGE_ID}/feed",
            json={"message": fb_text, "access_token": FB_PAGE_TOKEN},
            timeout=15,
        )
        if r.ok:
            print("✅ [FB] Cross-posted cloned deal text to Facebook Page!")
    except Exception as e:
        print(f"⚠️ Facebook cross-post error: {e}")


@client.on(events.NewMessage(chats=SOURCE_CHANNEL_ID))
async def handle_new_loot(event):
    if event.id in seen_message_ids:
        return
    text = event.raw_text or ""
    if not text or ("http" not in text.lower()):
        return

    seen_message_ids.add(event.id)
    if len(seen_message_ids) > 500:
        seen_message_ids.clear()

    print(f"📥 [NEW DEAL DETECTED] Msg #{event.id} from Source Channel!")
    tg_text, fb_text, primary_url = transform_post(text)
    if not primary_url:
        return

    photo_path = None
    tmp_dir = None
    try:
        if event.photo:
            tmp_dir = tempfile.mkdtemp()
            photo_path = await client.download_media(event.photo, file=os.path.join(tmp_dir, "deal.jpg"))

        posted_via_bot = post_via_bot_api(tg_text, photo_path, primary_url)
        if not posted_via_bot:
            if event.media:
                await client.send_file(DESTINATION_CHANNEL, event.media, caption=tg_text[:1020], parse_mode="md")
            else:
                await client.send_message(DESTINATION_CHANNEL, tg_text, parse_mode="md", link_preview=False)

        print("✅ [AUTO-FORWARDED] Viral deal posted to @LootBazaarOfficialIn!")
        post_to_facebook_page(fb_text, photo_path)
    except Exception as e:
        print(f"❌ Error processing deal: {e}")
    finally:
        if photo_path and os.path.exists(photo_path):
            try:
                os.remove(photo_path)
            except OSError:
                pass
        if tmp_dir and os.path.exists(tmp_dir):
            try:
                os.rmdir(tmp_dir)
            except OSError:
                pass


async def main():
    while True:
        try:
            await client.start()
            me = await client.get_me()
            print(f"✅ Connected as: {me.first_name} (@{me.username})")
            print(f"🎧 Listening 24x7 to channel {SOURCE_CHANNEL_ID} with CTA buttons & FB sync...")
            await client.run_until_disconnected()
        except Exception as e:
            print(f"⚠️ Connection dropped ({e}). Retrying in 10 seconds...")
            await asyncio.sleep(10)


if __name__ == "__main__":
    asyncio.run(main())
