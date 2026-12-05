/* Sparky Reads public shelf: renders shelf.json (written by scripts/publish_reads_shelf.py on Joona's Mac).
 * Read-only by design: there is no write path here at all. Every value goes in through textContent or a
 * checked attribute, never innerHTML. Covers load only from the hosts the export allows. */
(function () {
  'use strict';
  var COVER_HOSTS = ['covers.openlibrary.org', 'books.google.com', 'books.googleusercontent.com'];
  var LABEL = { reading: 'Reading', want: 'Up next', finished: 'Finished', dnf: 'Set aside' };
  var status = document.getElementById('shelf-status');
  var fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function safeCover(url) {
    try { var u = new URL(url); return u.protocol === 'https:' && COVER_HOSTS.indexOf(u.hostname) >= 0 ? u.href : null; }
    catch (e) { return null; }
  }
  function day(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
    var d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? null : fmt.format(d);
  }

  function card(b) {
    var li = el('li', 'book win98-card');
    var body = el('div', 'card-body');
    var cover = el('div', 'book-cover');
    var src = b.cover && safeCover(b.cover);
    if (src) {
      var img = document.createElement('img');
      img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
      img.width = 200; img.height = 300;
      img.alt = 'Cover of ' + b.title + (b.author ? ' by ' + b.author : '');
      img.src = src;
      img.addEventListener('error', function () { cover.replaceChildren(el('span', 'ph', b.title)); });
      cover.append(img);
    } else {
      cover.append(el('span', 'ph', b.title));
      cover.setAttribute('aria-hidden', 'true');
    }
    body.append(cover, el('p', 'book-title', b.title));
    if (b.author) body.append(el('p', 'book-meta', b.author));
    if (b.series) body.append(el('p', 'book-meta', b.series + (b.seriesPosition ? ' #' + b.seriesPosition : '')));
    if (b.status === 'reading' && typeof b.percent === 'number' && b.percent > 0) {
      var bar = el('div', 'book-bar');
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
      bar.setAttribute('aria-valuenow', String(b.percent));
      bar.setAttribute('aria-label', 'Progress through ' + b.title);
      var fill = el('span'); fill.style.width = Math.max(0, Math.min(100, b.percent)) + '%';
      bar.append(fill);
      body.append(bar, el('p', 'book-meta', b.percent + '%' + (b.page && b.pages ? ' · page ' + b.page + ' of ' + b.pages : '')));
    }
    if (b.status === 'finished') {
      var when = day(b.finished);
      var stars = b.rating ? ' · ' + '★'.repeat(b.rating) : '';
      if (when || stars) body.append(el('p', 'book-meta', (when ? 'Finished ' + when : 'Finished') + stars));
    }
    li.append(body);
    return li;
  }

  function show(which) {
    document.querySelectorAll('.shelf-tabs [data-show]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.show === which));
    });
    document.querySelectorAll('.shelf-group').forEach(function (g) {
      var empty = !g.querySelector('li');
      g.hidden = empty || (which !== 'all' && g.dataset.group !== which);
    });
  }

  fetch('shelf.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (shelf) {
      var counts = { all: 0, reading: 0, want: 0, finished: 0, dnf: 0 };
      (shelf.books || []).forEach(function (b) {
        if (!LABEL[b.status] || typeof b.title !== 'string') return;
        var grid = document.querySelector('.shelf-group[data-group="' + b.status + '"] .shelf-grid');
        grid.append(card(b));
        counts[b.status]++; counts.all++;
      });
      document.querySelectorAll('[data-count]').forEach(function (s) { s.textContent = '(' + counts[s.dataset.count] + ')'; });
      status.textContent = counts.all + ' books on the shelf.';
      show('all');
    })
    .catch(function () { status.textContent = 'The shelf could not be loaded. Please try again later.'; });

  document.querySelector('.shelf-tabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-show]');
    if (b) show(b.dataset.show);
  });
})();
