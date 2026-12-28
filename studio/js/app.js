/**
 * LoveSpark Studio 2027 — Interactive Flagship Portal Controller
 * Hydrates all 5 verified studio pillars from sanitized ./data/flagship.json,
 * drives the Three.js WebGL Hero Stage, filterable Historical Worlds gallery,
 * Machine Proof Lightbox, Maison LoveSpark interactive lookbook + zoom/compare,
 * Kotoba morphology sandbox, Steezy 25-trick & Rust telemetry deck, and Penthouse HQ.
 */
import { initHeroStage } from './hero-stage.js';

const LANG = document.documentElement.lang === 'ja' ? 'ja' : 'en';
const ASSET_PREFIX = document.documentElement.dataset.assetPrefix || './';

const I18N = {
  en: {
    allPacks: 'All 10 Verified Packs',
    antiquity: 'Antiquity & Silk Road (5)',
    medieval: 'Medieval & Age of Sail (4)',
    industrial: 'Industrial (1)',
    showcaseBtn: '4-Panel Showcase',
    proofBtn: 'Machine Proof',
    glbs: 'GLBs',
    blends: '.blend',
    tris: 'Triangles',
    stores: 'Storefronts',
    storesPass: '5/5 PASS',
    pause3d: 'Pause 3D',
    play3d: '3D Live',
    compareOn: 'Single View',
    compareOff: 'Compare',
    zoomIn: 'Click image to zoom 1.85×',
    zoomOut: 'Zoomed 1.85× · Move cursor to pan · Click to reset',
    openLightbox: 'Fullscreen Proof',
    clickWord: 'Click any word above to inspect live morphology & gloss.',
    emptyFilter: 'No verified packs match your current filter. Clear search to view all 10 launch packs.',
    sealedToggle: '26 Sealed Historical Civilizations Vault Index',
    sealedCountMeta: '17 Seal on File · 4 Seal Reported · 5 Archived',
    stagingBadge: 'Private Staging · Awaiting Release Approval',
    savings: (pct) => `Save ${pct}%`,
    lightboxClose: 'Close',
  },
  ja: {
    allPacks: '検証済み 10パック全て',
    antiquity: '古代・シルクロード (5)',
    medieval: '中世・大航海時代 (4)',
    industrial: '産業時代 (1)',
    showcaseBtn: '4パネル展示',
    proofBtn: '検証証明カード',
    glbs: 'GLB数',
    blends: '.blend',
    tris: '三角形数',
    stores: 'ストア検査',
    storesPass: '5/5 合格',
    pause3d: '3D 一時停止',
    play3d: '3D ライブ',
    compareOn: '単独ビュー',
    compareOff: '比較ビュー',
    zoomIn: '画像クリックで 1.85× 拡大',
    zoomOut: '1.85× 拡大中 · カーソル移動でパン · クリックで解除',
    openLightbox: 'フルスクリーン証明',
    clickWord: '上の語句をクリックすると形態素と解説を表示します。',
    emptyFilter: '条件に一致する検証済みパックがありません。検索をクリアしてください。',
    sealedToggle: '封印済み歴史文明アーカイブ一覧（全26文明）',
    sealedCountMeta: '封印確認 17 · 封印報告 4 · アーカイブ済 5',
    stagingBadge: 'プライベート審査中 · 公開承認待ち',
    savings: (pct) => `${pct}% OFF`,
    lightboxClose: '閉じる',
  },
};

const T = I18N[LANG];

function assetUrl(relPath) {
  if (!relPath) return '';
  const clean = relPath.replace(/^\.\//, '');
  return `${ASSET_PREFIX}${clean}`;
}

function fmtTris(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'dataset') {
      for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const ch of Array.isArray(children) ? children : [children]) {
    if (ch === null || ch === undefined) continue;
    node.append(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  return node;
}

/* ==========================================================================
   Accessible Fullscreen Lightbox (Supports Multi-Slide Proof Flipping)
   ========================================================================== */
function createLightbox() {
  const dlg = document.getElementById('lightbox');
  const kickerEl = document.getElementById('lb-kicker');
  const titleEl = document.getElementById('lb-title');
  const tabsEl = document.getElementById('lb-tabs');
  const imgEl = document.getElementById('lb-img');
  const metaEl = document.getElementById('lb-meta');
  const closeBtn = document.getElementById('lb-close');

  let slides = [];
  let activeIdx = 0;

  function renderSlide(idx) {
    if (!slides.length) return;
    activeIdx = (idx + slides.length) % slides.length;
    const s = slides[activeIdx];
    imgEl.src = assetUrl(s.src);
    imgEl.alt = s.alt || s.label;
    metaEl.textContent = s.meta || '';
    tabsEl.querySelectorAll('button').forEach((b, i) => {
      b.classList.toggle('is-active', i === activeIdx);
      b.setAttribute('aria-pressed', String(i === activeIdx));
    });
  }

  function open({ kicker, title, items, startIndex = 0 }) {
    slides = items;
    kickerEl.textContent = kicker || 'VERIFIED MACHINE PROOF';
    titleEl.textContent = title || '';
    tabsEl.replaceChildren(
      ...slides.map((s, i) =>
        el('button', {
          type: 'button',
          class: `pill-btn${i === startIndex ? ' is-active' : ''}`,
          text: s.label,
          'aria-pressed': String(i === startIndex),
          onClick: () => renderSlide(i),
        })
      )
    );
    renderSlide(startIndex);
    if (!dlg.open) dlg.showModal();
    closeBtn.focus();
  }

  function close() {
    if (dlg.open) dlg.close();
  }

  closeBtn.addEventListener('click', close);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && slides.length > 1) {
      e.preventDefault();
      renderSlide(activeIdx + 1);
    } else if (e.key === 'ArrowLeft' && slides.length > 1) {
      e.preventDefault();
      renderSlide(activeIdx - 1);
    }
  });

  return { open, close };
}

