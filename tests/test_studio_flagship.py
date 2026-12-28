#!/usr/bin/env python3
"""Automated L1-L3 QA, Zero-Leak Security Scan, Playwright WebGL E2E, and
ui-layout-audit verification suite for the LoveSpark Studio 2027 Flagship Portal.

Usage:
    python3.13 -m unittest tests/test_studio_flagship.py -v
    python3.13 tests/test_studio_flagship.py --shots /path/to/shots
"""
from __future__ import annotations

import argparse
import functools
import http.server
import importlib.util
import json
import re
import sys
import threading
import unittest
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
STUDIO = ROOT / "studio"
LAYOUT_AUDIT_PATH = Path.home() / ".agents" / "skills" / "ui-layout-audit" / "layout_audit.py"

TEXT_EXTS = {".html", ".css", ".js", ".mjs", ".json", ".svg", ".txt", ".md"}
IMAGE_EXTS = {".webp", ".jpg", ".jpeg", ".png"}

FORBIDDEN_PATTERNS = [
    ("email", re.compile(r"(?i)\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b")),
    ("mailto", re.compile(r"(?i)mailto:")),
    ("local-mac-path", re.compile(r"/Users/[A-Za-z0-9._-]+")),
    ("local-linux-path", re.compile(r"/home/[A-Za-z0-9._-]+")),
    ("local-win-path", re.compile(r"[A-Za-z]:\\[A-Za-z0-9._\\-]+")),
    ("file-uri", re.compile(r"(?i)file://")),
    ("private-ip-192", re.compile(r"\b192\.168\.\d{1,3}\.\d{1,3}\b")),
    ("private-ip-10", re.compile(r"\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b")),
    ("private-ip-172", re.compile(r"\b172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b")),
    ("tailscale-ip", re.compile(r"\b100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b")),
    ("loopback-ip", re.compile(r"\b127\.0\.0\.1\b")),
    ("internal-host", re.compile(r"(?i)\b(rig-omarchy|ashley-pc|ashley-mini|zarathustra|darkfire|ts\.net|tailscale)\b")),
    ("gdrive-uri", re.compile(r"(?i)gdrive:")),
    ("api-secret", re.compile(r"\b(AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}|-----BEGIN [A-Z ]+KEY-----)\b")),
    ("external-cdn", re.compile(r"(?i)(unpkg\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)")),
]


def load_audit_js() -> str:
    spec = importlib.util.spec_from_file_location("layout_audit_mod", LAYOUT_AUDIT_PATH)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod.AUDIT_JS


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def start_static_server(directory: Path):
    http.server.ThreadingHTTPServer.request_queue_size = 256
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(directory)))
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}"


