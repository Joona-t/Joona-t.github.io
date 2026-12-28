#!/usr/bin/env python3
"""Build sanitized data, vendored offline dependencies, and optimized WebP showcase media
for the Official LoveSpark Studio 2027 Interactive WebGL Flagship Portal (studio/).

Reads verified read-only media & manifests from LoveSpark studio staging repos,
strips all EXIF/metadata/local paths/private hostnames/emails/ZIP paths, and writes
a 100% self-contained static asset bundle inside studio/.

Usage:
    python3.13 scripts/build_studio_flagship.py
"""
from __future__ import annotations

import json
import re
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
STUDIO = ROOT / "studio"
MEDIA = STUDIO / "media"
VENDOR = STUDIO / "vendor"
FONTS = STUDIO / "fonts"
DATA_DIR = STUDIO / "data"

# Read-only verified source directories (never written to)
STOREFRONTS_CATALOG = Path.home() / "Projects" / "lovespark-storefronts" / "catalog"
GARMENT_COLLECTION = Path.home() / "Projects" / "lovespark-garment-forge" / "outputs" / "collection_01_5piece"
HQ_DIST_PUBLIC = Path.home() / "Projects" / "lovespark-hq-office" / "dist-public"

LEGACY_STUDIO_REMOVE = [
    "studio.css",
    "studio.js",
    "silk.js",
    "logo.webp",
    "prints",
    "shelf",
    "work",
]


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "item"


def save_clean_webp(
    src: Path,
    dst: Path,
    max_w: int,
    quality: int = 84,
    crop_box: tuple[int, int, int, int] | None = None,
    pad_bottom_px: int = 0,
) -> dict:
    """Load an image, optionally crop/pad, resize preserving aspect ratio, strip ALL metadata, and write WebP."""
    dst.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im)
        if im.mode not in ("RGB", "RGBA"):
            im = im.convert("RGB")
        bg_sample = im.convert("RGB").getpixel((20, im.size[1] - 4))
        if crop_box is not None:
            im = im.crop(crop_box)
        if pad_bottom_px > 0:
            pw, ph = im.size
            padded = Image.new("RGB", (pw, ph + pad_bottom_px), bg_sample)
            padded.paste(im.convert("RGB"), (0, 0))
            im = padded
        w, h = im.size
        if w > max_w:
            nh = max(1, round(h * (max_w / w)))
            im = im.resize((max_w, nh), Image.Resampling.LANCZOS)
        # Re-create pixel buffer to ensure 0 EXIF / ICC / PNG tEXt metadata survives
        clean = Image.new("RGB", im.size)
        if im.mode == "RGBA":
            bg = Image.new("RGB", im.size, (11, 13, 18))
            bg.paste(im, mask=im.split()[3])
            clean = bg
        else:
            clean.paste(im)
        clean.save(dst, format="WEBP", quality=quality, method=6)
        return {
            "path": f"./{dst.relative_to(STUDIO).as_posix()}",
            "width": clean.size[0],
            "height": clean.size[1],
            "bytes": dst.stat().st_size,
        }


def make_favicon() -> None:
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<rect width="64" height="64" rx="14" fill="#090b10"/>'
        '<rect x="3" y="3" width="58" height="58" rx="11" fill="none" stroke="#d8b673" stroke-opacity="0.45" stroke-width="1.5"/>'
        '<path d="M32 9L55 32L32 55L9 32Z" fill="none" stroke="#d8b673" stroke-width="2.6"/>'
        '<path d="M32 19L45 32L32 45L19 32Z" fill="#d8b673" fill-opacity="0.92"/>'
        '<circle cx="32" cy="32" r="3.5" fill="#090b10"/>'
        "</svg>\n"
    )
    (STUDIO / "favicon.svg").write_text(svg, encoding="utf-8")

    # Render crisp 32x32 + 16x16 ICO without external dependencies
    im = Image.new("RGBA", (64, 64), (9, 11, 16, 255))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((3, 3, 60, 60), radius=12, outline=(216, 182, 115, 130), width=2)
    d.polygon([(32, 9), (55, 32), (32, 55), (9, 32)], outline=(216, 182, 115, 255), width=3)
    d.polygon([(32, 19), (45, 32), (32, 45), (19, 32)], fill=(216, 182, 115, 240))
    d.ellipse((28, 28, 36, 36), fill=(9, 11, 16, 255))
    im.save(STUDIO / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])


def make_og_image(hero_sources: list[Path]) -> None:
    """Composite a 1200x630 dark-obsidian & champagne-gold OG preview card from verified studio renders."""
    W, H = 1200, 630
    canvas = Image.new("RGB", (W, H), (8, 10, 15))
    # Subtle 3-tile mosaic on right half with obsidian vignette
    tile_w, tile_h = 370, 250
    positions = [(460, 55), (810, 55), (460, 325), (810, 325)]
    for src, (x, y) in zip(hero_sources[:4], positions):
        with Image.open(src) as im:
            im = ImageOps.fit(im.convert("RGB"), (tile_w, tile_h), method=Image.Resampling.LANCZOS)
            canvas.paste(im, (x, y))
    # Left gradient veil
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    for x in range(W):
        if x < 440:
            a = 255
        elif x < 680:
            a = int(255 * (1.0 - (x - 440) / 240.0) ** 1.4)
        else:
            a = 38
        od.line([(x, 0), (x, H)], fill=(8, 10, 15, a))
    # Gold border frame & diamond emblem
    od.rectangle((22, 22, W - 22, H - 22), outline=(216, 182, 115, 140), width=2)
    od.line([(60, 260), (390, 260)], fill=(216, 182, 115, 190), width=2)
    od.polygon([(92, 140), (124, 172), (92, 204), (60, 172)], outline=(216, 182, 115, 255), width=3)
    od.polygon([(92, 154), (110, 172), (92, 190), (74, 172)], fill=(216, 182, 115, 225))
    # Subtle metric bars on left panel
    for idx, bar_w in enumerate((260, 210, 290, 185)):
        yy = 315 + idx * 52
        od.rounded_rectangle((60, yy, 60 + bar_w, yy + 22), radius=4, fill=(24, 28, 38, 220), outline=(216, 182, 115, 90), width=1)
        od.rounded_rectangle((60, yy, 60 + int(bar_w * 0.42), yy + 22), radius=4, fill=(216, 182, 115, 175))
    final = Image.alpha_composite(canvas.convert("RGBA"), overlay).convert("RGB")
    final.save(STUDIO / "og.jpg", format="JPEG", quality=88, optimize=True)


