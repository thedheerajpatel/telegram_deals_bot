#!/usr/bin/env python3
"""
Loot Bazaar India - Automated 9:16 Deal Reels Generator (1080x1920 MP4)
Generates crisp, high-converting vertical product Reels for Instagram & Facebook
using Pillow + FFmpeg + upbeat royalty-free BGM.
"""

import argparse
import os
import re
import shutil
import subprocess
import tempfile
import textwrap
import requests
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_BGM = os.path.join(BASE_DIR, "assets", "bgm_7s.mp3")

W, H = 1080, 1920


def get_ffmpeg_bin() -> str:
    bin_path = shutil.which("ffmpeg")
    if bin_path:
        return bin_path
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return "ffmpeg"


def load_font(size: int, bold: bool = True):
    """Load crisp TTF font across Ubuntu (GitHub Actions) and Android (Termux)."""
    bold_candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/ubuntu/Ubuntu-B.ttf",
        "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
        "/system/fonts/DroidSans-Bold.ttf",
        "/system/fonts/Roboto-Bold.ttf",
    ]
    reg_candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/usr/share/fonts/truetype/ubuntu/Ubuntu-R.ttf",
        "/system/fonts/Roboto-Regular.ttf",
        "/system/fonts/DroidSans.ttf",
    ]
    candidates = bold_candidates if bold else reg_candidates + bold_candidates
    for fp in candidates:
        if os.path.exists(fp):
            try:
                return ImageFont.truetype(fp, size)
            except Exception:
                pass
    # Fallback: scan /usr/share/fonts for any bold/regular ttf
    if os.path.isdir("/usr/share/fonts"):
        for root, _, files in os.walk("/usr/share/fonts"):
            for fn in files:
                if fn.lower().endswith(".ttf") and (not bold or "bold" in fn.lower()):
                    try:
                        return ImageFont.truetype(os.path.join(root, fn), size)
                    except Exception:
                        pass
    return ImageFont.load_default(size=size) if hasattr(ImageFont.load_default(), "size") else ImageFont.load_default()


def clean_text(s: str) -> str:
    if not s:
        return ""
    s = s.replace("₹", "Rs. ").replace("–", "-").replace("—", "-")
    return re.sub(r"\s+", " ", s).strip()


def download_product_image(url: str) -> Image.Image | None:
    if not url:
        return None
    try:
        resp = requests.get(
            url,
            timeout=12,
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            },
        )
        resp.raise_for_status()
        img = Image.open(BytesIO(resp.content))
        if img.mode in ("RGBA", "LA", "P"):
            bg = Image.new("RGBA", img.size, (255, 255, 255, 255))
            img_rgba = img.convert("RGBA")
            bg.paste(img_rgba, (0, 0), img_rgba)
            return bg.convert("RGB")
        return img.convert("RGB")
    except Exception as e:
        print(f"Warning: could not download product image: {e}")
        return None


def make_gradient_bg(top_rgb=(15, 23, 42), bottom_rgb=(30, 10, 45)) -> Image.Image:
    base = Image.new("RGB", (W, H), top_rgb)
    draw = ImageDraw.Draw(base)
    for y in range(H):
        t = y / H
        r = int(top_rgb[0] * (1 - t) + bottom_rgb[0] * t)
        g = int(top_rgb[1] * (1 - t) + bottom_rgb[1] * t)
        b = int(top_rgb[2] * (1 - t) + bottom_rgb[2] * t)
        draw.line([(0, y), (W, y)], fill=(r, g, b))
    return base


def draw_centered_text(draw, y, text, font, fill=(255, 255, 255)):
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    x = (W - tw) // 2
    draw.text((x, y), text, font=font, fill=fill)
    return th


