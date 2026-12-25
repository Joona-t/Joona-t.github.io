# Bugs & Iterations

## 2026-12-19: ITER: Managing Oneself moved to Currently reading on the public shelf
Joona: "update https://lovespark.love/reads/ i am currently reading managing oneself". Backed up `~/Library/Application Support/LoveSpark/Reads` to `~/Backups/sparky-reads-20261219-232553`, marked *Managing Oneself* (Peter F. Drucker) as `reading` via the Sparky Reads CLI (`READS_DATA_DIR="$HOME/Library/Application Support/LoveSpark/Reads" READS_AGENT_ID=antigravity reads status "Managing Oneself" reading`, event `180`, started `2026-12-19`), and republished `reads/shelf.json` + inline `#shelf-data` in `reads/index.html` with `scripts/publish_reads_shelf.py` (22 reading, 12 up next, 24 finished; 54 local WebP covers, 578.1 KB).
- **Checks:** `publish_reads_shelf.py --check` OK; `check_reads_covers.py` OK (54 local WebP covers, inline shelf synced); `check_sw_freshness.py --chrome` OK; `check_reads_book.py --chrome` (`518` book views across 7 themes × 5 widths, `0` problems); visually verified Seoul Y2K, Basalt, Cream, and 390 px mobile spreads.
- **RSI:** Pyramid L4 -> process isolation: another active agent switched branches in the shared `lovespark-live` checkout mid-run (caught immediately by the first screenshot pass), so work moved to a dedicated `git worktree` (`lovespark-reads-update`) before publishing and verifying.
## 2026-12-19: PERF: Homepage SOTA efficiency — lazy Fabric Lab silk (-46% cold bytes), off-screen animation pause & timer-paced canvases (-24% to -60% CPU)
Joona asked whether `https://lovespark.love/` was resource-heavy or lightweight and directed applying the SOTA optimizations uncovered by the live profile.
- **Root causes (measured on live `https://lovespark.love/`, Chrome Metal on Apple M1 Pro, 1440×900 2×):**
  1. `assets/silk/edition.js` observed outer `#silk` with `threshold: 0.025`, so at `y=0` (`1440×900` under `zoom: 0.75`) a 72 px heading peek eagerly downloaded `folds.bin?v=2` (`526 KB`) + `02.webp` (`489 KB`) and ran a 60 fps WebGL cloth mesh (`+1.01 MB` wire, `+5.5%` CPU) before the scarf itself entered view.
  2. `heroActivity` in `script.js` observed the 1,591 px `<header class="hero">` (which wraps `#silk` and `.hiatus-note`), keeping the hero WebM videos, Dyson swarm, and 40 destiny specks burning `~20%` CPU even while scrolled down into `#silk`.
  3. 26+ off-screen infinite CSS animations (`.section-deco` `sparkleSpin`, `.mission-sparkles`, `.gallery-mascot` `gallerySparkyBob`, `.heart-mark` `heartBeatGentle`, `.heart-orb::after` `ankhPool`, `.tagline` `holoFoil`) ran continuously at 60 fps out of view and in hidden tabs; `.mission-sparkles span` also triple-nested `sparkleSpin` onto `glyph-swap` / `glyph-orig` children.
  4. `assets/glyph-field.js` (12 fps) and `initDysonSwarm()` (24 fps) busy-looped `requestAnimationFrame` at 60–120 Hz just to skip frames; `glyph-field.js` also recomputed row-invariant Y lattice noise 215× per row; `edition.js` ran 60 fps WebGL for a 24 fps pose table when idle.
- **Fixes (L1 at the source):**
  - `assets/silk/edition.js`: observes `.silk-display` at `threshold: 0.35` (loads right as the scarf itself enters view; crisp `02-still.webp` holds the slot until then), paces idle playback to native 24 fps via `setTimeout` → `rAF`, and switches immediately to full 60/120 fps `rAF` while dragging/gusting (`stage.busy()`).
  - `script.js` + `styles.css`: scoped `heroActivity` to `.hero .heart-orb, .hero .hero-mark, .hero .hero-cta-group`; added shared `initAmbientMotionGate()` (`IntersectionObserver` with `80px` margin + `visibilitychange` `html.is-tab-hidden`) toggling `.is-anim-paused`; fixed `.mission-sparkles > span` direct-child selector; replaced Dyson swarm's 60 Hz rAF busy-loop with 24 fps `setTimeout` → `rAF`.
  - `assets/glyph-field.js`: replaced 60 Hz rAF busy-loop with 12 fps `setTimeout` → `rAF` (immediate `rAF` wake on active scroll for smooth parallax), hoisted row-invariant Y-lattice noise and precomputed `colX1`/`colX2` per resize, deleted unused `hash`/`vnoise`/`field` helpers.
  - Rebuilt `styles.min.css`, `script.min.js`, `assets/glyph-field.min.js`, and inline `index.html` CSS via `scripts/build_min.py`; bumped asset tags and `sw.js` cache to `2026-12-19-sota1`.
- **Interleaved A/B benchmark (5 alternating runs per side, 1440×900 2× Chrome Metal, 0 errors):**
  - **Above-the-fold transfer (`y=0`, raw localhost):** `3,126.6 KB` → `1,690.9 KB` (**-45.9%**, `-1.01 MB` wire).
  - **Hero idle CPU (`y=0`):** `42.9%` (`40.2–44.2%`) → `32.7%` (`31.4–35.4%`, **-24%**).
  - **At `#silk` CPU (hero off-screen, scarf live):** `39.1%` (`36.9–42.6%`) → `15.7%` (`14.4–16.9%`, **-60%**).
  - **At bottom CPU:** `19.4%` (`17.3–20.2%`) → `12.8%` (`11.4–14.2%`, Renderer `10.1%` → `4.0%`, **-60% Renderer**; drops to `5.2%` when no visible header sparkle is in view).
- **Checks (L3 gate + full suite):**
  - New L3 gate `scripts/check_home_efficiency.py` (wired into `scripts/verify_site.py`): failed on unmodified `main` (`3` problems: eager silk download + 26/25 off-screen running CSS anims), passes on HEAD.
  - Visual screenshots inspected across Seoul Y2K hero, `#silk` live scarf, and Basalt `glyphField`.
- **RSI:** Pyramid L1+L3 (source-level visibility gates & timer-paced rAF + automated efficiency regression gate; `class_tag: offscreen-animation-and-eager-media`, `rule_kind: domain-invariant`).

## 2026-12-19: PERF: /reads/ book covers load in ~242 ms cold / ~75 ms warm (down from ~3.8–6.5 s)
Joona reported that `https://lovespark.love/reads/#want` took too long to load the book covers and wanted them instant.
- **Root cause:** `scripts/publish_reads_shelf.py` exported raw external URLs (`covers.openlibrary.org` / `books.google.com`) into `reads/shelf.json`. Every cold visit hit a double-302 redirect chain (`covers.openlibrary.org` -> `archive.org/download/*.zip/*` -> `ia*.us.archive.org/view_archive.php?...`, taking `923–5,047 ms` per cover across 1.71 MB of unoptimized JPEGs), while `reads/index.html` delayed `shelf.js` behind `../script.min.js` (45 KB) and `../assets/glyph-field.min.js`, `shelf.js` then made an extra `fetch('shelf.json', { cache: 'no-cache' })` RTT and queued invisible previous pages (`v[0]-2`, `v[0]-1`) *before* the visible spread, `reads/index.html` eagerly loaded the 360 KB animated `reads-scroll-mask.webp` on hidden page 1, and `sw.js` skipped cross-origin images. Live baseline on `https://lovespark.love/reads/#want` (3 cold Chrome runs, 1440×900 2×): median `4,613 ms` (range `4,168–6,507 ms`) to paint the 10 visible covers, plus `5,862 ms` more on clicking `All`.
- **Fix (L1 at the source):**
  - `scripts/publish_reads_shelf.py` now fetches allowed external cover URLs once at publish time, validates each image (`>= 50×50`), Lanczos cover-fits to a `200×300` Retina box (no upscaling, capped at `320 px`), writes content/URL-hashed `reads/covers/<sha256_12>.webp` (`quality=82, method=6`; all 54 covers = `578.1 KB` total, avg `10.7 KB`), prunes orphan covers, writes local `covers/<hash12>.webp` paths into `reads/shelf.json`, and syncs compact inline `#shelf-data` JSON into `reads/index.html` (`<!-- SHELF-DATA:START -->`..`<!-- SHELF-DATA:END -->`, `9.6 KB` gz total).
  - `reads/index.html` preloads `shelf.js?v=2026-12-19-covers1`, runs a tiny `<head>` hash-aware cover preloader that injects `<link rel="preload" as="image" fetchpriority="high">` for the exact initial visible spread (zero unused preloads), loads `shelf.js` *before* `../script.min.js`, and scopes the 360 KB `reads-scroll-mask.webp` to `.page.is-on .plate .scroll-mark`.
  - `reads/shelf.js` reads `#shelf-data` synchronously (with `shelf.json` fallback), opens deep-linked shelves (`#want`, `#reading`, `#finished`, `#all`) without creating/cancelling a dummy flip animation, loads visible spread covers first (`fetchPriority = 'high'`), then decodes adjacent pages and idle-warms the rest of the shelf (respecting `Save-Data` / `2G`).
  - `sw.js` (`lovespark-2026-12-19-covers1`) serves hashed `/reads/covers/<12-hex>.webp` cache-first (0 origin hits on repeat visits, naturally cache-busted when a cover URL changes).
- **Benchmark (5 interleaved A/B cold runs, 1440×900 2× Chrome, 30 ms RTT / 50 Mbps emulated on both sides, 0 errors):**
  - **Faster (~15.8× cold):** OLD median `3,813.7 ms` (range `3,428.5–4,649.0 ms`, bound by Open Library/Archive.org double-302 zip proxy) -> NEW median `241.6 ms` (range `236.7–246.9 ms`, only `+1.8 ms` after `#reads-body` ready, bound by single-origin 30 ms RTT).
  - **Warm repeat reload (5 real `pg.reload()` runs under active SW, 30 ms RTT):** median `75.1 ms` (range `38.8–82.1 ms`, `+17.9 ms` post-DCL), `5/5` network-first HTML hits and `0` cover origin hits.
- **Checks (L2 + L3):**
  - New L2 gate `scripts/check_reads_covers.py` (failed on unmodified `main` with 10 problems; passes on HEAD, wired into `scripts/verify_site.py`).
  - `scripts/check_reads_book.py` no longer mocks Open Library with a 1×1 GIF; it blocks any external request and verifies every visible cover loads from local `/reads/covers/` (`>= 50×50`, zero preload warnings): `546` book views across 7 themes × 5 widths, `0` problems.
  - `scripts/check_sw_freshness.py` now also verifies `/reads/covers/<12-hex>.webp` serves cache-first (1 origin hit across 2 fetches).
  - Visual screenshots inspected across Seoul Y2K, Basalt, Cream, Mobile 390 px, Reading, Up next, Finished, All, and Contents.
- **RSI:** Pyramid L1+L2+L3 (source publisher + static drift/host gate + zero-external browser gate) — previous test mocked slow Open Library covers locally instead of self-hosting them at the publisher (`class_tag: third-party-hotlink-latency`, `rule_kind: domain-invariant`).

## 2026-12-18: ITER: Low Light Transit album on the Bvby Ash page; add_bvby_video.py places cards by date and grid
Joona: "publish the album on bvby ash then embed the album to her page". Low Light Transit (YouTube `e306rPTGzWM`, public,
1:47:44, 35 jazz house songs) is a card in Cozy music, tagged Album like Horas de Brisa, with a clean film still from the
album's loop (no track-name overlay) as its frame and the release cover first under "Cover art".
- **Root cause of the script change:** `add_bvby_video.py` always put a new card first in the Transmissions grid with the
  tag "New". The page now has a Cozy music grid whose first cards are dated through Christmas Day (hidden until their
  `data-live` moment), so an album dated 18 Dec placed first would fail `check_set_order.py`, and it belongs with the
  Cozy music albums, not her club sets.
- **Fix:** card.json takes `"grid": "cozy"` (default `"sets"`) and `"tag"` (default "New", the old behaviour); the card goes
  in date order (above cards of the same day), and only a Transmissions card is added to the home page's sentence.
- **Checks:** check_embeds OK, check_set_order 18 cards newest first OK, check_hero_order 16 buttons OK,
  check_page_layout bvby-ash/ 42 combinations 0 problems; new card shot in dark and light at 1280/768/390 px, cover
  loads, the click loads the `e306rPTGzWM` embed, 0 px sideways scroll.