def cleanup_legacy_studio() -> None:
    for rel in LEGACY_STUDIO_REMOVE:
        target = STUDIO / rel
        if target.is_dir():
            shutil.rmtree(target)
        elif target.exists():
            target.unlink()


def vendor_dependencies() -> None:
    VENDOR.mkdir(parents=True, exist_ok=True)
    FONTS.mkdir(parents=True, exist_ok=True)
    shutil.copy2(HQ_DIST_PUBLIC / "vendor" / "three.module.min.js", VENDOR / "three.module.min.js")

    repo_fonts = ROOT / "assets" / "fonts"
    for fname in (
        "cinzel-latin.woff2",
        "cinzel-latin-ext.woff2",
        "cormorant-garamond-latin.woff2",
        "dm-mono-400-latin.woff2",
        "dm-mono-500-latin.woff2",
    ):
        src = repo_fonts / fname
        if src.exists():
            shutil.copy2(src, FONTS / fname)


def era_group_for_pack(pack_id: str) -> str:
    if pack_id in {
        "imperial_persia_v1",
        "three_kingdoms_korea_v1",
        "kushan_empire_v1",
        "gupta_empire_v1",
        "sangam_tamil_v1",
    }:
        return "antiquity"
    if pack_id in {
        "gothic_europe_v1",
        "moorish_al_andalus_v1",
        "port_royal_v1",
        "heian_sengoku_japan_v1",
    }:
        return "medieval-sail"
    return "industrial"