def render_product_card(canvas: Image.Image, product_img: Image.Image | None, card_y: int = 390, card_size: int = 720):
    """Draw a rounded white showcase card and center-fit the product photo inside."""
    draw = ImageDraw.Draw(canvas)
    card_x = (W - card_size) // 2
    # Subtle drop shadow
    draw.rounded_rectangle(
        [card_x + 12, card_y + 16, card_x + card_size + 12, card_y + card_size + 16],
        radius=44,
        fill=(8, 8, 20),
    )
    # White card
    draw.rounded_rectangle(
        [card_x, card_y, card_x + card_size, card_y + card_size],
        radius=44,
        fill=(255, 255, 255),
        outline=(250, 204, 21),
        width=6,
    )
    if product_img:
        inner_pad = 36
        max_w = card_size - inner_pad * 2
        max_h = card_size - inner_pad * 2
        img_copy = product_img.copy()
        img_copy.thumbnail((max_w, max_h), Image.Resampling.LANCZOS)
        px = card_x + (card_size - img_copy.width) // 2
        py = card_y + (card_size - img_copy.height) // 2
        canvas.paste(img_copy, (px, py))
    else:
        f_fb = load_font(64, bold=True)
        draw_centered_text(draw, card_y + card_size // 2 - 40, "MEGA DEAL", f_fb, fill=(220, 38, 38))


def build_slides(title, price, original_price, discount, store, product_img, slide1_path, slide2_path):
    f_brand = load_font(42, bold=True)
    f_hook = load_font(74, bold=True)
    f_badge = load_font(62, bold=True)
    f_title = load_font(44, bold=True)
    f_store = load_font(36, bold=True)
    f_price_big = load_font(104, bold=True)
    f_mrp = load_font(48, bold=False)
    f_cta_hdr = load_font(42, bold=True)
    f_cta = load_font(36, bold=True)

    clean_title = clean_text(title)
    wrapped_lines = textwrap.wrap(clean_title, width=32)[:2]
    clean_store = clean_text(store).upper() or "VERIFIED STORE"

    # ---------------- SLIDE 1: HOOK + PRODUCT ----------------
    s1 = make_gradient_bg((17, 24, 39), (88, 28, 135))
    d1 = ImageDraw.Draw(s1)

    # Top Brand Pill
    d1.rounded_rectangle([250, 75, W - 250, 148], radius=36, fill=(245, 158, 11))
    draw_centered_text(d1, 88, "LOOT BAZAAR INDIA", f_brand, fill=(17, 24, 39))

    # Hook Title
    draw_centered_text(d1, 185, "PRICE CRASH ALERT!", f_hook, fill=(250, 204, 21))

    # Discount Pill
    d1.rounded_rectangle([240, 285, W - 240, 368], radius=40, fill=(220, 38, 38))
    draw_centered_text(d1, 293, f"FLAT {discount}% OFF", f_badge, fill=(255, 255, 255))

    render_product_card(s1, product_img, card_y=415, card_size=720)

    # Product Title below card
    ty = 1185
    for line in wrapped_lines:
        ty += draw_centered_text(d1, ty, line, f_title, fill=(255, 255, 255)) + 18

    # Store pill + Price teaser
    d1.rounded_rectangle([210, 1365, W - 210, 1455], radius=32, fill=(30, 41, 59), outline=(56, 189, 248), width=3)
    draw_centered_text(d1, 1388, f"STORE: {clean_store}", f_store, fill=(56, 189, 248))

    d1.rounded_rectangle([180, 1500, W - 180, 1650], radius=36, fill=(22, 163, 74))
    draw_centered_text(d1, 1528, f"DEAL: Rs. {price}", f_badge, fill=(255, 255, 255))

    draw_centered_text(d1, 1730, "Check Price & Link Next ->", f_cta, fill=(226, 232, 240))
    s1.save(slide1_path, quality=95)

    # ---------------- SLIDE 2: PRICE REVEAL + CTA ----------------
    s2 = make_gradient_bg((15, 23, 42), (127, 29, 29))
    d2 = ImageDraw.Draw(s2)

    d2.rounded_rectangle([250, 75, W - 250, 148], radius=36, fill=(245, 158, 11))
    draw_centered_text(d2, 88, "LOOT BAZAAR INDIA", f_brand, fill=(17, 24, 39))

    render_product_card(s2, product_img, card_y=195, card_size=620)

    # Title
    ty2 = 855
    for line in wrapped_lines:
        ty2 += draw_centered_text(d2, ty2, line, f_title, fill=(241, 245, 249)) + 16

    # Price Box
    d2.rounded_rectangle([110, 1020, W - 110, 1295], radius=40, fill=(20, 83, 45), outline=(74, 222, 128), width=5)
    draw_centered_text(d2, 1048, f"Rs. {price} ONLY!", f_price_big, fill=(255, 255, 255))

    mrp_text = f"MRP: Rs. {original_price}  ({discount}% OFF)"
    mrp_bbox = d2.textbbox((0, 0), mrp_text, font=f_mrp)
    mrp_w = mrp_bbox[2] - mrp_bbox[0]
    mrp_x = (W - mrp_w) // 2
    d2.text((mrp_x, 1200), mrp_text, font=f_mrp, fill=(254, 202, 202))
    # Strike line across MRP part
    mrp_only = f"MRP: Rs. {original_price}"
    mo_bbox = d2.textbbox((0, 0), mrp_only, font=f_mrp)
    d2.line([(mrp_x, 1228), (mrp_x + (mo_bbox[2] - mo_bbox[0]), 1228)], fill=(239, 68, 68), width=6)

    # Strong Bio & Telegram Conversion Funnel Box
    d2.rounded_rectangle([90, 1360, W - 90, 1745], radius=40, fill=(15, 23, 42), outline=(250, 204, 21), width=5)
    draw_centered_text(d2, 1395, "HOW TO GRAB THIS DEAL?", f_cta_hdr, fill=(250, 204, 21))
    draw_centered_text(d2, 1475, "1. Tap Link in Profile BIO", f_cta, fill=(255, 255, 255))
    draw_centered_text(d2, 1545, "2. Join Telegram: @LootBazaarOfficialIn", f_cta, fill=(56, 189, 248))
    draw_centered_text(d2, 1630, "FOLLOW FOR DAILY 80% OFF LOOTS!", f_store, fill=(74, 222, 128))

    s2.save(slide2_path, quality=95)


def build_finance_slides(title, badge, points, slide1_path, slide2_path):
    f_brand = load_font(40, bold=True)
    f_hook = load_font(66, bold=True)
    f_badge = load_font(54, bold=True)
    f_title = load_font(48, bold=True)
    f_point = load_font(38, bold=True)
    f_cta_hdr = load_font(42, bold=True)
    f_cta = load_font(36, bold=True)

    clean_title = clean_text(title)
    wrapped_title = textwrap.wrap(clean_title, width=26)[:2]
    clean_badge = clean_text(badge or "VERIFIED OFFER").upper()
    clean_points = [clean_text(p) for p in (points or []) if clean_text(p)][:3]

    # ---------------- SLIDE 1: HOOK + OFFER HIGHLIGHTS ----------------
    s1 = make_gradient_bg((6, 78, 59), (15, 23, 42))
    d1 = ImageDraw.Draw(s1)

    d1.rounded_rectangle([210, 75, W - 210, 148], radius=36, fill=(250, 204, 21))
    draw_centered_text(d1, 89, "LOOT BAZAAR FINTECH", f_brand, fill=(15, 23, 42))

    draw_centered_text(d1, 190, "SMART MONEY HACK!", f_hook, fill=(250, 204, 21))

    d1.rounded_rectangle([200, 290, W - 200, 376], radius=42, fill=(22, 163, 74), outline=(134, 239, 172), width=4)
    draw_centered_text(d1, 304, clean_badge, f_badge, fill=(255, 255, 255))

    # Main Showcase Card
    d1.rounded_rectangle([90, 440, W - 90, 1390], radius=44, fill=(15, 23, 42), outline=(250, 204, 21), width=5)
    ty = 505
    for line in wrapped_title:
        ty += draw_centered_text(d1, ty, line, f_title, fill=(255, 255, 255)) + 16

    py = 700
    for idx, pt in enumerate(clean_points):
        d1.rounded_rectangle([140, py, W - 140, py + 150], radius=28, fill=(30, 41, 59), outline=(74, 222, 128), width=3)
        pt_lines = textwrap.wrap(f"{idx + 1}. {pt}", width=30)[:2]
        line_y = py + (48 if len(pt_lines) == 1 else 26)
        for pl in pt_lines:
            line_y += draw_centered_text(d1, line_y, pl, f_point, fill=(241, 245, 249)) + 10
        py += 185

    d1.rounded_rectangle([160, 1475, W - 160, 1615], radius=36, fill=(245, 158, 11))
    draw_centered_text(d1, 1515, "100% PAPERLESS ONLINE KYC", f_cta_hdr, fill=(15, 23, 42))
    draw_centered_text(d1, 1710, "Check Eligibility Steps Next ->", f_cta, fill=(226, 232, 240))
    s1.save(slide1_path, quality=95)

    # ---------------- SLIDE 2: ELIGIBILITY + BIO/TELEGRAM FUNNEL ----------------
    s2 = make_gradient_bg((15, 23, 42), (30, 58, 138))
    d2 = ImageDraw.Draw(s2)

    d2.rounded_rectangle([210, 75, W - 210, 148], radius=36, fill=(250, 204, 21))
    draw_centered_text(d2, 89, "LOOT BAZAAR FINTECH", f_brand, fill=(15, 23, 42))

    ty2 = 230
    for line in wrapped_title:
        ty2 += draw_centered_text(d2, ty2, line, f_title, fill=(255, 255, 255)) + 16

    d2.rounded_rectangle([110, 420, W - 110, 860], radius=40, fill=(20, 83, 45), outline=(74, 222, 128), width=5)
    draw_centered_text(d2, 460, "WHY THIS IS TRENDING:", f_cta_hdr, fill=(250, 204, 21))
    cy = 550
    for pt in clean_points:
        for pl in textwrap.wrap(f"+ {pt}", width=34)[:1]:
            cy += draw_centered_text(d2, cy, pl, f_cta, fill=(255, 255, 255)) + 36

    d2.rounded_rectangle([90, 940, W - 90, 1590], radius=42, fill=(15, 23, 42), outline=(250, 204, 21), width=5)
    draw_centered_text(d2, 990, "HOW TO APPLY IN 60 SECONDS?", f_cta_hdr, fill=(250, 204, 21))
    draw_centered_text(d2, 1095, "1. Comment 'CARD' or Tap BIO Link", f_cta, fill=(255, 255, 255))
    draw_centered_text(d2, 1185, "2. Open FreeJobDekho.in/finance", f_cta, fill=(74, 222, 128))
    draw_centered_text(d2, 1275, "3. Or Join @LootBazaarOfficialIn", f_cta, fill=(56, 189, 248))
    draw_centered_text(d2, 1390, "Keep PAN + Aadhaar Ready for Video KYC", f_point, fill=(226, 232, 240))
    draw_centered_text(d2, 1480, "SAVE & SHARE WITH FRIENDS!", f_cta_hdr, fill=(250, 204, 21))

    s2.save(slide2_path, quality=95)


def assemble_reel(slide1_path, slide2_path, out_mp4):
    has_bgm = os.path.exists(DEFAULT_BGM)
    # 3.2s Slide 1 + 3.8s Slide 2 with 0.5s crossfade -> 6.5s crisp 30fps Reel
    vf = (
        "[0:v]scale=1080:1920,zoompan=z='min(zoom+0.0012,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=96:s=1080x1920:fps=30,format=yuv420p[v0];"
        "[1:v]scale=1080:1920,zoompan=z='min(zoom+0.0010,1.06)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=114:s=1080x1920:fps=30,format=yuv420p[v1];"
        "[v0][v1]xfade=transition=slideleft:duration=0.4:offset=2.8,format=yuv420p[vout]"
    )
    ffmpeg_bin = get_ffmpeg_bin()
    cmd = [ffmpeg_bin, "-y", "-i", slide1_path, "-i", slide2_path]
    if has_bgm:
        cmd.extend(["-i", DEFAULT_BGM])
        cmd.extend([
            "-filter_complex", vf,
            "-map", "[vout]", "-map", "2:a",
            "-c:v", "libx264", "-preset", "veryfast", "-r", "30", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "128k", "-t", "6.4", "-movflags", "+faststart",
            out_mp4,
        ])
    else:
        cmd.extend([
            "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
            "-filter_complex", vf,
            "-map", "[vout]", "-map", "2:a",
            "-c:v", "libx264", "-preset", "veryfast", "-r", "30", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "128k", "-t", "6.4", "-movflags", "+faststart",
            out_mp4,
        ])

    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0 or not os.path.exists(out_mp4):
        raise RuntimeError(f"FFmpeg reel creation failed:\n{res.stderr[-1500:]}")


def main():
    parser = argparse.ArgumentParser(description="Generate 9:16 Loot Bazaar Reel MP4")
    parser.add_argument("--mode", choices=["deal", "finance"], default="deal")
    parser.add_argument("--title", required=True)
    parser.add_argument("--price", default="0")
    parser.add_argument("--original-price", default="0")
    parser.add_argument("--discount", default="0")
    parser.add_argument("--store", default="Verified Partner")
    parser.add_argument("--badge", default="VERIFIED OFFER")
    parser.add_argument("--points", default="")
    parser.add_argument("--image-url", default="")
    parser.add_argument("--out", default=os.path.join(BASE_DIR, "deal_reel.mp4"))
    args = parser.parse_args()

    with tempfile.TemporaryDirectory() as tmp:
        s1 = os.path.join(tmp, "slide1.png")
        s2 = os.path.join(tmp, "slide2.png")
        if args.mode == "finance":
            pts = [p.strip() for p in args.points.split("|") if p.strip()]
            build_finance_slides(args.title, args.badge, pts, s1, s2)
        else:
            product_img = download_product_image(args.image_url)
            build_slides(
                args.title,
                args.price,
                args.original_price,
                args.discount,
                args.store,
                product_img,
                s1,
                s2,
            )
        assemble_reel(s1, s2, args.out)

    size_kb = round(os.path.getsize(args.out) / 1024, 1)
    print(f"Reel generated: {args.out} ({size_kb} KB)")


if __name__ == "__main__":
    main()