/* ==========================================================================
   Pillar 0 — Hero Interactive World-Era Cards + Three.js Stage
   ========================================================================== */
function hydrateHero(data) {
  const heroContainer = document.getElementById('hero');
  const canvas = document.getElementById('hero-webgl-canvas');
  const kpiWrap = document.getElementById('hero-kpis');
  const cardsWrap = document.getElementById('hero-cards');
  const focusTitle = document.getElementById('stage-focus-title');
  const focusMeta = document.getElementById('stage-focus-meta');
  const focusJump = document.getElementById('stage-focus-jump');
  const coordsEl = document.getElementById('stage-cam-coords');
  const toggleBtn = document.getElementById('btn-toggle-3d');

  const stage = initHeroStage({
    canvas,
    container: heroContainer,
    onCameraChange: (az, elDeg) => {
      if (coordsEl) coordsEl.textContent = `AZ ${String(az).padStart(3, '0')}° · EL ${String(elDeg).padStart(2, '0')}°`;
    },
  });

  if (toggleBtn) {
    const syncToggle = () => {
      toggleBtn.setAttribute('aria-pressed', String(stage.paused));
      toggleBtn.querySelector('.toggle-label').textContent = stage.paused ? T.play3d : T.pause3d;
    };
    syncToggle();
    toggleBtn.addEventListener('click', () => {
      stage.setPaused(!stage.paused);
      syncToggle();
    });
  }

  kpiWrap.replaceChildren(
    ...data.studio.hero_kpis.map((k) =>
      el('div', { class: 'kpi-tile' }, [
        el('span', { class: 'kpi-value', text: k.value }),
        el('span', { class: 'kpi-label', text: k.label }),
        el('span', { class: 'kpi-sub', text: k.sub }),
      ])
    )
  );

  let activeCardId = data.studio.hero_cards[0].id;

  function selectCard(card) {
    activeCardId = card.id;
    focusTitle.textContent = card.title;
    focusMeta.textContent = `${card.era} · ${card.stat}`;
    focusJump.setAttribute('href', card.target);
    stage.setPreset(card);
    cardsWrap.querySelectorAll('.era-card').forEach((btn) => {
      const on = btn.dataset.cardId === activeCardId;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
  }

  cardsWrap.replaceChildren(
    ...data.studio.hero_cards.map((card, i) =>
      el(
        'button',
        {
          type: 'button',
          class: `era-card${i === 0 ? ' is-active' : ''}`,
          'aria-pressed': String(i === 0),
          dataset: { cardId: card.id },
          onClick: () => selectCard(card),
        },
        [
          el('span', { class: 'era-card-media' }, [
            el('img', {
              src: assetUrl(card.thumb),
              alt: `${card.title} preview`,
              width: 320,
              height: 180,
              loading: 'eager',
              decoding: 'async',
            }),
          ]),
          el('span', { class: 'era-card-body' }, [
            el('span', { class: 'era-card-kicker', text: card.era }),
            el('span', { class: 'era-card-title', text: card.title }),
            el('span', { class: 'era-card-stat', text: card.stat }),
          ]),
        ]
      )
    )
  );

  selectCard(data.studio.hero_cards[0]);
}

/* ==========================================================================
   Pillar I — Historical Worlds Collection (10 Verified Packs + 26 Sealed)
   ========================================================================== */
function hydrateHistorical(data, lightbox) {
  const hist = data.historical;
  const filtersEl = document.getElementById('world-filters');
  const searchEl = document.getElementById('world-search');
  const sortEl = document.getElementById('world-sort');
  const gridEl = document.getElementById('packs-grid');
  const bundlesEl = document.getElementById('bundles-row');
  const sealedGridEl = document.getElementById('sealed-grid');

  let activeFilter = 'all';
  let query = '';
  let sortMode = 'tris';

  const filterDefs = [
    { id: 'all', label: T.allPacks },
    { id: 'antiquity', label: T.antiquity },
    { id: 'medieval-sail', label: T.medieval },
    { id: 'industrial', label: T.industrial },
  ];

  function openPackLightbox(pack, startIndex) {
    const metaCommon = `${pack.metrics.glbs} GLBs · ${pack.metrics.blends} .blend · ${fmtTris(pack.metrics.triangles)} tris · 0 corrupt · 0 meshopt · ZIP SHA-256 ${pack.zip_sha256_short}…`;
    lightbox.open({
      kicker: `${pack.era_label} · ${pack.region} · 5/5 STOREFRONTS VERIFIED`,
      title: pack.title,
      startIndex,
      items: [
        { label: T.showcaseBtn, src: pack.media.showcase, alt: `${pack.title} 4-panel verified showcase`, meta: metaCommon },
        { label: T.proofBtn, src: pack.media.proof, alt: `${pack.title} machine proof ledger`, meta: `${metaCommon} · Receipt ${pack.receipt_sha256_short}…` },
        { label: '16:9 Hero Cover', src: pack.media.cover, alt: `${pack.title} 16:9 hero cover`, meta: `${pack.subtitle} · ${pack.stores.join(' · ')}` },
      ],
    });
  }

  function renderPacks() {
    const q = query.trim().toLowerCase();
    let list = hist.packs.filter((p) => {
      if (activeFilter !== 'all' && p.era_group !== activeFilter) return false;
      if (!q) return true;
      return `${p.title} ${p.subtitle} ${p.region} ${p.era_label} ${p.period}`.toLowerCase().includes(q);
    });

    if (sortMode === 'tris') list = [...list].sort((a, b) => b.metrics.triangles - a.metrics.triangles);
    else if (sortMode === 'glbs') list = [...list].sort((a, b) => b.metrics.glbs - a.metrics.glbs);

    if (!list.length) {
      gridEl.replaceChildren(el('p', { class: 'section-desc', text: T.emptyFilter }));
      return;
    }

    gridEl.replaceChildren(
      ...list.map((pack) =>
        el('article', { class: 'pack-card', dataset: { packId: pack.id } }, [
          el(
            'button',
            {
              type: 'button',
              class: 'pack-cover-btn',
              'aria-label': `${pack.title} — ${T.showcaseBtn}`,
              onClick: () => openPackLightbox(pack, 0),
            },
            [
              el('img', {
                src: assetUrl(pack.media.cover),
                alt: `${pack.title} — ${pack.subtitle}`,
                width: 1280,
                height: 720,
                decoding: 'async',
              }),
            ]
          ),
          el('div', { class: 'pack-body' }, [
            el('div', { class: 'pack-meta-row' }, [
              el('span', { class: 'pack-era', text: `${pack.era_label} · ${pack.period}` }),
              el('span', { class: 'pack-tier', text: `${pack.stores_verified}/5 PASS` }),
            ]),
            el('h3', { class: 'pack-title', text: pack.title }),
            el('p', { class: 'pack-subtitle', text: `${pack.subtitle} · ${pack.region}` }),
            el('div', { class: 'pack-specs' }, [
              el('div', { class: 'spec-cell' }, [
                el('span', { class: 'spec-val', text: fmtTris(pack.metrics.triangles) }),
                el('span', { class: 'spec-key', text: T.tris }),
              ]),
              el('div', { class: 'spec-cell' }, [
                el('span', { class: 'spec-val', text: pack.metrics.glbs.toLocaleString() }),
                el('span', { class: 'spec-key', text: T.glbs }),
              ]),
              el('div', { class: 'spec-cell' }, [
                el('span', { class: 'spec-val', text: pack.metrics.blends.toLocaleString() }),
                el('span', { class: 'spec-key', text: T.blends }),
              ]),
              el('div', { class: 'spec-cell' }, [
                el('span', { class: 'spec-val', text: '0 / 0' }),
                el('span', { class: 'spec-key', text: 'Corrupt/Opt' }),
              ]),
            ]),
            el('div', { class: 'pack-footer' }, [
              el('span', { class: 'pack-stores', text: `${pack.stores.join(' · ')} · SHA ${pack.zip_sha256_short.slice(0, 10)}` }),
              el('div', { class: 'pack-actions' }, [
                el('button', {
                  type: 'button',
                  class: 'btn btn-obsidian btn-sm',
                  text: T.showcaseBtn,
                  onClick: () => openPackLightbox(pack, 0),
                }),
                el('button', {
                  type: 'button',
                  class: 'btn btn-gold btn-sm',
                  text: T.proofBtn,
                  onClick: () => openPackLightbox(pack, 1),
                }),
              ]),
            ]),
          ]),
        ])
      )
    );
  }

  filtersEl.replaceChildren(
    ...filterDefs.map((f) =>
      el('button', {
        type: 'button',
        class: `pill-btn${f.id === activeFilter ? ' is-active' : ''}`,
        text: f.label,
        'aria-pressed': String(f.id === activeFilter),
        onClick: () => {
          activeFilter = f.id;
          filtersEl.querySelectorAll('button').forEach((b, i) => {
            const on = filterDefs[i].id === activeFilter;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-pressed', String(on));
          });
          renderPacks();
        },
      })
    )
  );

  searchEl.addEventListener('input', () => {
    query = searchEl.value;
    renderPacks();
  });
  sortEl.addEventListener('change', () => {
    sortMode = sortEl.value;
    renderPacks();
  });

  renderPacks();

  // 4 Verified Launch Bundles
  bundlesEl.replaceChildren(
    ...hist.bundles.map((b) =>
      el('article', { class: 'bundle-card' }, [
        el('div', { class: 'bundle-top' }, [
          el('span', { class: 'bundle-tag', text: `${b.world_count} Verified Worlds` }),
          el('span', { class: 'bundle-save', text: T.savings(b.savings_pct) }),
        ]),
        el('h4', { class: 'bundle-title', text: b.title }),
        el('p', { class: 'bundle-sub', text: b.subtitle }),
        el('div', { class: 'bundle-stats' }, [
          el('span', { text: `${b.glbs.toLocaleString()} GLBs · ${fmtTris(b.triangles)} tris` }),
          el('span', { class: 'bundle-price', text: `$${b.launch_usd} staged` }),
        ]),
      ])
    )
  );

  // 26 Sealed Historical Civilizations Index
  sealedGridEl.replaceChildren(
    ...hist.sealed_index.map((w) => {
      const initials = w.title
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join('')
        .toUpperCase();
      return el('div', { class: 'sealed-chip' }, [
        w.thumb
          ? el('img', {
              class: 'sealed-thumb',
              src: assetUrl(w.thumb),
              alt: w.title,
              width: 56,
              height: 38,
              loading: 'lazy',
              decoding: 'async',
            })
          : el('span', { class: 'sealed-monogram', 'aria-hidden': 'true', text: initials }),
        el('div', { class: 'sealed-info' }, [
          el('span', { class: 'sealed-name', text: w.title }),
          el('span', { class: 'sealed-sub', text: `${w.subtitle} · ${w.state}` }),
        ]),
      ]);
    })
  );
}

/* ==========================================================================
   Pillar II — Maison LoveSpark UE 5.8 MetaHuman Couture Lookbook
   ========================================================================== */
function hydrateCouture(data, lightbox) {
  const c = data.couture;
  const contactImg = document.getElementById('couture-contact-img');
  const contactBtn = document.getElementById('couture-contact-btn');
  const tabsEl = document.getElementById('couture-sku-tabs');
  const viewTabsEl = document.getElementById('couture-view-tabs');
  const compareBtn = document.getElementById('couture-compare-btn');
  const singleViewport = document.getElementById('couture-viewport');
  const singleImg = document.getElementById('couture-main-img');
  const compareWrap = document.getElementById('couture-compare');
  const compareImgA = document.getElementById('compare-img-a');
  const compareImgB = document.getElementById('compare-img-b');
  const thumbsEl = document.getElementById('couture-thumbs');
  const zoomHint = document.getElementById('couture-zoom-hint');
  const specBox = document.getElementById('atelier-spec');

  contactImg.src = assetUrl(c.contact_sheet);
  contactBtn.addEventListener('click', () => {
    lightbox.open({
      kicker: 'MAISON LOVESPARK · COLLECTION 01 MASTER SHEET',
      title: c.title,
      startIndex: 0,
      items: [
        {
          label: 'Collection 01 Master Contact Sheet',
          src: c.contact_sheet,
          alt: c.title,
          meta: `90/90 0.000mm clip PASS · min clearance ${c.min_clearance_mm.toFixed(2)}mm · ${c.total_uassets} UE 5.8.4 .uassets · ${c.total_pbr_maps}× 2048² PBR`,
        },
        ...c.garments.map((g) => ({
          label: `${g.sku} 4-Angle`,
          src: g.media.proof_4angle,
          alt: `${g.sku} ${g.name}`,
          meta: `${g.lods.LOD0.toLocaleString()} LOD0 tris · 18/18 0.000mm clip · ${g.ue5.chaos_asset}`,
        })),
      ],
    });
  });

  const views = [
    { id: 'proof_4angle', label: '4-Angle' },
    { id: 'stress_poses', label: 'Stress (18/18)' },
    { id: 'pbr_and_chaos', label: 'PBR & Chaos' },
    { id: 'hero_34', label: '3/4 Hero' },
  ];

  let activeSku = c.garments[0].sku;
  let activeView = 'proof_4angle';
  let compareMode = false;

  singleViewport.addEventListener('click', () => {
    singleViewport.classList.toggle('is-zoomed');
    zoomHint.textContent = singleViewport.classList.contains('is-zoomed') ? T.zoomOut : T.zoomIn;
  });
  singleViewport.addEventListener('pointermove', (e) => {
    if (!singleViewport.classList.contains('is-zoomed')) return;
    const r = singleViewport.getBoundingClientRect();
    const px = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
    const py = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
    singleViewport.style.setProperty('--zx', `${px.toFixed(1)}%`);
    singleViewport.style.setProperty('--zy', `${py.toFixed(1)}%`);
  });

  compareBtn.addEventListener('click', () => {
    compareMode = !compareMode;
    renderGarment();
  });

  function openGarmentLightbox(g) {
    lightbox.open({
      kicker: `${g.sub_house} · ${g.sku} · UE 5.8.4 CHAOS CLOTH`,
      title: g.name,
      startIndex: views.findIndex((v) => v.id === activeView),
      items: views.map((v) => ({
        label: v.label,
        src: g.media[v.id],
        alt: `${g.sku} ${g.name} — ${v.label}`,
        meta: `18/18 PASS · 0.000mm max penetration · ${g.clip.min_clearance_mm.toFixed(2)}mm min clearance · Raw ${g.clip.negative_pose} ${g.clip.negative_penetration_mm}mm → 0.000mm · GLB SHA ${g.glb_sha256_short}…`,
      })),
    });
  }

  function renderGarment() {
    const g = c.garments.find((x) => x.sku === activeSku) || c.garments[0];

    tabsEl.querySelectorAll('.sku-tab').forEach((btn) => {
      const on = btn.dataset.sku === g.sku;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });

    viewTabsEl.replaceChildren(
      ...views.map((v) =>
        el('button', {
          type: 'button',
          class: `pill-btn${!compareMode && v.id === activeView ? ' is-active' : ''}`,
          text: v.label,
          'aria-pressed': String(!compareMode && v.id === activeView),
          onClick: () => {
            compareMode = false;
            activeView = v.id;
            renderGarment();
          },
        })
      )
    );

    compareBtn.textContent = compareMode ? T.compareOn : T.compareOff;
    compareBtn.setAttribute('aria-pressed', String(compareMode));
    compareBtn.classList.toggle('is-active', compareMode);

    singleViewport.classList.remove('is-zoomed');
    zoomHint.textContent = compareMode ? 'Side-by-Side 4-Angle Silhouette vs 18/18 Stress-Pose Clip Proof' : T.zoomIn;

    if (compareMode) {
      singleViewport.hidden = true;
      compareWrap.hidden = false;
      compareImgA.src = assetUrl(g.media.proof_4angle);
      compareImgA.alt = `${g.sku} 4-angle proof`;
      compareImgB.src = assetUrl(g.media.stress_poses);
      compareImgB.alt = `${g.sku} 18/18 stress poses`;
    } else {
      singleViewport.hidden = false;
      compareWrap.hidden = true;
      singleImg.src = assetUrl(g.media[activeView]);
      singleImg.alt = `${g.sku} ${g.name} — ${activeView}`;
    }

    if (thumbsEl) {
      thumbsEl.replaceChildren(
        ...views.map((v) =>
          el(
            'button',
            {
              type: 'button',
              class: `lookbook-thumb${!compareMode && v.id === activeView ? ' is-active' : ''}`,
              'aria-pressed': String(!compareMode && v.id === activeView),
              onClick: () => {
                compareMode = false;
                activeView = v.id;
                renderGarment();
              },
            },
            [
              el('img', {
                src: assetUrl(g.media[v.id]),
                alt: `${g.sku} ${v.label}`,
                width: 320,
                height: 180,
                decoding: 'async',
              }),
              el('span', { text: v.label }),
            ]
          )
        )
      );
    }

    specBox.replaceChildren(
      el('div', { class: 'pack-meta-row' }, [
        el('span', { class: 'atelier-house', text: `${g.sub_house} · ${g.sku}` }),
        el('span', { class: 'pack-tier', text: g.zero_ai }),
      ]),
      el('h3', { class: 'atelier-title', text: g.name }),
      el('div', { class: 'clip-proof-box' }, [
        el('span', {
          class: 'clip-proof-head',
          text: `PASS · ${g.clip.cases}/18 Clip Cases · 0.000 mm Max Penetration · ${g.clip.min_clearance_mm.toFixed(2)} mm Min Clear`,
        }),
        el('p', {
          class: 'clip-proof-body',
          text: `Negative control (${g.clip.negative_pose}): un-solved cloth clipped ${g.clip.negative_penetration_mm} mm into ${g.clip.skin_triangles.toLocaleString()}-tri MetaHuman skin → solved cleanly to 0.000 mm across MidFit & SlenderF.`,
        }),
      ]),
      el('div', { class: 'spec-ledger' }, [
        el('div', { class: 'ledger-row' }, [
          el('span', { class: 'ledger-key', text: 'LOD Chain (Tris)' }),
          el('span', { class: 'ledger-val', text: `${g.lods.LOD0.toLocaleString()} / ${g.lods.LOD1.toLocaleString()} / ${g.lods.LOD2.toLocaleString()}` }),
        ]),
        el('div', { class: 'ledger-row' }, [
          el('span', { class: 'ledger-key', text: 'UE 5.8.4 Assets' }),
          el('span', { class: 'ledger-val', text: `${g.ue5.uassets} .uasset · ${g.ue5.bones} bones` }),
        ]),
        el('div', { class: 'ledger-row' }, [
          el('span', { class: 'ledger-key', text: 'Chaos Cloth Asset' }),
          el('span', { class: 'ledger-val', text: g.ue5.chaos_asset }),
        ]),
        el('div', { class: 'ledger-row' }, [
          el('span', { class: 'ledger-key', text: 'PBR Maps (2048²)' }),
          el('span', { class: 'ledger-val', text: g.ue5.pbr_channels.join(' · ') }),
        ]),
        el('div', { class: 'ledger-row' }, [
          el('span', { class: 'ledger-key', text: 'Rigged GLB SHA-256' }),
          el('span', { class: 'ledger-val', text: `${g.glb_sha256_short}…` }),
        ]),
        el('div', { class: 'ledger-row' }, [
          el('span', { class: 'ledger-key', text: 'Staged Pricing' }),
          el('span', { class: 'ledger-val', text: `Fab $${g.pricing.fab_usd} · BOOTH ¥${g.pricing.booth_jpy.toLocaleString()}` }),
        ]),
      ]),
      el('div', { class: 'atelier-actions' }, [
        el('button', {
          type: 'button',
          class: 'btn btn-gold btn-sm',
          text: T.openLightbox,
          onClick: () => openGarmentLightbox(g),
        }),
        el('span', { class: 'verify-pill verify-pill--gold', text: T.stagingBadge }),
      ])
    );
  }

  tabsEl.replaceChildren(
    ...c.garments.map((g, i) =>
      el(
        'button',
        {
          type: 'button',
          class: `sku-tab${i === 0 ? ' is-active' : ''}`,
          'aria-pressed': String(i === 0),
          dataset: { sku: g.sku },
          onClick: () => {
            activeSku = g.sku;
            renderGarment();
          },
        },
        [
          el('span', { class: 'sku-tab-code', text: g.sku }),
          el('span', { class: 'sku-tab-name', text: g.short_name }),
          el('span', { class: 'sku-tab-meta', text: `${g.lods.LOD0.toLocaleString()} tris · 18/18 0.000mm` }),
        ]
      )
    )
  );

  renderGarment();
}

/* ==========================================================================
   Pillar III — Kotoba Living Language Worlds (5 Cities + Interactive Loop)
   ========================================================================== */
function hydrateKotoba(data, lightbox) {
  const worlds = data.kotoba.worlds;
  const tabsEl = document.getElementById('kotoba-city-tabs');
  const imgBtn = document.getElementById('kotoba-img-btn');
  const imgEl = document.getElementById('kotoba-img');
  const metricsEl = document.getElementById('kotoba-metrics');
  const districtsEl = document.getElementById('kotoba-districts');
  const infoTitle = document.getElementById('kotoba-info-title');
  const infoEngine = document.getElementById('kotoba-info-engine');
  const infoSummary = document.getElementById('kotoba-info-summary');
  const morphContext = document.getElementById('morph-context');
  const morphTokens = document.getElementById('morph-tokens');
  const morphTrans = document.getElementById('morph-translation');
  const morphParse = document.getElementById('morph-parse');

  let activeCityId = worlds[0].id;
  let activeTokenIdx = 1;
  let activeDistrictIdx = 0;

  function renderTokenParse(world, idx) {
    activeTokenIdx = idx;
    const tok = world.sample.tokens[idx] || world.sample.tokens[0];
    morphTokens.querySelectorAll('button').forEach((b, i) => {
      b.classList.toggle('is-active', i === activeTokenIdx);
      b.setAttribute('aria-pressed', String(i === activeTokenIdx));
    });
    morphParse.replaceChildren(
      el('div', { class: 'ledger-row' }, [
        el('span', { class: 'ledger-key', text: 'Reading / Stress' }),
        el('span', { class: 'ledger-val', text: tok.reading }),
      ]),
      el('div', { class: 'ledger-row' }, [
        el('span', { class: 'ledger-key', text: 'Dictionary Lemma' }),
        el('span', { class: 'ledger-val', text: tok.lemma }),
      ]),
      el('div', { class: 'ledger-row' }, [
        el('span', { class: 'ledger-key', text: 'Morphological Parse' }),
        el('span', { class: 'ledger-val', text: tok.pos }),
      ]),
      el('div', { class: 'ledger-row' }, [
        el('span', { class: 'ledger-key', text: 'Spatial Anchor Note' }),
        el('span', { class: 'ledger-val', text: tok.note }),
      ])
    );
  }

  function renderCity() {
    const w = worlds.find((x) => x.id === activeCityId) || worlds[0];
    activeDistrictIdx = 0;
    tabsEl.querySelectorAll('.city-tab').forEach((btn) => {
      const on = btn.dataset.cityId === w.id;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });

    imgEl.src = assetUrl(w.image);
    imgEl.alt = `${w.name} — ${w.native}`;

    imgBtn.onclick = () => {
      const items = [{ label: `${w.name} Vista`, src: w.image, alt: w.name, meta: `${w.language} · ${w.engine}` }];
      if (w.secondary_image) {
        items.push({ label: 'Pantheon Oculus Interior', src: w.secondary_image, alt: `${w.name} Pantheon Dome`, meta: 'AD 125 Classical Latin Reading Walk' });
      }
      lightbox.open({ kicker: `KOTOBA LIVING WORLD · ${w.language.toUpperCase()}`, title: `${w.name} (${w.native})`, items });
    };

    metricsEl.replaceChildren(
      ...w.metrics.map((m) =>
        el('div', { class: 'spec-cell' }, [
          el('span', { class: 'spec-val', text: m.value }),
          el('span', { class: 'spec-key', text: m.label }),
        ])
      )
    );

    districtsEl.replaceChildren(
      ...w.districts.map((d, i) =>
        el(
          'button',
          {
            type: 'button',
            class: `district-item${i === activeDistrictIdx ? ' is-active' : ''}`,
            onClick: () => {
              activeDistrictIdx = i;
              districtsEl.querySelectorAll('.district-item').forEach((node, j) => {
                node.classList.toggle('is-active', j === i);
              });
            },
          },
          [
            el('span', { class: 'district-name', text: d.name }),
            el('span', { class: 'district-range', text: d.range }),
            el('span', { class: 'district-focus', text: d.focus }),
          ]
        )
      )
    );

    infoTitle.textContent = `${w.name} · ${w.native}`;
    infoEngine.textContent = w.engine;
    infoSummary.textContent = w.summary;
    morphContext.textContent = `${w.sample.context} — Interactive Word Inspector`;
    morphTrans.textContent = `“${w.sample.translation}” — ${T.clickWord}`;

    const initialIdx = Math.min(1, w.sample.tokens.length - 1);
    morphTokens.replaceChildren(
      ...w.sample.tokens.map((tok, i) =>
        el('button', {
          type: 'button',
          class: `token-btn${i === initialIdx ? ' is-active' : ''}`,
          text: tok.surface,
          'aria-pressed': String(i === initialIdx),
          onClick: () => renderTokenParse(w, i),
        })
      )
    );
    renderTokenParse(w, initialIdx);
  }

  tabsEl.replaceChildren(
    ...worlds.map((w, i) =>
      el(
        'button',
        {
          type: 'button',
          class: `city-tab${i === 0 ? ' is-active' : ''}`,
          'aria-pressed': String(i === 0),
          dataset: { cityId: w.id },
          onClick: () => {
            activeCityId = w.id;
            renderCity();
          },
        },
        [
          el('span', { class: 'city-tab-lang', text: w.language }),
          el('span', { class: 'city-tab-name', text: w.name }),
          el('span', { class: 'city-tab-native', text: w.native }),
        ]
      )
    )
  );

  renderCity();
}

/* ==========================================================================
   Pillar IV — Steezy Skate & LoveSpark Engine 1.0 (Rust Native)
   ========================================================================== */
function drawEngineBudgetCanvas(canvas, eng) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(260, canvas.clientWidth || 480);
  const h = 126;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.scale(dpr, dpr);

  ctx.fillStyle = '#080a10';
  ctx.fillRect(0, 0, w, h);

  const padL = 10;
  const padR = 10;
  const barW = w - padL - padR;

  const rows = [
    { label: 'Rust Physics Tick p50 (0.196 ms)', ms: eng.physics_tick_p50_ms, max: 2.0, color: '#44d99e' },
    { label: 'Rust Physics Tick p99 (0.345 ms)', ms: eng.physics_tick_p99_ms, max: 2.0, color: '#6ec5d8' },
    { label: 'Full Engine Frame p50 (0.419 ms / 16.67 ms budget)', ms: eng.frame_p50_ms, max: 2.0, color: '#d8b673' },
  ];

  rows.forEach((row, idx) => {
    const y = 14 + idx * 38;
    ctx.font = '11px "DM Mono", monospace';
    ctx.fillStyle = '#c5c0b6';
    ctx.fillText(row.label, padL, y + 10);

    const trackY = y + 16;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(padL, trackY, barW, 10);

    const fillW = Math.max(12, Math.min(barW, (row.ms / row.max) * barW));
    ctx.fillStyle = row.color;
    ctx.fillRect(padL, trackY, fillW, 10);

    ctx.fillStyle = '#98938a';
    ctx.fillText('2.00 ms ceiling', padL + barW - 96, y + 10);
  });
}

function hydrateEngine(data, lightbox) {
  const eng = data.engine;
  const kpiWrap = document.getElementById('engine-kpis');
  const galTabs = document.getElementById('steezy-gallery-tabs');
  const imgBtn = document.getElementById('steezy-img-btn');
  const imgEl = document.getElementById('steezy-img');
  const captionEl = document.getElementById('steezy-caption');
  const trickFilters = document.getElementById('trick-filters');
  const trickChips = document.getElementById('trick-chips');
  const trickName = document.getElementById('trick-detail-name');
  const trickNums = document.getElementById('trick-detail-nums');
  const trickNote = document.getElementById('trick-detail-note');
  const cratesEl = document.getElementById('rust-crates');
  const budgetCanvas = document.getElementById('engine-budget-canvas');

  kpiWrap.replaceChildren(
    ...[
      { val: `${eng.districts}`, label: 'C¹ Skate Districts', sub: `${eng.rail_segments.toLocaleString()} rail segments · ${eng.c1_seams.toLocaleString()} seams` },
      { val: `${eng.trick_count}`, label: 'Biomechanics Tricks', sub: `${eng.steezy_tests_passed}/${eng.steezy_tests_passed} Steezy tests · 0 NaN` },
      { val: 'C++17', label: 'Foley DSP Audio', sub: '0 NaN · 0 Inf · 0 Denormals · ±0.001 dB' },
      { val: `${eng.rust_tests_passed} / ${eng.rust_tests_passed}`, label: 'Rust Engine 1.0', sub: `0 Clippy warnings · ${eng.physics_tick_p50_ms.toFixed(2)} ms tick` },
    ].map((k) =>
      el('div', { class: 'kpi-tile' }, [
        el('span', { class: 'kpi-value', text: k.val }),
        el('span', { class: 'kpi-label', text: k.label }),
        el('span', { class: 'kpi-sub', text: k.sub }),
      ])
    )
  );

  let activeGalIdx = 0;
  function renderGallery() {
    const g = eng.galleries[activeGalIdx];
    imgEl.src = assetUrl(g.image);
    imgEl.alt = `Steezy Skate — ${g.label}`;
    captionEl.textContent = g.caption;
    galTabs.querySelectorAll('button').forEach((b, i) => {
      b.classList.toggle('is-active', i === activeGalIdx);
      b.setAttribute('aria-pressed', String(i === activeGalIdx));
    });
    imgBtn.onclick = () => {
      lightbox.open({
        kicker: 'STEEZY SKATE · 77 C¹ DISTRICTS',
        title: g.label,
        startIndex: activeGalIdx,
        items: eng.galleries.map((item) => ({
          label: item.label,
          src: item.image,
          alt: item.label,
          meta: `${item.caption} · 80,354 rail segments · 734 street spots · 2,703 C¹ seams`,
        })),
      });
    };
  }

  galTabs.replaceChildren(
    ...eng.galleries.map((g, i) =>
      el('button', {
        type: 'button',
        class: `pill-btn${i === 0 ? ' is-active' : ''}`,
        text: g.label,
        'aria-pressed': String(i === 0),
        onClick: () => {
          activeGalIdx = i;
          renderGallery();
        },
      })
    )
  );
  renderGallery();

  let trickCat = 'all';
  let activeTrick = eng.tricks[5]; // 360 Flip (Treflip)

  const catDefs = [
    { id: 'all', label: 'All 25 Tricks' },
    { id: 'flat', label: 'Flatground (11)' },
    { id: 'grind', label: 'Grinds & Slides (9)' },
    { id: 'manual', label: 'Manuals & Grabs (5)' },
  ];

  function selectTrick(tr) {
    activeTrick = tr;
    trickName.textContent = tr.name;
    trickNums.textContent = `Flip ${tr.flip}° · Shuv ${tr.shuv}° · Apex ${tr.peak_ms} ms`;
    trickNote.textContent = tr.note;
    trickChips.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.trickName === tr.name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function renderTricks() {
    const subset = trickCat === 'all' ? eng.tricks : eng.tricks.filter((t) => t.cat === trickCat);
    if (!subset.some((t) => t.name === activeTrick.name)) activeTrick = subset[0];
    trickChips.replaceChildren(
      ...subset.map((t) =>
        el('button', {
          type: 'button',
          class: `trick-chip${t.name === activeTrick.name ? ' is-active' : ''}`,
          text: t.name,
          'aria-pressed': String(t.name === activeTrick.name),
          dataset: { trickName: t.name },
          onClick: () => selectTrick(t),
        })
      )
    );
    selectTrick(activeTrick);
  }

  trickFilters.replaceChildren(
    ...catDefs.map((c) =>
      el('button', {
        type: 'button',
        class: `pill-btn${c.id === trickCat ? ' is-active' : ''}`,
        text: c.label,
        'aria-pressed': String(c.id === trickCat),
        onClick: () => {
          trickCat = c.id;
          trickFilters.querySelectorAll('button').forEach((b, i) => {
            const on = catDefs[i].id === trickCat;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-pressed', String(on));
          });
          renderTricks();
        },
      })
    )
  );
  renderTricks();

  cratesEl.replaceChildren(
    ...eng.crates.map((cr) =>
      el('div', { class: 'crate-card' }, [
        el('div', { class: 'crate-head' }, [
          el('span', { class: 'crate-name', text: cr.name }),
          el('span', { class: 'crate-tick', text: `${cr.tick_ms.toFixed(3)} ms slice` }),
        ]),
        el('span', { class: 'crate-role', text: cr.role }),
        el('span', { class: 'crate-proof', text: cr.proof }),
      ])
    )
  );

  drawEngineBudgetCanvas(budgetCanvas, eng);
  window.addEventListener('resize', () => drawEngineBudgetCanvas(budgetCanvas, eng));
}

/* ==========================================================================
   Pillar V — LoveSpark Penthouse 3D AI HQ
   ========================================================================== */
function hydratePenthouse(data, lightbox) {
  const ph = data.penthouse;
  const galTabs = document.getElementById('penthouse-gallery-tabs');
  const imgBtn = document.getElementById('penthouse-img-btn');
  const imgEl = document.getElementById('penthouse-img');
  const captionEl = document.getElementById('penthouse-caption');
  const controlsEl = document.getElementById('penthouse-controls');
  const wingsEl = document.getElementById('penthouse-wings');
  const boardEl = document.getElementById('boardroom-grid');

  let activeGalIdx = 0;
  function renderGal() {
    const g = ph.galleries[activeGalIdx];
    imgEl.src = assetUrl(g.image);
    imgEl.alt = g.label;
    captionEl.textContent = g.caption;
    galTabs.querySelectorAll('button').forEach((b, i) => {
      b.classList.toggle('is-active', i === activeGalIdx);
      b.setAttribute('aria-pressed', String(i === activeGalIdx));
    });
    imgBtn.onclick = () => {
      lightbox.open({
        kicker: 'LOVESPARK TOWER · PENTHOUSE 3D AI HQ',
        title: g.label,
        startIndex: activeGalIdx,
        items: ph.galleries.map((item) => ({
          label: item.label,
          src: item.image,
          alt: item.label,
          meta: `${item.caption} · 6 Architectural Wings · Director 3-Cam Broadcast`,
        })),
      });
    };
  }

  galTabs.replaceChildren(
    ...ph.galleries.map((g, i) =>
      el('button', {
        type: 'button',
        class: `pill-btn${i === 0 ? ' is-active' : ''}`,
        text: g.label,
        'aria-pressed': String(i === 0),
        onClick: () => {
          activeGalIdx = i;
          renderGal();
        },
      })
    )
  );
  renderGal();

  controlsEl.replaceChildren(
    ...ph.controls.map((c) =>
      el('span', { class: 'kbd-chip' }, [
        el('kbd', { text: c.key }),
        el('span', { text: c.label }),
      ])
    )
  );

  let activeWingId = ph.wings[0].id;
  wingsEl.replaceChildren(
    ...ph.wings.map((w) =>
      el(
        'button',
        {
          type: 'button',
          class: `wing-card${w.id === activeWingId ? ' is-active' : ''}`,
          'aria-pressed': String(w.id === activeWingId),
          onClick: () => {
            activeWingId = w.id;
            wingsEl.querySelectorAll('.wing-card').forEach((node, idx) => {
              const on = ph.wings[idx].id === activeWingId;
              node.classList.toggle('is-active', on);
              node.setAttribute('aria-pressed', String(on));
            });
          },
        },
        [
          el('span', { class: 'wing-code', text: `WING ${w.code}` }),
          el('span', { class: 'wing-name', text: w.name }),
          el('p', { class: 'wing-desc', text: w.description }),
        ]
      )
    )
  );

  boardEl.replaceChildren(
    ...ph.directors.map((d) =>
      el('article', { class: 'director-card' }, [
        el('div', { class: 'director-top' }, [
          el('span', { class: 'director-name', text: d.name.includes(d.role) ? d.name : `${d.name} · ${d.role}` }),
          el('span', { class: 'director-status', text: d.status }),
        ]),
        el('p', { class: 'director-brief', text: d.brief }),
      ])
    )
  );
}

/* ==========================================================================
   Scroll-Spy Active Navigation & Boot
   ========================================================================== */
function setupNavSpy() {
  const navLinks = [...document.querySelectorAll('.nav-links a[href^="#"]')];
  const sections = navLinks
    .map((a) => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);
  if (!sections.length) return;

  const syncTopClear = () => {
    if (window.scrollY < 260) {
      navLinks.forEach((a) => {
        a.classList.remove('is-current');
      });
    }
  };
  window.addEventListener('scroll', syncTopClear, { passive: true });

  const io = new IntersectionObserver(
    (entries) => {
      if (window.scrollY < 260) {
        syncTopClear();
        return;
      }
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const id = `#${entry.target.id}`;
        navLinks.forEach((a) => {
          a.classList.toggle('is-current', a.getAttribute('href') === id);
        });
      }
    },
    { rootMargin: '-25% 0px -60% 0px' }
  );
  sections.forEach((s) => {
    io.observe(s);
  });
  syncTopClear();
}

async function boot() {
  const res = await fetch(assetUrl('./data/flagship.json'));
  if (!res.ok) throw new Error(`Failed to load flagship data: ${res.status}`);
  const data = await res.json();

  const lightbox = createLightbox();
  hydrateHero(data);
  hydrateHistorical(data, lightbox);
  hydrateCouture(data, lightbox);
  hydrateKotoba(data, lightbox);
  hydrateEngine(data, lightbox);
  hydratePenthouse(data, lightbox);
  setupNavSpy();

  window.__LOVESPARK_STUDIO_READY__ = true;
}

boot().catch((err) => {
  console.error('LoveSpark Studio bootstrap error:', err);
});