def build() -> None:
    cleanup_legacy_studio()
    vendor_dependencies()
    make_favicon()

    if MEDIA.exists():
        shutil.rmtree(MEDIA)
    MEDIA.mkdir(parents=True, exist_ok=True)
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    packs_raw = json.loads((STOREFRONTS_CATALOG / "buyer_verified_packs.json").read_text(encoding="utf-8"))
    worlds_raw = json.loads((STOREFRONTS_CATALOG / "worlds.json").read_text(encoding="utf-8"))
    garments_raw = json.loads((STOREFRONTS_CATALOG / "hero_garments.json").read_text(encoding="utf-8"))
    hq_raw = json.loads((HQ_DIST_PUBLIC / "hq-state.json").read_text(encoding="utf-8"))

    # 1. Process 10 Buyer-Verified Historical World Packs
    verified_packs = []
    pack_cover_map: dict[str, str] = {}
    og_sources: list[Path] = []

    for p in packs_raw["packs"]:
        pid = p["pack_id"]
        src_dir = STOREFRONTS_CATALOG / "verified_media" / pid
        dst_dir = MEDIA / "packs" / pid

        cover = save_clean_webp(src_dir / "01_cover_16x9.jpg", dst_dir / "cover.webp", max_w=1280, quality=84)
        showcase = save_clean_webp(src_dir / "03_showcase_4panel.jpg", dst_dir / "showcase.webp", max_w=1600, quality=85)
        proof = save_clean_webp(src_dir / "04_machine_proof_card.png", dst_dir / "proof.webp", max_w=1600, quality=88)

        pack_cover_map[pid] = cover["path"]
        if pid in {"imperial_persia_v1", "moorish_al_andalus_v1", "heian_sengoku_japan_v1", "gothic_europe_v1"}:
            og_sources.append(src_dir / "01_cover_16x9.jpg")

        m = p["metrics"]
        pr = p["pricing"]
        verified_packs.append({
            "id": pid,
            "slug": p["slug"],
            "title": p["title"],
            "short_title": p["title"].split(" — ")[0],
            "subtitle": p["subtitle"],
            "era_label": p["era_label"],
            "era_group": era_group_for_pack(pid),
            "period": p["period"],
            "region": p["region"],
            "tier_label": p["tier_label"],
            "publish_status": "Private Staging · Verified",
            "stores": ["Fab", "Unity", "Superhive", "Gumroad", "itch.io"],
            "stores_verified": 5,
            "zip_sha256_short": p["buyer_zip_sha256"][:16],
            "receipt_sha256_short": p["vault_receipt_sha256"][:16],
            "zip_size_gb": round(p["buyer_zip_bytes"] / (1024 ** 3), 2),
            "metrics": {
                "glbs": m["glb_count"],
                "blends": m["blend_count"],
                "triangles": m["total_triangles"],
                "vertices": m["total_vertices"],
                "materials": m["pbr_materials"],
                "textures": m["embedded_textures"],
                "corrupt_glbs": m["corrupt_glbs"],
                "meshopt_violations": m["meshopt_violations"],
            },
            "pricing": {
                "personal_usd": int(round(pr["launch_usd"])),
                "pro_usd": int(round(pr["pro_launch_usd"])),
            },
            "media": {
                "cover": cover["path"],
                "showcase": showcase["path"],
                "proof": proof["path"],
            },
        })

    # Sanitized bundles
    world_bundles = []
    for b in packs_raw["bundles"]:
        world_bundles.append({
            "id": b["bundle_id"],
            "title": b["title"],
            "subtitle": b["subtitle"],
            "world_count": b["world_count"],
            "glbs": b["total_glbs"],
            "blends": b["total_blends"],
            "triangles": b["total_triangles"],
            "standalone_usd": int(round(b["standalone_usd"])),
            "launch_usd": int(round(b["launch_usd"])),
            "savings_pct": b["savings_pct"],
            "stores": ["Fab", "Unity", "Superhive", "Gumroad", "itch.io"],
        })

    # 2. Process Exact 26 Sealed Historical Civilizations Index
    sealed_worlds = []
    fallback_pack_by_title = {
        "Al-Andalus": "moorish_al_andalus_v1",
        "Gothic Europe": "gothic_europe_v1",
        "Gupta Empire": "gupta_empire_v1",
        "Imperial Persia": "imperial_persia_v1",
        "Kushan Empire": "kushan_empire_v1",
        "Port Royal": "port_royal_v1",
        "Sangam Tamil Kingdoms": "sangam_tamil_v1",
        "Three Kingdoms of Korea": "three_kingdoms_korea_v1",
    }
    for w in worlds_raw["worlds"]:
        if w.get("family") != "Historical Worlds":
            continue
        if w.get("state") not in ("Seal on file", "Seal reported", "Archived"):
            continue
        slug = slugify(w["title"])
        thumb_rel = None
        if w.get("image"):
            src_thumb = STOREFRONTS_CATALOG.parent / w["image"]
            if src_thumb.exists():
                info = save_clean_webp(src_thumb, MEDIA / "worlds" / f"{slug}.webp", max_w=640, quality=80)
                thumb_rel = info["path"]
        if not thumb_rel and w["title"] in fallback_pack_by_title:
            thumb_rel = pack_cover_map[fallback_pack_by_title[w["title"]]]
        sealed_worlds.append({
            "id": w["id"],
            "title": w["title"],
            "subtitle": w["subtitle"],
            "state": w["state"],
            "detail": w["detail"],
            "receipt_sha256_short": (w.get("receipt_sha256") or "")[:12] or None,
            "thumb": thumb_rel,
            "verified_pack_id": fallback_pack_by_title.get(w["title"]),
        })

    assert len(sealed_worlds) == 26, f"Expected 26 sealed worlds, got {len(sealed_worlds)}"

    # 3. Process Maison LoveSpark Collection 01 (5-Piece UE 5.8.4 MetaHuman Couture)
    # Strip the internal bottom footer bullet (y=1493..1507 on 2560x1540 source, which
    # contains private vault/MacBook staging text) and preserve a clean obsidian margin.
    coll = garments_raw["collection"]
    contact_src = GARMENT_COLLECTION / "Collection_01_5Piece_Contact_Sheet.png"
    contact_info = save_clean_webp(
        contact_src,
        MEDIA / "couture" / "collection_01_contact.webp",
        max_w=2048,
        quality=88,
        crop_box=(0, 0, 2560, 1484),
        pad_bottom_px=24,
    )

    garments = []
    for g in garments_raw["garments"]:
        sku_dir_name = g["sku_code"].lower().replace("-", "_")
        src_dir = STOREFRONTS_CATALOG / "verified_media" / sku_dir_name
        dst_dir = MEDIA / "couture" / sku_dir_name

        gal_map = {item["role"]: item["path"] for item in g["gallery"]}
        p4 = save_clean_webp(src_dir / gal_map["cover"], dst_dir / "proof_4angle.webp", max_w=1600, quality=88)
        st = save_clean_webp(src_dir / gal_map["stress"], dst_dir / "stress_poses.webp", max_w=1600, quality=88)
        pb = save_clean_webp(src_dir / gal_map["pbr"], dst_dir / "pbr_and_chaos.webp", max_w=1600, quality=88)
        h34 = save_clean_webp(src_dir / gal_map["hero"], dst_dir / "hero_34.webp", max_w=720, quality=86)

        ca = g["clip_audit"]
        u5 = g["ue5"]
        garments.append({
            "sku": g["sku_code"],
            "slug": sku_dir_name,
            "name": g["name"],
            "short_name": g["short_asset_name"],
            "sub_house": g["sub_house"],
            "zero_ai": "100% Zero-AI Procedural",
            "lods": g["lods"],
            "glb_sha256_short": g["rigged_glb"]["sha256"][:16],
            "glb_vertices": g["rigged_glb"]["vertices"],
            "glb_nodes": g["rigged_glb"]["nodes"],
            "clip": {
                "cases": ca["total_cases_audited"],
                "passed": ca["all_cases_passed"],
                "max_penetration_mm": ca["max_penetration_mm"],
                "min_clearance_mm": round(ca["min_clearance_mm"], 2),
                "skin_triangles": ca["real_skin_triangles"],
                "bodies": ca["bodies"],
                "poses": ca["poses"],
                "negative_pose": ca["negative_control_pose"],
                "negative_penetration_mm": round(ca["negative_control_penetration_mm"], 2),
            },
            "ue5": {
                "engine": "UE 5.8.4 Chaos Cloth",
                "uassets": u5["uasset_count"],
                "chaos_asset": u5["chaos_cloth_short_name"],
                "dataflow": u5["chaos_dataflow_asset"].split(".")[-1],
                "material": u5["material_asset"].split(".")[-1],
                "bones": u5["bones"],
                "pbr_resolution": u5["pbr_resolution"],
                "pbr_channels": u5["pbr_channels"],
            },
            "pricing": {
                "fab_usd": int(round(g["pricing"]["fab_usd"])),
                "jinxxy_usd": int(round(g["pricing"]["jinxxy_usd"])),
                "booth_jpy": int(g["pricing"]["booth_jpy"]),
            },
            "media": {
                "proof_4angle": p4["path"],
                "stress_poses": st["path"],
                "pbr_and_chaos": pb["path"],
                "hero_34": h34["path"],
            },
        })

    # 4. Process Kotoba Living Language Worlds Media
    hq_media = HQ_DIST_PUBLIC / "media"
    kotoba_imgs = {
        "tokyo": save_clean_webp(hq_media / "kotoba-tokyo-night.jpg", MEDIA / "kotoba" / "tokyo.webp", max_w=1440, quality=85)["path"],
        "seoul": save_clean_webp(hq_media / "kotoba-seoul-walk.jpg", MEDIA / "kotoba" / "seoul.webp", max_w=1440, quality=85)["path"],
        "rio": save_clean_webp(hq_media / "kotoba-rio-mirante.jpg", MEDIA / "kotoba" / "rio.webp", max_w=1440, quality=85)["path"],
        "ciyu": save_clean_webp(hq_media / "kotoba-ciyu-teahouse.jpg", MEDIA / "kotoba" / "ciyu.webp", max_w=1440, quality=85)["path"],
        "roma_forum": save_clean_webp(hq_media / "hist-roma-forum.jpg", MEDIA / "kotoba" / "roma_forum.webp", max_w=1440, quality=85)["path"],
        "roma_oculus": save_clean_webp(hq_media / "hist-roma-oculus.jpg", MEDIA / "kotoba" / "roma_oculus.webp", max_w=1440, quality=85)["path"],
    }

    kotoba_worlds = [
        {
            "id": "roma",
            "name": "Kotoba Rōma",
            "native": "Latina · AD 125",
            "language": "Classical Latin",
            "engine": "Browser WebGL / WebGPU · Zero Accounts",
            "summary": "Walk through six illustrated districts of AD 125 Rome plus the Pantheon reading walk. Click any Latin word for live macron morphology, speak with twelve fictional Romans across 48 endings, and retain every form via SM-2 + Leitner I–V recall.",
            "image": kotoba_imgs["roma_forum"],
            "secondary_image": kotoba_imgs["roma_oculus"],
            "metrics": [
                {"label": "Districts", "value": "6 + Pantheon"},
                {"label": "Lessons", "value": "30"},
                {"label": "Morph Forms", "value": "518 (100%)"},
                {"label": "Endings", "value": "48 · 12 Speakers"},
            ],
            "districts": [
                {"name": "Forum Romanum", "range": "Lessons 1–5", "focus": "Location, copula, subjects & direct objects"},
                {"name": "Flavian Amphitheatre", "range": "Lessons 6–10", "focus": "Motion, imperatives, dative recipients & negation"},
                {"name": "Thermae", "range": "Lessons 11–15", "focus": "Adjective agreement, means & fourth declension"},
                {"name": "Curia Julia", "range": "Lessons 16–20", "focus": "Possession, formal speech, imperfect & passive"},
                {"name": "Subura Market", "range": "Lessons 21–25", "focus": "Numerals, price, fifth declension & perfect tense"},
                {"name": "Via Appia", "range": "Lessons 26–30", "focus": "Route, distance, future & purpose clauses"},
            ],
            "sample": {
                "context": "Forum Romanum · Seal 01",
                "translation": "I am in the forum.",
                "tokens": [
                    {"surface": "In", "reading": "in", "lemma": "in", "pos": "Preposition (+ abl.)", "note": "Indicates stationary place where"},
                    {"surface": "forō", "reading": "FO-rō", "lemma": "forum, forī (n.)", "pos": "Ablative Singular · 2nd Decl.", "note": "Long final -ō marks the ablative case"},
                    {"surface": "sum.", "reading": "sum", "lemma": "sum, esse", "pos": "1st Sg. Present Active Indicative", "note": "Copula verb 'I am'"},
                ],
            },
        },
        {
            "id": "tokyo",
            "name": "Kotoba Tokyo",
            "native": "日本語 · 渋谷ナイト",
            "language": "Japanese",
            "engine": "Unity 6 Living City · Guided SRS",
            "summary": "Navigate moonlit Shibuya crossings, ramen counters, konbini signage, and station walkways where every neon sign and storefront awning is readable, clickable vocabulary anchored to spatial memory.",
            "image": kotoba_imgs["tokyo"],
            "metrics": [
                {"label": "Setting", "value": "Shibuya Night"},
                {"label": "Script", "value": "Kana + Kanji"},
                {"label": "Loop", "value": "Sign → Speech"},
                {"label": "Recall", "value": "SM-2 + Leitner"},
            ],
            "districts": [
                {"name": "Shibuya Scramble", "range": "Core Crossing", "focus": "Directional signage, time-of-day & movement verbs"},
                {"name": "Ramen & Udon Yokocho", "range": "Food Alleys", "focus": "Ordering counters, counters & polite requests"},
                {"name": "Station Arcade", "range": "Transit Concourse", "focus": "Tickets, platforms, announcements & kanji pairs"},
            ],
            "sample": {
                "context": "Shibuya Crossing · Neon Sign Walk",
                "translation": "I walk through Shibuya at night.",
                "tokens": [
                    {"surface": "よるの", "reading": "yoru no", "lemma": "夜 (よる)", "pos": "Noun + Genitive Particle の", "note": "Matches the glowing moon billboard overhead"},
                    {"surface": "渋谷を", "reading": "Shibuya o", "lemma": "渋谷", "pos": "Proper Noun + Path Marker を", "note": "Particle を marks traversing through a street"},
                    {"surface": "歩く。", "reading": "aruku", "lemma": "歩く (godan)", "pos": "Plain Present Verb", "note": "Everyday walking action paired with avatar locomotion"},
                ],
            },
        },
        {
            "id": "seoul",
            "name": "Kotoba Seoul",
            "native": "한국어 · 홍대 거리",
            "language": "Korean",
            "engine": "Unity 6 · 90/90 Native Player Checks",
            "summary": "Explore Hongdae backstreets lined with cafés, pojangmacha stalls, and neon bunsik diners. Native macOS and Windows builds verified across 90/90 automated player checks with Hangul phoneme scaffolding.",
            "image": kotoba_imgs["seoul"],
            "metrics": [
                {"label": "District", "value": "Hongdae"},
                {"label": "QA Gate", "value": "90/90 Checks"},
                {"label": "Script", "value": "Hangul Blocks"},
                {"label": "Loop", "value": "Walk → Converse"},
            ],
            "districts": [
                {"name": "Neon Bunsik Street", "range": "Evening Alley", "focus": "Hangul sign decoding, café menus & street snacks"},
                {"name": "Dalbit Hof Promenade", "range": "Social Quarter", "focus": "Polite speech levels (-아요/-어요) & greetings"},
                {"name": "Hongdae Courtyard", "range": "Plaza Hub", "focus": "Directions, transit & natural listening drills"},
            ],
            "sample": {
                "context": "Hongdae Neon Alley · Storefront Quest",
                "translation": "Let's eat at the neon snack bar.",
                "tokens": [
                    {"surface": "네온 분식에서", "reading": "neon bunsig-eseo", "lemma": "분식 (snack bar)", "pos": "Noun + Location Particle 에서", "note": "에서 marks the place where an action occurs"},
                    {"surface": "같이", "reading": "gachi", "lemma": "같이", "pos": "Adverb", "note": "Palatalization shifts ㅌ+이 → 치 ('together')"},
                    {"surface": "먹어요.", "reading": "meogeoyo", "lemma": "먹다 (to eat)", "pos": "Polite Present (-어요)", "note": "Friendly everyday speech level"},
                ],
            },
        },
        {
            "id": "rio",
            "name": "Kotoba Rio",
            "native": "Português · Arpoador & Mirante",
            "language": "Brazilian Portuguese",
            "engine": "Unity 6 Coastal Vista · Conversational Immersion",
            "summary": "Overlook sunlit coastal towers from the Mirante rooftop before descending to Arpoador beaches and neighborhood bakeries for conversational Brazilian Portuguese cadence and contractions.",
            "image": kotoba_imgs["rio"],
            "metrics": [
                {"label": "District", "value": "Arpoador"},
                {"label": "Dialect", "value": "PT-BR Carioca"},
                {"label": "Focus", "value": "Contractions"},
                {"label": "Loop", "value": "Vista → Street"},
            ],
            "districts": [
                {"name": "Mirante Vista", "range": "Hilltop Overlook", "focus": "Geography, weather, ocean & neighborhood orientation"},
                {"name": "Avenida Atlântica", "range": "Coastal Boulevard", "focus": "Preposition contractions (no, na, do, da) & transit"},
                {"name": "Padaria da Esquina", "range": "Corner Bakery", "focus": "Natural requests, numbers & everyday idioms"},
            ],
            "sample": {
                "context": "Mirante Overlook · Coastal Dialogue",
                "translation": "Looking at the sea from the overlook.",
                "tokens": [
                    {"surface": "Olhando", "reading": "o-LHAN-do", "lemma": "olhar", "pos": "Gerund (-ndo)", "note": "Brazilian Portuguese progressive aspect"},
                    {"surface": "o mar", "reading": "o mar", "lemma": "mar (m.)", "pos": "Definite Article + Noun", "note": "Masculine singular noun ('the sea')"},
                    {"surface": "no mirante.", "reading": "no mi-RAN-te", "lemma": "em + o mirante", "pos": "Contraction + Noun", "note": "Mandatory fusion of em + o → no"},
                ],
            },
        },
        {
            "id": "ciyu",
            "name": "Kotoba Ciyu",
            "native": "中文 · 词语村茶馆",
            "language": "Mandarin Chinese",
            "engine": "Unity 6 Lantern Town · Tone & Character Anchoring",
            "summary": "Step beneath painted archways into Ciyu Village (词语村), where lantern-lit teahouses, noodle stalls, and hotpot parlors pair Hanzi radicals and tone contours directly with interactive scenes.",
            "image": kotoba_imgs["ciyu"],
            "metrics": [
                {"label": "Village", "value": "词语村 Ciyu"},
                {"label": "Script", "value": "Hanzi + Pinyin"},
                {"label": "Focus", "value": "Tones & Radicals"},
                {"label": "Loop", "value": "Gate → Teahouse"},
            ],
            "districts": [
                {"name": "Lantern Archway", "range": "Village Entry", "focus": "Directional signs (词语村) & radical recognition"},
                {"name": "Teahouse Court", "range": "茶馆 Center", "focus": "Tea ceremony verbs, hospitality & measure words"},
                {"name": "Night Noodle & Hotpot Lane", "range": "面 / 火锅", "focus": "Food radicals, flavors & conversational ordering"},
            ],
            "sample": {
                "context": "Ciyu Village · Teahouse Courtyard",
                "translation": "Go to the teahouse to drink hot tea.",
                "tokens": [
                    {"surface": "去茶馆", "reading": "qù cháguǎn", "lemma": "茶馆 (teahouse)", "pos": "Verb + Destination", "note": "4th + 2nd + 3rd tone sequence at the archway sign"},
                    {"surface": "喝", "reading": "hē", "lemma": "喝 (to drink)", "pos": "Verb (1st Tone)", "note": "Mouth radical 口 anchors beverage actions"},
                    {"surface": "热茶。", "reading": "rè chá", "lemma": "热茶 (hot tea)", "pos": "Adj + Noun", "note": "Grass radical 艹 crowns 茶 (tea)"},
                ],
            },
        },
    ]

    # 5. Process Steezy Skate Clean Cropped Galleries (3x3 = top 1470px of 2400px wide -> ZERO black corners!)
    steezy_imgs = {
        "nyc_plazas": save_clean_webp(
            hq_media / "steezy-nyc-places.jpg",
            MEDIA / "steezy" / "nyc_plazas.webp",
            max_w=1440,
            quality=85,
            crop_box=(0, 0, 2400, 1470),
        )["path"],
        "seoul_spots": save_clean_webp(
            hq_media / "steezy-seoul-places.jpg",
            MEDIA / "steezy" / "seoul_spots.webp",
            max_w=1440,
            quality=85,
            crop_box=(0, 0, 2400, 1470),
        )["path"],
        "street_pieces": save_clean_webp(
            hq_media / "steezy-nyc-pieces.jpg",
            MEDIA / "steezy" / "street_pieces.webp",
            max_w=1440,
            quality=85,
            crop_box=(0, 0, 2400, 1470),
        )["path"],
    }

    steezy_tricks = [
        # Flatground & Flips (11)
        {"name": "Ollie", "cat": "flat", "flip": 0, "shuv": 0, "peak_ms": 210, "note": "Tail snap + front-foot slide leveling apex"},
        {"name": "Nollie", "cat": "flat", "flip": 0, "shuv": 0, "peak_ms": 205, "note": "Inverted nose pop with counter-hip leveling"},
        {"name": "Kickflip", "cat": "flat", "flip": 360, "shuv": 0, "peak_ms": 265, "note": "Ankle flick off nose pocket · 1.0 axial roll"},
        {"name": "Heelflip", "cat": "flat", "flip": -360, "shuv": 0, "peak_ms": 270, "note": "Outward heel extension · counter-roll catch"},
        {"name": "Pop Shuvit", "cat": "flat", "flip": 0, "shuv": 180, "peak_ms": 240, "note": "Back-foot scoop · 180° yaw with zero flip"},
        {"name": "360 Flip (Treflip)", "cat": "flat", "flip": 360, "shuv": 360, "peak_ms": 310, "note": "Synchronized 360° scoop + kickflip snap"},
        {"name": "Varial Kickflip", "cat": "flat", "flip": 360, "shuv": 180, "peak_ms": 280, "note": "180° backside shuvit blended with kickflip"},
        {"name": "Varial Heelflip", "cat": "flat", "flip": -360, "shuv": -180, "peak_ms": 285, "note": "180° frontside shuvit + heelflip catch"},
        {"name": "Hardflip", "cat": "flat", "flip": 360, "shuv": -180, "peak_ms": 300, "note": "Vertical frontside flip through rider center"},
        {"name": "Inward Heelflip", "cat": "flat", "flip": -360, "shuv": 180, "peak_ms": 295, "note": "Backside shuvit + inward heelflip inversion"},
        {"name": "Laser Flip", "cat": "flat", "flip": -360, "shuv": -360, "peak_ms": 325, "note": "Frontside 360° scoop paired with heelflip"},
        # Grinds & Slides (9)
        {"name": "50-50 Grind", "cat": "grind", "flip": 0, "shuv": 0, "peak_ms": 180, "note": "Dual-truck lock along C¹ rail tangent"},
        {"name": "5-0 Grind", "cat": "grind", "flip": 0, "shuv": 0, "peak_ms": 195, "note": "Rear-truck balance with elevated nose pitch"},
        {"name": "Nosegrind", "cat": "grind", "flip": 0, "shuv": 0, "peak_ms": 195, "note": "Front-truck lock with forward COM shift"},
        {"name": "Crooked Grind", "cat": "grind", "flip": 0, "shuv": 18, "peak_ms": 205, "note": "Pinched front truck at 18° oblique rail yaw"},
        {"name": "Feeble Grind", "cat": "grind", "flip": 0, "shuv": -15, "peak_ms": 200, "note": "Rear truck locked, front dipped over rail"},
        {"name": "Smith Grind", "cat": "grind", "flip": 0, "shuv": 15, "peak_ms": 205, "note": "Dipped nose lock with low center of gravity"},
        {"name": "Boardslide", "cat": "grind", "flip": 0, "shuv": 90, "peak_ms": 190, "note": "90° deck-center slide across waxed steel"},
        {"name": "Tailslide", "cat": "grind", "flip": 0, "shuv": 90, "peak_ms": 210, "note": "Tail-pocket slide with hip counter-rotation"},
        {"name": "Bluntslide", "cat": "grind", "flip": 0, "shuv": 90, "peak_ms": 220, "note": "Full rail clearance into high-angle tail lock"},
        # Manuals & Stance / Grabs (5)
        {"name": "Manual", "cat": "manual", "flip": 0, "shuv": 0, "peak_ms": 160, "note": "Rear-wheel pitch equilibrium linking combos"},
        {"name": "Nose Manual", "cat": "manual", "flip": 0, "shuv": 0, "peak_ms": 165, "note": "Front-wheel technical balance glide"},
        {"name": "Frontside 180", "cat": "manual", "flip": 0, "shuv": -180, "peak_ms": 245, "note": "Full-body shoulder rotation into switch roll"},
        {"name": "Backside 180", "cat": "manual", "flip": 0, "shuv": 180, "peak_ms": 245, "note": "Blind-side 180° pivot with knee absorption"},
        {"name": "Indy Grab", "cat": "manual", "flip": 0, "shuv": 0, "peak_ms": 290, "note": "Back-hand toe-edge tuck at transition apex"},
    ]
    assert len(steezy_tricks) == 25

    rust_crates = [
        {
            "name": "spark-physics",
            "role": "KawaiiSpringChain · SoftWorld · BodyCapsule CCD · Fluid3D",
            "proof": "40 m/s thin-capsule CCD verified · 0 NaN · 0 overflow panics · 360-tick bit-exact determinism",
            "tick_ms": 0.196,
        },
        {
            "name": "spark-motion",
            "role": "SteezyAnimCore · 8-Spring Rig · Deck & Foot IK Contact",
            "proof": "Finite quaternion & spring sanitization across extreme dt and NaN adversarial fuzzing",
            "tick_ms": 0.084,
        },
        {
            "name": "spark-gate",
            "role": "Binary GLB 2.0 · VRM 0.0 & 1.0 Structural Integrity Validator",
            "proof": "Rejects non-unit quaternions, zero gravityDir, and duplicate spring joints pre-load",
            "tick_ms": 0.062,
        },
        {
            "name": "spark-genesis",
            "role": "Anime NPR SDF Face Shadow & GPU Uniform Pipeline",
            "proof": "Zero NaN shader uniforms · verified macOS Metal + headless suite · 0 clippy warnings",
            "tick_ms": 0.077,
        },
    ]

    # 6. Process Penthouse 3D AI HQ Media & Sanitized Wing/Boardroom Data
    penthouse_imgs = {
        "sanctuary": save_clean_webp(hq_media / "penthouse-sanctuary.jpg", MEDIA / "penthouse" / "sanctuary.webp", max_w=1440, quality=85)["path"],
        "onsen": save_clean_webp(hq_media / "penthouse-onsen.jpg", MEDIA / "penthouse" / "onsen.webp", max_w=1440, quality=85)["path"],
        "foundry_maison": save_clean_webp(hq_media / "foundry-maison.jpg", MEDIA / "penthouse" / "foundry_maison.webp", max_w=1440, quality=85)["path"],
        "sora_face": save_clean_webp(hq_media / "foundry-sora-face.png", MEDIA / "penthouse" / "sora_face.webp", max_w=960, quality=86)["path"],
    }

    wing_descriptions = {
        "atrium": "Central obsidian-and-brass command foyer uniting telemetry walls, Director 3-Cam Broadcast [C], and instant wing teleport [1–6].",
        "kotoba": "Living language world atelier coordinating Tokyo, Seoul, Rio, Ciyu, and Classical Latin Rōma builds & morphology gates.",
        "steezy": "Urban skate biomechanics studio showcasing 77 C¹ districts, 25-trick IK solvers, and zero-denormal C++17 Foley DSP.",
        "historical": "Vaulted museum gallery curating all 26 sealed historical civilizations and 10 buyer-verified multi-storefront launch megakits.",
        "foundry": "Native Rust Engine 1.0 (336/336 tests), UE 5.8 MetaHuman Chaos Cloth lab, and Craniofacial character rigging pipeline.",
        "penthouse": "Chairman's top-floor sanctuary overlooking the skyline with the Snowy Onsen Terrace and Executive All-Hands Boardroom [B].",
    }
    wings = []
    for w in hq_raw["wings"]:
        wings.append({
            "id": w["id"],
            "code": w["code"],
            "name": w["name"],
            "accent": w["accent"],
            "description": wing_descriptions.get(w["id"], ""),
        })

    # Sanitize executive boardroom directors (strictly verified studio facts, zero internal paths/hosts)
    directors = [
        {"role": "CEO", "name": "CEO Ren", "status": "CHAIRING", "brief": "All 6 architectural wings synced across 26 sealed worlds, 10 verified megakits, and 5 hero garments."},
        {"role": "CTO", "name": "Director · CTO", "status": "APPROVE", "brief": "Rust Engine 1.0 at 336/336 tests green (0 warnings), 0.20ms physics tick, and 203/203 Steezy tests."},
        {"role": "CFO", "name": "Director · CFO", "status": "APPROVE", "brief": "10/10 buyer-verified worlds + 5-piece MetaHuman collection staged across Fab, Unity, Superhive, BOOTH, Gumroad & itch.io."},
        {"role": "VP PRODUCT", "name": "Director · VP Product", "status": "APPROVE", "brief": "26 sealed historical worlds (86.73M tris verified) + 5 UE 5.8.4 Chaos Cloth hero pieces ready for release sign-off."},
        {"role": "VP GROWTH", "name": "Director · VP Growth", "status": "APPROVE", "brief": "Zero-secret offline-first WebGL flagship portal ready for static cloud deployment with 0 external CDNs."},
        {"role": "CQO", "name": "Director · CQO", "status": "APPROVE", "brief": "Kodawari L1–L3 gates green: 0.000mm garment clip (90/90), 0 meshopt violations, 0 console errors, 0 secret leaks."},
    ]

    make_og_image(og_sources)

    totals = packs_raw["totals"]
    payload = {
        "schema": "lovespark.studio.flagship/v2027",
        "studio": {
            "name": "LoveSpark Studio",
            "edition": "2027 Interactive Flagship",
            "tagline": "Worlds, Couture & Native Engines — Forged to Machine Proof.",
            "hero_kpis": [
                {"value": "26", "label": "Sealed Historical Worlds", "sub": "10 Buyer-Verified Launch Packs"},
                {"value": "86.73M", "label": "Verified Triangles", "sub": "3,273 GLBs · 643 .blend"},
                {"value": "90 / 90", "label": "0.000mm Cloth Clear", "sub": "60 .uassets · 25× 2K PBR"},
                {"value": "336 / 336", "label": "Rust Engine 1.0 Tests", "sub": "0 Warnings · 0.20ms Tick"},
                {"value": "50 / 50", "label": "Storefront Gate Checks", "sub": "Fab · Unity · Superhive · +2"},
            ],
            "hero_cards": [
                {
                    "id": "persia",
                    "era": "Era 3–4 · Antiquity",
                    "title": "Imperial Persia",
                    "stat": "7.06M Tris · 381 GLBs",
                    "target": "#worlds",
                    "accent": "#d8b673",
                    "camera": {"az": 0.45, "el": 0.34, "dist": 9.8},
                    "thumb": pack_cover_map["imperial_persia_v1"],
                },
                {
                    "id": "alandalus",
                    "era": "Era 5 · Golden Age",
                    "title": "Moorish Al-Andalus",
                    "stat": "29.33M Tris · 479 GLBs",
                    "target": "#worlds",
                    "accent": "#e8c27a",
                    "camera": {"az": 1.65, "el": 0.28, "dist": 9.2},
                    "thumb": pack_cover_map["moorish_al_andalus_v1"],
                },
                {
                    "id": "couture",
                    "era": "UE 5.8.4 · Chaos Cloth",
                    "title": "Maison Couture 01",
                    "stat": "90/90 · 0.000mm Clip",
                    "target": "#couture",
                    "accent": "#d89aa8",
                    "camera": {"az": 2.85, "el": 0.42, "dist": 8.9},
                    "thumb": contact_info["path"],
                },
                {
                    "id": "kotoba",
                    "era": "5 Living Cities",
                    "title": "Kotoba Worlds",
                    "stat": "5 Cities · 30 Latin Lessons",
                    "target": "#kotoba",
                    "accent": "#e8a87c",
                    "camera": {"az": 4.05, "el": 0.30, "dist": 9.6},
                    "thumb": kotoba_imgs["tokyo"],
                },
                {
                    "id": "engine",
                    "era": "Rust 1.0 · Penthouse",
                    "title": "Steezy & Engine 1.0",
                    "stat": "77 Districts · 0.20ms Tick",
                    "target": "#engine",
                    "accent": "#6ec5d8",
                    "camera": {"az": 5.25, "el": 0.38, "dist": 9.4},
                    "thumb": penthouse_imgs["onsen"],
                },
            ],
        },
        "historical": {
            "sealed_count": 26,
            "verified_packs_count": totals["verified_packs"],
            "storefront_checks": totals["verified_storefront_channels"],
            "total_glbs": totals["total_glbs"],
            "total_blends": totals["total_blends"],
            "total_triangles": totals["total_triangles"],
            "total_vertices": totals["total_vertices"],
            "total_materials": totals["total_materials"],
            "total_textures": totals["total_embedded_textures"],
            "meshopt_violations": totals["meshopt_violations"],
            "corrupt_glbs": totals["corrupt_glbs"],
            "packs": verified_packs,
            "bundles": world_bundles,
            "sealed_index": sealed_worlds,
        },
        "couture": {
            "collection_id": coll["collection_id"],
            "title": coll["title"],
            "garment_count": coll["garment_count"],
            "total_cases_audited": coll["total_cases_audited"],
            "max_penetration_mm": coll["max_penetration_mm_overall"],
            "min_clearance_mm": coll["min_clearance_mm_overall"],
            "total_uassets": coll["total_ue5_uassets"],
            "total_pbr_maps": coll["total_pbr_maps_2048"],
            "total_lod0_triangles": coll["total_lod0_triangles"],
            "bundle_usd": int(round(coll["bundle"]["launch_usd"])),
            "bundle_jpy": int(coll["bundle"]["launch_jpy"]),
            "standalone_usd": int(round(coll["standalone_fab_usd"])),
            "savings_pct": coll["bundle"]["savings_pct"],
            "contact_sheet": contact_info["path"],
            "garments": garments,
        },
        "kotoba": {
            "worlds": kotoba_worlds,
        },
        "engine": {
            "districts": 77,
            "rail_segments": 80354,
            "street_spots": 734,
            "c1_seams": 2703,
            "trick_count": 25,
            "steezy_tests_passed": 203,
            "rust_tests_passed": 336,
            "rust_clippy_warnings": 0,
            "physics_tick_p50_ms": 0.196,
            "physics_tick_p99_ms": 0.345,
            "frame_p50_ms": 0.419,
            "frame_p99_ms": 0.728,
            "foley_dsp": "C++17 · 0 NaN · 0 Inf · 0 Denormals · ±0.001 dB LUFS",
            "galleries": [
                {"id": "nyc_plazas", "label": "NYC Plazas & Pools", "image": steezy_imgs["nyc_plazas"], "caption": "Nine verified urban plazas, bowls, and landmark skate corridors."},
                {"id": "seoul_spots", "label": "Seoul Street Spots", "image": steezy_imgs["seoul_spots"], "caption": "Box Yard, Moon Rail Station, and dense street-line districts."},
                {"id": "street_pieces", "label": "Architecture Modules", "image": steezy_imgs["street_pieces"], "caption": "Modular waxed rails, stair sets, banks, and plaza quarters."},
            ],
            "tricks": steezy_tricks,
            "crates": rust_crates,
        },
        "penthouse": {
            "title": "LoveSpark Tower · Penthouse 3D AI HQ",
            "quorum": "6 / 6 QUORUM",
            "controls": [
                {"key": "1–6", "label": "Wing Fast-Travel"},
                {"key": "C", "label": "Director 3-Cam Broadcast"},
                {"key": "B", "label": "Executive Boardroom"},
                {"key": "L", "label": "Lighting Presets"},
            ],
            "galleries": [
                {"id": "sanctuary", "label": "Sanctuary", "image": penthouse_imgs["sanctuary"], "caption": "Top-floor architectural suite overlooking the studio skyline."},
                {"id": "onsen", "label": "Onsen Terrace", "image": penthouse_imgs["onsen"], "caption": "Rooftop stone onsen terrace in nocturnal cedar & snow lighting."},
                {"id": "foundry_maison", "label": "Maison Atelier", "image": penthouse_imgs["foundry_maison"], "caption": "Procedural luxury garment look-dev inside the Foundry wing."},
                {"id": "sora_face", "label": "Craniofacial Rig", "image": penthouse_imgs["sora_face"], "caption": "Sora multi-view character rig & specular eye-shader research."},
            ],
            "wings": wings,
            "directors": directors,
        },
    }

    out_json = DATA_DIR / "flagship.json"
    out_json.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    total_bytes = sum(p.stat().st_size for p in STUDIO.rglob("*") if p.is_file())
    media_bytes = sum(p.stat().st_size for p in MEDIA.rglob("*") if p.is_file())
    media_count = sum(1 for p in MEDIA.rglob("*.webp"))
    print(f"Built studio/data/flagship.json ({out_json.stat().st_size:,} bytes)")
    print(f"Generated {media_count} optimized WebP showcase images ({media_bytes / (1024*1024):.2f} MB)")
    print(f"Total studio/ bundle size so far: {total_bytes / (1024*1024):.2f} MB")


if __name__ == "__main__":
    build()