## 2026-12-18: FIX: Service worker no longer serves stale HTML after deploys (Kotoba Village in Learning)
Joona reported that `lovespark.love` still showed the Kotoba Village preview card under Music over 10 hours after commit `a610489` moved `#kotoba-promo-card` into `#learning` and GitHub Pages built it.
- **Root cause:** `sw.js` (`lovespark-2026-12-12-vroom2`) served HTML navigations `stale-while-revalidate` (`if (hit) return hit;`) without `cache: 'no-cache'`, so returning browsers always painted pre-deploy cached HTML on load #1 (and could re-cache stale HTML from the browser's 10-minute `max-age=600` HTTP cache). `script.js` also registered `sw.js` without `{ updateViaCache: 'none' }`, and unversioned images (like in-place Unity gallery reshoots) were treated as forever-immutable `cache-first`.
- **Fix:** Bumped `sw.js` `CACHE` to `lovespark-2026-12-18-fresh1` (purging `vroom2`), switched HTML navigations to network-first with `cache: 'no-cache'` and offline/5xx cache fallback (preserving `redirect: 'manual'` for browser navigations), kept `/assets/fonts/*.woff2` and `?v=` assets `cache-first`, moved unversioned images to `stale-while-revalidate` (`cache: 'no-cache'`), and registered `sw.js` with `{ updateViaCache: 'none' }` in `script.js` (bumped `script.min.js?v=2026-12-18-fresh1` in `index.html`, `reads/index.html`, `sparky-brain/index.html`).
- **Checks:** `scripts/check_section_cards.py` (L2: `#kotoba-promo-card` in `#learning`, never `#music`; failed on `a610489~1`, passes on HEAD) and `scripts/check_sw_freshness.py` (L3 headless Chromium proof: failed on old `sw.js` serving stale `v1` on load #1 and 503 fallback, passes on new `sw.js` for fresh HTML on load #1, 301 redirect, and 503 fallback), both wired into `scripts/verify_site.py`.

## 2026-12-18: ITER: Ciyu sneak peek now shows the Unity build, and no longer calls it a planet
Same rule and method as the Seoul entry below. Ciyu's six site pictures were accepted on 2026-12-18 (kotoba-village
`36a3e900`, branch `kotoba/unity-ciyu`); `7-talk-wu.jpg` was not accepted (the cast's eyes are half shut) and is not used.
1600x900 captures, centre-cropped to 1440x900 WebP, quality 82, method 6 (98-175 KB), same file names. Ciyu is now a flat
Chongqing-style river city, so the old little-planet captions ("the teahouse at the top of the world", "the far side of the
planet") were wrong: all six `alt` texts and captions in `#gal-ciyu` were rewritten from the new pictures, the story's
"a city wrapped round a tiny planet" now reads "a river city of stilt houses, teahouses and lanterns under a great bridge",
and a line says the shots are from the Unity build, 18 December 2026. Order: 01 the 词语村 gate, 02 the teahouse street,
03 the river district, 04 the market lane (火锅), 05 the temple (庙), 06 the riverside walk under the bridge.

## 2026-12-18: ITER: LoveSpark Seoul sneak peek now shows the Unity build
Joona (2026-12-17): each world's Sneak Peeks panel gets its final Unity pictures as soon as that world's six are accepted.
Seoul's six were accepted on 2026-12-18 (kotoba-village `95342af6`, branch `kotoba/unity-seoul`, `unity/shots/seoul/site/`).
Same method as the Kotoba Village swap (PR 130): 1600x900 Unity captures cropped to 16:10 and saved at the panel's
existing size and format, 1440x900 WebP, quality 82, method 6 (116-142 KB). Crops: centre for four; 02 (the dialogue)
from the left edge so the HUD and the OpenStreetMap / Copernicus credit stay whole; 06 (exit 9) 40 px from the left so
the neighbour on the pavement is not cut. Same file names; only the six `alt` texts, captions and one new line in
`#gal-kotoba-seoul` ("These shots are from its Unity build, 18 December 2026.") changed. 01 the Hongdae street mouth,
02 수진 greeting you (어서 오세요! 저는 수진이에요.), 03 walking up past 스파크 마트, 04 the crossing by 홍대입구역 with
the ginkgo trees, 05 the back street, 06 the quieter road by exit 9 (모찌 뷰티, 신발).

## 2026-12-17: ITER: Kotoba Village preview card credits both models
Joona: "Claude Code & Qwen 3.8 27B Because that's how we actually made the original village". The card's
"Made with Claude Code" now reads "Made with Claude Code & Qwen 3.8 27B", matching the video's new titles and description
on YouTube. Nothing else changed.

## 2026-12-17: ITER: Kotoba Village preview video is the first thing in the Music section
Joona: "embed that video into ... lovespark.love page ... put it actually as the first thing." New card `#kotoba-promo-card`
above Bvby Ash's card in `#music`, the first section after the header. It uses the Fleet Dashboard's click-to-play pattern:
a `.video-facade` poster (AVIF/WebP at 768 and 1024, lazy, made from the video's cover) and nothing loads from YouTube until
the visitor presses play, then a youtube-nocookie iframe (yewBsPhnB5U on The Null Path). `#kotoba-promo-card` has a 26 px
bottom margin, like `#walking-atlas-card`'s gap. The homepage button order is unchanged (check_hero_order OK).

## 2026-12-17: ITER: Kotoba Village sneak peek says why it moved from Three.js to Unity
Joona asked for a note that the game was started in Three.js and then ported to Unity, and why. One paragraph added after
the date line in `#gal-kotoba-village`, in his first-person voice; nothing else in the panel changed. The numbers are measured:
Chrome on Ashley PC at world x2, 24 fps, and the tab crash at 56 villagers (`kotoba/engine-measure` `ENGINE_COMPARISON.md`,
12 Dec); Unity on the same PC (RTX 5060 Ti) at x2, avenue walk p50 11.7 ms, about 85 fps (draft build, 17 Dec).

## 2026-12-17: ITER: Kotoba Village sneak peek now shows the native Unity build
Joona: "use the current Unity pictures for the site now". The six shots were from the web build (2026-12-11); the game
now runs as a native Unity build. Six Unity captures at 1920x1080, cropped to 16:10 (centre for the four scenes; from
the left edge for the two dialogue shots, so their to-do panels stay whole) and saved at the panel's existing size and
format: 1600x1000 WebP, quality 82, method 6 (the setting that reproduces the old files byte-size exactly; 87-158 KB).
Same file names; only the six `alt` texts, captions and the date line in `#gal-kotoba-village` changed. 01 the Great gate
at night, 02 the plaza under the cherry trees and the Word Cliff, 03 the west avenue by the bath house under lanterns,
04 the hall in front of the Word Cliff, 05 Hana-sensei teaching いち (one), 06 paying three coins at the dango shop.
`scripts/check_gallery_panel.py` already reads the themes from the live switcher (no dead theme names), so it needed no fix.

## 2026-12-17: FIX: Raw Thought is first again in the homepage buttons, LoveSpark Studio last

Joona: "put LoveSpark Studio last. In the LoveSpark.love panel, put it last. Raw thought and Aaron always comes first."
- **Root cause:** the new Studio button was inserted at the top of the panel without asking what the order meant; nothing checked it.
- **Rule:** Aaron Swartz · Raw Thought is always the first button and LoveSpark Studio the last; new buttons go between.
- **Check:** `scripts/check_hero_order.py`, run by `verify_site.py`, so the merge gate refuses a wrong order. It failed on the live order first.

## 2026-12-17: ITER: scarf selector under the studio silk

Joona: "I want you to have the selector for the scarves that we have in the front page of LoveSpark.love."
- The ten Fabric Lab scarves as tiles under the silk, from the homepage's own files (`assets/silk/`), names in
  `data/studio.json`. The last action wins between a tile and a store. Full prints load only when chosen.
- **Bug found:** on touch, a tap leaves a mouse position behind, so scrolling past a store name undid the chosen scarf.
  Stores now ignore `pointerenter` when the device has no hover. `check_studio.py` taps a scarf and scrolls to prove it.
- `check_studio.py` also tests every tile by click, tap and keys; its seeded defect (`--seed scarves`) fails as it should.

## 2026-12-17: ITER: LoveSpark Studio page (`/studio/`, Japanese at `/studio/ja/`)
Joona: "design a beautiful minimalistic aesthetic site for my lovespark studio where i will have links to all my work and
virtual stores so booth, roblox marketplace, and then fab and other places where we will open up stores".
- **Idea:** a white room with one live silk (the Fabric Lab cloth). Each store's name dyes the silk with a print that store
  really has: sakura (BOOTH free sample), Jardin de Nuit (Roblox). A store that is not open hangs as undyed silk (Fab).
- **Data:** `data/studio.json` -> `python3 scripts/build_studio.py` writes both languages (`--check` for sync). A new store
  is one entry; a fourth was tried and the first view still held at 1280x720.
- **Round 1 rejected in review:** scattered gallery with grey render boxes, grey fold shadows on pale silk, underlines
  against the text, names 5 px off the left edge. Fixed at the source: transparent renders on one floor line, shade tinted
  by the cloth's own colour in the shader, one measured left edge.
- **New check** `scripts/check_studio.py`: silk against text, targets, contrast on every tint, first view fit, the dye by
  pointer, keyboard and touch, reduced motion, pause, left edge, cutout fringe and cutout edges. It failed on seeded or
  real defects for overlap, contrast, alignment, fringe and cut shadows (9 of 9 cutouts). Now 14 page loads, 0 problems;
  `check_page_layout.py` 0 problems at seven widths in both languages.
- **Homepage:** Joona: "Add a new button and add a new card as well". A LoveSpark Studio button first in the hero group and a
  Studio section with its card before Music; layout check 0 problems in seven themes.
- RSI: two rounds, 108 min -> most of it was the first gallery, briefed before the transparent renders were found -> look
  at every source picture before writing the brief.

## 2026-12-16: FIX: wrong covers and author names on the public shelf
Joona: "Fix them". All 58 books were looked at, cover against title and author: 15 authors were wrong or missing and 7
covers showed another book, edition or language (Spinoza, The Art of Clear Thinking, The Reptile Room and How to Win
Friends in French, Nudge, The Way of the Superior Man, the Nicomachean Ethics showing only its fifth book). Root cause:
the automatic catalogue match took the first hit, so paid-summary sellers (Whizbooks, BriskReads, Goldmine Reads) and
translators became authors. Fixed in the Sparky Reads library (backed up first, 20 `book_edited` events), republished,
all 58 looked at again. The King James Bible has no author now. The panel picture on the homepage was retaken, under a
new name because the service worker keeps images for good.
- RSI: one pass -> nothing compares a matched cover with its title -> none built here: the match lives in the app.

## 2026-12-16: ITER: /reads/ is a book, a Sparky Reads panel on the homepage, Managing Oneself on the shelf
Joona: "I just got managing oneself by Peter F. Drucker ... add that to my Sparky Reads web page", "put the Sparky
Reads web page into a book", and a panel "with a book emoji in the front ... down below the latest panels ... before
the sneak peeks".
- **Book added** at the source (Sparky Reads library backed up first, the app's own `add_book`, event 159), on Up next:
  HBR Classics paperback, 2008, 72 pages, ISBN 9781422123126, Open Library cover 2815162 (looked at: the right book).
  `publish_reads_shelf.py`: 58 books, 21 reading, 13 up next, 24 finished; the only change in `shelf.json` is this book.
- **The book** (`reads/index.html`, `reads/shelf.js`): a cloth cover with the parchment scroll stamped in foil opens by
  itself on arrival, then a bookplate, contents, the shelves and an endpaper. Two pages from 1024 px, one below; four
  books a page on phones. Turns by button, arrow key, click and swipe; `/reads/#want` style links open at a shelf.
  Tabs: Contents, Reading, Up next, Finished, All (last, his 2026-12-07 order); All lays every book out flat. Paper, cloth
  and foil are set per theme. Titles are no longer cut at three lines.
- **Accessibility:** closed pages are `visibility: hidden`, so they are neither read out nor focusable; each page has a
  heading and a list; the place in the book is a polite live region; reduced motion opens straight to page 1 and
  never animates. Sources read: WAI-ARIA APG carousel pattern (native previous/next buttons that keep focus, polite
  announcements) and StPageFlip's README (one page in portrait, swipe; it documents no keyboard or reduced motion).
- **Fixed on the way:** the scroll was a visible `<video>` with an SVG filter, the construction that paints an opaque
  box in Safari and Firefox (2026-12-12). It is now an alpha mask coloured by CSS (`make_reads_scroll_mask.py`).
  In retro, card text was white on white; the book has its own ink there.
- **Panel:** section "Reading", card "📖 Sparky Reads", after Learning and before Sneak Peeks. In basalt and cream the
  site turns every emoji into a hieroglyph, so the book shows as the papyrus roll there.
- **New check** `scripts/check_reads_book.py`: turns every page in every theme at five widths (overlap, clipping,
  contrast, targets, sideways scroll mid-turn) and tests keys, clicks, swipe, focus, deep links, rotation and reduced
  motion. It failed 32 times on the first build: the site's reduced-motion rule gives everything a 0.01 ms transition,
  which delayed `visibility` and dropped focus on a freshly opened page. Fixed at the source; now 0.
- Checks take `--chrome` everywhere (Playwright's own Chromium had been cleaned off the MacBook).
- RSI: slow part was Open Library's cover host -> covers are answered locally in the new check -> fixed.

## 2026-12-12: FIX: Eliminated opaque hero video boxes across Firefox, Safari, and all 7 themes
Joona reported solid opaque rectangular boxes around the hero heart and `LoveSpark` wordmark in Firefox and Safari across all themes.
- Root cause: real GUI macOS Safari (`AVSampleBufferDisplayLayer`) and macOS Firefox (`WebRender CoreAnimation`) promote visible `<video>` elements into OS hardware video layers, bypassing CSS SVG `filter: url(#mark-*)`, `mask-image`, and `mix-blend-mode` (especially under `html { zoom: 0.75 }`). Headless Chromium missed this because it uses software compositing.
- Second bug caught during visual inspection of real Firefox 162.0 renders and performance verification: on-screen WebGL `<canvas>` elements under Firefox ANGLE-Metal failed to composite in headless renders even while `gl.readPixels` reported valid pixels, whereas blitting an offscreen WebGL canvas onto a 2D `<canvas>` (`ctx2d.drawImage`) caused GPU readback stalls (`15.6 ms` median / `134.7 ms` max) in Chromium. Direct on-screen WebGL1 (`0.1 ms` median / `0.2 ms` max) on Chrome/Safari paired with the shared offscreen WebGL1 → 2D blit (`3 ms` median) on Firefox eliminates both failure modes with zero long tasks.
- L1 architectural fix:
  - Deleted `<svg class="mark-filters">` and every `filter: url(#mark-*)`, `mix-blend-mode`, and CSS `mask-image` rule on hero marks.
  - Replaced visible `<video>` elements with `.heart-mark` / `.hero-mark` stages (`index.html`, `styles.css`, `script.js`): pre-baked true-alpha RGBA `.webp` posters (`heart-pulse-{teal,berry,neon}.webp`, `hero-pastel-{teal,berry,neon}.webp`, `hero-basalt-alpha.webp`, `hero-parchment-alpha.webp`; removed the 4 superseded opaque posters) for instant zero-box paint and reduced-motion / no-WebGL / SwiftShader-software-only (`failIfMajorPerformanceCaveat: true`) / blocked-autoplay / no-JS fallbacks, upgraded after `load` by the WebGL1 alpha-keying shader from a `1px opacity:0.001` hidden decoder `<video>` (H.264 `.mp4` on Safari, VP9 `.webm` on Chrome/Firefox; direct on-screen WebGL1 on Chrome/Safari, shared offscreen WebGL1 → 2D blit on Firefox).
  - Measured corner/border luma across all 108 frames of every hero video (`hero-basalt.mp4` corner max `0.082`, `hero-parchment.mp4` corner min `0.941`), tightened shader floors (`0.09` / `0.90`) + soft border feather so every frame keeps `cornerAlpha === 0`, and wired `webglcontextlost` / `webglcontextrestored` recovery.
  - Bumped asset query tags and `sw.js` cache key to `2026-12-12-vroom2`.
- L3 gate added to `scripts/verify_site.py`: fails any future PR if a visible `<video>` uses `filter: url(...)` or `mix-blend-mode`, if any hero poster fails to decode, or if any live `.mark-canvas` corner pixel has `alpha > 0`; also tracks hero alpha posters in `late_art`.
- Verification:
  - Chromium + WebKit 26.4 (Safari engine): all 7 themes (`4/4` samples `cornerAlpha=0`, zero flicker) + all edge cases (1 shared WebGL context, `prefers-reduced-motion`, no-WebGL, blocked autoplay, no-JS, mobile `375×812`, 7-theme View Transition chain, scroll pause/resume, `webglcontextlost`/`webglcontextrestored`).
  - Real macOS Firefox 162.0: visual screenshots inspected across all 6 visual themes (`kr-neon`, `kr-seoul`, `kr-holo`, `kr-gingham`, `basalt`, `parchment`) — zero boxes, zero missing frames.
  - `scripts/check_page_layout.py / --quick` and `/reads/ --quick`: 21 combinations each, 0 problems.
  - `scripts/build_min.py --check` and clean-tree `scripts/verify_site.py --runs 3`: green.

## 2026-12-11: ITER: Kotoba Village sneak peek reshot in the new open village
Joona: "if the village is now updated in terms of graphics, let's update the pictures on the LoveSpark page". The six
shots were from 2026-11-14 and showed the old ring-street village; the game now opens in 言の葉の里 (the open village).
Reshot from the game's committed state, kotoba `kotoba/week-2` at 29c9ada (v0.1.93), served locally and captured on the
Mac mini in Chrome on the GPU (ANGLE Metal, Apple M4) at 1600x1000, saved as JPEG quality 85 (153-262 KB). Same file
names; only the six `alt` texts and captions in `#gal-kotoba-village` changed. 01 the Great gate at night, 02 the avenue
and the Word Cliff by day, 03 Hana-sensei at the training hall (day), 04 Yuki at the bath house (dusk), 05 Taro at his
dango shop (day), 06 a square by the bath house under festival lanterns (dusk). 57 candidate frames looked at; rejected: an
aerial view (a villager stood on a roof), a blank wall at the shrine, a night street with a row of red props floating
across it. The first full set was served by mistake from another session's server already on the port (its Roma
fork tree, not 29c9ada); it was thrown away and every shot was retaken from a server verified to serve the 29c9ada copy. Scenic shots hide
the HUD; dialogue shots keep the dialogue box but hide its voice-source line (the builder's note), which the game still
shows to players. Panel check (`scripts/check_gallery_panel.py`, run with the two theme pills main has, basalt and
parchment): 0 problems over 6 theme x width combinations; scrolled screenshots of every figure looked at in both themes
at 1440, 768 and 390.
- RSI: one pass -> top loss: a local server whose port was already taken failed silently and the shots came from
  the other server -> fix: before shooting, check the port is free and that the server's root answers a file only
  the right tree has (done for the retake). Also: the panel check still lists bubblegum and pink pills that main no
  longer has, so it crashed on its first run; not changed here (only requested changes).

## 2026-12-07: ITER: desktop renders at 75%, the size Joona reads it at
Joona: "lovespark.love is too zoomed in when I have 100% in chrome zoom, I use 75% ... I want it to be more zoomed
out". `styles.css` (shared by /, /reads/, /sparky-brain/) sets `html { zoom: 0.75 }` from 1024px up; phones and
tablets are untouched (media queries see the real window; at 375px zoom stays 1). 787 px values against 24 rem made a
root font-size change useless, so CSS zoom is the only way to scale it like browser zoom.
- CSS zoom splits units: pointer coordinates, getBoundingClientRect and innerWidth are screen px; offsets, CSS lengths
  and viewport units are layout px drawn at 0.75. Measured in Chrome at 1600x1000 and fixed where code mixed them:
  - the glyph-field canvas covered 1200x750 of the window: now sized in layout px, backing store unchanged (3200x2000);
  - the theme-wipe circle landed at 0.75x its point (300,225 for 400,300): converted to layout px, now exact;
  - card glow `--mx/--my`, retro cursor sparks and the hero orbit's width budget: converted the same way
    (glow measured 134,54 = expected); `body { min-height }` divides 100vh by `--page-zoom`.
- Version tags bumped on styles.css, script.js and glyph-field.js (the last had none), so visitors get the new files.
- New check: `check_page_layout.py` fails when a fixed full-screen canvas does not cover the window. On the old
  glyph-field.js: FAIL (1080x675 of 1440x900, every theme); on this one: 0. Full gate with it: / and /reads/
  49 combinations each, 0 problems. /sparky-brain/ fails only at 360 and 390px (theme pills and nav on the title),
  the same on main (4, 14 and 11 problems in three main runs): pre-existing, not touched by this change.
- Screenshots: home in holo mochi, /reads/ in basalt and cream, /sparky-brain/ in cream, phone at 375px.
- RSI: one pass, about 50 min -> top loss: the unit split under CSS zoom, found by measuring each site, not by
  reading -> fix: the canvas-coverage check above, and `pageZoom()` in script.js for any new pointer code.

## 2026-12-07: ITER: AI Snake Oil finished; the shelf's "All" filter moves to the end
Joona: "finished snake oil as well" and "have all place last". AI Snake Oil marked finished through the Sparky Reads
CLI (full title: the short "Snake Oil" tied with In Praise of Idleness in its fuzzy search; library backed up first)
and `reads/shelf.json` republished: 21 reading, 12 up next, 24 finished, AI Snake Oil first. On /reads/ the filter
row now reads Reading, Up next, Finished, All; All stays the default. Layout check on /reads/: 49 combinations,
0 problems; looked at it in basalt and cream. RSI: one pass -> fuzzy title match tie caught before writing -> none
beyond passing full titles.

## 2026-12-07: ITER: Meditations moved to Finished on the public shelf
Joona: "meditations is read". Marked finished in the Sparky Reads library through its own CLI
(`reads status "Meditations" finished`, event 157, agent claude-code; library backed up first), then
`scripts/publish_reads_shelf.py` regenerated `reads/shelf.json` (`--check` up to date): 22 reading, 12 up next,
23 finished, Meditations first under Finished, dated 2026-12-07. Looked at /reads/ with the Finished filter.
Noted, not changed: the library's doctor reports projection drift that was there before this change (48 books store
empty lists for unused fields that a replay leaves out; no values differ). RSI: one pass -> none.

## 2026-12-07: ITER: the homepage links the public Sparky Reads shelf
Joona: "Yes, link it". The read-only shelf at /reads/ has been live since 2026-12-05 (7b20d01) but nothing on the
homepage pointed to it. A live card "Joona's Reading Shelf" ("See the shelf", lovespark.love/reads/) now sits beside
the two Sparky Reads cards in Mac & iOS, added in `data/gallery.json` and generated with `build-gallery.py`
(`--check` in sync, 38 cards). Layout check: 49 combinations (7 themes x 7 widths), 0 problems; looked at the card in
Seoul Y2K and basalt. RSI: one pass -> none.

## 2026-12-06: ITER: OpenAI Watch eye blinks at the end of each cycle
Joona: "At the end of the current animation, I want it to be able to blend. blink not blend".
- The eye blinks once at the end of its 20 second cycle, after the iris has come back to the middle: it closes in
  0.16 s and opens in 0.34 s, then the cycle repeats. The upper lid, its lashes and the clip of the opening morph
  onto the lower lid and back (SMIL `<animate>` in `scripts/make_openai_watch_eye.py`; CSS cannot morph a path in
  every browser). The open and shut lashes come from the same random draws, so each lash folds into its own place.
- First render: the shut eye showed a bare red almond, which read as a hole. Six engraved lid-skin lines now fan
  down with the lid. They are drawn only during the blink, because at the corners the lid's ink is a hairline and
  the folded lines peeked out (82 pixels changed in the resting eye; after the fix, 0 over 40/255).
- Reduced motion: `eye-still.svg` has every `<animate>` and `<set>` stripped, so it never blinks.
- Check: `scripts/check_openai_watch_hero.py` now watches the pupil in real time from 18.5 to 21 s after load and
  fails if it never closes. On the eye from main: lowest pupil ink 1.00, FAIL. On this eye: 0.00, pass. Run time
  about 45 s.
- Other checks: hero check 14 combinations plus motion, 0 problems; layout check 14 combinations, 0 problems;
  validator passed. Not tested in Safari or Firefox.
- RSI: two render rounds -> top loss was the empty shut eye, caught by looking at frames before shipping -> no new
  fix needed: frame strips at fixed times are now part of how the eye is checked.

## 2026-12-06: ITER: Seoul Y2K is the default theme for first-time visitors
Joona: "Have Sol Y2K be the default theme for someone that's never opened up lovespark.love". The first-paint boot
script (home and /reads/), script.js `DEFAULT` and the switcher's initial markup now start on Seoul Y2K instead of
Holo Mochi. A saved choice is kept (tested: none -> Seoul, kr-holo -> Holo, basalt -> basalt; a retired bubblegum
save opens the default, now Seoul). RSI: one pass -> none.

## 2026-12-06: ITER: the mission statement sits in a card on the Korean themes
Joona: "there should be some sort of card. Because the contrast of the background makes the text a little bit hard
to read". Basalt and cream already framed `.mission-inner`; the Korean themes left the text on the open background.
They now give it the theme's own glass card (`--ls-glass`, `--ls-radius`, `--ls-glow`, as the support card), with
padding (24/20 px on phones). Text, font (OpenDyslexic) and size unchanged. Screenshots: Holo, Seoul, Gingham, Neon
at 1280 and 390 px. RSI: one pass, no re-work -> none.

## 2026-12-06: BUG: unrequested changes from the Sparky Brain / font pass, reverted
Joona: "Revert all five", then "revert only the things that I didn't ask for". PR 95 changed more than he asked.
- **Reverted.** The site body font is back to OpenDyslexic on every page (Atkinson Hyperlegible stays only on the
  Sparky Brain page, the page whose font he asked to fix, as a page-local `--font-body`). The Sparky Brain header
  switcher, theme boot script, glyph-field canvas and retro loader are back to the pre-change page. The SparkyBrain
  and Sparky Reads homepage cards are back to their original text (`data/gallery.json` matches d5d2274 for both).
- **Kept, because he asked for them.** The Sparky Brain page content update, Cinzel glyph-ink headings (reverting
  the nav brand would bring the cursive Pacifico back to the Korean themes, which he asked to remove), the
  OpenDyslexic tagline.
- **Not touched.** OpenAI Watch's "paused" wording was already replaced by the OpenAI Watch session's own copy
  (PRs 96-100); that is its work.
- **Root cause.** I read a request about one page's font as permission for a site-wide font change and copy edits
  elsewhere. Prevention: memory `only-requested-changes` (list every selector a diff touches, drop any he did not
  name). Stylesheet tag bumped to `2026-12-06-revert` so browsers fetch it.
- RSI: ~5 PRs and 3 of Joona's corrections today -> scope creep in visual work -> the diff-selector check before
  commit (memory rule; a mechanical check is not built yet).

## 2026-12-06: BUG: OpenAI Watch hero: the eye printed through the title, and a square sat in the iris
Joona, after seeing the poster live: "fix ui dont have eye overlapping text make it clean and elegant", then "eye
problem that small square in the iris and make it slowly animated".
- **Root cause.** I copied the overprint from the reference covers (ink lines running through the letters) and
  cropped the eye off the right edge. On a page that people read it made the title busy and hard to read, and on
  phones the halftone ran straight through "OPENAI". The square was a "window highlight" I knocked out of the iris;
  at this size it read as a rendering fault. Why it was missed: I judged the hero as a poster, not as a heading.
- **Fix, in the layout.** The title and the eye now sit in separate grid cells: eye beside the title on wide
  screens, above it on phones, always whole. The picture clipped into the letters is gone. The sunburst is a halo
  behind the eye that fades out inside the eye's own column. The stamp sits above the title, in the text column.
- **Fix, in the drawing** (`scripts/make_openai_watch_eye.py`): the highlight square and dot are removed; the
  picture has a margin so no brow stroke is cut; the halftone ends in an oval, not at the picture's straight edge.
- **Slow motion.** The iris drifts to each side and back over 20 seconds with rests between, the pupil widens and
  narrows over 10 seconds, and the rays turn one ray-width every 30 seconds. Visitors who ask for reduced motion
  get `eye-still.svg` through `<picture media>` and still rays: a picture did not see the reduced-motion setting in
  the test (the iris kept moving), so the page chooses the file. Measured in headless Chromium at 1440 px: 120
  frames a second, 0 long tasks in 4 seconds. Not tested in Safari or Firefox; if a browser does not run motion
  inside a picture, the eye is simply still.
- **Cache.** `eye.svg` changed, and the CDN keeps it like a script, so the validator's `--stamp` now gives SVG
  references a content key too (and reads `srcset`).
- **Check that makes the class fail:** `scripts/check_openai_watch_hero.py` (eye box and ray halo against every
  line of hero text, a picture clipped into the title, sideways scroll, motion on and off; 2 themes x 7 widths).
  On the design it replaces: 43 failures. On this one: 0. Its `--selftest` pulls the eye over the title and must
  fail (16 failures).
- Other checks: layout check 14 combinations, 0 problems; contrast 2,813 text elements per theme at 3 widths, 0
  below AA; validator passed (252 signals).
- RSI: one rework round of a design shipped the same morning -> top loss was shipping a taste call (overprint)
  without showing Joona a still first -> the hero check now blocks art over text; a look this different from the
  reference's clean parts gets a screenshot to Joona before it merges.

## 2026-12-06: ITER: OpenAI Watch redrawn as a three-ink poster
Joona, with four "1984" book covers as reference: "update the theme and visuals to this style, becuase codex made
openai slop". The old page was the generic dark dashboard: glowing globe image, pulse dots, `/ 001` section numbers,
eyebrow labels, a cycling theme button.
- **Look.** Three inks (poster red `#c8251b`, ink `#120d0b`, bone `#fff6e4`) on a cream page, blue `#1d5a86` only for
  Anthropic in the comparison. Display type is Anton, body is Atkinson Hyperlegible (both SIL OFL 1.1, self-hosted,
  licence texts in `openai-watch/assets/fonts/`). The hero is the poster: the title set colossal in bone on red, an
  engraved eye beside it, sunburst rays behind, a rubber-stamp "Not affiliated with OpenAI".
- **The eye is ours.** `scripts/make_openai_watch_eye.py` draws it (contour lines, lashes, iris spokes, halftone dots;
  fixed seed, 42 KB SVG). No cover artwork was copied. The same image is laid on the title with `background-clip:
  text`, so the ink lines print through the letters the way the reference covers overprint, while the title stays
  real text for screen readers and search.
- **Two themes, a dropdown.** "Paper" (cream) and "Night" (ink), picked from a `Change theme` menu instead of the
  cycling button; the default follows the system setting and old saved values ("beige", "dark") still work.
- **Removed.** `signal-globe.png` (3.4 MB), pulse dots, section numbers, the "+" on link text, zero-padded counts.
  The page now loads 76 KB of art and fonts in place of the 3.4 MB image. The footer gained the Sparky mascot link.
- **Found by the checks.** Layout check, first run: 2 problems (the "OpenAI vs Anthropic" heading ran into its
  paragraph at 768 px in both themes, its column too narrow for one word); section headings now stack below 68rem;
  re-run: 14 combinations (2 themes x 7 widths), 0 problems. From my own screenshots: the phone search hint was cut
  off (the sort button now sits under the box), the comparison's first column was squeezed (fixed column widths),
  the halftone ended in a straight line (edge fade in the generator), very wide screens left a gap beside the eye.
- **Contrast.** 2,811 text elements measured against their painted background in each theme at 1440, 768 and 390 px
  with transitions off: 0 below WCAG AA; lowest 5.15:1 (red dates on the cream panel). Not measured by script: hover
  states, and the title where ink lines cross the letters (decorative; the letter fill is bone on red, 5.23:1).
- Data, entries and the daily procedure are unchanged; the daily run still edits only `updates.js` and the cache key.
- RSI: six render rounds (time not measured) -> top loss was tuning the hero by eye at one width, then finding other
  widths broken -> every hero length now derives from one variable (`--u`), and the layout check ran before commit.

## 2026-12-06: BUG: OpenAI Watch missed five official pages, and a second publish in one day did not reach visitors
Found while checking the Mac mini's first run of the daily job (Joona: "Set it up so the Mac Mini does the drop. I
always had it at around 9 a.m. Helsinki time").
- **Missed sources.** The run found a retirement notice (GPT-5.6 Sol and Terra, 23 December) on OpenAI's model
  release notes, a page the source list did not have. Root cause: the takeover kept Codex's four sources without
  asking which other OpenAI pages carry dated updates. A sweep found four more: API deprecations, the ChatGPT and
  Codex changelog, and the Enterprise and Edu and Business release notes. The tracker had no entry for 9 of the 10
  notice dates on the deprecations page (only 26 August was carried, from the API changelog), including the GPT-5
  family and o3 shutdown on 11 December.
  Fix: 13 entries added (252 total): 9 API retirements dated by their notice date, Codex removing GPT-5.6 Sol and
  Terra from its picker, and 3 admin changes (sign-in frequency, SSO exemptions, email changes). All 27 table rows
  used were checked by script against the fetched page (24 matched the pattern, 3 read in the printed row);
  12 quotations from the other pages matched. The procedure now lists nine pages and says to add any new one.
  Not covered: routine Codex CLI and app version notes are left out on purpose; entries before 2026-10-30 from the
  Enterprise and Business notes were not back-filled.
- **Stale data behind an unchanged key.** The mini's commit 3251072 changed `updates.js` on a day whose date was
  already the `?v=` key. The CDN keeps scripts for 4 hours per URL (`cache-control: max-age=14400`, `cf-cache-status:
  HIT`, read 2026-12-06), so the page kept serving the old file while a fetch with any other query string showed
  the new one. The run reported "the change is live" from such a fetch.
  Fix, at the source: the key is now the file's content hash. `node scripts/validate_openai_watch.mjs --stamp`
  writes it, and the validator fails when key and file differ. Proven on a replay of the defect (data edited, key
  left): `src/updates.js has cache key "?v=e006a382a8" but its content needs "?v=765f5b69ed"`. The procedure's
  confirm step now reads the key from the served page and fetches that URL.
- **The daily order read as unfinished work.** The order quoted Joona's request to set up the schedule, so the first
  run ended by asking whether to set it up. The order on the mini now states that the schedule exists and that a run
  ends with its report and changes no schedule; the procedure says the same.
- **A run that starts and dies was silent.** The launcher only logged a thread that failed to start. The mini now
  has a second job at 09:40 that reads `verifiedAt` from the site and writes FAILED to the supervisor's events log
  when it is not today's date (both branches tested there).
- Checks: validator `252 signals, 12 community reports, 11 comparison rows, 5 local assets`; layout and site
  verification results are in the pull request.
- RSI: one missed-source sweep and one cache defect, about 40 minutes -> top loss was trusting an inherited source
  list and a date-based key -> fixed with a nine-page list and a hash key the validator enforces.

## 2026-12-06: ITER: OpenAI Watch taken over from Codex, with community criticism and a Claude comparison
Joona: "take over this job ... I want openai updates and the negative sentiment from the community", then "we should
also note that Claude and anthropic have better models & usage". The tracker had not been checked since 2026-10-30
(Codex's daily task stopped; source lived on a private branch of another repo plus a publish script).
- **One home.** The tracker is now maintained here, in `openai-watch/`, where it is served. Codex's validator moved to
  `scripts/validate_openai_watch.mjs` (run from the repo root); the private copy and the publish script are retired.
  History and authorship of the earlier commits are unchanged.
- **Data, 2026-10-30 to 2026-12-05:** 50 new ledger entries (238 total) from the ChatGPT release notes, the API
  changelog, 33 OpenAI news posts and one Help Center article; 9 new community reports (12 total) from Hacker News,
  the OpenAI forum, Decrypt, Futurism, ARY News and two blogs; status snapshot now shows component states at the
  last check (two incidents being monitored) and the readout no longer says "Live".
- **Comparison section (new):** 11 sourced rows, Claude Fable 5.2 against GPT-6.2 Astra. Claude leads on Artificial
  Analysis's Intelligence Index, ARC-AGI-3 (standard), Epoch's real-work tasks, AA-Briefcase and Ramp business spend;
  OpenAI leads on cost and time per task and on its own launch charts; Terminal-Bench is mixed; plan allowances are
  marked not published because neither company gives them in tokens. The section says it is compiled by Claude.
- **BUG class closed (stale cadence claim, failures ledger 2026-12-06 and 2026-10-30):** the header chip is now
  rendered from `verifiedAt` ("Last check <date>", turning to "Updates late" after 3 days), and the validator fails
  on any cadence word in the page ("daily", "once a day", a clock time, "live"). Proven on the real defect: run
  against the page at dc48219 it reports four cadence claims and exits 1. Home-page cards no longer say "paused".
- **Layout:** community cards now lay out in rows of three (the old first/last-child rules only fitted one row), with
  the six newest shown and a button for the rest; the comparison table stacks into labelled rows under 760 px.
- **Verification of agent research:** two Sonnet agents gathered community links and comparison figures (about 118k
  and 150k tokens). Every quotation and figure used was re-checked by script against the fetched page: 19 of 20
  community quotations matched (the one that did not was dropped), one thread date was corrected, and all
  comparison numbers were found in context on the source pages. Reddit and X could not be fetched, so no new Reddit
  or X links were added. Not covered: voice retirement backlash (one small thread), ads, Health and Tax privacy
  (nothing found in the window).
- Checks: `validate_openai_watch.mjs` passed (238 signals, 12 reports, 11 rows); `check_page_layout.py openai-watch/`
  7 widths, 0 problems; a second pass over dark and beige at 1440, 1024, 768, 390, 360 and 320 px with reports
  collapsed and expanded: 0 overflow, overlap or small-target problems; 52 of 52 new links return 200; screenshots
  of the comparison and community sections viewed in dark at 1440 px and beige at 390 px.
- RSI: about 2 h -> top loss: reading 33 news posts and re-verifying agent quotes by hand-written scripts -> fix:
  the fetch and quote-check scripts are worth keeping as `scripts/` tools once the recurring run needs them a second
  time; none added now.

## 2026-12-05: ITER: Sparky Reads public shelf at /reads/ (read-only), with a Glyph Grid parchment scroll
Joona asked for his Sparky Reads reading list to be viewable on lovespark.love, with adding and editing only his.
`scripts/publish_reads_shelf.py` copies an allowlist of public fields (title, author, status, cover, series, year,
pages, progress for books being read, rating, favourite, start/finish dates) from the Sparky Reads library on his Mac
into `reads/shelf.json`; notes, quotes, reflections, vocab, sessions and ids never leave the Mac. Covers only from
Open Library / Google Books hosts, upgraded to https. `--check` fails when the JSON is stale. `reads/index.html` +
`shelf.js` render it with no write path (textContent only). Mark: a parchment scroll rendered in Glyph Grid Studio
(source and command in `glyph-art-pieces/scroll-parchment/`), tinted per theme with SVG filters like the home page's
(teal, berry, neon, plus basalt beige and parchment ink). Title in Cinzel, not the cursive display face (Joona).
**BUG (shared script.js, every sub-page):** the theme prefetch requested `assets/hero-ankh-*.webp` and
`glyph-ink-*.webp` relative to the page, so `/reads/` and `/sparky-brain/` got four 404s, and choosing retro on a
sub-page asked for `<page>/archive/styles-retro.css`. **Fix:** those paths resolve against script.js's own URL; the
stylesheet lookup compares absolute hrefs. Cache version bumped on the three pages that load it. After: 0 404s.
**BUG (filters):** the home page's mark filters add a constant to alpha, so the filter region's 10% margin of
transparent black came out as a solid teal frame around the scroll; the page's copies gate alpha by source alpha and
clip the region to the element. The raw render's ground sat at luminance 0.867, on the 0.865 cut-off, so the web
copy's ground is lifted to near-white.
**BUG (checker):** `check_page_layout.py` scrolled back to the top with `scrollTo(0, 0)`, which glides under the
site's `scroll-behavior: smooth`, so it measured the sticky header over mid-page text (3 and 12 "text on text" on two
runs, at different widths and themes) and screenshotted cards mid fade-in. Now it scrolls with `behavior: 'instant'`
and finishes finite animations before measuring (waiting on them hung on paused ones: one run timed out).
Bvby Ash still passes (18 combinations, 0 problems). Long titles hyphenate instead of breaking mid-word.
Contrast (all six site themes): tabs, titles, meta and intro 6.46:1 or better.

## 2026-12-04: ITER: Depth Feed on lovespark.love, with a panel under Bvby Ash
Joona asked for Depth Feed (our fork of Karpathy's HackerTube) on the site, with a clickable screenshot panel under
Bvby Ash. The built feed (`lovespark-depth-feed` 0.8.0, `site/index.html`, one self-contained file) is served at
`depth-feed/`; a new Learning section follows Music on the home page with a Win98 card reusing `.music-panel-art`.
Panel image: Playwright shot of the live feed at 1280x720 @2x, downscaled to 1280x720 webp (100 KB).
**BUG (checker):** the first gate on `depth-feed/` flagged 21 "text on text" (HN quote over the Watch / Save / Not
for me buttons) at every width. The screenshot showed no overlap: the quote is clamped to 3 lines with
`overflow: hidden` (box bottom 924 px, buttons from 930 px), but the checker read the hidden lines' rects as painted.
**Fix:** `check_page_layout.py` clips each text rect to its overflow-hiding ancestors. Proven on a test page: the old
checker flagged a clamped paragraph 3 times, the new one 0; a real absolute-positioned overlap still fails at all widths.
The checker also now reads a `select#theme` picker, so all 7 Depth Feed themes are covered (it saw only 1).
**RSI:** one false-positive round (~5 min) -> overflow clip ignored -> clipped in the checker, test page above.
**Files:** index.html, depth-feed/index.html, images/learning/depth-feed-panel.webp, scripts/check_page_layout.py

## 2026-12-04: ITER: Bvby Ash card says what she is
Joona: "For Baby Ash, say Baby Ash is a Love Spark project built with Claude to exercise creativity and vibes", then
"Lovespark Art project". The home-page card now opens "Bvby Ash is a LoveSpark Art project built with Claude to
exercise creativity and vibes." before the club-set line (name kept in its on-site spelling, Bvby).
Checks: page layout 0 problems over 49 (7 themes x 7 widths); card read on desktop in the preview.
**Files:** index.html

## 2026-12-04: BUG: merge_pr.sh could merge a commit it had not verified

**Seen on PR #81:** after a push of `fc6f956`, the script printed "verified 940113c: merging PR #81" and the merge commit `14c462c` has `fc6f956` as its parent. No harm this time: `fc6f956` had its own clean passing run. But the gate named one commit and merged another.
**Root cause:** the script reads the PR head from `gh pr view` (GitHub had not caught up with the push made seconds earlier), checks `.verify/<that sha>.json`, then calls `gh pr merge`, which merges whatever the head is at that moment. Nothing tied the two together.
**Fix:** `gh pr merge --match-head-commit "$head"`: GitHub refuses unless the head is the verified commit.
**Status:** partial. The flag is GitHub's own guard; there is no regression test here that replays a stale head.
**Also from #81:** `BUGS_AND_ITERATIONS.md` conflicted twice in an hour as main moved (#80, #82); `.gitattributes` now merges it by union locally. The ten-minute full layout check is the window main moved in: run the gate and merge straight after it.
**RSI:** #81 took 3 merge attempts and about 25 min after approval -> main moved twice under a ten-minute check and the log conflicted each time -> union merge for the log (done), head-match on the merge (this entry).
**Files:** scripts/merge_pr.sh
## 2026-12-04: ITER: Holo Mochi tagline in the theme's own pearl palette, not a rainbow
Joona: "Have it match the color schemes of the holomochi. We don't have really strong orange. It's like a light
yellow ... This looks like the rainbow flag for me, and I don't like that." The #79 foil used five saturated hues
(#f0368f, #f26b3a orange, #9461f5, #2f86f0, #14b893) in spectrum order: a flag, and an orange the page doesn't have.
Now: the page's five clouds one step deeper (pink #f7b3d9, sky #a9cdf5, butter #f6dc9a, lavender #c6aefb, mint
#a9e6c8) in pearl order (not spectral), repeating every 50% so the 10 s slide loops seamlessly, with a 0.75 px keyline
in the theme's violet ink (#6d35d8, 6.9:1 on #efe4ff) as the letters' edge. First draft of the stops was in spectrum
order and not periodic (the loop would jump); caught reading the stops before the first shot.
Checks: full-res tagline at 3x (three moments of the slide, desktop + phone) and 1x inspected; layout 0 problems over
49 (7 themes since the quick-toggle merge, x 7 widths).

## 2026-12-04: BUG + ITER: basalt / cream were slow to switch; one-click basalt / cream pills; retro back as an archive

**Reported by Joona:** switching to the classic themes "takes forever to load for the Ankh"; "I want Basalt and Cream to be on the left ... with that diagonal straight line ... you can just click on one of them. And then the drop-down menu will be the 4 Korean themes along with our 2 classical themes. And have the original one as well listed in the classic ... the retro one ... the arcade version ... as an archive"; "optimize for performance and latency".
**Root cause (slow ankh):** basalt and parchment ("cream") paint their ankh and glyph-ink section-title tiles from CSS backgrounds gated on `html.theme-basalt` / `.theme-parchment`, so the files (122 + 110 KB PNG each theme) only started downloading at the click, at the same moment as the theme's 781 KB wordmark video, which took most of the bandwidth. Measured on lovespark.love: **2.13 s** from switch to ankh.
**Fix:**
- The four images are lossless WebP now, pixel-identical to the PNGs (premultiplied max diff 0): 232 -> 101 KB per theme. The PNGs are deleted; `scripts/make_glyph_ink_tiles.py` writes WebP, so a regeneration cannot bring them back.
- `themeWarm()` in script.js fetches and decodes a theme's images and fonts (Cinzel / Cormorant; retro: its sheet and Press Start 2P). Basalt and cream are warmed at idle after load (`requestIdleCallback`, 1.5 s timeout; skipped on Save-Data or 2G), any theme on hover / focus of its pill or when the menu opens. The switch waits for its theme to be warm (capped at 1.2 s) before the wipe, so the circle opens on the finished theme and the video no longer races the art.
- Header: `basalt / cream` pills left of the dropdown (one click; the pressed one is underlined). Dropdown: the four Korean themes, then Classic: basalt, cream (key stays `parchment`), retro (archive). Bubblegum and kawaii left the menu; a saved one opens Holo Mochi (their CSS stays, the Korean themes are built on the bubblegum skin). On phones up to 400 px the dropdown pill shows the first word of the name ("gingham") so the bar stays one row at 320 px.
- Retro restored from `archive/styles-retro.css`: loaded only for a visitor who picks it (the head writes it in, render-blocking, for a saved retro; otherwise `themeWarm`). Its sparkle field, cursor trail and starburst (deleted 2026-10-25, restored from 929a199) are built only while retro is on and removed on a switch away. The starburst now sits in `.heart-orb`: the hero has grown since October and centring it on the hero put it behind the link buttons.
**Defect found on the way (blast radius):** `sparky-brain/index.html` carried its own copy of the old head script, which rewrote a saved `retro` to `basalt` in localStorage, so opening that page would have thrown away a visitor's retro choice. It now only reads the key.
**Check:** `verify_site.py` now also clicks the basalt / cream pills, records `apply_ms` (click until the theme's class is on <html>) and `late_art` (ankh or glyph-ink bytes over the network after the click; an HTTP-cache hit, transferSize 0, does not count), and fails on any late art or a non-retro apply over 250 ms. On main before this change it fails 6/6 basalt + parchment switches (art fetched after the click); on this branch 0.
**Measured (local, 3 runs, load average 7-10 on the MacBook):** apply median basalt 118 -> 126 ms, parchment 122 -> 118 ms (the View Transition dominates both). Max frame gap per switch: same spread on main and branch under the same load (both had single 133-167 ms outliers, also on themes this change does not touch).
**Verified:** `check_page_layout.py /` 0 problems over 49 combinations (7 themes x 7 widths, 2560-360 px). Its first run failed 2: at 360 px in retro, two card titles added since October ("Glyph Grid Studio ▦", "Sparky Reads · Web 🌐") were wider than the pixel-font title bar and cut off; retro's titles now wrap up to 400 px (`archive/styles-retro.css`). Also: header measured at 320 px in all 7 themes x 6 names: one row, >= 8 px between controls, 32 px targets, no sideways scroll; screenshots of basalt, cream, the open dropdown and retro (hero, music, peeks, repos, suite) at desktop, gingham at 320 px.
**RSI:** ~2 h -> the slow ankh shipped because verify_site.py ran against a local server, where a 122 KB file arrives in 5 ms; nothing measured when theme art is requested -> `late_art` is now measured and gated, and fails on the old code.
**Files:** index.html, script.js, styles.css, archive/styles-retro.css, sparky-brain/index.html, scripts/verify_site.py, scripts/make_glyph_ink_tiles.py, assets/{hero-ankh-beige,hero-ankh-ink,glyph-ink-basalt,glyph-ink-parchment}.webp (PNGs removed)

## 2026-12-04: ITER: glints become flickers of the specks themselves
Joona: "The stars seem out of place, so let's just have like little flickers of what we have. The stars just don't fit
into the Dyson swarm, like the diamond stars." The four-point stars were a new shape the swarm has nowhere else. Now a
glint mote is the same square speck, up to 1.4x larger and in the swarm's lit colour at the peak of its flash: the same
language as the orbits' own glints. check_swarm 36/36; layout 0/56.

## 2026-12-04: ITER: the ascent as glitter x space dust (shipped with the ascent below)
Joona, on the preview: "yes do it but make it more intricate and half of them 50% smaller / think glitter x space dust".
300 motes at full width; every other one is dust at half size and steady, the rest are glitter flakes whose alpha
flashes (cubed sine, each its own rate); a quarter of the flakes are glints, a tapered four-point sparkle in the swarm's
lit colour that grows with the flash. Paths swirl a few px as they climb (x only, so the below-the-heart guarantee
holds). First glint shape was a flat plus sign: read as clip-art, replaced by the tapered star.
Checks: check_swarm 36/36; layout 0 problems over 56. Cost (CDP TaskDuration, 1440x900, Holo+Neon, 12 runs of 5 s
each): live median ~87 ms/s, this ~95 (+9%).

## 2026-12-03: ITER: the ascent, the wordmark feeds the swarm
Joona: "i want the dispersion effect thats floating upwards from the lovespark letters to be stronger so it appears
that the dyson swarm is forming or being appended from it". The rising glyphs were baked into the wordmark video, too
faint to read as a link. Added a third swarm canvas (.dyson-rise, between the back orbits and the heart): ~230 motes
at full width (scaled with the swarm) lift off the top of each inked column of the wordmark (MARK_TOP, measured from
hero-pastel.jpg), rise on a Bezier, change from the wordmark's ink (--mark-ink) to the swarm's ink, dock on a lower-arc
orbit point below the heart's tip, ride the orbit 1.4 s and fade into it. The whole path stays below the heart (the
control point sits between letter and dock in height). First pass used line tails: they read as map pins, replaced by
two ghost specks per mote.
Checks: check_swarm.py now reads the ascent canvas too (held to heart/bar/edge, exempt from the wordmark rule since it
starts on the letters): 36/36 clean; a copy with docks allowed beside the heart fails 0/36 (inHeart 20+). Layout 0
problems over 56. Cost (CDP TaskDuration, 1440x900, Holo+Neon, 2x6 runs of 5 s): main median ~82 ms/s, ascent ~88.

## 2026-12-03: ITER: swarm v6, the #77 armillary solved around the heart; Holo tagline in holographic foil

**Asked by Joona:** "the dyson swarm is also simplistic i prefered the old design", then "make the old design but correct the ui and make it even more intricate"; and "holo mochi colours are light and bright and the good vibes only doesn't utilize all of them nor reflect that".
**What:**
- Swarm v6: the #77 look (orbits each at its own tilt, crossing like an armillary sphere), now 9 orbits (#77 had 7, v5 had 4). Each one is solved around the heart instead of drawn through it. `layout()` finds the flattest ellipse that still holds the heart's real silhouette plus 12 px. The silhouette is the ink of all 108 frames of heart-pulse.mp4, as row extents. The solver then lowers an orbit's tilt until it clears the site bar and the wordmark, and fits the widths to the screen. v5's depth bands and collector trains are kept.
- Mirrored pairs all crossed the vertical axis at one point under the heart, a knot (an ellipse is symmetric through its centre, and every orbit hugged the heart's tip). Fixed with a ladder: pairs are taken in order of their natural crossing, and each is pushed at least 11 px beyond the pair inside it. The crossings now weave into a lattice.
- The heart's measured silhouette replaced v5's ink box. The real ink spans y .19-.70 of the frame, not .10-.70; the .10 came from stray specks.
- Holo tagline: holographic foil in all five page hues (pink, peach, violet, sky, mint), two cycles across a 200% band, so every frame shows all five as it slides. A thin plum keyline holds the letters; the bright hues are 2.0-3.1:1 on the ground, below 4.5:1 for 16-22 px text, a trade made for the foil look and stated here. The shimmer is stepped at 20 updates/s: at 60 fps it cost ~20 ms of main thread per second, stepped ~1.
**Defects found on the way:** the knot (above); the shimmer did not move, because the shared Korean rule's `background` shorthand reset `background-size` (fixed with specificity); with one cycle across the band only half the hues showed at a time.
**Check:** `check_swarm.py` now tests the heart's silhouette (not its box) and also fails on any pixel over the wordmark. On the #77 swarm it fails 36/36 (up to ~2,200 pixels in the heart); v6 passes 36/36, with at least 18 px between the swarm and the heart and 13 px below the bar.
**Cost:** main thread per second, Holo, hero in view, 3 runs each (headless Chromium, 2x DPR): v5 97-100 ms, v6 107-110 ms. v6 with the shimmer off: 102-110 ms.
**Verified:** check_swarm.py 36/36; check_page_layout.py / 0 problems over 56 combinations; screenshots of the Korean and classic pink themes at 1440 and 390 px, and the tagline at 3x over time.
**RSI:** ~1.5 h -> the knot and the unstepped shimmer were both found only by looking and measuring -> both measured now (crossings by eye; a frame-cost budget in verify_site.py would catch the shimmer class, not built yet).
**Files:** script.js, styles.css, scripts/check_swarm.py

## 2026-12-03: BUG + ITER: the swarm crossed the heart (worst on phones); swarm v5 in 3D; Korean taglines

**Reported by Joona:** "ui is broken" (a tangled swarm), then "make the visual for the dyson swarm be 3dimensional keeping this existing work and not cross through the heart", then "this current ui is not sota if we are making mistakes, the public will call it slop, but what we create is art". Also: "Good Vibes Only" in each Korean theme's own colours, and the basalt hieroglyph in place of the sunglasses emoji.
**Root cause:** the swarm was sized from the window (`innerWidth / 1150`) and the heart was not. On phones the orbits shrank to 42% while the heart stayed 240 px, so every orbit ran straight through it. A second bug at the source: under 760 px the orb is 200 px but the heart video stayed 240 px and spilled out of its own box. The seven crossing orbits of #77 (and v4's mirrored pairs) also tangled at their ends.
**Fix:**
- Rings are sized from the heart's measured ink (x .237-.758, y .100-.702 of the heart-pulse.mp4 frame): four nested rings on one centre, each one's on-screen half-height 1.25-1.5x the ink's, so no two orbits cross and none crosses the heart. The front arc passes below it, the back arc above and behind. Widths fit the viewport, and the tallest ring is capped at the room under the sticky site bar.
- Depth carries the 3D: six depth bands. Near arcs are heavier and in the ink colour, far arcs are hairline in the star-lit colour. Collectors fly in tapered trains and grow as they come toward the viewer, and the whole system breathes with a shared ~1.3 deg tilt.
- Phone heart sized to its 200 px orb.
- Korean taglines: a gradient in each theme's own inks, and the 𓈗 hieroglyph (as on basalt) for the emoji. The gradient stops are ≥ 3.4:1 on the page ground.
**New check:** `scripts/check_swarm.py` reads the swarm's rendered canvas pixels in the 6 swarm themes x 6 widths (1440-360), at 4 moments of the orbit each. It fails on any pixel inside the heart's ink, under the site bar or off screen. On main before this fix it failed all 36 cases (~2,400 swarm pixels inside the heart per case); after it, 36/36 clean.
**Also fixed (flaky checks):** `verify_site.py` failed a run on `ERR_CONNECTION_RESET`, the same flake as the earlier one-off "image failed" flags. The cause: Python 3.13's `ThreadingHTTPServer` listens with a backlog of 5, and Chromium's parallel requests overflow it. `check_gallery_panel.py` already had the fix (backlog 128); it is now in `verify_site.py`, `check_page_layout.py` and `check_swarm.py` too.
**Verified:** `check_swarm.py` 36/36; `check_page_layout.py /` 0 problems over 56 combinations; screenshots of the 4 Korean and 2 classic pink themes at 1440, 390 and 360 px, read at 2x.
**RSI:** ~1.5 h -> the phone crossing shipped because the swarm was only ever looked at on desktop -> fixed at the source (sized from the heart) and enforced by check_swarm.py at six widths.
**Files:** script.js, styles.css, scripts/check_swarm.py

## 2026-12-03: ITER: Korean themes get the glyph field and teal marks; a new Dyson swarm; UI pass

**Asked by Joona:** "all korean themes need the glyph grid background like we have in tforge and make the heart and lovespark teal coloured transluscent teal"; then for Gingham Sticker change the heart and text colour; make the Dyson swarm "more detailed and more intricate because it's hard to see what it is right now"; and a final UI pass.
**What:**
- Glyph field (the Forge Notebook / T-Forge hatching canvas, `assets/glyph-field.js`) now runs in all four Korean themes, in the notebook's kr-* inks.
- Hero heart and wordmark: translucent teal in Holo, Seoul and Neon; Gingham in its deep berry sticker ink, since teal fought the pink check. Done with SVG `feColorMatrix` filters in index.html, not chains of CSS hue filters. Alpha is 6 x (0.865 - luminance): the videos' ground (luminance ~0.90, measured on the posters) goes fully transparent and the ink takes one exact colour, so no blend mode is needed and no box can show.
- Dyson swarm rebuilt on canvas. Before: 180 dots on three flat spinning circles. Now: seven inclined orbits, each crossing the others, 630 collector panels projected from 3D. Each panel keeps facing the star, showing its lit face behind the heart and its dark back in front, with a glint when square-on. Kepler speeds, a slow sway, dust. One canvas sits behind the heart and one in front. Colours come from `--swarm-ink`, `--swarm-lit` and `--swarm-path` per theme; the Korean themes light their panels teal.
- `.hero` no longer makes a stacking context in any theme. Before, the heart video blended against nothing and its pale frame hid the swarm in a square round the heart. Kawaii's heart now blends with `darken` like the other pinks.
**Defects found on the way:** first swarm too chunky and crossing the wordmark (fixed: finer panels, nodes kept within ~30deg of level); hue-rotate teal read grey or mint and Neon murky green; faint frame-edge bars and a rounded square under Neon's glow (fixed: tighter threshold, no glow).
**Cost:** the unbatched swarm took ~110 ms of main thread per second (headless Chromium, software canvas, 2x DPR). Batched into ~15 draw calls per frame, drawn at 24 fps, capped at 1.5x DPR, with canvases sized to the swarm's real extent, it takes ~44 ms/s. Whole page in Holo: 178 -> 112 ms/s (main: 37, which has neither the field nor the canvas swarm in Holo).
**Verified:** `check_page_layout.py /` 0 problems over 56 combinations (8 themes x 7 widths); `verify_site.py --runs 3` VERIFY OK, switch frame gaps 50-67 ms medians. New `--quick` mode (1440, 768, 390 px): 24 combinations in 106 s, for tuning loops. `verify_site.py` now expects the field on in Korean themes. Screenshots read for every theme's hero, six sections per theme at 1440 and 390 px, and Neon's edges at 3.5x brightness.
**RSI:** ~2 h -> the swarm's first cost was only found by measuring -> a per-second main-thread budget check for the hero could join verify_site.py (not built yet).
**Files:** index.html, script.js, styles.css, scripts/verify_site.py

## 2026-12-03: ITER: theme dropdown with the four Korean themes, Holo Mochi by default

**Asked by Joona:** put the lovespark.love theme changes into a dropdown, replace kawaii and bubblegum with "our other korean themes", have Mochi open by default, and list the four Korean ones first, then the old ones.
**What:** the four pills became one menu button (`#theme-toggle`, WAI-ARIA menu button: arrows, Home/End, Escape, click outside) opening Korean (Seoul Y2K, Gingham Sticker, Holo Mochi, Neon Usagi) then Classic (basalt, bubblegum, parchment, kawaii). A visitor with no saved theme now opens on Holo Mochi (was basalt); saved choices and the old 'candy' migration still work. The Korean themes wear the bubblegum glass skin: every `html.theme-bubblegum` rule became `html:is(.theme-bubblegum,.theme-kr)` (same specificity) and each `html.theme-kr.theme-kr-*` block sets the skin's tokens, colours from forge-notebook's kr-* themes. Pills styled by `.is-active` instead of `aria-pressed`.
**Defects found and fixed before shipping:** menu rows wrapped under the site's wide letter-spacing; Neon Usagi showed the pale hero videos as a white blob, then as black patches (the hero is its own stacking context, so the blend had nothing under it: flattened like basalt and parchment, videos inverted and screened); the glass gloss washed Neon cards grey; Holo and Seoul showed a pink box round the hero marks (`darken` against a lavender/blue ground: contrast clips the video ground to white and `multiply` drops it).
**Checks changed:** `verify_site.py` drives the dropdown through all eight themes and checks the menu closes on the picked theme. `check_page_layout.py` reads the dropdown's themes, checks the open menu (every option on screen, one line, unclipped: fails 14 times on the first draft's wrapped rows), and now skips text in closed `<details>` and 1px screen-reader text: on `main` the home page gave 2,443 false flags in one theme, now 0.
**Verified:** `check_page_layout.py /` 0 problems over 56 combinations (8 themes x 7 widths); `verify_site.py --runs 3` VERIFY OK, switch frame gaps 42-58 ms medians (main: 34-67); keyboard flow and saved-theme migration tested in Playwright; screenshots read for every theme with the menu open at 1440 and 390 px; text contrast 5.1:1 or better in all four Korean themes. Image-decode flags in the layout check vary run to run (different files each time, all decode in PIL): a flaky local fetch, not this change.
**RSI:** ~1.5 h -> three rounds on Neon's hero blend found only by looking at screenshots -> the hero-mark look per theme is still checked by eye; no automated check yet.
**Files:** index.html, script.js, styles.css, scripts/verify_site.py, scripts/check_page_layout.py

## 2026-11-30: ITER: LoveSpark Publisher page and privacy policy

**Asked by Joona:** "Yes, add it" (a privacy page, so Google lets the upload app leave testing), then "Do whatever is the best practice. You are the architect, so you choose."
**What:** `publisher/` (what the app is) and `publisher/privacy/`; Google's Branding page asks for both on one domain. Static, no trackers, system font, light and dark. Not linked from the home page.
**Facts checked:** token files are owner-read only; upload records live in private repos; AI assistants see channel data (the first draft said it goes only to Google, which was not true).
**Verified:** `check_page_layout.py` 0 problems over 28 theme x width combinations (and 54 on a planted overflow); screenshots read in light desktop, dark desktop and dark phone; text contrast 6.4:1 or better. The check now accepts pages without a font picker.
**RSI:** 20 min -> the layout check assumed a font picker -> handled.
**Files:** publisher/, scripts/check_page_layout.py

## 2026-11-30: BUG: the world panels implied real people teach the lessons, and ran long

**Reported by Joona:** the Korean or Chinese panel says it's "with real people, but it's not real people. It's AI that we're going to have in the game"; the other worlds still need voice models trained; "I feel like it's too verbose, everything."
**Root cause:** the Seoul text said "with real people in real places" (it meant characters at mapped places), and the native-listener lines read as people behind the lessons.
**Fix:** the stories of Kotoba Village, Seoul, Ciyu and Morro das Palavras rewritten, 740 words to 285. Seoul and Ciyu say their neighbours are game characters that will be powered by AI; Seoul, Ciyu and Rio list training their voice models as still to do. Captions and images unchanged.
**Verified:** `check_gallery_panel.py` on all four panels, 0 problems over 48 theme x width combinations; screenshots read in basalt desktop and parchment phone; no "real people" or native-speaker wording left in index.html; `verify_site.py --runs 3` before the merge.
**RSI:** 15 min -> copy that names a feature the game does not have -> none automated: one wording case, caught by the owner's read.
**Files:** index.html

## 2026-11-29: ITER: Sneak Peeks first on the home page, then the embedded videos

**Asked by Joona:** "Have sneak peeks appear under the panels first thing, then have the videos that we embedded."
**What:** the home page order is now hero (link panels and the break note), Sneak Peeks, Agentic Repos (the Fleet Dashboard YouTube video), Music, then the rest unchanged. The site bar lists Peeks before Repos to match. The Sneak Peeks block moved whole; no markup or CSS inside it changed.
**Verified:** section order read from the DOM at 1440 and 390 px in basalt and parchment, no sideways scroll; `check_gallery_panel.py gal-sparky` and `verify_site.py --runs 3` (results in the commit); a viewport screenshot read at the Agentic Repos video card. Full-page stitched captures leave unpainted sections blank, so read viewport shots instead.
**Files:** index.html

## 2026-11-28: ITER: Sparky sneak peek tells where Sparky went

**Asked by Joona:** keep the screenshots, and above the first one say what Sparky was first meant to be, that the knowledge side became Sparky Brain on the Mac mini with every device hooked in, that the app likely stays private, that T3 Code is the agent driver he recommends while his fork T-Forge stays private, and that he prefers building to maintaining and marketing.
**What:** a five-paragraph `gallery-story` block at the top of `#gal-sparky`, reusing the Kotoba Village story styles (no new CSS). Links to `sparky-brain/` and https://t3.codes/. "T&#8209;Forge" uses a non-breaking hyphen because the phone width split it after "T-".
**Facts checked:** Joona-t/sparky and Joona-t/T-forge are private (`gh repo view`); T3 Code is MIT, by pingdotgg, homepage t3.codes; device access over MCP on the home network matches the Sparky Brain page.
**Verified:** `check_gallery_panel.py gal-sparky` 0 problems over 12 theme x width combinations, run twice; screenshots read at desktop basalt and phone parchment with all three images decoded at 1600 px.
**Files:** index.html

## 2026-11-22: BUG: the Claudio conga bar was half empty on wide screens, plus a UI pass on the Bvby Ash page

**Reported by Joona:** "The baby clouds that are loading aren't in the full bar."
**Root cause:** the conga track was a fixed 14 Claudios (about 1,600 px, looping at half that), so any window wider than about 1,100 px showed an empty end: 158 px at 1280, 795 px at 1920, 1,445 px at 2560. The layout check only tested up to 1280 px and had no test for an animated strip being full, so it passed.
**Fix:** app.js fills the track with enough Claudios for two widths of the bar (ResizeObserver, so it refills on resize) and sets the loop length from that, keeping the walk speed at 40 px/s at every width.
**Same pass (found by the widened check and by reading screenshots at every width):** at 360 px with OpenDyslexic the footer links did not wrap (page 381 px wide); at 768 to 1024 px the three video cards went 2 + 1 with Slow Light alone at half width (now 3 across from 960 px, otherwise one centred column); the eyebrow pill was cramped when it wrapped; subtitles left one-word orphans; the crew Claudios touched at 768 and 360 px; the YouTube button's arrow wrapped onto its own line; the content column grows to 1,360 px on screens 1,800 px and wider.
**Check made stronger:** `check_page_layout.py` now covers 2560, 1920, 1280, 1024, 768, 390 and 360 px, and fails when a strip marked `data-check-full` has more than 120 px empty at either end at any sampled moment. On the live code it failed with 22 problems (the bar in all 24 combinations at 1024 px and wider, the footer at 360 px); after the fix, 0 of 42.
**Verified:** five full runs of `check_page_layout.py` (42 combinations each) and `verify_site.py --runs 5`, results below in the commit; screenshots read at 2560, 1920, 1024, 768 and 360 px.
**Files:** bvby-ash/index.html, bvby-ash/styles.css, bvby-ash/app.js, scripts/check_page_layout.py

## 2026-11-22: ITER: Music panel on the home page and a Bvby Ash page

**What:** a "Music" section after Agentic Repos with a Bvby Ash window card (the booth banner, "Enter the club") linking to the new `bvby-ash/` page. The page embeds all three public videos on @bvby_ash (Aura Festival Version, Six Seven Claudios, Slow Light) behind click-to-play facades (youtube-nocookie, nothing loads from YouTube until play), and is built around new art: a hand-drawn SVG chibi of Bvby Ash (green hair, rainbow visor, chrome headphones, waving), pixel Claudios in shades doing the six-seven (orbiting the stage, a conga line, a seven-piece crew with real Japanese role words), a spinning holographic disc, an EQ, kana glyph rain (real words only: 音楽, 夢, 愛, 光, オーラ, 踊れ, 六七, 電波) and a Y2K grid floor, all timed to 128 BPM. Two themes from the anime-design skill (Cyber Night = NEON, Kawaii Day = KAWAII gingham) and a font picker (theme / OpenDyslexic / Atkinson). Motion is off under reduced motion; the glyph rain pauses when the tab is hidden.
**Bug found before shipping:** on a 390 px phone the first draft scrolled sideways by up to 28 px, because the floating Claudios swing past the stage edge. Fixed with `overflow-x: clip` on `main`. Also the crew row stranded one Claudio on its own line at 390 px (3 columns for 7); now 4 columns down to 340 px.
**New check:** `scripts/check_page_layout.py` (sideways scroll sampled while animating, text on text, text out of its box or off screen, images that fail to decode) over every theme and font the page offers at 1280/768/390. It failed on the draft (6 problems, all six 390 px combinations) and passes on the fix (0 of 18). Its first version ran with reduced motion and missed the overflow; it now runs with motion on.
**Verified:** `check_page_layout.py` 0 problems over 18 combinations; home page Music panel in all four themes at 1280 and 390 with no sideways scroll and no page errors; `verify_site.py` OK; screenshots read in both page themes at 1280, 768 and 390.
**Files:** index.html, styles.css, images/music/, bvby-ash/, scripts/check_page_layout.py

## 2026-11-20: ITER: Forge Notebook logs seven models on one coding test, and speed round 2

**What:** a new section "Seven models, one coding test" after the 20-task eval: a chart of tasks passed out of 60 for Qwen3.8-27B (58), Qwen3-Coder-Next (53), Qwen3.6-35B-A3B (52), gpt-oss-20b (47), Qwen3.5-9B (38), GLM-4.7-Flash (34) and Qwen3.5-4B (28), a table with runs, seconds per task and tokens/s, what it shows, the four Qwen3.8-27B GGUF builds from speed round 2, and what is not like for like. Fourteen timeline entries for 2026-11-20, three rows in Mistakes, rows in the three model tables, three items in Still open, the date range in the header, a contents link and the sources line.
**Sources:** the run logs on the Forge (`forge-work/model-eval/night2/run.log`, each model's `-eval.jsonl` and `-speed.log`, `speed2/TABLE.md`); per-run counts recomputed from the JSONL. Joona's two requests are quoted from the session transcript with their times (02:03, 04:34).
**Changed before publishing:** the layout audit found 8 near-misses (each table's note sat 10 px inside its table's edge); the notes moved out of the cards as `col note`, as tune 4 does. At 375 px the first draft's tables were 558 and 422 px wide in a 341 px card; engine and card count moved under the model name and the headers were shortened, and both now fit at 375 and 390 in the serif font (the page's older tables overflow by up to 985 px and scroll inside their cards).
**Verified:** `check_svg_diagrams.py` 0 problems over 126 theme x font x width combinations, and 7 problems when the new chart's right margin was cut to 20 (so the check covers it); layout audit 0 problems in 16 measurements at 1440/1280/768/375 in every theme; section read at 1440 cream, 1440 basalt and 375.
**Files:** forge-notebook/index.html

## 2026-11-17: ITER: tune 4 says one run settles nothing about the guide, and names what comes first

**What:** a closing block "One run settles nothing about the guide" — the run was a single fixed pass, the guide is written to be run as a loop, and that part was not used, so the verdict above is about this run and not about the method. With it, Joona's call: harness engineering on his own real use cases, outside tests, exploring workflows with different orchestrations on harnesses customised for them, before any more guide-driven tuning. Two matching items in Still open and a 05:25 decision entry in the timeline.
**Why it matters:** without it the section reads as a verdict on someone's published method from one hour of measurement on one machine.
**Verified:** `check_svg_diagrams.py` 0 problems over 126 combinations; `verify_site.py --runs 3`; section read at 1440 and 375.
**Files:** forge-notebook/index.html

## 2026-11-17: ITER: the tune 4 section says what the run actually was — a test of a public guide

**What was missing:** the section published an hour earlier was the numbers alone. The run was a test of someone else's method, and the page did not say so beyond one credit line at the end. Added: what the guide is and who wrote it (a card with the repo, author, licence and its own RTX 3090 figures, marked as the author's and not comparable with ours), Joona's question that started it ("is there any merit to it though and us optimizing our own local model with vLLM"), what the read-through found (already our practice / missing from our tuning / not for this machine), six reasons the run was planned the way it was, and a closing "So, was there merit?" with Joona's follow-up and the verdict. The 02:35 timeline entry and the models-table row now name the guide too.
**Where it came from:** the Forge session rewrote its handoff note in the brain at 04:28 with this content, after its first branch had already been published from the Mac mini. The note's own state line said "NOT published", which was wrong — it could not see that its branch had been merged, because the clone it was written in had been deleted.
**Checked before publishing:** the repo's owner, single commit (`fda968e`, 2026-11-16) and MIT licence from the GitHub API; the 96.2 / 141.1 figures against its README's own results table; "leans on Intel Arc" against the body of the skill (21 Intel/Arc/XPU mentions against 9 NVIDIA/CUDA/RTX, and nothing on two cards over PCIe).
**Verified:** `check_svg_diagrams.py` 0 problems over 126 combinations; layout audit 0 problems in 20 measurements at 1440/1280/768/375; `verify_site.py --runs 3`; section read at 1440 light, 1440 dark and 375.
**Files:** forge-notebook/index.html

## 2026-11-17: ITER: Forge Notebook logs tune 4, the 165 tokens/s plateau is prompt reading

**What:** a new section "The 165 plateau: reading, not writing" after vLLM tuning (whole-request against writing-only chart, the split table, the MTP draft sweep, the prefix cache result, the predictions written before the run, caveats), four timeline entries for 2026-11-17, one row in the models task table, and three new items in Still open in place of the answered one.
**How it got here:** written on the Forge as a local branch (the Forge has no GitHub credentials), fetched over SSH from the Mac mini, reviewed there against the run's own log (`tune4.log`, 77 median lines, all with 0 errors) and published from the mini.
**Changed in review:** "MTP off is 2.6% below the controls' median" replaces 2.8% (154.6 against 158.7); the models row names the reasoning levels from the session transcript (Fable 5.2 high, Opus 5.5 agent medium); the Ollama reading speed in Still open now names its prompt and links the section it comes from.

## 2026-11-17: BUG: review "corrected" a right figure into a wrong one (2,960 to 2,971), shipped for 9 minutes

**Symptom:** in the Still open list, "Ollama's Q8 build read 2,960 on the same cards" was changed to 2,971, merged in PR #55 (`46b6272`) and live from 04:04 to 04:13.
**Root cause:** I grepped the brain's result notes for 2,960, found only 2,971 (the 2026-11-11 Ollama MTP A/B long prompt, 13,655 tokens), and called the figure unsourced. 2,960 is this page's own engines table, line 542: Ollama Q8 reading a 13,635-token prompt on 2026-11-12. I searched the brain and not the page I was editing.
**Why it was missed:** the grep was for the digits alone across other files; the page under the cursor was never searched, and the sentence read as plausible either way.
**Fix:** 2,960 restored, with the prompt length and a link to the section it comes from, so the next reader does not have to search for it.
**Prevention:** before changing any number on a page, grep that page for the figure first; if the page itself states it, that is the source. Candidate check: a figure in prose that appears nowhere else in the repo and in no cited log is the one to question, not one the same page tabulates.
**Verified:** `grep -o '2,96[0-9]' forge-notebook/index.html` returns both figures in their own sections; checks re-run on the fix (see below).
**Files:** forge-notebook/index.html
**Verified:** `scripts/check_svg_diagrams.py`: 0 problems over 126 theme x font x width combinations; layout audit of the new section and the day tiles: 0 problems at 1440, 1280, 768 and 375 px; `scripts/verify_site.py --runs 3` on the PR head (see `.verify/`).
**Files:** forge-notebook/index.html

## 2026-11-14: BUG: the "Go to a day" card was a third empty and its halves did not line up

**Symptom (Joona, screenshot):** "make better use of the ui it is not aligned and so much empty space." The card had a short text block and day chips pinned left, a month grid pinned right and nothing between them.
**Measured:** 37% of the card was one empty rectangle (376 x 284 px at 1280 and 1440 wide); the two halves' first lines started 9 px apart; one half held 160 px of content, the other 276 px.
**Root cause:** a fixed-size widget (a 290 px month grid) was put in a box 1,048 px wide, with a second control for the same action beside it. It was only looked at in an 800 px pane, where the gap is smaller, and shown as "acceptable for a preview".
**Fix:** the card is replaced by one tile per day with entries, stretched across the row and sharing the page's left and right edges with the contents bar above. Each tile shows the weekday, the date, the entry count, the first and last time and the day's most common kinds. Tiles are equal height (short month names, one chip row); two per row on a phone. The month grid stays only behind the corner Dates button, so each action has one control per block.
**Prevention (the instrument):** a measuring script, kept with the assistant's design skill outside this repo, fails a block for dead space, lopsided columns and near-miss alignment at 1440, 1280, 768 and 375 px. It reports 8 problems on the old card and 0 in 12 measurements on the new one, also in the light, gingham and neon themes.
**Verified:** `scripts/verify_site.py` on the PR head (see `.verify/`); tile and corner-calendar clicks land the day heading 16 px from the top; Joona approved the preview.
**Files:** forge-notebook/index.html

## 2026-11-14: ITER: Forge Notebook says what Zenith is and links its repository

**Change:** Joona: the notebook should explain Zenith and link the official repo so an outside reader can learn more, with a one-line description in brackets. The section "A loop against a single agent" now links Zenith to github.com/Intelligent-Internet/zenith and describes it in one bracketed line; the 13:40 timeline entry carries the same link.
**Source:** the URL and author come from the harness's own `pyproject.toml` on the Forge (Repository, authors); the repository is public and answers 200.
**Verified:** `scripts/verify_site.py` on the PR head (see `.verify/`); both links checked on the live page.
**Files:** forge-notebook/index.html

## 2026-11-14: ITER: Forge Notebook gets a click-a-date calendar

**Change:** Joona asked for a menu by date, "a small calender or such", to navigate quickly without scrolling. A "Go to a day" card under the contents shows a month grid (days with timeline entries are boxed, with their entry count) and a row of day buttons; a Dates button fixed in the bottom-right corner opens the same calendar from anywhere on the page. Each click lands on that day's heading in the timeline. The calendar is built from the timeline's own entries, so new days appear by themselves; day names are computed instead of kept in a hand-written list.
**Decisions:** the jump is instant (a smooth scroll took more than 2.8 s to cross the page); if a kind filter hides the picked day, the filter resets to All; weeks start on Monday.
**Verified:** grid, day buttons and corner button each put the day heading 16 px from the top at desktop width and at 375 px; no sideways scroll, no console errors; clickable text at least 5:1 against the card in all six themes; `scripts/verify_site.py` on the PR head (see `.verify/`). Joona saw the preview before it went live.
**Files:** forge-notebook/index.html

## 2026-11-14: ITER: Forge Notebook logs the paused loop-against-single-agent matrix and its scope rule

**Change:** Joona asked for the current results in the notebook with what had finished, his view of the tasks, and a rule about what the notebook is for. New section "A loop against a single agent" (40 of 90 runs finished before the pause: the local model alone 8 of 9 at a median of 45 s; the Zenith loop with Haiku at low 4 of 9, Sonnet at low 9 of 9 at 557 s, Opus at low 9 of 9 at 344 s, Haiku at medium 2 of 4), 11 timeline entries for 13 and 14 November, three "Still open" items, and under "Adding entries" the rule that the notebook is for training and research on the Forge and other work on the machine is never added.
**Source of the numbers:** the matrix's own run records and log on the Forge, read after the pause; the two memory checks' result lines.
**Verified:** the export differs from the live page only by these additions; `scripts/verify_site.py` on the PR head (see `.verify/`).
**Files:** forge-notebook/index.html

## 2026-11-13: ITER: tab icon is the fire triangle with the eye

**What:** lovespark.love's browser-tab and home-screen icon is now the alchemical fire triangle with the eye 𓁿 and its beams inside (the T-Forge mark), in rose `#e05a68` (Joona's request). Before this the homepage, OpenAI Watch and both AI Signal pages set no icon and there was no root `favicon.ico`, so browsers showed their blank default.
**How:** `scripts/build-favicon.py` draws `favicon.ico` (16/32/48), `favicon-16.png`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`. Tab sizes are the mark alone on a transparent background with heavy strokes; home-screen sizes sit on a basalt tile. The eye is fitted at the largest size clear of the triangle's stroke and the script fails if it cannot. The four pages without an icon link to them; Forge Notebook, Sparky Brain and Bambu A1 keep their own.
**Verified:** looked at 16 and 32 px on a light and a dark tab bar: the triangle reads at both, the eye and beams at 32 px; at 16 px the eye is a small shape (the size limit). `scripts/verify_site.py` on the PR head (see `.verify/`).

## 2026-11-12: BUG: the verify gate could measure a server other than the tree it signs off

**Symptom:** `scripts/verify_site.py` defaulted to `http://localhost:8766`. On the Mac mini, 8766 is the fleet dashboard (bound on all interfaces), and a site server bound to 127.0.0.1 starts beside it without an error, so which server answered was luck. Pointed at a stale copy of the site (bb11076), the old gate measured that copy and wrote its 176 diagram problems against the checked-out commit. A stale copy that happened to be clean would have been a false pass.
**Root cause:** the gate trusted whatever answered on the port and never checked that the pages it measured were the tree it records in `.verify/<commit>.json`.
**Fix:** with no base URL the gate serves the checkout itself on a free port (nothing to start first). With a base URL it first compares the served home page and notebook byte for byte with the tree, and refuses (exit 2) if they differ. Reports now carry `served` and `identity`, and `merge_pr.sh` merges only on `identity: matched`, so older reports and other servers can't pass the gate.
**Proof:** old gate at :8766 crashed after a 30 s locator timeout; at the stale copy it reported the copy's problems as this commit's. The new gate refused both within a second, and passed when serving this checkout itself.

## 2026-11-12: BUG: Forge Notebook labels still crossed by lines; figures broke in wider reading fonts; the check passed them

**Symptom (Joona, screenshot):** in "The machine", the arrows from the vLLM server to both GPUs ran through "no NVLink: card to card over PCIe, 7.7 GB/s". Joona: the text should sit over the arrow with a small break in the line; the page is public and has to look professional.
**Root cause 1 (z-order):** the label had the halo from the earlier fix, but the two arrows were drawn after it, and a halo masks only what is painted before the text. The same held for the chart annotations: the dashed 95 °C limit ran through "llama.cpp", "eval stopped, logger off" and "CPU limit 95 °C"; the memory stems ran through "eval stopped, no checks"; gridlines and series lines ran through value labels in five charts.
**Root cause 2 (fonts):** figure text used the reader's font (`svg text{font-family:var(--text)}`), but every box and label position was measured in EB Garamond. In OpenDyslexic, Lexend or Comfortaa the labels overlapped each other, ran out of their boxes and out of the viewBox (21 to 105 of 126 combinations). Axis titles shared a row with tick labels; in OpenDyslexic the stat tiles made a phone scroll sideways.
**Root cause 3 (the instrument):** `check_svg_diagrams.py` asked whether a crossed label had a halo, not whether the line was painted over it; it tested crossings by bounding box, covered only the three hand-drawn diagrams, two themes, two widths and the default font. It reported 0 problems on the live page while the defect was visible.
**Fix:** one pass after every figure is drawn moves each svg's labels to the end (`labelsOnTop`), so every label paints above every line, band and box and its card-coloured halo cuts the break; all figure text carries the halo. Figures keep the fonts they were measured in (`--fig`, `--fig-display`); body text still follows the reader's choice. `frame()` gives an axis title its own row (top margin >= 30, bottom >= 42) and starts a tick that sits on the y axis at the axis. Annotations moved off the lines they described (temperature band labels above the plot, the gap label into the gap, the power peak label above the peak, the throughput values above their points). Tile values may wrap.
**Prevention (the instrument, v2):** the check samples each line's real path, fails a label that a line crosses when the line is painted after it or the label has no halo, fails overlapping labels and a page that scrolls sideways, and covers every svg figure in every theme and reading font from the page's own menu at 1280, 768 and 390 px (126 combinations). Live page before: 176 distinct problems (v1 reported 0); this commit: 0. Screenshots reviewed in cream, basalt, Gingham and Neon. `verify_site.py` runs it before every merge.
**Files:** forge-notebook/index.html, scripts/check_svg_diagrams.py

## 2026-11-12: ITER: Forge Notebook says, task by task, which model orchestrated and which one built

**Change:** Joona: "also mention if fable orchestrated but opus implemented be specific". The models section gets a table of the nine delegated tasks (chunked eval tools, the agent's vLLM backend, lock test gaps, A/B eval tooling, batches, idle check, clean stop, Primordial and Blitz Swarm on vLLM): who orchestrated and checked, who built, and what the check found, from the agents' briefs and the reviews that followed. It names where Fable wrote the code itself (the backend's core; the lock test after the Opus agent was stopped by a safety check) and what was done by one model alone.

## 2026-11-12: ITER: Forge Notebook names the models behind each task and their reasoning levels

**Change:** At Joona's request a new section, "The models and their reasoning levels", sits after "The machine". It has a chart of which Claude model worked in each session over the two days (Fable 5.2 or Opus 5.5, solid for high reasoning, pale for medium), a table of every session with its model, reasoning level, step count and what it oversaw, a table of the local Qwen builds and their thinking setting, and Joona's own words on how the work was split. Three timeline entries record his model switches (00:19, 02:29, 18:23), and the mistakes table gets the fan-socket advice from the Claude app.
**Data:** taken from the session transcripts, which record the model and effort of every step (a private ledger script on the Mac mini computes the windows; the page carries only lane names, times, model names and counts).
**Before the export:** the diagram label fix that 2f41dff and 0ad8d80 made on the site was ported into the notebook's source first, so this export keeps it (the stale-copy failure from 1427cff). The export differs from the live page only by the new section and a favicon.

## 2026-11-12: BUG: theme switches glitched; a stale copy undid the diagram fix; a verify gate before every merge

**Symptom (Joona):** switching themes on the home page glitched after #41 (glyph field). Separately the Forge Notebook diagram labels were back behind their arrows on the live site.
**Root cause 1 (glitch):** each theme click changes the `<html>` class 4 times (the wipe's `is-theme-wipe` added, theme swapped, helper removed). `assets/glyph-field.js` treated every one as a theme change and reallocated its full-screen canvas (2880x1800 at 2x) up to 3 times per switch, at the start and end of the View Transition wipe.
**Fix 1:** the field compares a theme key (visible | `--field-ink` | `--field-alpha`) and ignores helper classes; a real change re-tints by rebuilding the small sprite atlas into the same canvas; the canvas is reallocated only when its size changes. Reallocations per switch 3 -> 0; re-tint checked (parchment #5d3a23, basalt #e7dbaa). Interleaved A/B in headless Chromium (old vs new script, 8 page loads each, 16 switches into basalt/parchment each, load ~8 on 8 cores): worst frame gap per switch median 63.3 -> 50.2 ms, p75 75.6 -> 58.5 ms; long tasks during switches 2 (max 59 ms) -> 0. Separate (non-interleaved) runs were too noisy to compare while the Mac was busy (load 35-58), so only the interleaved numbers count.
**Root cause 2 (regression):** commit 1427cff (a text edit from another session) wrote the whole `forge-notebook/index.html` from a copy made before 2f41dff, silently undoing the label fix; it went live because nothing ran the diagram check before merging. Fix 2: 2f41dff re-applied (check: 12 problems -> 0).
**Why missed:** #41 was checked by setting theme classes from code, never by clicking the real switcher with its View Transition; no check ran before merges.
**Prevention (the gate):** `scripts/verify_site.py` clicks every real theme pill, measures each switch (frame gaps, long tasks), checks the field and titles per theme and runs `check_svg_diagrams.py`, writing `.verify/<commit>.json`; `scripts/merge_pr.sh` refuses to merge a PR without a clean passing run for its exact head commit. README "Before merging".
**Files:** assets/glyph-field.js, forge-notebook/index.html, scripts/verify_site.py, scripts/merge_pr.sh, .gitignore, README.md

## 2026-11-12: ITER: Forge Lab Notebook, theme button on the date line

**Change:** Joona asked to lift "Change Font & Theme" to the level of the eyebrow date line, keeping its position. The header is a bottom-aligned flex row, so the button sat level with the title; `.theme-picker` now aligns to the top with a -11 px nudge, which centres the 38 px button on the 15 px eyebrow line. Same edit in the notebook source on the Mac mini.
**Verification:** on the live page with the rule applied: button centre 36 px = eyebrow centre 36 px, right edge unchanged (1008 px).
**Files:** forge-notebook/index.html

## 2026-11-12: ITER: Forge Lab Notebook tab icon ✺

**Change:** Joona asked for ✺ as the notebook's browser-tab icon instead of the globe. One `<link rel="icon">` with an inline SVG of ✺ in the notebook's gold (#e6b04a), right after the `<title>`, in `forge-notebook/index.html`; the same line is in the notebook's source on the Mac mini, so the next export keeps it.
**Verification:** the icon renders as a gold ✺ at 16, 32 and 64 px; only `forge-notebook/` and this log changed; privacy and path greps empty.
**Files:** forge-notebook/index.html

## 2026-11-12: ITER: The Forge Notebook's glyph field and charcoal titles on the home page (basalt + parchment)

**Change:** At Joona's request the home page's basalt and parchment themes get (1) the Forge Notebook's animated glyph-field background: a fixed canvas of drifting hatch strokes above the page ground and below the content (`assets/glyph-field.js`, ported from the notebook; re-tints on this site's html-class themes and fully pauses while hidden), ink as in the notebook (basalt `#e6d6ad` at .11, parchment `#5e3a24` at .13); and (2) charcoal section titles: Agentic Repos, Sneak Peeks, The Suite and Mission are lettered in glyph ink via `background-clip: text` with a seamless stroke tile (`assets/glyph-ink-{basalt,parchment}.png`, generated by `scripts/make_glyph_ink_tiles.py`) over a translucent wash of the same ink. Bubblegum and kawaii are unchanged (Joona: leave them as is).
**Verification:** headless Chromium on the local site: basalt and parchment show the field (canvas drawing, 45k inked pixels in a 600x400 sample) and 4/4 titles in glyph ink; bubblegum and kawaii show no field and 4/4 plain titles; no page errors. Title rendered at 2x in both themes and viewed.
**Files:** index.html, styles.css, assets/glyph-field.js, assets/glyph-ink-basalt.png, assets/glyph-ink-parchment.png, scripts/make_glyph_ink_tiles.py

## 2026-11-12: ITER: Forge Notebook calls Joona by name

**Change:** Joona asked to be called by his name. The notebook said "the owner" in 12 places (his decisions, the front fans, the EXPO fix); each now says Joona, and the lesson paragraph says "Joona's instinct about his own machine". First name only.
**Files:** forge-notebook/index.html

## 2026-11-12: ITER: Forge Notebook gets the Korean themes and a reading-font menu

**Change:** Joona asked for the Korean themes and a font option as a dropdown like the other LoveSpark pages. The Cream/Basalt switch is replaced by the Raw Thought reader's "◐ Change Font & Theme" menu: Match my device, Cream, Basalt; the four Korean themes (Seoul Y2K, Gingham Sticker, Holo Mochi, Neon Usagi, colour tokens from the fleet dashboard) and six reading fonts (Serif, Sans, OpenDyslexic, Lexend, Comfortaa, Atkinson Hyperlegible). The charcoal title and the glyph field follow the theme (Neon Usagi uses the light-ink title). Choices are saved in the browser only. OpenDyslexic (SIL OFL) is embedded, subset to Latin and punctuation (19 KB); the other fonts come from Google Fonts.
**Bug found while checking:** at phone width the header wraps and the button moves to the left edge, but the menu was anchored to the button's right and opened off-screen (left edge at -195 px). Below 680 px it now opens rightwards from the button (24 to 280 px on a 375 px screen).
**Verification:** local preview: every theme renders with the right title art, every font loads (document.fonts.check true for all four web fonts), charts stay readable in Holo Mochi, Escape and outside clicks close the menu, no console errors, no sideways scroll at 375 px. Privacy and path greps clean.
**Files:** forge-notebook/index.html

## 2026-11-12: ITER: Forge Notebook tells the EXPO fix honestly

**Change:** Joona pointed out the notebook left out that the fix advice was wrong. The lead session told him to load BIOS defaults (F5) to reset the memory profile, assuming EXPO was on; it never checked (no sudo to read the memory speed). EXPO was off, and he turned it on by instinct, which is what made every memory check clean. Now in the timeline (a 12:36 "Wrong advice" entry and the 12:57 entry), the memory-fault section and the mistakes table.
**Verification:** privacy and path greps clean; page re-exported from the notebook source.
**Files:** forge-notebook/index.html

## 2026-11-12: BUG: Forge Notebook diagram labels sat behind their arrows; a box ran onto its frame

**Symptom (Joona, screenshot):** in "The two-mode GPU lock", the labels "clients call in parallel, no lock" and "each job runs under flock" were thin 13 px text with the arrows drawn straight through them, and the "load test" box sat on the vLLM-mode frame's right edge. The same class was in the other diagram: both "SSH" labels crossed by their arrows, and "no NVLink…" ran past the Forge frame.
**Root cause:** free labels are placed where arrows run, with nothing masking the line; the client boxes were laid out at `x = 40 + i*140`, so the third ended at x=440, the frame's own edge. Nothing checked diagram geometry.
**Fix:** every `.diagram svg text` gets a halo in the panel colour (`paint-order: stroke; stroke: var(--card); stroke-width: 7px`), so a line visibly stops at the text; free labels (`text.lbl`) are 14 px, weight 600, ink colour; client boxes at `x = 30 + i*135`; "no NVLink" centred in the Forge frame.
**Prevention (the instrument):** `scripts/check_svg_diagrams.py` (Playwright) fails on boxes that touch or cross another box's edge (6 px margin), labels outside the viewBox or straddling a box edge, and any label crossed by a line without a halo; desktop and phone layouts. On the old page it reports 12 problems including every one above; on the fixed page 0, in basalt and cream.
**Files:** forge-notebook/index.html, scripts/check_svg_diagrams.py

## 2026-11-12: ITER: Games button gets the scarab 𓆣 in the esoteric themes

**Change:** In basalt and parchment the Games button showed 🜂 (the ancient-glyph swap turns every ✦ into fire). At Joona's request it now shows 𓆣 (scarab, L001): the button's ✦ is pre-wrapped as `<span class="glyph-swap" data-ancient="𓆣">`, and the swap walker now skips text already inside a `.glyph-swap` so a pre-wrapped glyph is never wrapped twice. Bubblegum and kawaii keep ✦; the other 43 ✦ still become 🜂.
**Verification:** local preview: basalt and parchment render 𓆣 on Games (::before content), bubblegum and kawaii show ✦, one `.glyph-swap` on the button (no nesting), 43 other `data-ancient="🜂"` swaps unchanged; no console errors.
**Files:** index.html, script.js

## 2026-11-12: ITER: Basalt + parchment drop Sparky for the ankh

**Change:** At Joona's request, the basalt and parchment themes no longer show Sparky anywhere: the nav logo, gallery mascot and footer avatar are hidden there, and the theme's own ankh art (`assets/hero-ankh-beige.png` for basalt, `hero-ankh-ink.png` for parchment, the hero ankh assets) takes the nav logo (36 px) and footer (56 px) spots via `::before`. Bubblegum and kawaii keep Sparky. CSS only; supersedes the older "Sparky stays, toned to ink" rule for these two themes.
**Verification:** computed styles in all four themes (basalt/parchment: 3 Sparky images `display:none`, ankh `::before` present; bubblegum/kawaii: images shown, no `::before`); icons rendered at real size on each theme's ground to check legibility; nav seen in the local preview; no console errors.
**Files:** styles.css

## 2026-11-12: ITER: X / Twitter link back, plus a link row under the glyph line

**Change:** Restored `x.com/the_null_path` in the footer "Elsewhere" nav (GitHub ✦ X / Twitter ✦ Substack ✦ Goodreads) at Joona's request, and added the same four links as a `hero-socials` row directly under the lore glyph line, above the hero panels. Fourth toggle of the footer link (removed 10-24, restored 10-27, removed 11-01, restored now).
**Verification:** local preview (basalt theme) at 640 px and 1280 px: the row renders under the glyph divider and above the panels, one line at desktop width and wrapping cleanly when narrow; footer shows all four links; no console errors; `grep -c 'x.com/the_null_path' index.html` = 2.
**Files:** index.html

## 2026-11-12: ITER: The Forge Notebook at /forge-notebook/, with a hero button

**Change:** Joona asked for the Forge lab notebook on lovespark.love as a new button next to Forging. `/forge-notebook/` is a standalone export of the notebook (a dated timeline and every test from 2026-11-11 and 11-12 on the dual-GPU PC: vLLM tuning, the memory fault and the EXPO fix, the lock test, the 20-task eval), in Glyph Grid Studio's Cream and Basalt themes with its glyph-field background and a charcoal-sketch title (✺ The Forge Notebook, still plus a 4 s loop). A "✺ Forge Notebook" hero button sits right after "△ Forging" and reuses its ember colours. Nothing else on the home page changed.
**Privacy:** the page loads only its Google Fonts; no IPs, hostnames, usernames, emails or local paths (grepped before commit).
**Verification:** served locally and checked in the browser pane: the new button opens `/forge-notebook/`; the page renders in Cream and Basalt, the charcoal title loads, 375 px phone width with no sideways scroll.
**Files:** index.html, forge-notebook/ (new)

## 2026-11-12: ITER: Agentic Repos section, first above the Sneak Peeks

**Change:** Joona asked for an "Agentic Repos" section first, above the Sneak Peeks, with the Fleet Dashboard video embedded from YouTube (G_ldLkL11SY) so plays count for the channel, a one-line description and a GitHub button. Added `#agentic` with a Win98 card like the Suite's: badge "Open source · MIT", the line "A live dashboard for every machine you and your agents run on: GPUs, VRAM, temperatures and power on Mac, Linux and Windows. No installs, no accounts, everything stays local.", the video and a "GitHub ✦" link to Joona-t/lovespark-fleet-dashboard. A "Repos" link leads the nav bar.
**Privacy:** the video is a click-to-play facade (the promo's thumbnail A, `images/agentic/fleet-dashboard.jpg`, 86 KB): no request goes to YouTube until the visitor presses play, then the privacy-enhanced `youtube-nocookie.com` player loads with autoplay. A note under it says so.
**Verification:** served locally and checked in the browser pane: section order hiatus note → Agentic Repos → Sneak Peeks; 0 YouTube requests before the click, the nocookie iframe after it; Basalt and Bubblegum both styled; 375 px phone width with no sideways scroll (card 343 px); the nav marks "Repos" while the section is in view. The page parses with every tag balanced; script.js parses. Cache versions of styles.css and script.js bumped.
**Files:** index.html, styles.css, script.js, images/agentic/fleet-dashboard.jpg

## 2026-11-11: ITER: New mission statement

**Change:** Joona asked to update the mission: AI has put the tools to learn anything in everyone's hands, so LoveSpark's mission is now to teach non-technical people to use AI to learn what they are curious about, pursue their passions, accelerate their abilities and bring what they imagine to life; that knowledge should be free and accessible to everyone, and intelligence belongs to the people. The Mission section's three paragraphs are replaced with four in his words. Markup, classes and styles are unchanged.
**Verification:** The edited section parses with every tag closed; the change is text inside existing `.mission-text` paragraphs only. Not previewed in a browser (the local preview server could not be started this session).
**Also:** the "A note from the workshop" section now says this shelf is the beginning (built while first learning to build with AI and agents), is no longer actively updated, and that most current work is in private projects. Removed the Sparky convergence paragraph and the claim that "full source and the unrestricted builds" are on GitHub (now: many of these tools are open source there). Added a line that some tools may be outdated or covered by AI models now. Moved the workshop note above "The Suite" (Joona asked). It used to share a two-column `.about-grid` with the mission on desktop; the wrapper and its CSS are removed, so the note and the mission each use their own centred prose-width styles (the layout phones already had). The whole page still parses with every tag balanced.
**Files:** index.html, styles.css

## 2026-11-08: ITER: 3D Agentic Studio published at /3d-agentic-studio/

**Change:** Joona asked to publish the 3D Agentic Studio site. `/3d-agentic-studio/` is the built `dist/` of `Joona-t/3d-agentic-studio` at v0.8.3 (f732564), without `release/`: the print files are on that repo's v0.8.3 GitHub Release (175 assets, sizes checked against the local files). Nothing outside the new folder changed.
**Verification:** `build_site.py --check-links` with the release base: 24 outbound links alive, 174 release URLs in the pages and data all present on the release, page-weight budget ok, 37.6 MB. Live check: see the next entry or the source repo's log.
**Files:** 3d-agentic-studio/ (new)

## 2026-11-03: ITER: Sparky card corrected, SparkyBrain card and explainer page

**Change:** Joona asked to update the Sparky description and add SparkyBrain, with a technical explanation of the setup and why it is kept separate. The Sparky card said "Mac &amp; iOS App" and "bring your own AI"; the app is macOS-only (`project.yml` platform macOS) and chat runs through the Claude Code CLI by default, so the badge and text now say that. A new SparkyBrain card (Mac &amp; iOS panel) links to a new page, `/sparky-brain/`, which covers how each one stores, searches and serves data, the ledgers, why they were split, and what isn't built yet: the app doesn't read SparkyBrain, and SparkyBridge has no code. Every claim on the page was checked against the Sparky repo and the sparky-hub code and notes on the Mac mini. The page reuses `styles.css` and `script.js`, so all four themes work.
**Bug (contrast, found while checking):** In basalt, the default theme, every card title was `--bs-text` on the base 55% white pill (1.9:1); it now has a dark pill (10.5:1). Kawaii and bubblegum also had failures: category titles (3.44 and 2.96), "Coming soon" pills (4.49, and 4.35 in basalt), the footer copyright line (4.49), the Aaron memorial line (2.86 basalt, 4.45 bubblegum) and the kawaii ✕ (2.99 against 3:1). Each now has its own colour that passes. Root cause: base rules use kawaii tokens, and a theme override that sets only the text colour leaves the kawaii background or token underneath. A theme that has no override at all inherits the kawaii value.
**Verification:** Local preview at 320 px. An in-page audit composites each text node over its real background (against every gradient stop) in basalt, bubblegum, parchment and kawaii: 0 failures on `/sparky-brain/` and on the home gallery and footer. scrollWidth is 320 on the new page. The home page reports 328 because of the hero "dyson shell", which `body { overflow-x: hidden }` clips, and `scrollX` stays 0. `build-gallery.py --check` is in sync (9 categories, 36 cards).
**Files:** data/gallery.json, index.html, styles.css, sparky-brain/index.html

## 2026-11-01: ITER: Remove the X / Twitter link from the footer

**Change:** Dropped the `x.com/the_null_path` link and one adjacent `✦` separator from the footer "Elsewhere" nav at Joona's request. Footer now reads GitHub ✦ Substack ✦ Goodreads. Reverts the 2026-10-27 restore (third toggle of this link: removed 10-24, restored 10-27, removed again now).
**Verification:** `grep -n 'x.com/the_null_path\|X / Twitter' index.html` finds nothing; footer nav renders the three remaining links with no orphaned separator.
**Files:** index.html

## 2026-10-30: ITER: Papers Worth Reading panel

**Change:** New hero button "𓏞 Papers Worth Reading", right after Qwen Guide, linking to `https://lovespark.love/papers/`: a timeline archive of AI research papers by field (repo `papers`, Qwen guide template plus the Y2K Korean cursor themes). It is a plain `hero-cta`, so Qwen Guide stays the single gold primary.
**Verification:** Local preview in basalt at 1440 px: the button sits in row 1 after Qwen Guide (283×51 px) with no layout shift in the other rows. The target page only goes live once the `papers` repo is published with Pages; until then the link 404s, so don't merge before that.
**Files:** index.html

## 2026-10-30: ITER: Anthropic Watch published

**Change:** Anthropic Watch (repo `lovespark-anthropic-watch`, commit 590bc05) is now served at `/anthropic-watch/`. It's added as a hero button next to OpenAI Watch and as a card in the STEM and More panels (`data/gallery.json` → `scripts/build-gallery.py`). The tracker's "Verified daily" chip was false, since no daily job exists, so it now shows the real check date (Oct 4, 2026).
**Verification:** Local preview: the home page shows all three links, and STEM count is 5; `/anthropic-watch/` loads 13/13 requests 200 with 0 console errors and no horizontal scroll at 375 px; every deployed file is byte-identical to the tracker repo; the tracker's `validate.mjs` passes.
**Files:** anthropic-watch/ (14 files), data/gallery.json, index.html

## 2026-10-28: ITER: 3D Agentic Studio sneak peek

**Change:** New first Sneak Peeks panel, "🖨️ 3D Agentic Studio", at Joona's request: a screenshot of the studio's C.C. plaque viewer (Concept 11), captioned as a free guide to making 3D-printed art with an AI agent, in the workshop, with a fan-art note. No link: the studio is not published yet. Image `images/gallery/3d-agentic-studio/3d-agentic-studio-01.jpg` (1600×757, 132 KB, re-encoded from Joona's screenshot, no metadata), same markup as the other panels.
**Verification:** Local preview of the branch: panel first, image loads (1600 px natural); checked open in basalt, bubblegum, parchment and kawaii (🖨 renders as the existing brazier glyph in basalt/parchment); no horizontal overflow at 320 and 375 px. `scripts/build-gallery.py` reports no change. `ls-check .`: 7 pass, 0 fail.
**Files:** index.html, images/gallery/3d-agentic-studio/3d-agentic-studio-01.jpg

## 2026-10-27: ITER: X / Twitter link back in the footer

**Change:** Restored the `x.com/the_null_path` link (and its `✦` separator) after GitHub in the footer "Elsewhere" nav, at Joona's request. Reverts the 2026-10-24 removal.
**Verification:** `grep -n 'x.com/the_null_path' index.html` finds one footer link; the page loads with it rendered.
**Files:** index.html

## 2026-10-27: ITER: "See the tools" hero button removed

**Change:** At Joona's request the "See the tools" hero button is gone. The site bar's "Suite" link still jumps to `#tools`.
**Verification:** Local headless Chrome: the hero group lists 9 buttons, none "See the tools"; screenshot checked.
**Files:** index.html

## 2026-10-27: ITER: Destiny specks shrunk to pinpoints

**Change:** Joona: the Qwen Guide sparkle was still too large. Specks are now 0.5–1.1 px (were 0.8–1.9 px) with a 1 px glow (was 2 px).
**Verification:** Local preview, basalt: 40 specks, widths 0.51–1.06 px; screenshot shows pinpoint sparkle. `node --check` passes. Cache strings bumped to `2026-10-27-fine`.
**Files:** index.html, script.js, styles.css

## 2026-10-26: ITER: Destiny specks made subtle, a wordmark-style sparkle

**Change:** Joona: the gold dust flying off the Qwen Guide button was too much; it should sparkle subtly like the LoveSpark wordmark's specks. Now 40 tiny (0.8–1.9 px) pale-gold dots sit on the button face and a thin halo just past its edge, twinkle in place and creep only a few px outward before fading. Softer glow (`0 0 2px`).
**Verification:** Local preview, basalt: 40 specks; screenshot shows a fine shimmer on and around the button only, none reaching neighbouring buttons. `node --check` passes. Cache strings bumped to `2026-10-26-sparkle`.
**Files:** index.html, script.js, styles.css

## 2026-10-26: ITER: Destiny specks — gold dust radiates from the Qwen Guide button

**Change:** At Joona's request, 48 light-gold specks drift outward from the edges of the Qwen Guide button (`.hero-cta--primary`) and fade, looping, in every theme. Built in `script.js` (`initDestinySpecks`), animated by CSS keyframes only; not built under reduced motion and paused with the shared hero visibility gate. The button now has `overflow: visible; z-index: 2` so specks pass over neighbouring buttons; they never take clicks.
**Verification:** Local preview, basalt: 48 specks, absolutely positioned, `destinySpeck` animation running; screenshot shows dust spreading around the button; no console errors; `node --check` passes. Cache strings bumped to `2026-10-26-destiny`.
**Files:** index.html, script.js, styles.css

## 2026-10-26: ITER: Gold ring glow moves from "See the tools" to Qwen Guide

**Change:** At Joona's request the conic ring glow (`.hero-cta--primary`) moved off the "See the tools" hero button and onto the Qwen Guide button, which also gains an Eye of Horus 𓂀 after its label. HTML-only: the class moved, no CSS changed.
**Verification:** Local preview, basalt: only "Qwen Guide𓂀" computes a `conic-gradient` background; hero screenshot checked.
**Files:** index.html

## 2026-10-26: ITER: Sneak Peeks moved first, under the hero buttons

**Change:** At Joona's request the Sneak Peeks section (`#gallery`) now sits directly after the hero (buttons + hiatus note), before The Suite. The nav lists Peeks before Suite to match. Intro copy adds: some projects may stay fully private for personal use, but most will likely be published at some point.
**Verification:** Local preview: `main` children order is top → gallery → tools; section screenshot checked in basalt; `build-gallery.py --check` in sync (9 categories, 35 cards).
**Files:** index.html

## 2026-10-25: ITER: Tagline is now "Good Vibes Only"

**Change:** The hero tagline "Retro pink tools for a calmer, more beautiful internet." is now **Good Vibes Only 😎**, at Joona's request. In basalt and parchment the 😎 becomes **𓈗** (Egyptian hieroglyph N035A, water), through one new row in the `ancientGlyphs` table. The `<title>` and `og:description` keep the old line, since the request was for the visible header.
**Verification:** Local Chromium. Basalt and parchment hide the 😎 and draw 𓈗 (`::before` content); bubblegum and kawaii show 😎 (`.glyph-orig` inline). Basalt hero screenshot checked. `node --check` passes. Cache strings bumped to `2026-10-25-vibes`.
**Files:** index.html, script.js

## 2026-10-25: ITER + BUG: Glyph Grid Studio card says "Visit"; basalt card buttons lose the pink glow

**Change:** The Glyph Grid Studio card's button now reads "Visit" instead of "Download", because it links to the studio's site, not a file. Changed in `data/gallery.json` and rebuilt with `scripts/build-gallery.py`, which touched only that line.
**Bug:** In basalt, every card button showed a pink drop-glow under it. **Root cause:** the base `.card-link` 3D lip is `0 3px 0 var(--deep-mauve), 0 6px 14px var(--shadow-hot)` (kawaii pink), and basalt's card-link rule overrode colour, background and border but not `box-shadow`. **Fix:** basalt now casts a bronze lip with a soot shadow (`#5a3d12` + black), with matching hover and active states.
**Verification:** Local Chromium, basalt: the button text is "Visit 🜂" and the computed box-shadow is `rgb(90,61,18) 0 3px 0, rgba(0,0,0,.45) 0 6px 14px`. Screenshot checked. Cache strings bumped to `2026-10-25-visit`.
**Files:** data/gallery.json, index.html, styles.css

## 2026-10-25: ITER: Retro theme archived

**Change:** Joona archived the retro theme.
- The pill is gone, so the site offers basalt · bubblegum · parchment · kawaii.
- `styles-retro.css` moved to `archive/` (`git mv`, history kept) and is no longer loaded.
- The retro-only code is deleted: the sparkle field and the cursor spark trail (their JS modules and container divs), the starburst markup, and the Press Start 2P font request.
- `retro` is out of the switcher's class map and valid list, and the remaining retro checks in the motion and video gates are gone.
- A visitor who saved `'retro'` now opens on basalt, migrated in the head script.

`styles.css` still holds 34 `html.theme-retro` selectors, many sharing rule lists with basalt. They can't match any more, so they were left alone rather than split apart. Cache strings bumped to `2026-10-25-retro-archived`.
**Verification:** Local Chromium at 375px. A saved `'retro'` reloads as `theme-basalt` with storage rewritten. No retro stylesheet is loaded and `#sparkle-field` is gone. A real click on each pill switches theme (a scripted `.click()` while the pane is hidden waits on the View Transition's next frame, which is a harness artifact). scrollWidth = 375. No console errors. `node --check` passes.
**Files:** index.html, script.js, archive/styles-retro.css

## 2026-10-25: ITER: Basalt is the default theme; candy renamed to bubblegum

**Change:** A first visit now opens on basalt instead of candy. The candy theme is renamed bubblegum throughout: the class `theme-candy` → `theme-bubblegum` (115 selectors), the storage key `'candy'` → `'bubblegum'`, and the theme-name comments. Colour adjectives such as "candy pink" and the `--candy-mint` token stay. The pills now read basalt · bubblegum · parchment · kawaii · retro. A visitor who saved `'candy'` is migrated to `'bubblegum'` in the head script, so nobody loses their choice. Cache strings bumped to `2026-10-25-basalt-default`.
**Verification:** Local Chromium. With nothing saved, the page opens on `theme-basalt` with the basalt pill pressed. A saved `'candy'` reloads as `theme-bubblegum`, the stored value is rewritten, and the bubblegum gradient applies. Each theme loads only its own hero videos. scrollWidth = 375 in all five themes on a phone. No console errors. `node --check` passes.
**Files:** index.html, script.js, styles.css, styles-retro.css

## 2026-10-25: BUG + ITER: Basalt ankh glow off-centre; ancient glyphs replace the cute marks

**Problem 1:** In basalt, the ember glow sat 20px to the right of the ankh.
**Root cause:** The glow `.heart-orb::after` is 300px wide inside the 260px orb and was centred with `inset: 0; margin: auto`. When an absolutely positioned box is wider than its container, the browser can't satisfy both sides, so in left-to-right layout `margin-left` resolves to 0 and all 40px of overflow goes to the right. Vertically the margins came out −20/−20, so it was only off horizontally.
**Fix:** Centre it with `left: 50%; top: 50%; transform: translate(-50%, -50%)`. The `ankhPool` animation only changes opacity, so the transform is safe. No other element uses the `inset: 0` + `margin: auto` pattern (grep).

**Change 2:** Joona asked for basalt and parchment to be esoteric, cryptic and mythic, built on the fire-rising and forge motifs, with no flowers, stars or emoji. `script.js` `ancientGlyphs()` wraps each emoji, heart, flower and sparkle in `.glyph-swap[data-ancient]`, using one lookup table of 34 entries. CSS hides the original and draws the ancient glyph, in those two themes only. The swaps:
- ✦ → 🜂 (fire rising)
- ✿ → ⧫ (forge lozenge from the cipher)
- ♡ → 𓄣 (ib, the heart)
- the category and card emoji → Egyptian hieroglyphs, runes, and alchemical or planetary signs (for example 🍎 → djed 𓊽, 🛡 → algiz ᛉ, 🧪 → alembic 🝪)

The walk covers the whole page, so the generated gallery (`data/gallery.json`) needs no edits. Ornaments take the theme accent (ember or rubric) instead of the kawaii pastels and glows. Basalt's display font is now Cinzel instead of the Pacifico script. All three Sparky images are toned to the theme ink rather than pink; the mascot stays, as the suite rule requires. Cache strings bumped to `2026-10-25-glyphs`.
**Verification:** Local Chromium. The glow centre and the ankh centre are identical (512, 264). There are 120 swaps, and no pictographs are left in either theme apart from ✕ (window buttons), © and the already-ancient ☉ ☥ 𓂀. Kawaii, candy and retro still show the originals (`.glyph-orig` is inline, no `::before`). scrollWidth = 375 in all five themes. No console errors. `node --check` passes.
**Files:** index.html, script.js, styles.css

## 2026-10-25: ITER: Lore inscription in basalt and parchment

**Change:** Joona's lore is now carved under the taglines in the two esoteric themes: the sigil line (ヨーナ 𓇳 เมฆ 🜁 餓狼), the four-element verse (𓂀 veil, 🜃 ground, ✺ Architects, 🜂 fire) and the Imperial Aramaic cipher. It is set in Cormorant italic between hairline rules, with glyphs in ember (basalt) or oxblood rubric (parchment). The `.lore` aside is `display:none` in kawaii, candy and retro, and it joins the hero entrance stagger. Decorative glyphs and the cipher are `aria-hidden`, so screen readers get the verse text. Cache strings bumped to `2026-10-25-lore`.
**Verification:** Local Chromium at 1280px and 375px. Lore shows only in basalt and parchment (307px wide on a phone). scrollWidth = 375 in all five themes. The Aramaic glyphs render. No console errors.
**Files:** index.html, styles.css

## 2026-10-25: BUG + ITER: Basalt loses its beige panels; new esoteric Parchment theme

**Problem:** Joona found basalt's charcoal-on-cream wordmark panel (and its ember frame) off-putting on the dark stone.
**Root cause:** `hero-basalt.mp4` baked a cream paper ground into the video, and CSS framed it with a gold hairline and glow, so it read as a beige slab. The ankh relic had the same cream panel and frame.
**Fix (basalt):** The wordmark is re-graded from `hero-pastel.mp4` to beige glyphs (`#ece3cc`) on pure black, and shown with `mix-blend-mode: lighten`, so only the letters sit on the stone. The frame is gone. The ankh now uses `hero-ankh-beige.png`: the glyphs on a transparent ground, after the PNG's vignette is flattened with a blur-divide so it does not turn into a grey disc. `.hero` drops its `z-index` in basalt and parchment, because that stacking context made the video blend against nothing.
**New (parchment):** A fifth theme (`theme-parchment`, pill between basalt and retro). The whole page is aged parchment with charcoal ink. Joona asked for esoteric rather than cute, so Cinzel replaces the Pacifico script, corners are square, the accents are oxblood rubrication and sepia, the window buttons are hidden, and the mascot is sepia-toned. The hero has the ankh in iron-gall ink (`hero-ankh-ink.png`) and a charcoal wordmark (`hero-parchment.mp4`, multiplied onto the paper). The kawaii-only `html:not(...)` contrast rules now also exclude parchment. `gateVideos` loads only the active theme's own wordmark video.
**Also:** On phones the five pills wrap onto two rows, and `scroll-padding-top` is raised to 145px to clear the taller bar. Cache strings bumped to `2026-10-25-parchment`.
**Verification:** Local Chromium at 1280×1000 and 375×812. Basalt shows beige glyphs on the stone with no panel. Parchment shows ink straight on the paper. scrollWidth = 375 in all five themes. Each theme loads only its own videos (retro none). No console errors. `node --check script.js` passes. Parchment contrast: lowest pair 5.05:1 (`#6a6354` on the card), body ink 12.4:1.
**Files:** index.html, script.js, styles.css, assets/hero-{basalt,parchment}.{mp4,jpg}, assets/hero-ankh-{beige,ink}.png

## 2026-10-24: ITER — Remove the X / Twitter link from the footer

**Change:** Dropped the `x.com/the_null_path` link and its trailing `✦` separator from the footer "Elsewhere" nav at Joona's request. GitHub, Substack and Goodreads remain.
**Verification:** `grep -rn 'x.com'` finds no remaining X/Twitter links.
**Files:** index.html

## 2026-10-23: ITER — Remove the radiating rings from the hero heart

**Change:** The three wavy SVG rings (`.orb-ring`) that rippled outward from the heart on every breath are gone: markup, the `initWavyRings` path generator in `script.js`, and their CSS (`.orb-ring`, `orbRadiate`, the 480px size rule, and the basalt/retro hide rules). Joona asked for the heart to breathe without the lines. Retro's own CSS rings (`.orb-ring-css`) are untouched. Cache strings bumped to `2026-10-23-heart2`.
**Verification:** Local Chromium, kawaii — 0 `.orb-ring` elements, heart still on the 6s `heartBeatGentle` breath, no console errors. `node --check script.js` OK.
**Files:** index.html, script.js, styles.css, styles-retro.css

## 2026-10-23: BUG — Hero heart barely moved and its rhythm felt uneven

**Problem:** Joona wanted the kawaii/candy heart to expand more and breathe with a smoother rhythm.
**Root cause:** Two cycles fighting. `heart-pulse.mp4` loops every 6s (108 frames @ 18fps) and has its own internal pulse, while the CSS `heartBeatGentle` pulse and the `orbRadiate` rings ran on 4.5s. They drifted in and out of phase (realigning only every 18s), so the breath looked irregular. On top of that the CSS swell was only 1 → 1.035.
**Fix:** `heartBeatGentle` and `orbRadiate` are now 6s, matching the video loop exactly. Swell raised to 1.12 with a breath-shaped curve: swell to the peak by 40%, soft hold to 52%, long release. Cache strings bumped to `2026-10-23-heart`.
**Verification:** Local Chromium, kawaii theme — heart animation, ring animation and `video.duration` all 6s. Sampled scale at 0/1.2/2.4/3.12/3.6/4.8/6s: 1.00 / 1.06 / 1.12 / 1.11 / 1.10 / 1.04 / 1.00.
**Files:** styles.css, index.html

## 2026-10-19: ITER — Basalt wordmark: charcoal glyph letters on a cream glyph slab

**Change:** Basalt's gold Cinzel `<h1>` wordmark is replaced by a glyph-rendered "LoveSpark": charcoal ink on cream glyph paper, framed like the ankh relic above it (ember hairline, glow and drop shadow).
- **New asset:** `assets/hero-basalt.mp4` (723 KB) and the poster `hero-basalt.jpg`. Both come from `hero-pastel.mp4` via ffmpeg: crop to 960×240, grey, a luma curve (paper ≈234 → cream `#ece3cc`, ink 150–210 → charcoal `#232220`), then a vignette to match the ankh's aged paper. It keeps the kawaii wordmark's breathing loop.
- **Markup:** a second `<video class="hero-mark hero-mark--basalt">`, hidden by default and shown only in basalt.
- **JS:** `gateVideos` decides per video. Basalt loads only `.hero-mark--basalt`, kawaii and candy load everything except it, and retro loads nothing. A video unloads again when you switch away.
- **A11y:** the `<h1>` is now visually hidden in basalt (it stays in the accessibility tree), the same as in kawaii.
- Cache strings bumped to `2026-10-19-basalt`.
**Verification:** In local Chromium, basalt plays the new video with no src on the kawaii one, and switching to kawaii reverses that. At 375px, scrollWidth = innerWidth = 375 and the slab is 343px wide. No console errors. `node --check script.js` OK.
**Files:** index.html, script.js, styles.css, assets/hero-basalt.{mp4,jpg}

## 2026-10-16: "Taking a break" card under the hero buttons

**Change:** Added a card under the hero buttons saying Joona is stepping back from the listed software, including finished ones like Sparky and Sparky Reads, to focus on local models, hardware and eventually robotics. It says he'll update them from time to time. It reuses the existing `.notice-inner` card styles, plus a small `.hiatus-note` spacing rule.
**Verification:** Local preview in the candy theme showed the card centred under the Games button with readable spacing. Text bumped to 16px (title 22px) so it reads easily.
**Files:** index.html, styles.css

## 2026-10-15: Qwen Guide button renamed and re-pointed

**Change:** The second hero button is now "Qwen Guide" and links to `lovespark.love/qwen-guide/`. The guide grew from a fine-tuning guide into a three-part local Qwen guide (run, fine-tune, abliteration) and its repo was renamed from `qwen-fine-tuning-guide` to `qwen-guide`, which moved its Pages path.
**Files:** index.html

## 2026-10-15: Qwen Fine-Tuning Guide hero button

**Change:** Added a "Qwen Fine-Tuning Guide" hero button as the second button, right after "Aaron Swartz · Raw Thought". It links to `lovespark.love/qwen-fine-tuning-guide/`, the new public `Joona-t/qwen-fine-tuning-guide` repo served by GitHub Pages under the site's custom domain, like `raw-thought-reader`.
**Verification:** Local preview showed the button second in the group, styled like its neighbours, with no console errors.
**Note:** Open PR #9 (visual upgrade) replaces the whole hero button group and already conflicts with Raw Thought on main. If it merges, re-add both buttons.
**Files:** index.html

## 2026-10-04: BUG — Sticky bar not frosted; phone layout zoomed out

**Problem 1:** When scrolled, page text showed sharply through the new sticky site bar.
**Root cause:** `.site-bar` has `view-transition-name`, which makes it a *backdrop root*. The child `.site-bar-inner` therefore had its `backdrop-filter` blur only its parent's empty layer.
**Fix:** The glass (background, border, backdrop-filter) moved onto `.site-bar` itself, with opacity 74%→84%. The retro overrides were retargeted.
**Problem 2 (also on the live site):** At 375px the layout viewport was ~700px, so phones zoomed the whole page out.
**Root cause:** The Dyson swarm orbit spans overflow the hero horizontally.
**Fix:** `.hero { overflow-x: clip; }`. clip creates no scroll container, so sticky still works. Verified innerWidth 375 = scrollWidth 375.
**Files:** styles.css

## 2026-10-04: ITER — Visual upgrade Phase 5: polish and wrap-up

**Change:** Final phase of plan.md.
- **Cross-document view transitions:** `@view-transition { navigation: auto; }` added to the root `styles.css` and to all 3 subpage sheets (`ai-signal/style.css`, `openai-watch/styles.css`, `bambu-a1/css/site.css`). Each one sits inside `@media (prefers-reduced-motion: no-preference)`, so reduced-motion users get plain navigation. Same-origin links between root and subpages now crossfade in supporting browsers; other browsers ignore the rule. The Phase 3 `.is-theme-wipe` scoping keeps the theme wipe separate. `ai-signal/scripts/render.py` only writes HTML, so the style.css edit will not be overwritten.
- Cache strings bumped to `2026-10-04-p5` (styles.css, styles-retro.css, script.js).
- **Note:** `bambu-a1/` is a deployment mirror of `Joona-t/bambu-a1-explainer@720e455`. The one-rule addition makes it diverge from upstream, so port it there or re-apply it after the next sync. Its `?v=720e455` cache string was left alone.
**Verification:** `node --check script.js` OK. Braces balanced in all 4 edited sheets. In local Chromium the at-rule parses (`CSSViewTransitionRule` present, rule in the CSSOM), and the page loads with no console errors.
**Not done (left for Joona):** full QA across Chrome, Safari and Firefox × 4 themes × reduced motion, the VoiceOver pass on the h1 and summary headings, push and PR. The workflow rules say commit locally only and never push.
**Files:** styles.css, ai-signal/style.css, openai-watch/styles.css, bambu-a1/css/site.css, index.html, plan.md, BUGS_AND_ITERATIONS.md

## 2026-10-04: ITER — Phase 4 fix: drop `contain` from `.heart-orb`

**Problem:** Phase 4 added `contain: layout style` to `.heart-orb`. Layout containment makes the element a stacking context, which is an isolated blend group. The candy heart video's `mix-blend-mode: darken` then blended against the orb's transparent backdrop instead of the page gradient, so its pale MP4 panel could show again.
**Root cause:** Containment was added for performance without checking the blend dependency inside the orb.
**Fix:** Removed the `contain` line and left a comment explaining why. The saving was negligible for a fixed 240px box.

## 2026-10-04: ITER — Visual upgrade Phase 4: performance diet

**Change:** Continuous-motion budget cut, from plan.md Phase 4 (research.md D4, D7; motion ceiling SKILL.md:136-139).
- **Swarm:** 5 shells / 1,074 spans → 3 shells / 180 spans. Built only in candy/kawaii with motion allowed; torn down (DOM removed) on a switch to retro/basalt or when reduced motion turns on, rebuilt on the way back.
- **Hero visibility gate:** new shared `heroActivity` (one IntersectionObserver on `.hero` + `visibilitychange`). The swarm gets `.is-paused` (`animation-play-state: paused`) and both hero videos pause while the hero is off-screen or the tab is hidden, then resume.
- **`.heart-orb` containment:** `contain: layout style`, not the planned `layout paint` — paint containment clips to the 240px box and would cut off the swarm (r up to 480px) and the rings.
- **Cursor trail:** gone in candy, kawaii and basalt (CSS `display:none` + no listener). Retro keeps a pooled 12-span trail animated with WAAPI (no per-move create/remove), passive `pointermove` attached only while retro + motion allowed + fine hover pointer; re-gated on theme/media changes. `cursorSparkFly` keyframes removed.
- **Dead code:** `#spiral-canvas` markup and both CSS rules removed. No `.spark`/`.cursor-spark` rules were left to delete.
- **Mission sparkles:** 5 → 3 spans (✦ ♡ ✿); nth-child colours/delays remapped in kawaii, candy and retro.
- Cache strings bumped to `2026-10-04-p4`.
**Verification:** `node --check script.js` OK; braces balanced (styles.css 497/497, styles-retro.css 139/139); HTML tag balance unchanged from baseline; `build-gallery.py --check` in sync (9 categories, 35 cards). Local preview (Chromium): candy 180 swarm spans, retro/basalt 0; retro trail pool stays at 12 spans after 30 moves; basalt `#cursor-sparks` display none; scrolled down → swarm paused + both videos paused, back to top → both resume; swarm visually unclipped. No new colour pairs. Not done: reduced-motion emulation, Lighthouse, Safari/Firefox.
**Files:** script.js, styles.css, styles-retro.css, index.html, plan.md, BUGS_AND_ITERATIONS.md

## 2026-10-04: ITER — Visual upgrade Phase 3: motion layer

**Change:** Motion that answers people, from plan.md Phase 3 (research.md §4 motion ceiling, §5 support table). All new CSS is unlayered at the end of styles.css; per-theme flavour is tokens only (`--tilt-max`, `--spot`, `--lift-*`, `--reveal-*`, `--ring-*`, `--wipe-ease`).
- **Springs + press:** pills, hero CTAs, card links, Ko-fi share one transition list on `--ease-pop` (candy spring, kawaii soft spring, basalt damped, retro `steps(4)`); chevron springs on open; `:active { scale: .97 }` (individual `scale`, so it never fights `transform`).
- **Theme wipe:** `switchTheme(theme, pill)` runs `startViewTransition` and grows a `clip-path` circle on `::view-transition-new(root)` from the clicked pill (retro: `steps(8)`). Skipped without the API or under reduced motion; cross-tab `storage` sync still calls plain `apply()`. `.is-theme-wipe` scopes the `animation:none` so Phase 5 page transitions keep their crossfade, and drops the bar's `view-transition-name` so the bar is wiped with the page.
- **Scroll reveals:** `animation-timeline: view()` on cards, section headers, gallery shots, notice/mission/support blocks — opacity + `translate`/`scale` only, inside `@supports` + no-preference (basalt fade only, retro stepped rise). Firefox: content simply visible.
- **Card spotlight + tilt:** one passive, rAF-throttled `pointermove` sets `--mx/--my/--rx/--ry` on the hovered card (fine hover pointer + motion allowed only). Spotlight is `.card-body::after` (isolated, under the text); hover transform rewritten as one `perspective · translate(lift) · rotate · rotateX/Y(tilt)` chain. Candy ±4° white gloss, kawaii ±3° pink, basalt ember glow no tilt, retro neither.
- **Conic CTA ring:** `@property --ls-angle`; primary hero CTA + Ko-fi repaint their own fill on `padding-box` over a conic `border-box` (no pseudo-element). Sweeps once on load, rotates only on hover/focus; static ring under reduced motion.
- **Hero entrance:** `@starting-style` one-shot, `--i` stagger: orb → wordmark → tagline → CTAs (opacity + translate).
- **Accordions:** `::details-content` + `interpolate-size` block-size transition inside `@supports`; `overflow: clip` + clip margin so reveals and focus rings survive.
- **Progress bar:** 2px `.site-bar::after`, `animation-timeline: scroll(root)`.
- Cache strings bumped to `2026-10-04-p3`.
**Verification:** `node --check script.js` OK; styles.css braces 501/501; `build-gallery.py --check` in sync (9 categories, 35 cards). Local preview (Chromium): ring, wipe (class cleaned up after), tilt matrix + spotlight opacity on hover, reveal/progress animations attached, accordion open, all 4 themes, zero console errors. No new text/background colour pairs (ring is decorative border; button fills unchanged). Not done: reduced-motion emulation, 360/768 captures, Safari/Firefox, Lighthouse.
**Files:** styles.css, script.js, index.html, plan.md, BUGS_AND_ITERATIONS.md

## 2026-10-04: ITER — Visual upgrade Phase 2: structure (sticky nav, hero, sections)

**Change:** Page structure from plan.md Phase 2 (research.md D6, D9, D10, D12).
- **Landmarks:** skip link → `<main id="main">` (hero through support); footer stays outside. In-page link handler now moves focus to the target (tabindex -1 when needed) and updates the hash; sticky offset via `scroll-padding-top`.
- **Sticky glass site bar:** Sparky (new square `images/sparky-avatar.png`, 96px source shown at 32px) + LoveSpark, Suite · Peeks · Mission · Support, then the existing theme pills (only their fixed positioning removed). `color-mix` glass + backdrop blur, solid `--surface` fallback, `view-transition-name: site-nav`. One IntersectionObserver sets `aria-current` (colour + underline bar); a 1px sentinel sets `data-stuck` (shadow); `scroll-state(stuck: top)` does the same natively. Phones (<600px): pills on row 1, Sparky + links on row 2, wordmark visually hidden; 8px link gaps, 32px targets, no overflow at 320/360. Retro gets its own dark capsule + hot-pink current state because its `--surface` is the light card fill.
- **Retro sticky bug:** `overflow-x: hidden` on both `html` and `body` made body a scroll container, so the sticky bar scrolled away in retro → `overflow-x: clip` (hidden kept as fallback).
- **Hero:** one primary CTA "See the tools ✦" + one ghost CTA "Sneak peeks". The 7 external pills moved out: 6 become a generated "💫 More from LoveSpark" category in gallery.json (Glyph Grid already has a Mac & iOS card). Socials moved to the footer.
- **Videos:** `poster` + `preload="metadata"`, markup carries `data-src` only; JS attaches `src` in candy/kawaii and strips it on a switch to basalt/retro (Network verified: no mp4 request in basalt). Reduced motion keeps the poster.
- **Generator (`build-gallery.py`):** first top-level category renders `<details open>`; Chrome-group child titles are `h4`; `.win-btn-close` is a real `<button type="button" aria-label="Wobble this window">` (32px hit area, focus ring); same-origin URLs drop `target=_blank`.
- **Notice + Mission:** real `<p>` paragraphs (no `<br><br>`), Notice gets `<h2>` "A note from the workshop", both sit in `.about-grid` (2 columns ≥900px).
- **Support + Contact:** one card — Ko-fi primary, "✉ Say hi" mailto ghost carrying `id="contact"`.
- **Sneak Peeks:** Sparky figcaption no longer repeats the Suite card copy.
- **Footer:** Sparky, socials (32px targets), heart. Footer heart beats on footer hover only (no-preference), so the hero heart is the one ambient heart.
- Cache strings bumped to `2026-10-04-p2`.
**Verification:** `node --check script.js` OK; braces balanced (styles.css 444/444, styles-retro.css 142/142); HTML tag balance clean; `build-gallery.py --check` in sync (9 categories, 35 cards). Local preview: 4 themes × 320/360/1280 — bar 101px on phones / 63px desktop, no page overflow from the bar, theme switcher `position: static` in all themes, `aria-current` follows scroll, `data-stuck` toggles, skip link is first Tab stop and lands focus on `<main>`. New colour pairs (WCAG formula): kawaii accent-ink on bar 6.07, ink on bar 10.46, ghost on page 5.35; basalt 10.41; retro hot-pink on wine 7.43. Not done: reduced-motion emulation, Lighthouse.
**Known, not this phase:** nested Chrome-group titles overflow their summary at 320px (`white-space: nowrap`, pre-existing); hero `.hero-cta--glyph/null/zara/forging/games` modifier CSS is now unused (Phase 4/5 cleanup); "More" card copy for Null Path / Zarathustra / Forging is from their page meta or generic — Joona may want to rewrite it in gallery.json.
**Files:** index.html, styles.css, styles-retro.css, script.js, data/gallery.json, scripts/build-gallery.py, images/sparky-avatar.png, plan.md, BUGS_AND_ITERATIONS.md

## 2026-10-04: ITER — Visual upgrade Phase 1: tokens and dead CSS

**Change:** Token foundation + CSS debt cleanup from research.md §3, no redesign yet.
- **Tokens:** semantic layer `--surface/--ink/--accent/--accent-ink/--focus/--radius` in `:root` (kawaii) and each theme block (candy, basalt in styles.css; retro in styles-retro.css). Motion tokens `--ease-pop` (per theme: kawaii soft spring, candy springy `linear()`, basalt damped cubic-bezier, retro `steps(4)`), `--ease-out`, `--dur-1..3`. Fluid scales `--fs-xs..--fs-logo`, `--sp-1..--sp-section`; widths `--w-wide` (1180px) and `--w-prose` (68ch).
- **Applied:** 6 section paddings (tools, notice, mission, support, footer, gallery) and 12 one-off font sizes now use tokens; the 3 `1180px` widths use `--w-wide`, mission/notice use `--w-prose`. The `-8px` margin hack on `.gallery-intro` is gone (gallery `.section-header` gets a 24px bottom margin instead; retro keeps its 40px gap). Category hover tint and group rail use `color-mix(in oklch, var(--accent) N%, transparent)` with an rgba fallback first. `text-wrap: balance` on headings, `pretty` on body copy.
- **Dead CSS removed:** the first, fully shadowed `.hero-cta` block (Basalt Monolith skin that the kawaii block overrode); `.glow-blob-keep`, `.glow-blob-2/-3` base rules and `blobDrift` (base `.glow-blob-1` geometry folded into basalt's single ember pool); keyframes `sparkleFloat`, `sparkFade`, `starburstSpin`, `ankhEmber`; retro `.spark`, `.cursor-spark` and `sparkRise-retro` (classes never set; `twinkle-retro` kept because `.section-deco` and mission sparkles use it).
- **JS keyframes → CSS:** `sparkleTwinkle`, `cursorSparkFly`, `cardWobble` now live in styles.css; script.js no longer injects `<style>` tags.
- **Patch pile merged:** basalt `.ankh-glyph` was defined 5 times with stacked `!important`s → one rule with the final computed values (200px, cover, sepia relic frame, no animation, no `!important`); ember pool `::after` 300px. Basalt CTA rest/hover/focus/per-button embers consolidated into the basalt HERO CTA section. Basalt gold wordmark and soon-chip colour folded into their rules. Candy: 3 stacked video blend rules → exactly one `mix-blend-mode: darken` (no `!important`) + the wordmark feather mask. Candy a11y colours now close the candy block; kawaii CTA focus ring uses `--focus` (#7a1540).
- **No more `background-attachment: fixed` (×3):** page ground is a fixed `body::before` layer (z-index -1) repainted per theme; retro turns it off.
- Cache strings bumped to `2026-10-04-p1`.
**Verification:** `node --check script.js` OK; braces balanced (styles.css 371/371, styles-retro.css); `build-gallery.py --check` in sync (8 categories, 29 cards). Local preview (python http.server): all 4 themes render, basalt ankh computed 200×200 / sepia filter / animation none (visual check: framed cream relic, gold Cinzel wordmark), candy videos blend with no MP4 box, `body::before` fixed in candy/kawaii/basalt and `display:none` in retro, zero console errors. New `--accent-ink` pairs AA by WCAG formula (kawaii 6.35, candy 6.07, basalt 10.4, retro 5.09 on `--surface`). Not done: 3-width × reduced-motion screenshot matrix; `audit-contrast.py` targets the extension token sheet, not this site.
**Files:** styles.css, styles-retro.css, script.js, index.html, plan.md, BUGS_AND_ITERATIONS.md

## 2026-10-04: ITER — Visual upgrade Phase 0: defect floor (no visual redesign)

**Change:** Fixed the a11y/perf defect floor from research.md (D2, D3, D4, D8, D11) before any visual work.
- **a11y:** `<h1 class="logo-text">` is now visually hidden (sr-only) in candy/kawaii instead of `display:none`, so the page has a real h1; `video.hero-mark` is `aria-hidden` (dropped its `aria-label`).
- **Fonts:** body font = brand stack (OpenDyslexic → Atkinson Hyperlegible → system) instead of never-loaded Quicksand; Pacifico + Atkinson added to the critical font link; Press Start 2P / Cinzel / Cormorant load non-blocking (`media=print onload` + `<noscript>`); OpenDyslexic Regular preloaded.
- **Motion:** 6 scattered reduced-motion blocks replaced by ONE global block at the end of styles.css with `!important` (beats the inline `animation` script.js sets), `scroll-behavior:auto`, and hides `.dyson-swarm`/`#cursor-sparks`/`#sparkle-field`. JS gets `mqReduce`/`mqFine`: swarm + sparkle field not built under reduced motion; cursor trail needs fine pointer + motion allowed (passive listener); anchor scroll uses `auto` when reduced; hero videos pause and reset to poster (and resume if the preference flips back).
- **Theme fallback:** `apply()` falls back to `candy` (was `pink`); stale kawaii-default comments fixed (script.js, index.html).
- **Contrast:** kawaii small pink text → `#b3185c`, white-on-pink buttons (card-link, kofi, active pill) → `#d81b73→#a51259`; candy sub-tagline + badge → `#b3185c`; retro badge bg `#b3185c`, card-link/kofi gradient, sub-tagline → bubblegum (11.6:1 on the dark page). Retro fixes live at the end of styles-retro.css because that sheet loads last and wins equal-specificity ties. Aaron memorial card keeps its green retro button; `--soon` pills excluded.
- **Focus:** themed `:focus-visible` rings on `.card-link`, `.kofi-btn`, `.notice-link`, `.hero-social-link` (kawaii `#7a1540`, candy `--ls-focus`, retro hot-pink / `#b3185c` on cream cards; basalt keeps its ember rings).
- **Misc:** `.gallery-mascot` gets `object-fit:contain`; the two 404 refs removed (`assets/icon-ankh.png` → `hero-ankh.png`, `ankh-basalt.gif` declaration dropped). Cache strings bumped to `2026-10-04-p0`.
**Verification:** `node --check script.js` OK; CSS braces balanced (styles.css, styles-retro.css); `build-gallery.py --check` in sync (8 categories, 29 cards). Local preview: computed styles confirmed per theme (h1 1px sr-only in candy/kawaii, visible in retro/basalt; badge/sub-tagline/button colours as above; body font = OpenDyslexic stack), zero console errors. Contrast ratios computed by hand (WCAG formula); `audit-contrast.py` targets the extension token sheet, not this site, so not used. Baseline 4-theme × 3-width screenshots NOT taken.
**Files:** index.html, script.js, styles.css, styles-retro.css, plan.md, research.md, BUGS_AND_ITERATIONS.md

## 2026-09-02: Sparky Habits screenshot added to Sneak Peeks

**Change:** Added the supplied Sparky Habits dashboard screenshot as the third image in the `🧠 Sparky` Sneak Peeks gallery. Converted the 3016×1698, 3.6 MB source PNG to a 1600×900, 157 KB JPEG at quality 86, added descriptive alt text and a concise caption, and updated the visible gallery count from 2 to 3.
**Verification:** Confirmed the optimized image dimensions and file size locally; the rendered gallery and live deployment were checked after publishing.
**Files:** index.html, images/gallery/sparky/sparky-03.jpg (new)

## 2026-07-09: ITER-001 — Site-hosted privacy policy for Med Tracker (unblocks CWS)

**Problem:** The lovespark-med-tracker extension repo is private, so its `PRIVACY.md` GitHub link 404s for the public — but the Chrome Web Store requires a publicly reachable privacy-policy URL before the extension can be submitted. The privacy URL must therefore be site-hosted.
**Root cause:** LoveSpark's default privacy-URL convention (link the file on GitHub) assumes a public repo; med-tracker ships to CWS before its repo flips public.
**Fix:** New standing path for extension privacy policies: `privacy/<ext>.html` on lovespark.love. First page `privacy/med-tracker.html` — content adapted verbatim from the repo's PRIVACY.md (effective 2026-07-08, v1.0.35+), self-contained single-file page (inline CSS mirroring the styles.css candy palette, DM Mono/Press Start 2P, Sparky mascot header, back link home). Deliberately independent of the homepage's animation-heavy stylesheet so it stays stable and loads instantly for CWS reviewers. WCAG note: the site's `--hot-pink`/`--deep-mauve` fail 4.5:1 as small text on `--paper` (2.90:1 / 4.08:1), so the page adds darkened text variants `--pink-strong #C2185B` (5.69:1) and `--mauve-dark #A8336B` (6.07:1) for headings/links/focus ring. Public URL once merged: `https://lovespark.love/privacy/med-tracker.html`.
**Verification:** HTML parse clean (no mismatched/unclosed tags); rendered in browser at desktop + 375px mobile (no horizontal scroll, mascot loads, zero console errors); contrast ratios computed for every text pair (min 5.33:1); `ls-check .` 7 pass / 0 fail.
**Files:** privacy/med-tracker.html (new)

## 2026-10-07: ITER-003 — Un-stage the Sparky Slug + CourseKit gallery cards (ITER-002 reverted)

**Problem:** PR #5 bundled the Med Tracker privacy page ("merge ASAP") with two gallery cards whose links point at `github.com/Joona-t/lovespark-sparky-slug` and `github.com/Joona-t/lovespark-coursekit`. Both repos are still private on 2026-10-07 (`gh repo view <repo> --json visibility` → PRIVATE), so merging the PR as-is would ship two 404 cards to lovespark.love. Sparky Slug is also parked per NOW.md.
**Root cause:** The PR relied on the owner cherry-picking one commit; a plain merge would carry the staged cards along.
**Fix:** `git revert dcdada9` on the PR branch (normal revert commit, no history rewrite) — removes the two cards from `data/gallery.json` and the regenerated card HTML from `index.html`, leaving only the privacy page. Re-stage from the ITER-002 commit (`git cherry-pick dcdada9`, then `python3 scripts/build-gallery.py`) once the repos flip public and the cards have working URLs.
**Check:** `python3 scripts/build-gallery.py --check` → in sync · `grep -c "lovespark-sparky-slug\|lovespark-coursekit" data/gallery.json index.html` → 0 / 0 · `curl -s -o /dev/null -w '%{http_code}' https://github.com/Joona-t/lovespark-sparky-slug` → 404 (anonymous), same for lovespark-coursekit — the reason the cards cannot ship yet.
**Files:** data/gallery.json, index.html, BUGS_AND_ITERATIONS.md

## 2026-10-07: ITER-004 — Med Tracker privacy page: contact + source links pointed at a private repo

**Problem:** `privacy/med-tracker.html` used `github.com/Joona-t/lovespark-med-tracker/issues` as its only contact channel and linked the same repo as the "Source & verification" pointer, saying the complete code could be read there. That repo is PRIVATE, so for the public both links 404 and the verification claim is false. This is the same 404 class ITER-003 removed from the gallery, and it breaks CLAUDE.md rule 14 (the policy needs working contact info and an honest verification pointer).
**Root cause:** The policy text was copied verbatim from the extension repo's own PRIVACY.md, which assumes the repo is public. The site-hosted path (ITER-001) exists precisely because it is not.
**Fix:** Contact now points at `github.com/Joona-t/Joona-t.github.io/issues`, the public repo that hosts this policy (issues enabled). The Source section now says plainly that the source is not public yet, that it will be linked here when it opens up, and how to check network activity in the meantime with the browser's extension devtools. Once med-tracker flips public, restore the repo link here.
**Check:** `for u in $(grep -hoE 'https://github\.com/[^"]+' privacy/*.html | sort -u); do echo "$(curl -s -o /dev/null -w '%{http_code}' "$u") $u"; done`, where every line must be 200 · `grep -c lovespark-med-tracker privacy/med-tracker.html` → 0.
**Files:** privacy/med-tracker.html, BUGS_AND_ITERATIONS.md

## 2026-07-01: Love Kana "Sneak Peeks" image landed

**Change:** Screenshot arrived (`~/Documents/screenshots/Love Kana.png`, 1956×1424 PNG, 1.9 MB). Optimized to `images/gallery/love-kana/love-kana-01.jpg` via `sips -Z 1600 -s format jpeg -s formatOptions 86` → **1600×1165, 137 KB** (matches the other gallery shots' weight; a 1.9 MB PNG would've bloated the page). Re-added the deferred `🌸 Love Kana` gallery-project panel after `gal-tongue`, pointing at the JPG, with intrinsic dims set to avoid CLS.
**Verification:** Browser — image loads (`naturalWidth` 1600, renders 716×522 in-panel), panel opens between Tongue and Sparky, no current failed requests (earlier `.png` 404s were stale history from the placeholder path). Screenshot confirms the kana quiz shot displays.
**Files:** index.html, images/gallery/love-kana/love-kana-01.jpg (new)

## 2026-07-01: "The Suite" — apps lead, Chrome extensions behind one dropdown

**Change:** Joona is pivoting the site toward software/apps, so the browser extensions were tucked one click deep. Extended the data-driven gallery with an optional `"group"` field: consecutive categories sharing a group title get wrapped in a collapsible parent `<details class="category category-group">`. Tagged the 5 extension categories (Focus, Reading, Privacy, Themes, Open Knowledge) into `🧩 Chrome Extensions` and **reordered** so 🍎 Mac & iOS (7) · ⚛️ STEM (2) · 🧪 Sparky Lab (1) lead top-level, with the Chrome Extensions group (17) last. `build-gallery.py` gains `render_group` + `group_id` (title→`grp-chrome-extensions`), parent count = total child cards. `extract-gallery.py` made group-aware via depth-counted `group_spans` so the inverse round-trip stays lossless. New CSS (`.category-group`/`.group-body`) is theme-agnostic structural only — the group reuses `.category-*` classes so it themes for free; sub-categories indent with a soft left rail.
**Verification:** `build --check` in sync (8 categories, 27 cards). Round-trip test: `extract` → semantic-equal to canonical JSON (group assignments correct), restored. Browser (candy): top-level order = Mac & iOS/STEM/Sparky Lab/Chrome Extensions; group collapsed by default; click → reveals 5 sub-categories (6+2+5+3+1 = 17); click Focus → cards render in-grid, not clipped by padding overrides; zero console errors. Bumped `styles.css?v=` → `2026-07-01-extgroup`.
**Files:** data/gallery.json, index.html, styles.css, scripts/build-gallery.py, scripts/extract-gallery.py, scripts/README.md, BUGS_AND_ITERATIONS.md

## 2026-07-01: Dissolve ✨ Coming Soon; refile panels + add Love Kana

**Change:** The ✨ Coming Soon category was a scattered junk drawer. Removed it and refiled each panel by type: the 4 Mac & iOS App cards (Sparky, LoveSparkCards, Tongue, Sparky Reads) + the new **Love Kana 🌸** card + Sparky Reads · Web → 🍎 Mac & iOS; LoveSpark Dashboard (Chrome Extension) → 🧠 Focus & Neurodivergent; dropped the "More Coming Soon ✨" filler.
**Verification:** 9→8 categories, no dangling `#cat-coming-soon` refs, DOM confirms refiled counts.
**Deferred:** the **🌸 Love Kana** "Sneak Peeks" image panel was built then pulled from this push because its screenshot (`images/gallery/love-kana/love-kana-01.png`) isn't on disk yet — shipping it would show a broken image behind the collapsed panel. Re-add the panel (after `gal-tongue`) once the shot lands. The text Love Kana *card* in 🍎 Mac & iOS ships now (no image).
**Files:** data/gallery.json, index.html

## 2026-06-28: Data-driven gallery generator (kill hand-maintained cards)

**Change:** "The Suite" gallery cards were hand-copied HTML — each new CWS launch meant pasting a Win98-card block and manually bumping the category count (easy to desync). Made it data-driven: `data/gallery.json` holds 9 categories / 27 cards; `scripts/build-gallery.py` renders them between `<!-- GALLERY:START/END -->` markers in `index.html` and **computes each category count from len(cards)**. Schema covers every existing variant (badge optional, multi-paragraph `desc`, embedded `<em>`/`<strong>`, `memorial` line + `win98-card--aaron`, "coming soon" pills with custom labels, `Install ✦`/`Download ✦`). Added `scripts/extract-gallery.py` (inverse: HTML → JSON, used to seed the data file) and `--check` mode (exits non-zero on drift; pre-commit/CI gate). `scripts/README.md` documents the workflow.
**Verification:** Generator reproduces the prior gallery **byte-for-byte** — diff of regenerated `index.html` vs the pre-change file is ONLY the two marker comment lines. End-to-end test: adding a card made `--check` fail, `build` landed the card and auto-bumped the count 2→3, restoring the data reproduced the tree exactly. Browser: 9 categories render, declared count == actual cards for all, zero console errors.
**Files:** data/gallery.json (new), scripts/build-gallery.py (new), scripts/extract-gallery.py (new), scripts/README.md (new), index.html (markers only)

## 2026-06-28: Add LoveSpark Notes to The Suite gallery

**Change:** LoveSpark Notes shipped to the Chrome Web Store, so added its gallery panel to lovespark.love. New Win98 card under "🧠 Focus &amp; Neurodivergent" (best fit for a notes/productivity new-tab app), linking the clean CWS URL (`/detail/cbekmfnggenafmgcmcnmaohdmaacppbm`, `utm_source` stripped to match the other cards). Bumped that category count 4 → 5. Verified rendering in preview (card styled correctly, link resolves, no console errors).
**Files:** index.html

## 2026-06-26: Basalt theme — phantom 520px block pushed the hero down

**Problem:** Switching to the basalt theme showed a large empty dark band at the top; the ankh glyph + hero content appeared ~520px down (looked broken/unprofessional). Measured: `.hero` top = 520px in basalt vs 0 in other themes.
**Root cause:** `.glow-blob-1` (markup `class="glow-blob glow-blob-1"`) only ever gets `position: fixed` from the `.glow-blob-keep` class — which it does NOT have. In every other theme `.glow-blob` is `display:none`, so it never mattered. The basalt rule sets `.glow-blob-1` to `display: block` (an ember glow) but forgot `position`, so it computed to `position: static` → a 520×520 block in normal flow that shoved the whole hero down 520px.
**Fix:** In `html.theme-basalt .glow-blob-1`, added `position: fixed; border-radius: 50%; filter: blur(100px); z-index: 0;` so it renders as a fixed background glow (like a keep-blob) and takes zero layout space. Verified in-browser: glow-blob-1 position now `fixed`, hero top 0, ankh at y≈86 (visible immediately, no empty band). Bumped `styles.css?v=` → `2026-06-26-basaltfix` so returning visitors get the fix.
**Files:** styles.css, index.html (cache-bust), BUGS_AND_ITERATIONS.md

## 2026-06-25: The Suite — live-only product categories

**Change:** Moved the four unreleased "Coming soon ♡" cards out of 🍎 Mac & iOS (Sparky, LoveSparkCards, Tongue, Sparky Reads) into the ✨ Coming Soon category, so each product category now shows only live panels in its own bucket. Mac & iOS keeps only Glyph Grid Studio (the live "Download" card); its count drops 5 → 1, Coming Soon rises 3 → 7 (4 native apps prepended ahead of the existing Dashboard / Sparky Reads · Web / "More Coming Soon"). Privacy (Popup Blocker), STEM (Axion TBA), and Sparky Lab (Cozy Sleep) left untouched per scope decision — only the literal Mac & iOS coming-soon cards moved. Verified: declared counts match actual cards, DOM balanced (167/167 divs), rendered DOM + screenshot confirm the layout.
**Files:** index.html

## 2026-06-14: Sneak Peeks gallery — Tongue & Sparky only

**Change:** Added the "Sneak Peeks" gallery section (after The Suite) showing the two unpublished flagship apps with real screenshots — Tongue (kana drill) and Sparky (Command Center). Screenshots optimized via `sips -Z 1600 -s format jpeg -s formatOptions 86` → 229 KB / 369 KB (from 4.3 MB / 9.5 MB source PNGs). Only apps we have screenshots for are listed; placeholder panels for Cozy Sleep / Dashboard / Sparky Reads were removed for now and return when their shots exist.
**Files:** index.html, styles.css, images/gallery/{tongue,sparky}/*.jpg, images/sparky.png

## 2026-05-05: Theme switcher (kawaii ⇄ retro)

**Problem:** Joona wanted both site eras live — the current "bubble gum Y2K kawaii" hero plus the older dark-wine, ♡-glyph + CSS-rings hero — switchable from the UI to "showcase our taste". The pre-redesign aesthetic only existed in git history (commit `0891dce`, parent of `ad48db6`).
**Root cause:** Single live site = single aesthetic. No theming layer existed. Class names also collide between the two eras (`.heart-orb`, `.win98-card`, `.glow-blob`, etc., all share names but have completely different rules) so we couldn't just load both stylesheets flat.
**Fix:** Added second stylesheet `styles-retro.css`, mechanically generated by extracting the pre-redesign styles via `git show 0891dce:styles.css` and prefixing every selector with `html.theme-retro` (also renamed all keyframes with `-retro` suffix to prevent global-name collisions). Baked the v2 polish into the retro hero (heart pulse 2.4s → 3.5s with chained translate centering, scale 1.12 → 1.18; ringExpand 3s → 7s with delays 0/2.33/4.67; final scale 3.2 → 2.0) and added a scoped `prefers-reduced-motion` rule the old version never had. Renamed retro divs `.orb-ring` → `.orb-ring-css` to avoid collision with the new SVG `.orb-ring`. Added a fixed top-right pill switcher (`.theme-switcher`) with aria-pressed, keyboard focus, and visible state in both themes. Theme persists via `localStorage['lovespark-theme']`, syncs across tabs via the `storage` event, and a tiny inline script in `<head>` applies the class to `<html>` before stylesheets evaluate (no FOUC).
**Files:** index.html, styles.css, styles-retro.css (new), script.js, BUGS_AND_ITERATIONS.md

## 2026-05-05: Heart-orb cadence, centering, and pulse polish

**Problem:** Hero heart-orb was triggering motion-induced nausea. (1) `orbRadiate` ran 2.6s with stagger 0.85s — a new ring spawned every ~0.87s, faster than the previous version. (2) The heart video's internal pulse was visually drowned out by the rapid rings, and froze entirely if autoplay was blocked or the tab was throttled — heart looked dead. (3) `.orb-ring` had no centering rules (`position: absolute` with no `top`/`left`/`inset`/`transform`) so the 220×220 rings sat at the top-left of the 240×240 `.heart-orb`, ~10px off-centre on both axes — rings visibly missed the heart.
**Root cause:** Ring duration too short relative to stagger; rings missing centering anchor; no defensive CSS pulse on `.heart-mark` to survive autoplay being throttled.
**Fix:** Slowed `orbRadiate` to 7s with delays 0/2.33/4.67s (one ring every ~2.33s, 2.7× slower). Reduced final scale 2.4 → 2.0 to soften peripheral sweep. Centred rings with `inset: 0; margin: auto;` (doesn't touch `transform`, so the existing scale+rotate keyframes keep working). Added new `heartBeatGentle` keyframes (scale 1 → 1.035, 4.5s) to `.heart-mark` so the heart breathes via CSS even when the video is paused. Added `.heart-mark` to the existing `prefers-reduced-motion` selector list.
**Files:** styles.css, BUGS_AND_ITERATIONS.md

## : |2026-02-18|||Revert "Add background artwork asset"

**Problem:** |2026-02-18|||Revert "Add background artwork asset"
**Details:** This reverts commit b6346ae3add4fd672955a9645c68090d24276638.
**Files:** images/background-artwork.png
**Commit:** 0aa4cab

## : |2026-02-18|||Fix background as CSS-only layer with overlay and assets path

**Problem:** |2026-02-18|||Fix background as CSS-only layer with overlay and assets path
**Files:** assets/lovespark-bg.png,styles.css
**Commit:** 2749684

## : |2026-03-06|||Fix Games hero CTA: vibrant ocean blue gradient, white text, pink glow, moved above Zarathustra

**Problem:** |2026-03-06|||Fix Games hero CTA: vibrant ocean blue gradient, white text, pink glow, moved above Zarathustra
**Files:** index.html,styles.css
**Commit:** 6d43f8f

## : |2026-02-18|||Revert "Add side art around hero card and LoveSpark title icon"

**Problem:** |2026-02-18|||Revert "Add side art around hero card and LoveSpark title icon"
**Details:** This reverts commit da0abb9d437c0665aa60abdfc448e797f9d3ce2d.
**Files:** assets/hero-clouds.png,assets/hero-mushrooms.png,assets/lovespark-icon.png,index.html,styles.css
**Commit:** 88aa457

## : |2026-02-18|||Revert "Use artwork-only background without duplicate gradient layer"

**Problem:** |2026-02-18|||Revert "Use artwork-only background without duplicate gradient layer"
**Details:** This reverts commit ae261f57431e3ab938efddd23b05031cf0a3bc7e.
**Files:** styles.css
**Commit:** 8c198e4

## : |2026-02-18|||Revert "Reposition side art outside hero card and keep card clean"

**Problem:** |2026-02-18|||Revert "Reposition side art outside hero card and keep card clean"
**Details:** This reverts commit 317d367aa5c8a04798eac04ed07d07184e021122.
**Files:** styles.css
**Commit:** a5574fc

## : |2026-02-20|||fix: add ko-fi link (ko-fi.com/joonat)

**Problem:** |2026-02-20|||fix: add ko-fi link (ko-fi.com/joonat)
**Files:** index.html
**Commit:** aa7c2e8

## : |2026-02-18|||Revert "Add responsive background artwork layer and readability overlay"

**Problem:** |2026-02-18|||Revert "Add responsive background artwork layer and readability overlay"
**Details:** This reverts commit cb3df3036591d192b3404151bc2aa3180942447a.
**Files:** styles.css
**Commit:** cae4773

## : |2026-02-18|||Revert "Add layered decorative background composition on page wrapper"

**Problem:** |2026-02-18|||Revert "Add layered decorative background composition on page wrapper"
**Details:** This reverts commit fba2f247688ae4df0cfb6d56f40078be1f8aee0f.
**Files:** assets/bg-clouds-rainbow.svg,assets/bg-mushrooms.svg,assets/bg-sparkles.svg,styles.css
**Commit:** d11f440

## : |2026-02-18|||Revert "Fix background as CSS-only layer with overlay and assets path"

**Problem:** |2026-02-18|||Revert "Fix background as CSS-only layer with overlay and assets path"
**Details:** This reverts commit 2749684639c0c3ddbe56fb0113a6747925cf711c.
**Files:** assets/lovespark-bg.png,styles.css
**Commit:** d775085

<!-- Format:
## YYYY-MM-DD: Short Title

**Problem:** What went wrong or needed changing
**Root cause:** Why it happened
**Fix:** What was done to resolve it
-->

## ITER (2026-11-22): Bvby Ash bio in Joona's words
Joona: "update the bio ... just a fun project to really just make concepts while I'm ... busy waiting for my other Claude Code sessions ... mention the Kotoba and the language games ... world building ... maybe I'll even add these tracks ... to my other games in the future. But for right now, it's just for fun and vibes." The hero card now says that in two short paragraphs, with a link to the Kotoba Village gallery on the home page. `scripts/check_page_layout.py bvby-ash/`: 42 combinations (2 themes x 3 fonts x 7 widths), 0 problems; hero screenshots looked at in Cyber Night at 1280 px and Kawaii Day at 390 px.

## ITER (2026-11-22): First Thought on the Bvby Ash page
Joona: "update our Bvby Ash site ... It doesn't have the latest song."
- **Added:** First Thought (YouTube Yy4fJcuAeLk, 22 Nov 2026, 4:04) first in Transmissions with the New tag (Aura's tag is now Festival); a still from the video at 3:32 (the finished brain and the region list) and the cover in Cover art (`bvby-ash/img/first-thought-{frame,cover}.webp`, made with cwebp: this ffmpeg build has no WebP encoder). Meta description and the home page's music panel name it.
- **Layout:** with four videos, three columns left Slow Light alone on a row, and four square covers left one alone; videos are now two by two (one column under 960 px, as before) and covers four across (two under 760 px, as before).
- **Verified:** `check_page_layout.py bvby-ash/`: 42 combinations (2 themes x 3 fonts x 7 widths), 0 problems, before and after the grid change. Screenshots looked at in dark and light at 1920 and 1280 and in the phone view at 390.

## ITER (2026-11-22): every Claudio on the Bvby Ash page wears its own outfit
Joona: "the Claudios ... they're all identical, which shouldn't be the case ... like the Claudios inside the cyberspace club". The one shared pixel sprite (sunglasses) is now a shared body plus one face/accessory per club variant (lovespark-pop models/claudio: classic ^^ eyes, cyber prismatic visor, shades, headphones, crown, snapback, bunny) and the hero's prismatic visor + prismatic headphones combo (Joona: "one with the bunny ears, one with the prismatic shades, one with the sunglasses ... the prismatic shades also have the prismatic headphones"). Crew: Lights cyber, Bass headphones, Keys crown, Drums snapback, Voice shades, Dance bunny, Love classic; the strip cycles all seven. Symbols come from `scripts/gen/claudio_sprites.py`; viewBox grows 5 px up for ears/crowns/caps (a symbol clips outside its viewBox), so `.cl`/`.orbit` aspect-ratio is 24/18.
Found in the screenshots and fixed at the source: anti-aliased seams between the pixel rows (now `shape-rendering="crispEdges"`), white bunny ears invisible on the light theme's white card (dark pixel outline). `scripts/check_page_layout.py bvby-ash/`: 42 combinations, 0 problems; crew row and hero looked at in Cyber Night and Kawaii Day, desktop and phone.

## BUG (2026-11-22): Bvby Ash video cards out of date order
Joona: "the 67 card should be at the bottom as it is the oldest". Six Seven Claudios (19 Nov) sat above Slow Light (20 Nov). Root cause: cards are added by hand and nothing checked their order. Fix: cards reordered newest first, and `scripts/check_set_order.py` (newest video first) now runs inside `scripts/verify_site.py`, so `merge_pr.sh` refuses a page with cards out of order. The check fails on the old page ("19 Nov 2026 card above the newer 20 Nov 2026 card") and passes on the fixed one.

## ITER (2026-11-22): Bvby Ash videos as an Instagram-profile grid again
Joona: "three cards on top and then one card on the bottom ... like the Instagram page format ... every time there's a new post, all cards get pushed to the right". The grid had been changed to two by two ("three columns left one card alone"); it is three across again on desktop, newest top-left (22, 21, 20 Nov on top, Six Seven Claudios 19 Nov below), two across at tablet width and one on phones, where a card's text needs the width. Card positions measured at 1280 px (3 per row), 800 px (2) and 390 px (1); layout check 42 combinations, 0 problems; order check OK.

## ITER (2026-11-24): Bvby Ash: Afterimage added, and a script that adds a video card
Joona: "update Bvby Ash's website with this new song with a YouTube embed ... We should have a workflow to set that up automatically once it's public on YouTube."
- `scripts/add_bvby_video.py card.json` does what was hand-edited before: checks the video is public (YouTube's oEmbed answers 200), writes the still and the cover as WebP, puts the new card first with the "New" tag (the card that had it gets the tag named in the json), puts the cover first under Cover art, and adds the title to the home page's "newest first" sentence. Running it twice changes nothing; a video id that is not public is refused ("AAAAAAAAAAA is not public on YouTube yet: not adding it").
- Afterimage (`JDVBe4fGZzw`, 24 Nov 2026, 3:19) added with it. First Thought's tag is now "Brain".
- Cover art is three across, like the videos: with a fifth cover, four across left one alone on a row. Seen in the first screenshots, fixed in the grid, not by reordering.
- Verified: `check_set_order.py` 5 cards newest first; `check_page_layout.py bvby-ash/` 42 combinations (2 themes x 3 fonts x 7 widths), 0 problems, before and after the grid change; screenshots looked at in dark and light at 1920 px.

## BUG (2026-11-30): Bvby Ash, Aura and Slow Light cards played each other's video
Joona: "You have Slowlight in place of Aura. You have Aura in place of Slowlight." Root cause: the two YouTube ids were recorded swapped in the project's shared note, the cards were written from it, and nothing asked YouTube what an id plays (posters, dates and text were right). Fix: ids swapped. `scripts/check_embeds.py` reads each card's real title from YouTube; it failed on the live page naming both cards and passes now; it runs in `verify_site.py`, and `add_bvby_video.py` refuses an id whose title isn't the card's.

## ITER (2026-11-30): Bvby Ash first on the home page
Joona: the Bvby Ash card above the Kotoba one, "the first thing people see", under the panels. The Music section moved from below Agentic Repos to directly under the "Taking a break" panel, above Sneak Peeks; its picture is no longer lazy-loaded.

## ITER (2026-11-30): Holo Mochi glyph grid behind the Bvby Ash page
Joona: "for the background, let's have Holomochi glyph grid." The kana rain became a fixed 20 x 22 px glyph grid: drifting noise through a 4x4 Bayer threshold picks each cell's glyph, a second field slides the Holo Mochi colours over it, and Ash's words fall on the grid in the side margins. Kawaii Day takes Holo Mochi's real base (pastel blobs over #efe4ff, from papers `build.py`) instead of gingham; Cyber Night keeps its dark base with the same hues as foil. Atlas sprites, changed cells only, about 12 fps, one still frame under reduced motion.

## ITER (2026-12-04): 新たな夜明け (A New Dawn) on the Bvby Ash page
Joona: "embed the youtube video on ash site". New first card (w8bbzX3LnzQ, 4 Dec 2026, 2:49) with a still of the conductor Claudio, the hall cover first under Cover art, the home page's newest-first list updated; Afterimage's "New" tag became "Anatomy". Added with `scripts/add_bvby_video.py`. Checks: check_embeds OK, check_set_order 6 cards OK, layout 42 + 49 combinations 0 problems. Standing rule (Joona, same day: "always do it once the new youtube version is live"): every new Bvby Ash video goes on this page as soon as it is public.

## ITER (2026-12-04): Forge notebook, Qwen4-35B-A3B on release day
New section `#qwen4`: what was done and why (llama.cpp first, the official vLLM image run without Docker, fitting FP8 on 2 × 24 GB, the 4-bit build checked then dropped on Joona's "FP8 only"), the 20-task eval against Qwen3.8-27B and Qwen3.6-35B (57/60 thinking on at 47.5 s a task, 55/60 thinking off at 20 s), speed, and three setups that would have given wrong numbers. 14 timeline entries, 2 mistakes, 4 open items. The settings sweep is still running; its table follows. Checks: `check_svg_diagrams.py` 0 problems before and after (126 combinations); `check_page_layout.py` 509 before, 515 after, every one an "off screen" cell inside a sideways-scrolling `.tbl` box at 360–1280 px (the checker counts scroll boxes as off screen); the 6 new ones are the two new rows of the Mistakes table, which already scrolled on phones. The new section's own tables were rebuilt until they scroll at no width: 0 problems over 4 widths × 7 themes (Playwright measure, scratch script), screenshots at 390 px dark and 1280 px default read by eye.
RSI: about 45 min for the section, of which about 15 min went on re-measuring tables after the first layout pass -> top loss: the first draft's 5-column table was only measured after writing, so it was rebuilt twice -> fix: measure a new table at 360 px with the section script before the first commit, not after (the script is now part of this iteration's method; no repo check yet).

## ITER (2026-12-04): Forge notebook, the Qwen4 settings sweep and the tests still to run
`#qwen4-sweep`: the seven-start sweep (MTP 0-3, NCCL P2P off, larger prompt batches) as a 5-column table plus findings. MTP off is fastest from 8 requests up (376 against 224.5 tokens/s; 609 against 315 short); MTP 2 and 3 are fastest for one request (150, 146). P2P off changes nothing measurable. The 16,384/32,768 batches did not start (no KV after warm-up, OOM). The cause of the slowdown is marked as an untested guess (CUDA graphs captured only to 8 tokens a step). New `#qwen4-realwork`: the real-work test running since 17:04, and six tests still to run. Two overclaims caught before commit ("MTP 3 fastest for one request", "fewer drafted tokens always faster"). Checks: page layout 515 problems before and 515 after (all older tables that scroll inside their boxes; a temp-folder copy had given a false 0, so the baseline is the stashed file in place); section measure 7 problems (the new table 8 px too wide at 360 px, all themes) -> 0 at 360/390/768/1280 x 7 themes; SVG diagram check 0; screenshots looked at, 390 light and 1280 dark.
RSI: about 40 min -> top loss: a layout baseline from a copy outside the repo (no shared assets) read 0 and nearly hid that the comparison was invalid -> fix: compare against `git stash` in place, never a copy; done here.

## ITER (2026-12-05): 3D Agentic Studio button in the hero, Suite card brought up to date
Joona: "can we add it to lovespark.love". It was already a Suite card (31c6a1d) but had no button in the hero, and the card still described only the print archive while the page now leads as a beginner's guide. Added a hero button after Bambu A1 Guide (⬢, same glyph as the card title); card badge and text in `data/gallery.json` now name the guide first, the archive second, still "Under construction". Checks: `check_page_layout.py /` 49 combinations (7 themes x 7 widths), 0 problems before and 0 after; hero and card looked at in retro, basalt, parchment and gingham at 1440/1920 and 390 px.
RSI: about 30 min, of which about 20 were the two full layout runs -> top loss: the baseline run on a one-line hero change -> fix: none, the before/after pair is the gate for anything visual; `--quick` stays for tuning loops only.

## 2026-12-06 — Body font, Sparky Brain page refresh, stale-claim audit
- **Font (Joona: "the font of this site is bad").** Root cause: `--font-body` led with OpenDyslexic (since 7c5cd40,
  2026-10-04), so every page's body and the tagline rendered in its wide, heavy letters, while the fonts doc had already
  moved web UIs to the design system (2026-06-21). Body is now Atkinson Hyperlegible (already loaded on every page);
  headings keep each theme's face. Unused OpenDyslexic preload removed; stylesheet cache key bumped.
- **Sparky Brain page:** says SparkyBrain works but stays private while the memory layer is rebuilt; adds the
  continuous-memory goal, per-model tokens, Qwen's outbox, sources on every write, absence answers, change ledger and
  the record-only Primordial ledger; "not done yet" lists signing. Header now has the current basalt / cream + Korean
  switcher and the glyph field (it still had the retired four-pill switcher).
- **Stale claims fixed:** OpenAI Watch said "checked once a day" / "Daily agent 08:00" but its data was last verified
  2026-10-30 and no job runs (same class as the Anthropic Watch entry in the failures ledger): cards and page now say
  updates are paused. "Sparky Reads · Web — coming soon" now links the live read-only shelf. SparkyBrain card updated.
- Checks: verify_site.py all switches within limits; check_page_layout.py 0 problems (sparky-brain 7 widths, home 3);
  screenshots basalt, cream, neon, holo at desktop and neon at 375 px (no sideways scroll).
- RSI: ~40 min -> top loss: cadence claims ("daily") hand-written into cards with nothing tying them to the data ->
  fix proposed: release check greps public pages for daily/hourly claims and compares with the data's verifiedAt.

## 2026-12-06 — Cinzel glyph-ink titles on every theme (Korean themes lose the cursive)
- Joona: "why did the incursive fnt come on our lovespark site for hte mochi themes! i hate it ... the incursive feels
  cheap and cheesy"; "make the cinzel glyph ink the default".
- Root cause: `--font-display` defaulted to Pacifico (the original bubblegum skin) and the Korean themes (2026-12-03)
  were layered on that skin with its gradient-text titles; only basalt and parchment overrode it.
- Fix at the source: the root `--font-display` is Cinzel, so no theme can fall back to the script; Korean section titles
  use glyph-ink tiles in each theme's deep ink (new assets/glyph-ink-kr-*.webp from make_glyph_ink_tiles.py; basalt
  and parchment tiles regenerated byte-identical) over a 65% wash (>= 3:1 on the lightest ground stop before strokes).
  Cinzel now loads eagerly, Pacifico is no longer downloaded. Rule written into the design system doc (item 2).
- Checked: every title on home, Sparky Brain and Reads in all six themes at 1280 and 390 px computes to Cinzel
  (48 element captures, contact sheets looked at); verify_site.py below.
- RSI: ~20 min -> top loss: a new theme family inherited a look by default instead of choosing one -> fix: the default
  itself is now the chosen style, so a new theme starts in Cinzel glyph ink.

## 2026-12-06 — BUG: "Good Vibes Only" lost its OpenDyslexic (unrequested change), restored
- Joona: "the good vibes only used to be opendyslexic? why are you changing so many things from the site that i didnt ask you to?"
- Root cause: the Atkinson body-font change also replaced the tagline's deliberate `font-family: 'OpenDyslexic', ...`
  (two rules) and removed its preload. The request was about the font; the tagline was a separate, intentional choice.
- Fix: both tagline rules and the preload restored exactly as before (d5d2274). Checked: tagline computes OpenDyslexic.
- Prevention: a style change touches only the selectors the request names; everything else goes to Joona as a question.
- Follow-up (same day): the restore did not bump the stylesheet version tag, so browsers (max-age 14400) kept
  serving the Atkinson tagline; Joona still saw the wrong look. Tag bumped (four link lines, nothing else).
  Checked: tagline pixel-identical to d5d2274 in all six themes.

## 2026-12-12 — PERF: Lightweight lovespark.love (keep everything, cut load times & wire weight)
- Goal: keep 100% of content, themes, animations, Dyson swarm, glyph field and ancient glyphs while slashing load times and bytes.
- Changes:
  - Self-hosted SIL OFL WOFF2 fonts (`Cinzel` 500–700 variable, `Cormorant Garamond` 500–600 variable, `DM Mono` 400/500, and lazy `Press Start 2P` 4.6 KB in `archive/styles-retro.css`) + subsetted `OpenDyslexic` Regular/Bold WOFF2 (172/180 KB `.otf` -> 37.7/38.6 KB `.woff2`, 100% of site HTML codepoints preserved; `.otf` kept as fallback). Removed all external Google Fonts stylesheets on `/` & `/reads/` (zero third-party font roundtrips even when opening the theme menu or switching to Retro; kept `Atkinson Hyperlegible` on `/sparky-brain/`). Ordered `styles.css` first in `<head>` ahead of preloads; bumped `?v=2026-12-12-perf`.
  - Encoded VP9 WebM + tuned `+faststart` H.264 hero wordmark (`hero-pastel.mp4` 870 KB -> `hero-pastel.webm` 347 KB / `hero-pastel.mp4` 422 KB, SSIM >= 0.953, verified bg luminance >= 0.895 for SVG filter transparency) + `heart-pulse.webm` (315 -> 271 KB, SSIM 0.975); left `hero-basalt.mp4` & `hero-parchment.mp4` untouched after measurement showed higher size under re-encode. Deferred hero video streaming until `window.load` so posters & fonts finish uncontested.
  - Switched hidden theme posters (`hero-basalt`, `hero-parchment`) from eager `poster=` to `data-poster=` warmed on idle (saving 90.6 KB on first load), converted all 4 hero posters, `sparky.png` (146.4 -> 7.8 KB lazy), `sparky-avatar.png` (22.5 -> 6.4 KB), `paper-grain-pink.png` (65.4 -> 1.7 KB), `fleet-dashboard.jpg` (84.1 -> 22.6 KB 1024w / 17.5 KB 768w), responsive 768w/1024w `bvby-ash-panel` & `depth-feed-panel` WebPs, and all 28 Sneak Peeks gallery `.jpg` shots (5.33 -> 2.53 MB full-res WebP). Left `glyph-ink-*.webp` & `hero-ankh-*.webp` untouched after measuring lossless VP8L beat lossy.
  - Added `defer` to `script.js`, skipped re-warming already-active theme in `themeWarm` (-47.7 KB duplicate fetch), pre-wrapped `.tagline` `😎` in HTML so full-body `ancientGlyphs()` defers to idle/theme-switch, hoisted per-ring trig in `initDysonSwarm()` and column mask in `assets/glyph-field.js`, and deferred initial canvas builds to `requestAnimationFrame`.
  - Eliminated theme-switch main-thread/GPU spikes: moved `--field-alpha` onto `#glyphField.on { opacity: var(--field-alpha, 0.1) }` (with `transition: none` during `.is-theme-wipe`) so `assets/glyph-field.js` caches its 7-glyph sprite atlas per ink and re-tints the existing full-screen canvas with a single GPU `source-in` `fillRect` instead of ~19,000 synchronous `drawImage` calls on every theme switch; kept `.dyson-swarm` mounted (hidden via `display: none` when inactive, layout recomputed only if resized) instead of destroying/rebuilding and forcing synchronous layout reflow inside `startViewTransition`; paused both canvas loops during the 560 ms `.is-theme-wipe` clip animation so live View Transition snapshots are not re-uploaded mid-wipe.
- Interleaved 5-pair A/B benchmark (`origin/main` `d0517e8` vs optimized, Slow 4G 1.6 Mbps / 150 ms RTT + gzip, 0 errors):
  - `load_ms`: `5819.7` [5807.3–5844.6] -> `1953.7` [1953.3–1960.7] (`-66.4%`, 2.98× faster)
  - `dcl_ms`: `2195.7` [2188.5–2213.6] -> `1451.3` [1442.1–1464.0] (`-33.9%`)
  - `fcp_ms` / `lcp_ms`: `1112.0` [1084.0–1368.0] -> `924.0` [904.0–984.0] (`-16.9%`)
  - `long_tasks_max_ms`: `91.0` [80.0–168.0] -> `72.0` [66.0–107.0] (`-20.9%`)
  - `initial_kb` (non-media): `861.7` -> `315.3` (`-63.4%`, `24 -> 16` reqs); `after_idle_kb`: `1064.6` -> `507.5` (`-52.3%`, `33 -> 28` reqs); active hero video: `1185 -> 618 KB` (`-47.8%`); Sneak Peeks 28 shots: `5.33 -> 2.53 MB` (`-52.6%`).
- Verified: `check_page_layout.py / --quick` 0 problems across 21 combinations (caught & reverted `content-visibility: auto` which caused 340 offscreen rect overlaps); 34/34 images loaded (34/34 WebP); WebM hero playback `readyState=4`; glyph-field pixel RGBA & opacity verified across all themes plus cold-start `retro -> basalt`; `/reads/`, `/sparky-brain/`, `/bvby-ash/`, `/forge-notebook/` 0 errors; visual before/after shots compared at 1440 & 375 (Seoul Y2K, Basalt, Cream); clean-tree `verify_site.py --runs 3` pass.
- RSI: 3 optimization passes + 2 root-cause catches -> `content-visibility: auto` caused 340 offscreen rect overlaps, font preloads ahead of `styles.css` slowed FCP +64 ms, and theme switches ran ~19k synchronous `glyph-field` `drawImage` calls + Dyson swarm rebuild/reflow inside `startViewTransition` -> removed `content-visibility: auto`, ordered `styles.css` first, switched `glyph-field` to cached atlas + 1-op `source-in` re-tint + persistent Dyson swarm + wipe pause, measured 2.98× faster Slow 4G load (`5820 -> 1954 ms`, `-63.4%` initial KB, 0 layout/verify problems).

## 2026-12-12 — PERF: Ultra-low-latency pass (zero external blocking CSS, tight font subsets, chunked canvas, AVIF, SW + Speculation Rules)
- Goal: push `lovespark.love` to near-physical-limit cold latency and instant repeat/sub-page navigation without dropping any feature or maintainability.
- Changes:
  - Added deterministic zero-dependency `scripts/build_min.py` (L2-enforced via `--check` inside `scripts/verify_site.py`): minifies `styles.css` (`35.0 -> 18.0 KB` gz), `archive/styles-retro.css` (`6.6 -> 4.6 KB` gz), `script.js` (`20.3 -> 12.2 KB` gz), `assets/glyph-field.js` (`4.3 -> 2.6 KB` gz) and syncs `<style id="site-css">` inline into `index.html` (`37.1 KB` gz total, eliminating the external render-blocking stylesheet RTT while keeping `styles.css` readable and drift-proof). Put hero poster (`hero-pastel.webp`, `heart-pulse.webp`) and `OpenDyslexic-Regular.woff2` preloads in packet 1 ahead of inline CSS, and moved `<script defer>` tags into `<head>` so JS downloads ahead of below-the-fold images.
  - Tightly subsetted WOFF2 fonts to all 203 ASCII + Finnish + repo HTML/JS/CSS/JSON codepoints (`OpenDyslexic-Regular` `37.7 -> 9.2 KB`, `Bold` `38.6 -> 9.4 KB`, `cinzel-latin` `25.3 -> 19.4 KB`, `cormorant-garamond-latin` `36.9 -> 19.8 KB`, `dm-mono-400/500` `8.5 -> 6.0/6.1 KB`; `-85.7 KB` across 6 fonts, `.otf` fallbacks retained).
  - Re-encoded 6 `assets/glyph-ink-*.webp` and 2 `assets/hero-ankh-*.webp` with `cwebp -near_lossless 60 -z 9` (`387.7 -> 307.2 KB`, `-80.5 KB`, pixel MAE `0.07–0.61 / 255`); added SVT-AV1 `.avif` `<picture>` sources (`768w`/`1024w`) for `bvby-ash-panel` (`-43%`), `depth-feed-panel` (`-26%`), and `fleet-dashboard` (`-29%`).
  - Unblocked Frame 1 first paint: staggered `glyph-field.js` and `initDysonSwarm()` behind double-`rAF` and chunked initial full-screen `glyph-field` paint into 4 short row slices (~8 ms each) before `.on` fade-in.
  - Added `sw.js` (registered post-load on HTTPS / `?sw=1`, cache-first for versioned fonts/art/CSS/JS bypassing GitHub Pages' `max-age=600`, stale-while-revalidate for HTML, Range-safe bypass for videos) and `<script type="speculationrules">` (`eagerness: "moderate"`) for 0 ms hover-prerendered internal links.
- Interleaved 5-pair A/B benchmark (`d0517e8` original vs ultra-low-latency, Slow 4G 1.6 Mbps / 150 ms RTT + gzip, 0 errors):
  - `fcp_ms`: `1128.0` [1104.0–1296.0] -> `492.0` [480.0–504.0] (`-56.4%`, 2.29× faster)
  - `lcp_ms`: `1128.0` [1104.0–1296.0] -> `592.0` [588.0–592.0] (`-47.5%`, 1.91× faster)
  - `dcl_ms`: `2202.0` [2193.1–2211.8] -> `614.8` [611.6–619.3] (`-72.1%`, 3.58× faster)
  - `load_ms`: `5821.1` [5812.0–5833.8] -> `1339.1` [1337.3–1344.4] (`-77.0%`, 4.35× faster)
  - `initial_kb` (non-media): `861.7` -> `231.3` (`-73.2%`); `after_idle_kb`: `1064.6` -> `392.3` (`-63.2%`); `cls_max`: `0.0447` -> `0.0047` (`-89.5%`).
  - SW repeat visit on Slow 4G with expired HTTP cache (`cacheDisabled: true`): `ttfb=5 ms`, `dcl=45 ms`, `load=46 ms`, `fcp=96 ms`.
- RSI: 1 ultra-low-latency pass -> live Cloudflare trace showed 4 serial RTTs (`styles.css` comments 17 KB gz + fonts discovered on RTT 3 + Frame-1 canvas sync blocking repeat FCP at 200 ms + GitHub Pages 10-min `max-age=600`) -> added L2-checked `build_min.py` with inline CSS, 203-cp font subsets, chunked/staggered canvases, AVIF panels, `sw.js`, and Speculation Rules (`FCP 1128 -> 492 ms`, `DCL 2202 -> 615 ms`, `load 5821 -> 1339 ms`, `CLS 0.0447 -> 0.0047`, SW repeat `46 ms`).

## 2026-12-15 · Walking Atlas

- Added a Learning card and a Sneak Peeks entry linked from the hero. The four images in the preview separate reconstructions from a Homeric interpretation. The card adds Troy. The writing distinguishes future lessons from the current focus on games and robotics.
- The panel check still expected two retired themes and its tall screenshots hid images below the viewport during scroll animations. Read the actual menu and use reduced motion for the long screenshots. Exercise the card link in every theme.
- On a 390 px phone in cream, two captions approached the frame. The 8 px clearance check flags both when padding is removed and zero with corrected spacing. Checked all 21 panel layouts and 12 navigation cases, including closing then reopening the same fragment.
- On Apple silicon the default headless shell reported software rasterization even with GPU rasterization requested. Added an opt-in installed Chrome run and recorded the actual rendering backend. Kept the entire switch sequence, layout assertions and timing limits intact.

## 2026-12-15 · Steezy Skate preview
Added a separate Sneak Peeks panel with the original Steezy Skate cover and a direct link to the gameplay player. Updated the Games card through data/gallery.json. The snowboarding gallery keeps its own anchor. The panel passed all 21 theme and viewport checks.

## 2026-12-17 · Bvby Ash: the cozy music section
- New section above Transmissions with Joona's note on why he makes music with Gemini (games need hours of background music) and ten song cards. The stills all show one scene, so each card carries the song's own square cover.
- One song a day is scheduled on YouTube until 25 December. A card with `data-live` stays `hidden` until that moment and `app.js` shows it, so nine daily pull requests are not needed. `check_embeds.py` treats a waiting card as fine only while hidden, and checks it against YouTube from its moment on; a card shown early and a private video past its time both fail (tested).
- Layout: 42 of 42 combinations clean as the page is today, and 42 of 42 with all ten cards shown.
- RSI: 1 section -> the first build used ten near-identical stills, seen on the first contact sheet -> look at the images side by side before building the cards.

## 2026-12-17 · Studio last on the home page
- Joona: "have the studio be last down here". The Studio section moved from first under the hero to the last section, above the footer. Same markup, same length in bytes; the hero's Studio button is unchanged.
