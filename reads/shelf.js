/* Sparky Reads public shelf, bound as a book. Renders shelf.json (written by scripts/publish_reads_shelf.py on
 * Joona's Mac). Read-only by design: there is no write path here at all. Every value goes in through textContent or
 * a checked attribute, never innerHTML. Covers load only from the hosts the export allows.
 *
 * The book: page 0 is the cover, then pages 1..n (bookplate, contents, six books a page per shelf (four on
 * a phone), endpaper). Wide
 * windows show a spread (odd page left, even page right); below 1024px one page at a time. All pages share one grid
 * cell, so the book keeps the height of its fullest page. A page turn rotates two real pages as the two faces of one
 * leaf; nothing is cloned. Pages that are not open are visibility:hidden: not read out, not focusable. */
(function () {
  'use strict';
  let COVER_HOSTS = ['covers.openlibrary.org', 'books.google.com', 'books.googleusercontent.com'];
  let LOCAL_COVER = /^covers\/[a-f0-9]{12}\.webp$/;
  let SHELVES = [
    { id: 'reading', tab: 'Reading', title: 'Currently reading' },
    { id: 'want', tab: 'Up next', title: 'Up next' },
    { id: 'finished', tab: 'Finished', title: 'Finished' },
    { id: 'dnf', tab: 'Set aside', title: 'Set aside' }
  ];
  let TURN_MS = 750, OPEN_MS = 950;
  let $ = function (id) { return document.getElementById(id); };
  let book = $('book'), cover = $('cover'), flat = $('flat'), where = $('where'), status = $('shelf-status');
  let boardL = book.querySelector('.board-l'), boardR = book.querySelector('.board-r');
  let wide = matchMedia('(min-width: 1024px)'), phone = matchMedia('(max-width: 599px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  let pages = [cover];      // [cover, page 1, page 2, ...]
  let shelves = [];         // the shelves that have books: { id, tab, title, books, first, last }
  let bound = null;         // the books in the binding
  let at = 0;               // the open page (the left one of a spread)
  let asked = '';           // the shelf last picked from a tab: its tab stays lit on a spread two shelves share
  let isFlat = false, running = null, openTimer = 0, warmToken = 0;
  let decodedRefs = Object.create(null); // retain decoded cover bitmaps in MemoryCache across turns

  function el(tag, cls, text) {
    let e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function safeCover(url) {
    if (typeof url !== 'string') return null;
    if (LOCAL_COVER.test(url)) return url;
    try { let u = new URL(url); return u.protocol === 'https:' && COVER_HOSTS.indexOf(u.hostname) >= 0 ? u.href : null; }
    catch (e) { return null; }
  }
  function day(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
    let d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? null : fmt.format(d);
  }
  function plural(n) { return n + (n === 1 ? ' book' : ' books'); }

  /* ── One book on the shelf ── */
  function entry(b) {
    let li = el('li', 'entry'), art = el('div', 'entry-cover'), text = el('div');
    let initial = function () { art.replaceChildren(el('span', 'ph', Array.from(b.title)[0])); art.setAttribute('aria-hidden', 'true'); };
    let src = b.cover && safeCover(b.cover);
    if (src) {
      let img = document.createElement('img');
      img.decoding = 'async'; img.width = 200; img.height = 300;
      if (src.indexOf('https://') === 0) img.referrerPolicy = 'no-referrer';
      img.alt = 'Cover of ' + b.title + (b.author ? ' by ' + b.author : '');
      img.dataset.src = src;   // fetched by loadCovers() when its page is near
      img.addEventListener('error', initial);
      art.append(img);
    } else initial();

    // "Flash Crash: A Trading Savant…" and "Dune (Dune, #1)": the main title in bold, the rest set smaller, nothing cut.
    let m = /^(.+?)(: | (?=\())(.+)$/.exec(b.title), h = el('h3', 'entry-title', m ? m[1] + m[2].trimEnd() : b.title);
    if (m) h.append(' ', el('span', 'sub', m[3]));
    text.append(h);
    if (b.author) text.append(el('p', '', b.author));
    if (b.series) text.append(el('p', '', b.series + (b.seriesPosition ? ' #' + b.seriesPosition : '')));
    if (b.status === 'reading' && typeof b.percent === 'number' && b.percent > 0) {
      let bar = el('div', 'entry-bar'), fill = el('span');
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
      bar.setAttribute('aria-valuenow', String(b.percent));
      bar.setAttribute('aria-label', 'Progress through ' + b.title);
      fill.style.width = Math.max(0, Math.min(100, b.percent)) + '%';
      bar.append(fill);
      text.append(bar, el('p', '', b.percent + '%' + (b.page && b.pages ? ' · page ' + b.page + ' of ' + b.pages : '')));
    }
    if (b.status === 'finished') {
      let when = day(b.finished), p = el('p', '', when ? 'Finished ' + when : '');
      if (b.rating) {
        let stars = el('span', '', '★'.repeat(b.rating));
        stars.setAttribute('role', 'img'); stars.setAttribute('aria-label', 'Rated ' + b.rating + ' out of 5');
        if (when) p.append(' · ');
        p.append(stars);
      }
      if (p.textContent) text.append(p);
    }
    li.append(art, text);
    return li;
  }
  function list(books) { let ul = el('ul', 'shelf-list'); books.forEach(function (b) { ul.append(entry(b)); }); return ul; }
  function loadCovers(root, priority) {
    let started = [];
    root.querySelectorAll('img[data-src]').forEach(function (i) {
      if (priority) i.fetchPriority = priority;
      i.src = i.dataset.src;
      i.removeAttribute('data-src');
      started.push(i);
    });
    return started;
  }
  function settleImgs(imgs) {
    if (!imgs.length) return Promise.resolve();
    return new Promise(function (resolve) {
      let left = imgs.length, done = false;
      let finish = function () { if (!done) { done = true; resolve(); } };
      let step = function () { if (--left <= 0) finish(); };
      imgs.forEach(function (i) {
        if (i.complete) { step(); return; }
        i.addEventListener('load', step, { once: true });
        i.addEventListener('error', step, { once: true });
      });
      setTimeout(finish, 250);
    });
  }
  function decodeLoaded(imgs) {
    imgs.forEach(function (i) {
      let key = i.currentSrc || i.src;
      if (!key || decodedRefs[key]) return;
      decodedRefs[key] = i;
      if (i.decode) i.decode().catch(function () {});
    });
  }
  function scheduleWarm(v) {
    let token = ++warmToken;
    let seen = Object.create(null);
    v.forEach(function (n) { seen[n] = true; });
    let near = [];
    [v[0] - 1, v[v.length - 1] + 1, v[0] - 2, v[v.length - 1] + 2].forEach(function (n) {
      if (pages[n] && !seen[n]) { seen[n] = true; near.push(n); }
    });
    let conn = navigator.connection;
    let saveData = !!(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '')));
    let rest = [];
    if (!saveData) {
      for (let d = 1; d < pages.length; d++) {
        [v[v.length - 1] + d, v[0] - d].forEach(function (n) {
          if (pages[n] && !seen[n]) { seen[n] = true; rest.push(n); }
        });
      }
    }
    let visImgs = [];
    v.forEach(function (n) {
      if (pages[n]) pages[n].querySelectorAll('.entry-cover img').forEach(function (i) { visImgs.push(i); });
    });
    settleImgs(visImgs).then(function () {
      if (token !== warmToken) return;
      decodeLoaded(visImgs);
      near.forEach(function (n) { decodeLoaded(loadCovers(pages[n], 'low')); });
      if (!rest.length) return;
      let idx = 0;
      let pump = function () {
        if (token !== warmToken || idx >= rest.length) return;
        let imgs = loadCovers(pages[rest[idx++]], 'low');
        settleImgs(imgs).then(function () {
          decodeLoaded(imgs);
          if (token !== warmToken || idx >= rest.length) return;
          if (window.requestIdleCallback) window.requestIdleCallback(pump, { timeout: 250 });
          else setTimeout(pump, 30);
        });
      };
      if (window.requestIdleCallback) window.requestIdleCallback(pump, { timeout: 250 });
      else setTimeout(pump, 50);
    });
  }

  /* ── Binding the pages ── */
  function addPage() {
    let n = pages.length, p = el('div', 'page ' + (n % 2 ? 'is-left' : 'is-right'));
    p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'Page ' + n);
    for (let i = 0; i < arguments.length; i++) p.append(arguments[i]);
    let f = el('p', 'folio', String(n)); f.setAttribute('aria-hidden', 'true');
    p.append(f);
    pages.push(p); book.append(p);
    return n;
  }
  function heading(text, cls) { let h = el('h2', cls || '', text); h.tabIndex = -1; return h; }
  function mark() { let d = el('div', 'scroll-mark'); d.setAttribute('aria-hidden', 'true'); return d; }
  function plate() { let d = el('div', 'plate'); for (let i = 0; i < arguments.length; i++) d.append(arguments[i]); return d; }

  function bind(books) {
    let per = phone.matches ? 4 : 6;
    SHELVES.forEach(function (s) {
      let mine = books.filter(function (b) { return b.status === s.id; });
      if (mine.length) shelves.push({ id: s.id, tab: s.tab, title: s.title, books: mine });
    });
    addPage(plate(mark(), heading('Ex Libris Joona'),
      el('p', '', 'My reading shelf: what I\'m reading now, what\'s next and what I\'ve finished.'),
      el('p', 'small', 'I keep it in Sparky Reads, the private reading tracker in the LoveSpark suite. This book is a read-only copy; my notes and quotes stay on my own machine.')));
    let toc = el('ul', 'toc');
    addPage(heading('Contents'), el('p', 'page-sub', plural(books.length) + ' on the shelf'), el('hr', 'page-rule'), toc,
      el('p', 'toc-note', 'Turn the pages with the buttons, the arrow keys, a click or a swipe. To see every book on one sheet, choose All.'));
    shelves.forEach(function (s) {
      for (let i = 0; i < s.books.length; i += per) {
        let bits = i === 0 ? [heading(s.title), el('p', 'page-sub', plural(s.books.length))] : [heading(s.title + ', continued', 'is-cont')];
        s.last = addPage.apply(null, bits.concat([el('hr', 'page-rule'), list(s.books.slice(i, i + per))]));
        if (i === 0) s.first = s.last;
      }
      let b = el('button'), name = el('span', '', s.title), dots = el('span', 'dots'), num = el('span', 'num', String(s.first));
      b.type = 'button'; b.dataset.go = s.id;
      b.setAttribute('aria-label', s.title + ', ' + plural(s.books.length) + ', page ' + s.first);
      b.append(name, dots, num);
      let li = el('li'); li.append(b); toc.append(li);
    });
    // The last sheet always ends on a right-hand page, so the book closes on a full spread.
    let sparky = document.createElement('img');
    sparky.src = '../images/sparky.webp'; sparky.width = 84; sparky.height = 84; sparky.alt = 'Sparky, the LoveSpark mascot, grinning with two thumbs up';
    if (pages.length % 2) addPage(plate(mark()));
    addPage(plate(sparky, heading('To be continued'), el('p', '', 'That\'s every book on the shelf for now. The next page gets written when I finish one.')));

    let tabs = [{ id: 'contents', tab: 'Contents' }].concat(shelves, [{ id: 'all', tab: 'All', books: books }]);
    tabs.forEach(function (t) {
      let li = el('li'), b = el('button', '', t.tab);
      if (t.books) b.append(el('span', 'count', ' (' + t.books.length + ')'));
      b.type = 'button'; b.dataset.go = t.id; b.setAttribute('aria-pressed', 'false');
      li.append(b); $('ribbons').append(li);
    });
  }

  /* ── Where the book is open ── */
  function view(i) {            // the pages showing when page i is open
    if (i <= 0) return [0];
    if (!wide.matches) return [i];
    return [i - 1 + i % 2, i + i % 2];
  }
  function shelvesAt(v) {       // the shelves on the open pages: a spread can end one and start the next
    return shelves.filter(function (s) { return v.some(function (n) { return n >= s.first && n <= s.last; }); });
  }
  function paint() {            // tabs, buttons, page edges and the "where am I" line
    let v = view(at), last = pages.length - 1, here = shelvesAt(v), open = v[0] > 0;
    let s = here.filter(function (x) { return x.id === asked; })[0] || here[0];
    let key = isFlat ? 'all' : s ? s.id : v.indexOf(2) >= 0 || v[0] === 1 ? 'contents' : '';
    $('ribbons').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.go === key)); });
    book.style.setProperty('--l', (v[0] / last).toFixed(2));
    book.style.setProperty('--r', (1 - v[v.length - 1] / last).toFixed(2));
    book.classList.toggle('is-closed', !open);
    boardL.classList.toggle('is-on', open); boardR.classList.toggle('is-on', open);
    $('prev').setAttribute('aria-disabled', String(!open));
    $('next').setAttribute('aria-disabled', String(v[v.length - 1] >= last));
    $('next-label').textContent = open ? 'Next' : 'Open';
    where.textContent = !open ? 'Closed' : (s ? here.map(function (x) { return x.title; }).join(' and ') : key === 'contents' ? 'Contents' : 'The end') + ', ' +
      (v.length > 1 ? 'pages ' + v[0] + ' and ' + v[1] : 'page ' + v[0]) + ' of ' + last;
    if (!isFlat) {
      v.forEach(function (i) { if (pages[i]) loadCovers(pages[i], 'high'); });
      scheduleWarm(v);
    }
    return v;
  }
  function settle() {           // only the open pages are visible, nothing mid-turn
    let v = view(at);
    pages.forEach(function (p, i) { p.classList.toggle('is-on', v.indexOf(i) >= 0); p.classList.remove('is-turning'); });
    boardL.classList.remove('is-turning');
  }

  /* ── Turning ── */
  function turn(to) {
    clearTimeout(openTimer);
    to = view(Math.max(0, Math.min(pages.length - 1, to)))[0];
    if (running) running();     // a second turn finishes the first at once
    let from = view(at), target = view(to);
    if (from[0] === target[0]) { at = to; paint(); return; }
    let forward = target[0] > from[0];
    at = to; paint();
    if (calm.matches || !cover.animate) { settle(); return; }

    // The leaf: its near face is the page leaving, its far face the page arriving. One page at a time has no far face.
    let two = wide.matches, near, far;
    if (forward) { near = [pages[from[from.length - 1]]]; far = two ? [pages[target[0]]] : []; }
    else { near = two ? [pages[from[0]]] : []; far = [pages[target[target.length - 1]]]; }
    if (two && !from[0]) far.push(boardL);          // opening: the cover board swings over with the endpaper
    if (two && !target[0]) near.push(boardL);
    boardL.classList.toggle('is-on', two && (forward || !!target[0] || near.indexOf(boardL) >= 0));
    boardR.classList.add('is-on');
    target.forEach(function (i) { pages[i].classList.add('is-on'); });
    let opts = { duration: from[0] && target[0] ? TURN_MS : OPEN_MS, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' };
    let away = forward ? -1 : 1, anims = [];
    function swing(node, a, b) {
      node.classList.add('is-turning');
      anims.push(node.animate([{ transform: 'rotateY(' + a + 'deg)' }, { transform: 'rotateY(' + b + 'deg)' }], opts));
      if (node.classList.contains('page')) anims.push(node.animate([{ opacity: a ? .2 : 0 }, { opacity: b ? .2 : 0 }],
        { duration: opts.duration, easing: opts.easing, pseudoElement: '::after' }));
    }
    near.forEach(function (n) { swing(n, 0, away * 180); });
    far.forEach(function (n) { swing(n, -away * 180, 0); });
    let done = function () {
      if (running !== done) return;
      running = null;
      anims.forEach(function (a) { a.cancel(); });
      settle();
      boardL.classList.toggle('is-on', at > 0); boardR.classList.toggle('is-on', at > 0);
    };
    running = done;
    anims[0].onfinish = done;
  }
  function step(d) {
    asked = '';
    let v = view(at), to = d > 0 ? v[v.length - 1] + 1 : v[0] - 1;
    if (to < 0 || to >= pages.length) return;
    turn(to);
    // On a small screen the new page starts above the button that turned it: bring its top back.
    if (book.getBoundingClientRect().top < 0) book.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
  }

  function go(id, focus, instant) {
    let s = shelves.filter(function (x) { return x.id === id; })[0];
    isFlat = id === 'all';
    if (isFlat && !flat.firstChild) {
      let eagerLeft = 12;
      shelves.forEach(function (x) {
        let p = el('section', 'page'), h = heading(x.title);
        h.id = 'flat-' + x.id; p.setAttribute('aria-labelledby', h.id);
        p.append(h, el('p', 'page-sub', plural(x.books.length)), el('hr', 'page-rule'), list(x.books));
        p.querySelectorAll('img[data-src]').forEach(function (im) {
          if (eagerLeft > 0) { im.fetchPriority = 'high'; eagerLeft--; }
          else im.loading = 'lazy';
          im.src = im.dataset.src; im.removeAttribute('data-src');
        });
        flat.append(p);
      });
    }
    if (isFlat) clearTimeout(openTimer);
    flat.hidden = !isFlat; book.hidden = isFlat; $('turner').hidden = isFlat;
    asked = id;
    if (isFlat) { paint(); }
    else if (instant) { at = view(s ? s.first : wide.matches ? 1 : 2)[0]; paint(); settle(); }
    else { turn(s ? s.first : wide.matches ? 1 : 2); }
    try { history.replaceState(null, '', id === 'contents' ? location.pathname : '#' + id); } catch (e) {}
    if (focus && !isFlat) { let h2 = pages[s ? s.first : 2].querySelector('h2'); h2.focus({ preventScroll: true }); }
  }

  /* ── Hands: buttons, keys, clicks, swipes ── */
  $('prev').addEventListener('click', function () { step(-1); });
  $('next').addEventListener('click', function () { step(1); });
  $('ribbons').addEventListener('click', function (e) { let b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
  document.addEventListener('keydown', function (e) {
    if (isFlat || $('reads-body').hidden || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target.closest && e.target.closest('.theme-switcher, input, textarea, select')) return;
    if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else return;
    e.preventDefault();
  });
  let down = null, swiped = false;
  book.addEventListener('pointerdown', function (e) { swiped = false; down = e.isPrimary && e.pointerType !== 'mouse' ? e : null; });
  book.addEventListener('pointercancel', function () { down = null; });
  book.addEventListener('pointerup', function (e) {
    if (!down) return;
    let dx = e.clientX - down.clientX, dy = e.clientY - down.clientY; down = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) { swiped = true; step(dx < 0 ? 1 : -1); }
  });
  book.addEventListener('click', function (e) {
    let b = e.target.closest('[data-go]');
    if (b) { go(b.dataset.go, true); return; }
    if (swiped || e.target.closest('a, button') || String(getSelection())) { swiped = false; return; }
    let r = book.getBoundingClientRect();
    step(at > 0 && e.clientX < r.left + r.width * (wide.matches ? .5 : .3) ? -1 : 1);
  });
  wide.addEventListener('change', function () { if (running) running(); paint(); settle(); });

  phone.addEventListener('change', function () {   // other page size, so other pages: bind again and reopen at the same shelf
    if (!bound) return;
    if (running) running();
    warmToken++;
    let s = shelvesAt(view(at))[0], open = at > 0;
    pages.splice(1).forEach(function (p) { p.remove(); });
    shelves = []; $('ribbons').replaceChildren(); flat.replaceChildren();
    bind(bound);
    at = 0; asked = '';
    if (isFlat) go('all'); else { at = !open ? 0 : s ? shelves.filter(function (x) { return x.id === s.id; })[0].first : 1; at = view(at)[0]; }
    paint(); settle();
  });

  function start(shelf) {
    let known = SHELVES.map(function (s) { return s.id; });
    bound = (shelf.books || []).filter(function (b) { return known.indexOf(b.status) >= 0 && typeof b.title === 'string' && b.title; });
    bind(bound);
    let want = location.hash.slice(1);
    if (want === 'all' || shelves.some(function (s) { return s.id === want; })) {
      status.hidden = true; $('reads-body').hidden = false;
      go(want, false, true);
      return;
    }
    status.hidden = true; $('reads-body').hidden = false;
    paint(); settle();
    if (calm.matches) { turn(1); return; }
    // Arriving opens the book, once the visitor can see it happen; touching it first opens it sooner.
    let open = function () { openTimer = setTimeout(function () { if (at === 0 && !isFlat) turn(1); }, 1100); };
    if (document.visibilityState === 'visible') open();
    else document.addEventListener('visibilitychange', open, { once: true });
  }

  let inline = $('shelf-data'), initialShelf = null;
  if (inline) { try { initialShelf = JSON.parse(inline.textContent); } catch (e) {} }
  if (initialShelf) {
    start(initialShelf);
  } else {
    fetch('shelf.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(start)
      .catch(function () { status.hidden = false; $('reads-body').hidden = true; status.textContent = 'The shelf could not be loaded. Please try again later.'; });
  }
})();