class TestStudioFlagshipStatic(unittest.TestCase):
    def test_zero_secrets_paths_ips_emails_zips_cdns(self):
        """Scan EVERY file in studio/ for secrets, local paths, IPs, emails, hostnames, ZIPs, and external CDNs."""
        zips = list(STUDIO.rglob("*.zip"))
        self.assertEqual(zips, [], f"Forbidden ZIP files found in studio/: {zips}")

        violations = []
        scanned = 0
        for p in sorted(STUDIO.rglob("*")):
            if not p.is_file():
                continue
            rel = p.relative_to(STUDIO).as_posix()
            if p.suffix.lower() in TEXT_EXTS:
                scanned += 1
                text = p.read_text(encoding="utf-8", errors="ignore")
                for label, rx in FORBIDDEN_PATTERNS:
                    for m in rx.finditer(text):
                        # Three.js minified source has no emails/secrets; flag any match anywhere
                        violations.append(f"{rel} [{label}]: {m.group(0)!r}")
            elif p.suffix.lower() in IMAGE_EXTS:
                scanned += 1
                with Image.open(p) as im:
                    exif = im.getexif()
                    self.assertEqual(len(exif), 0, f"EXIF metadata survived in {rel}")
                    for k, v in (im.info or {}).items():
                        if isinstance(v, (str, bytes)):
                            s = v.decode("utf-8", "ignore") if isinstance(v, bytes) else v
                            for label, rx in FORBIDDEN_PATTERNS:
                                if rx.search(s):
                                    violations.append(f"{rel} image-info[{k}] [{label}]")

        self.assertGreater(scanned, 80, "Expected to scan all studio text and media files")
        self.assertEqual(violations, [], "Security/leak violations:\n" + "\n".join(violations))

    def test_verified_flagship_data_grounding(self):
        """Assert flagship.json matches real verified metrics and every media file exists."""
        data = json.loads((STUDIO / "data" / "flagship.json").read_text(encoding="utf-8"))

        # Historical Worlds grounding
        h = data["historical"]
        self.assertEqual(h["sealed_count"], 26)
        self.assertEqual(len(h["sealed_index"]), 26)
        self.assertEqual(h["verified_packs_count"], 10)
        self.assertEqual(len(h["packs"]), 10)
        self.assertEqual(h["storefront_checks"], 50)
        self.assertEqual(h["total_glbs"], 3273)
        self.assertEqual(h["total_blends"], 643)
        self.assertEqual(h["total_triangles"], 86730435)
        self.assertEqual(h["corrupt_glbs"], 0)
        self.assertEqual(h["meshopt_violations"], 0)
        self.assertEqual(sum(p["metrics"]["glbs"] for p in h["packs"]), 3273)
        self.assertEqual(sum(p["metrics"]["blends"] for p in h["packs"]), 643)
        self.assertEqual(sum(p["metrics"]["triangles"] for p in h["packs"]), 86730435)

        # Maison LoveSpark Couture grounding
        c = data["couture"]
        self.assertEqual(c["garment_count"], 5)
        self.assertEqual(len(c["garments"]), 5)
        self.assertEqual(c["total_cases_audited"], 90)
        self.assertEqual(c["max_penetration_mm"], 0.0)
        self.assertEqual(c["total_uassets"], 60)
        self.assertEqual(c["total_pbr_maps"], 25)
        self.assertEqual(sum(g["clip"]["cases"] for g in c["garments"]), 90)
        self.assertEqual(sum(g["ue5"]["uassets"] for g in c["garments"]), 60)

        # Kotoba Worlds grounding
        k_ids = [w["id"] for w in data["kotoba"]["worlds"]]
        self.assertEqual(set(k_ids), {"roma", "tokyo", "seoul", "rio", "ciyu"})
        roma = next(w for w in data["kotoba"]["worlds"] if w["id"] == "roma")
        self.assertEqual(len(roma["districts"]), 6)

        # Steezy & Rust Engine grounding
        e = data["engine"]
        self.assertEqual(e["districts"], 77)
        self.assertEqual(e["trick_count"], 25)
        self.assertEqual(len(e["tricks"]), 25)
        self.assertEqual(e["rust_tests_passed"], 336)
        self.assertEqual(e["rust_clippy_warnings"], 0)
        self.assertLessEqual(e["physics_tick_p50_ms"], 0.25)

        # Penthouse HQ grounding
        ph = data["penthouse"]
        self.assertEqual(len(ph["wings"]), 6)
        self.assertEqual(len(ph["directors"]), 6)

        # Every referenced image file exists on disk inside studio/
        def walk_media(obj):
            if isinstance(obj, dict):
                for v in obj.values():
                    yield from walk_media(v)
            elif isinstance(obj, list):
                for v in obj:
                    yield from walk_media(v)
            elif isinstance(obj, str) and obj.startswith("./media/"):
                yield obj

        media_refs = sorted(set(walk_media(data)))
        self.assertGreaterEqual(len(media_refs), 60)
        for ref in media_refs:
            f = (STUDIO / ref[2:]).resolve()
            self.assertTrue(f.exists() and f.stat().st_size > 500, f"Missing or empty media asset: {ref}")

        # Local vendored Three.js and fonts exist
        self.assertTrue((STUDIO / "vendor" / "three.module.min.js").exists())
        self.assertTrue((STUDIO / "fonts" / "cinzel-latin.woff2").exists())
        self.assertTrue((STUDIO / "fonts" / "dm-mono-400-latin.woff2").exists())

    def test_contact_sheet_internal_vault_footer_sanitized(self):
        """Regression guard: Collection 01 contact sheet must have the internal Publish Firewall /
        gdrive vault bullet cropped out, leaving a clean uniform obsidian bottom margin."""
        sheet = STUDIO / "media" / "couture" / "collection_01_contact.webp"
        self.assertTrue(sheet.exists())
        with Image.open(sheet) as im:
            rgb = im.convert("RGB")
            w, h = rgb.size
            self.assertEqual((w, h), (2048, 1206), f"Expected sanitized contact sheet 2048x1206, got {w}x{h}")
            # Verify the bottom 16px margin strip has zero baked footer text (uniform obsidian)
            bg = rgb.getpixel((20, h - 2))
            max_delta = 0
            for y in range(h - 16, h):
                for x in range(0, w, 4):
                    px = rgb.getpixel((x, y))
                    d = max(abs(px[0] - bg[0]), abs(px[1] - bg[1]), abs(px[2] - bg[2]))
                    if d > max_delta:
                        max_delta = d
            self.assertLessEqual(
                max_delta,
                12,
                f"Unexpected non-background pixels (delta={max_delta}) in sanitized bottom margin of {sheet.name}",
            )


class TestStudioFlagshipBrowser(unittest.TestCase):
    SHOTS_DIR: Path | None = None

    @classmethod
    def setUpClass(cls):
        cls.audit_js = load_audit_js()
        cls.srv_standalone, cls.url_standalone = start_static_server(STUDIO)
        cls.srv_repo, cls.url_repo = start_static_server(ROOT)

    @classmethod
    def tearDownClass(cls):
        cls.srv_standalone.shutdown()
        cls.srv_standalone.server_close()
        cls.srv_repo.shutdown()
        cls.srv_repo.server_close()

    def _run_page_health(self, page, url: str, width: int, height: int = 900):
        console_errs = []
        page_errs = []
        failed_reqs = []
        external_reqs = []

        host_prefix = re.match(r"https?://[^/]+", url).group(0)
        page.on("console", lambda m: console_errs.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errs.append(str(e)))
        page.on("requestfailed", lambda r: failed_reqs.append(f"{r.url} ({r.failure})"))
        page.on("response", lambda r: failed_reqs.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
        page.on("request", lambda r: external_reqs.append(r.url) if not r.url.startswith(host_prefix) and not r.url.startswith("data:") else None)

        page.set_viewport_size({"width": width, "height": height})
        page.goto(url, wait_until="networkidle")
        page.wait_for_function("() => window.__LOVESPARK_STUDIO_READY__ === true", timeout=15000)

        # Scroll down with instant jumps so every visible image finishes decoding
        page.evaluate(
            """async () => {
              const step = Math.max(400, window.innerHeight * 0.8);
              for (let y = 0; y <= document.body.scrollHeight; y += step) {
                window.scrollTo({ top: y, behavior: 'instant' });
                await new Promise(r => setTimeout(r, 40));
              }
              window.scrollTo({ top: 0, behavior: 'instant' });
              const visibleImgs = [...document.querySelectorAll('img')].filter(img => {
                const st = getComputedStyle(img);
                return st.display !== 'none' && !img.closest('[hidden]') && !img.closest('dialog:not([open])') && !img.closest('details:not([open])');
              });
              await Promise.all(visibleImgs.map(img => img.complete ? Promise.resolve() : new Promise(res => {
                img.addEventListener('load', res, { once: true });
                img.addEventListener('error', res, { once: true });
                setTimeout(res, 4000);
              })));
              await new Promise(r => setTimeout(r, 250));
            }"""
        )

        # Verify zero broken visible images
        broken = page.evaluate(
            """() => [...document.querySelectorAll('img')]
              .filter(img => {
                const st = getComputedStyle(img);
                return st.display !== 'none' && !img.closest('[hidden]') && !img.closest('dialog:not([open])') && !img.closest('details:not([open])');
              })
              .filter(img => !img.complete || img.naturalWidth === 0)
              .map(img => img.getAttribute('src'))"""
        )

        overflow = page.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
        hero_state = page.evaluate("() => window.__LOVESPARK_HERO_STAGE__ ? { mode: window.__LOVESPARK_HERO_STAGE__.mode, frames: window.__LOVESPARK_HERO_STAGE__.frames } : null")

        return {
            "console_errs": console_errs,
            "page_errs": page_errs,
            "failed_reqs": failed_reqs,
            "external_reqs": external_reqs,
            "broken": broken,
            "overflow": overflow,
            "hero_state": hero_state,
        }

    def test_standalone_and_github_pages_routes_interactive_and_layout_audit(self):
        """Test both standalone studio/ root AND GitHub Pages /studio/ + /studio/ja/, full interactivity,
        and strict ui-layout-audit across [1440, 1280, 768, 375]."""
        widths = [1440, 1280, 768, 375]
        selectors = ["#hero", "#worlds", "#couture", "#kotoba", "#engine", "#penthouse", ".site-footer"]

        with sync_playwright() as p:
            try:
                browser = p.chromium.launch(channel="chrome", headless=True, args=["--enable-webgl", "--ignore-gpu-blocklist"])
            except Exception:
                browser = p.chromium.launch(headless=True, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])

            # 1. Verify standalone studio/ root across ALL 4 widths + ui-layout-audit
            total_boxes = 0
            all_layout_fails = []

            for w in widths:
                page = browser.new_page(viewport={"width": w, "height": 900})
                health = self._run_page_health(page, f"{self.url_standalone}/", w)

                self.assertEqual(health["console_errs"], [], f"Console errors at {w}px: {health['console_errs']}")
                self.assertEqual(health["page_errs"], [], f"Page errors at {w}px: {health['page_errs']}")
                self.assertEqual(health["failed_reqs"], [], f"Failed requests at {w}px: {health['failed_reqs']}")
                self.assertEqual(health["external_reqs"], [], f"External CDN/network leaks at {w}px: {health['external_reqs']}")
                self.assertEqual(health["broken"], [], f"Broken images at {w}px: {health['broken']}")
                self.assertLessEqual(health["overflow"], 0, f"Horizontal overflow {health['overflow']}px at {w}px")
                self.assertIsNotNone(health["hero_state"])
                self.assertEqual(health["hero_state"]["mode"], "webgl", f"WebGL hero failed to activate at {w}px")
                self.assertGreaterEqual(health["hero_state"]["frames"], 2, f"WebGL hero did not render frames at {w}px")

                for sel in selectors:
                    res = page.evaluate(
                        self.audit_js,
                        {"selector": sel, "minW": 160, "minH": 120, "minShare": 0.22, "cell": 4},
                    )
                    self.assertNotIn("error", res, f"Audit selector error for {sel} at {w}px")
                    for row in res["results"]:
                        if "skipped" in row:
                            self.fail(f"Unexpected data-layout-ok skip at {w}px on {row['el']}: {row['skipped']}")
                        total_boxes += 1
                        for f in row["fails"]:
                            all_layout_fails.append(f"{w}px {sel} -> {row['el']} ({row['w']}x{row['h']}) [{f['rule']}]: {f['msg']}")

                # Capture full-viewport & pillar shots when requested
                if self.SHOTS_DIR:
                    self.SHOTS_DIR.mkdir(parents=True, exist_ok=True)
                    page.evaluate("window.scrollTo(0, 0)")
                    page.wait_for_timeout(250)
                    page.screenshot(path=str(self.SHOTS_DIR / f"studio-hero-{w}.png"))
                    if w in (1440, 375):
                        for sec_id in ("worlds", "couture", "kotoba", "engine", "penthouse"):
                            page.locator(f"#{sec_id}").scroll_into_view_if_needed()
                            page.wait_for_timeout(180)
                            page.screenshot(path=str(self.SHOTS_DIR / f"studio-{sec_id}-{w}.png"))

                page.close()

            self.assertEqual(
                all_layout_fails,
                [],
                f"ui-layout-audit reported {len(all_layout_fails)} defect(s) across {total_boxes} box checks:\n"
                + "\n".join(all_layout_fails),
            )
            print(f"\n[LAYOUT-AUDIT OK] 0 problems in {total_boxes} box measurements across {widths}")

            # 2. Interactive E2E verification + Modal screenshots at 1440px
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            health = self._run_page_health(page, f"{self.url_standalone}/", 1440)
            self.assertEqual(health["console_errs"], [])

            # 2a. Hero World-Era card switches camera focus
            page.locator('#hero-cards button[data-card-id="couture"]').click()
            page.wait_for_timeout(180)
            self.assertEqual(page.locator("#stage-focus-title").text_content(), "Maison Couture 01")

            # 2b. Historical Worlds filtering, search & Machine Proof Lightbox
            self.assertEqual(page.locator("#packs-grid .pack-card").count(), 10)
            page.locator("#world-filters button", has_text="Antiquity").click()
            self.assertEqual(page.locator("#packs-grid .pack-card").count(), 5)
            page.locator("#world-filters button", has_text="All 10").click()
            page.locator("#world-search").fill("Al-Andalus")
            self.assertEqual(page.locator("#packs-grid .pack-card").count(), 1)
            page.locator("#world-search").fill("")
            self.assertEqual(page.locator("#packs-grid .pack-card").count(), 10)

            # Open Machine Proof Lightbox on Imperial Persia
            page.locator('.pack-card[data-pack-id="imperial_persia_v1"] button', has_text="Machine Proof").click()
            page.wait_for_timeout(250)
            self.assertTrue(page.locator("#lightbox").evaluate("d => d.open"))
            lb_ok = page.locator("#lb-img").evaluate("img => img.complete && img.naturalWidth > 600")
            self.assertTrue(lb_ok, "Machine Proof Lightbox image failed to load")
            if self.SHOTS_DIR:
                page.screenshot(path=str(self.SHOTS_DIR / "studio-modal-proof-1440.png"))
            # Run ui-layout-audit on the open Machine Proof Lightbox modal
            lb_audit = page.evaluate(
                self.audit_js,
                {"selector": "#lightbox", "minW": 160, "minH": 120, "minShare": 0.22, "cell": 4},
            )
            lb_fails = [f"{r['el']} [{f['rule']}]: {f['msg']}" for r in lb_audit["results"] for f in r.get("fails", [])]
            self.assertEqual(lb_fails, [], f"Lightbox modal layout audit defects: {lb_fails}")
            # Switch to 4-Panel tab inside Lightbox
            page.locator("#lb-tabs button", has_text="4-Panel").click()
            page.wait_for_timeout(200)
            if self.SHOTS_DIR:
                page.screenshot(path=str(self.SHOTS_DIR / "studio-modal-4panel-1440.png"))
            page.keyboard.press("Escape")
            page.wait_for_timeout(120)
            self.assertFalse(page.locator("#lightbox").evaluate("d => d.open"))

            # 2c. Expand 26 Sealed Worlds Index
            page.locator(".sealed-drawer-summary").click()
            page.wait_for_timeout(180)
            self.assertEqual(page.locator("#sealed-grid .sealed-chip").count(), 26)

            # 2d. Maison Couture lookbook: SKU switch + Compare Mode + Zoom
            page.locator("#couture").scroll_into_view_if_needed()
            page.locator('#couture-sku-tabs button[data-sku="ML3-HAU-09"]').click()
            page.wait_for_timeout(180)
            self.assertIn("Bordeaux Silk Velvet", page.locator("#atelier-spec").text_content())
            page.locator("#couture-compare-btn").click()
            page.wait_for_timeout(200)
            self.assertFalse(page.locator("#couture-compare").is_hidden())
            if self.SHOTS_DIR:
                page.locator(".lookbook-split").scroll_into_view_if_needed()
                page.wait_for_timeout(150)
                page.screenshot(path=str(self.SHOTS_DIR / "studio-couture-compare-1440.png"))
            page.locator("#couture-compare-btn").click()
            page.locator("#couture-viewport").click()
            self.assertTrue(page.locator("#couture-viewport").evaluate("e => e.classList.contains('is-zoomed')"))

            # 2e. Kotoba Living Language Worlds city switch + word morphology inspector
            page.locator('#kotoba-city-tabs button[data-city-id="tokyo"]').click()
            page.wait_for_timeout(150)
            self.assertIn("Kotoba Tokyo", page.locator("#kotoba-info-title").text_content())
            page.locator("#morph-tokens button").first.click()
            self.assertIn("yoru no", page.locator("#morph-parse").text_content())

            # 2f. Steezy 25-trick filter + trick detail
            page.locator("#trick-filters button", has_text="Grinds").click()
            self.assertEqual(page.locator("#trick-chips button").count(), 9)
            page.locator("#trick-chips button", has_text="Crooked Grind").click()
            self.assertEqual(page.locator("#trick-detail-name").text_content(), "Crooked Grind")

            # 2g. Penthouse wing & gallery switching
            page.locator("#penthouse-gallery-tabs button", has_text="Onsen").click()
            page.wait_for_timeout(150)
            self.assertIn("onsen", page.locator("#penthouse-img").get_attribute("src"))
            page.close()

            # 3. Verify GitHub Pages subpath serving (/studio/ and /studio/ja/)
            for route in ("/studio/", "/studio/ja/"):
                pg = browser.new_page(viewport={"width": 1280, "height": 900})
                h = self._run_page_health(pg, f"{self.url_repo}{route}", 1280)
                self.assertEqual(h["console_errs"], [], f"{route} console errors: {h['console_errs']}")
                self.assertEqual(h["page_errs"], [], f"{route} page errors: {h['page_errs']}")
                self.assertEqual(h["failed_reqs"], [], f"{route} failed requests: {h['failed_reqs']}")
                self.assertEqual(h["external_reqs"], [], f"{route} external requests: {h['external_reqs']}")
                self.assertEqual(h["broken"], [], f"{route} broken images: {h['broken']}")
                self.assertLessEqual(h["overflow"], 0, f"{route} horizontal overflow")
                if self.SHOTS_DIR and route == "/studio/ja/":
                    pg.screenshot(path=str(self.SHOTS_DIR / "studio-ja-hero-1280.png"))
                    pg.set_viewport_size({"width": 375, "height": 900})
                    pg.wait_for_timeout(180)
                    pg.screenshot(path=str(self.SHOTS_DIR / "studio-ja-hero-375.png"))
                pg.close()

            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--shots", help="Directory to save verification screenshots")
    args, remaining = parser.parse_known_args()
    if args.shots:
        TestStudioFlagshipBrowser.SHOTS_DIR = Path(args.shots)
    unittest.main(argv=[sys.argv[0]] + remaining, verbosity=2)
