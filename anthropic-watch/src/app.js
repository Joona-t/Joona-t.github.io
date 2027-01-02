(function () {
  "use strict";

  var state = {
    filter: "all",
    stmtFilter: "all",
    stmtSort: "desc",
    query: "",
    sort: "desc"
  };

  var themePicker = document.getElementById("theme");
  themePicker.value = document.documentElement.dataset.theme === "night" ? "night" : "paper";
  themePicker.addEventListener("change", function () {
    var theme = themePicker.value === "night" ? "night" : "paper";
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("anthropic-watch-theme", theme); } catch (e) {}
  });

  var data = window.ANTHROPIC_WATCH;
  var eventFilters = [
    { key: "all", label: "All" },
    { key: "privacy", label: "Privacy & Tracking" },
    { key: "safety", label: "Safety & Policy" },
    { key: "legal", label: "Lawsuits & IP" },
    { key: "product", label: "Product & Bugs" },
    { key: "staff", label: "Staff & Culture" }
  ];

  var stmtFilters = [
    { key: "all", label: "All Statements" },
    { key: "screenshots", label: "With Screenshots" },
    { key: "staff", label: "Employees" },
    { key: "leadership", label: "Leadership & Company" }
  ];

  var typeLabels = {
    privacy: "Privacy",
    safety: "Safety & Policy",
    legal: "Legal & IP",
    product: "Product",
    staff: "Staff"
  };

  var feedNode = document.getElementById("updateFeed");
  var filtersNode = document.getElementById("filters");
  var searchInput = document.getElementById("searchInput");
  var sortButton = document.getElementById("sortButton");
  var resultCount = document.getElementById("resultCount");
  var activeFilter = document.getElementById("activeFilter");
  var emptyState = document.getElementById("emptyState");

  var stmtGrid = document.getElementById("statementsGrid");
  var stmtFiltersNode = document.getElementById("stmtFilters");
  var stmtSortButton = document.getElementById("stmtSortButton");
  var stmtCount = document.getElementById("stmtCount");

  var lightbox = document.getElementById("lightbox");
  var lightboxSlot = document.getElementById("lightboxSlot");
  var lightboxCaption = document.getElementById("lightboxCaption");
  var lightboxCounter = document.getElementById("lightboxCounter");
  var lightboxClose = document.getElementById("lightboxClose");
  var lightboxPrev = document.getElementById("lightboxPrev");
  var lightboxNext = document.getElementById("lightboxNext");
  var liveStatus = document.getElementById("liveStatus");

  var lastTrigger = null;
  var lightboxGallery = [];
  var lightboxIndex = 0;

  function formatDate(value) {
    return new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      year: "numeric"
    }).format(new Date(value + "T12:00:00"));
  }

  function normalize(value) {
    return String(value || "").toLowerCase();
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function announce(message) {
    if (!liveStatus) return;
    liveStatus.textContent = "";
    setTimeout(function () {
      liveStatus.textContent = message;
    }, 20);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopyText(text);
      });
    }
    return fallbackCopyText(text);
  }

  function fallbackCopyText(text) {
    return new Promise(function (resolve, reject) {
      var area;
      var ok;
      try {
        area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.top = "-9999px";
        area.style.left = "-9999px";
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand("copy");
        document.body.removeChild(area);
        if (ok) resolve();
        else reject(new Error("copy failed"));
      } catch (err) {
        reject(err);
      }
    });
  }

  function buildPermalinkUrl(id) {
    var base = window.location.href.split("#")[0];
    return base + "#" + encodeURIComponent(id);
  }

  function renderPermalinkTools(id, label) {
    var safeId = escapeHtml(id);
    var safeLabel = escapeHtml(label);
    return (
      '<span class="permalink-tools">' +
      '<a class="permalink-link" href="#' + safeId + '" title="Direct link (#' + safeId + ')" aria-label="Permalink to ' + safeLabel + '">#</a>' +
      '<button class="copy-link-btn" type="button" data-copy-id="' + safeId + '" aria-label="Copy link to ' + safeLabel + '">Copy link</button>' +
      "</span>"
    );
  }

  function renderSyncChip() {
    var ageDays = Math.floor((Date.now() - new Date(data.verifiedAt + "T12:00:00").getTime()) / 86400000);
    var stale = ageDays > 7;
    document.getElementById("syncChip").classList.toggle("is-stale", stale);
    document.getElementById("syncLabel").textContent = stale ? "Last verified" : "Verified";
    document.getElementById("syncValue").textContent = formatDate(data.verifiedAt);
  }

  function renderHeroAndStatus() {
    document.getElementById("verifiedDate").textContent = formatDate(data.verifiedAt);
    document.getElementById("trackedCount").textContent = String(data.events.length);
    document.getElementById("statementsCount").textContent = String(data.statements.length);
    document.getElementById("statusLabel").textContent = data.statusSnapshot.label;

    document.getElementById("statusList").innerHTML = data.statusSnapshot.items.map(function (item) {
      return "<dt>" + escapeHtml(item.name) + "</dt><dd>" + escapeHtml(item.value) + "</dd>";
    }).join("");
  }

  function renderTicker() {
    var latest = data.events.slice(0, 6);
    var items = latest.map(function (item) {
      return '<span class="ticker-item"><time>' + escapeHtml(formatDate(item.date)) + "</time>" + escapeHtml(item.title) + "</span>";
    }).join("");
    document.getElementById("tickerTrack").innerHTML = items + items;
  }

  function renderStmtFilters() {
    stmtFiltersNode.innerHTML = stmtFilters.map(function (f) {
      return '<button class="filter-button" type="button" data-stmt-filter="' + escapeHtml(f.key) + '" aria-pressed="' + (f.key === state.stmtFilter ? "true" : "false") + '">' + escapeHtml(f.label) + "</button>";
    }).join("");
  }

  function compareDates(aDate, bDate, direction) {
    if (aDate === bDate) return 0;
    var cmp = aDate < bDate ? -1 : 1;
    return direction === "asc" ? cmp : -cmp;
  }

  function renderStatements() {
    var list = data.statements
      .map(function (s, idx) { return { item: s, idx: idx }; })
      .filter(function (entry) {
        if (state.stmtFilter === "all") return true;
        if (state.stmtFilter === "screenshots") return Boolean(entry.item.image);
        return entry.item.kind === state.stmtFilter;
      })
      .sort(function (a, b) {
        var diff = compareDates(a.item.date, b.item.date, state.stmtSort);
        return diff !== 0 ? diff : (state.stmtSort === "asc" ? b.idx - a.idx : a.idx - b.idx);
      })
      .map(function (entry) { return entry.item; });

    stmtCount.textContent = list.length + (list.length === 1 ? " statement" : " statements");

    stmtGrid.innerHTML = list.map(function (s) {
      var shot = s.image
        ? '<button class="stmt-shot" type="button" data-zoom-src="' + escapeHtml(s.image) + '" data-zoom-alt="' + escapeHtml(s.imageAlt || s.speaker) + '" data-zoom-cap="' + escapeHtml(s.speaker + " (" + formatDate(s.date) + ")") + '">' +
            '<img src="' + escapeHtml(s.image) + '" alt="' + escapeHtml(s.imageAlt || s.speaker) + '" loading="lazy">' +
            '<span class="stmt-shot-hint">Click to enlarge screenshot</span>' +
          "</button>"
        : "";

      var links = s.links.map(function (l) {
        return '<a href="' + escapeHtml(l.url) + '" target="_blank" rel="noreferrer">' + escapeHtml(l.label) + "</a>";
      }).join("");

      return [
        '<article class="stmt-card" id="' + escapeHtml(s.id) + '">',
        '<div class="stmt-meta"><time datetime="' + escapeHtml(s.date) + '">' + escapeHtml(formatDate(s.date)) + "</time>" +
        '<span class="stmt-scope">' + escapeHtml(s.scope) + "</span></div>",
        '<div class="stmt-who"><h3>' + escapeHtml(s.speaker) + '</h3><p class="stmt-role">' + escapeHtml(s.role) + "</p></div>",
        shot,
        '<blockquote class="stmt-quote">&ldquo;' + escapeHtml(s.quote) + "&rdquo;</blockquote>",
        '<p class="stmt-context">' + escapeHtml(s.context) + "</p>",
        '<div class="stmt-links"><div class="stmt-link-list">' + links + "</div>" + renderPermalinkTools(s.id, s.speaker + " (" + formatDate(s.date) + ")") + "</div>",
        "</article>"
      ].join("");
    }).join("");

    applyTargetHighlight(false);
  }

  function renderForensics() {
    var f = data.forensicAudit;
    document.getElementById("forensicFindings").innerHTML = f.findings.map(function (item) {
      return '<article class="forensic-card"><h3>' + escapeHtml(item.label) + "</h3><p>" + escapeHtml(item.detail) + "</p></article>";
    }).join("");

    document.getElementById("forensicCmd").textContent = f.command;
    document.getElementById("forensicSha").textContent = "Recorded decompressed s-122.js SHA-256 (Dec 30, 2026): " + f.scriptSha256;

    document.getElementById("forensicReceipts").innerHTML = f.receipts.map(function (r) {
      return [
        "<tr>",
        '<td data-label="Recipient"><strong>' + escapeHtml(r.recipient) + "</strong></td>",
        '<td data-label="Dec 28 Filing">' + escapeHtml(r.round1) + "</td>",
        '<td data-label="Dec 30 Addendum">' + escapeHtml(r.round2) + "</td>",
        "</tr>"
      ].join("");
    }).join("");
  }

  function renderScorecard() {
    document.getElementById("scoreRows").innerHTML = data.scorecard.map(function (row) {
      var links = row.links.map(function (l) {
        return '<a href="' + escapeHtml(l.url) + '" target="_blank" rel="noreferrer">' + escapeHtml(l.label) + "</a>";
      }).join("");
      return [
        "<tr>",
        '<th scope="row">' + escapeHtml(row.area) + "</th>",
        '<td class="score-claim" data-label="What Anthropic claimed">' + escapeHtml(row.claim) + "</td>",
        '<td data-label="Documented record">' + escapeHtml(row.reality) + '<span class="score-links">' + links + "</span></td>",
        '<td data-label="Verdict"><span class="verdict-pill">' + escapeHtml(row.verdict) + "</span></td>",
        "</tr>"
      ].join("");
    }).join("");
  }

  function renderFilters() {
    filtersNode.innerHTML = eventFilters.map(function (f) {
      return '<button class="filter-button" type="button" data-filter="' + escapeHtml(f.key) + '" aria-pressed="' + (f.key === state.filter ? "true" : "false") + '">' + escapeHtml(f.label) + "</button>";
    }).join("");
  }

  function renderFeed() {
    var items = data.events
      .map(function (item, idx) { return { item: item, idx: idx }; })
      .filter(function (entry) {
        var item = entry.item;
        if (state.filter !== "all" && item.type !== state.filter) return false;
        if (!state.query) return true;
        var hay = [item.title, item.summary, item.status, item.type, item.tags.join(" ")].map(normalize).join(" ");
        return hay.indexOf(state.query) !== -1;
      })
      .sort(function (a, b) {
        var diff = compareDates(a.item.date, b.item.date, state.sort);
        return diff !== 0 ? diff : (state.sort === "asc" ? b.idx - a.idx : a.idx - b.idx);
      })
      .map(function (entry) { return entry.item; });

    var current = eventFilters.find(function (f) { return f.key === state.filter; });
    resultCount.textContent = items.length + (items.length === 1 ? " record" : " records");
    activeFilter.textContent = !current || current.key === "all" ? "All records" : current.label;
    emptyState.hidden = items.length !== 0;

    feedNode.innerHTML = items.map(function (item) {
      var tags = item.tags.map(function (t) { return "<span>#" + escapeHtml(t) + "</span>"; }).join("");
      var links = item.links.map(function (l) {
        return '<a href="' + escapeHtml(l.url) + '" target="_blank" rel="noreferrer">' + escapeHtml(l.label) + "</a>";
      }).join("");
      return [
        '<li class="update-card" id="' + escapeHtml(item.id) + '" data-type="' + escapeHtml(item.type) + '">',
        '<div class="update-index" aria-hidden="true"></div>',
        '<article class="update-body">',
        '<div class="meta"><time datetime="' + escapeHtml(item.date) + '">' + escapeHtml(formatDate(item.date)) + "</time>" +
        '<span class="pill type-badge ' + escapeHtml(item.type) + '">' + escapeHtml(typeLabels[item.type] || item.type) + "</span>" +
        '<span class="pill">' + escapeHtml(item.status) + "</span></div>",
        "<h3>" + escapeHtml(item.title) + "</h3>",
        '<p class="summary">' + escapeHtml(item.summary) + "</p>",
        '<div class="tags">' + tags + "</div>",
        "</article>",
        '<div class="source-links">' + links + renderPermalinkTools(item.id, item.title) + "</div>",
        "</li>"
      ].join("");
    }).join("");

    applyTargetHighlight(false);
  }

  function applyTargetHighlight(shouldScroll) {
    var prev = document.querySelectorAll(".stmt-card.is-targeted, .update-card.is-targeted");
    var i;
    var rawHash;
    var targetId;
    var targetEl;
    var hasStmt;
    var hasEvent;
    var reduced;
    for (i = 0; i < prev.length; i++) {
      prev[i].classList.remove("is-targeted");
    }

    rawHash = (window.location.hash || "").slice(1);
    if (!rawHash) return;
    targetId = rawHash;
    try { targetId = decodeURIComponent(rawHash); } catch (e) {}

    targetEl = document.getElementById(targetId);
    if (!targetEl && shouldScroll) {
      hasStmt = data.statements.some(function (s) { return s.id === targetId; });
      if (hasStmt && state.stmtFilter !== "all") {
        state.stmtFilter = "all";
        renderStmtFilters();
        renderStatements();
        targetEl = document.getElementById(targetId);
      }
      hasEvent = data.events.some(function (ev) { return ev.id === targetId; });
      if (!targetEl && hasEvent && (state.filter !== "all" || state.query)) {
        state.filter = "all";
        state.query = "";
        searchInput.value = "";
        renderFilters();
        renderFeed();
        targetEl = document.getElementById(targetId);
      }
    }

    if (targetEl && (targetEl.classList.contains("stmt-card") || targetEl.classList.contains("update-card"))) {
      targetEl.classList.add("is-targeted");
      if (shouldScroll) {
        reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        targetEl.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      }
    }
  }

  function renderLightboxSlide() {
    if (!lightboxGallery.length) return;
    var item = lightboxGallery[lightboxIndex];
    lightboxSlot.innerHTML = "";
    var img = document.createElement("img");
    img.className = "lightbox-img";
    img.src = item.src;
    img.alt = item.alt;
    lightboxSlot.appendChild(img);
    lightboxCaption.textContent = item.cap;
    lightboxCounter.textContent = (lightboxIndex + 1) + " / " + lightboxGallery.length;
    var single = lightboxGallery.length <= 1;
    lightboxPrev.disabled = single;
    lightboxNext.disabled = single;
  }

  function openLightbox(trigger) {
    var buttons = Array.prototype.slice.call(stmtGrid.querySelectorAll("button[data-zoom-src]"));
    lightboxGallery = buttons.map(function (b) {
      return {
        src: b.getAttribute("data-zoom-src"),
        alt: b.getAttribute("data-zoom-alt") || "",
        cap: b.getAttribute("data-zoom-cap") || "",
        trigger: b
      };
    });
    var idx = buttons.indexOf(trigger);
    if (idx === -1) {
      lightboxGallery = [{
        src: trigger.getAttribute("data-zoom-src"),
        alt: trigger.getAttribute("data-zoom-alt") || "",
        cap: trigger.getAttribute("data-zoom-cap") || "",
        trigger: trigger
      }];
      idx = 0;
    }
    lightboxIndex = idx;
    lastTrigger = trigger;
    renderLightboxSlide();
    lightbox.hidden = false;
    lightboxClose.focus();
  }

  function stepLightbox(delta) {
    if (lightbox.hidden || lightboxGallery.length <= 1) return;
    lightboxIndex = (lightboxIndex + delta + lightboxGallery.length) % lightboxGallery.length;
    renderLightboxSlide();
  }

  function closeLightbox() {
    lightbox.hidden = true;
    lightboxSlot.innerHTML = "";
    var returnFocus = (lightboxGallery[lightboxIndex] && lightboxGallery[lightboxIndex].trigger) || lastTrigger;
    lightboxGallery = [];
    lightboxIndex = 0;
    lastTrigger = null;
    if (returnFocus && document.body.contains(returnFocus)) {
      returnFocus.focus();
    }
  }

  stmtFiltersNode.addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-stmt-filter]");
    if (!btn) return;
    state.stmtFilter = btn.getAttribute("data-stmt-filter");
    renderStmtFilters();
    renderStatements();
  });

  stmtSortButton.addEventListener("click", function () {
    state.stmtSort = state.stmtSort === "desc" ? "asc" : "desc";
    stmtSortButton.textContent = state.stmtSort === "desc" ? "Newest first" : "Oldest first";
    renderStatements();
    announce("Sorted statements " + (state.stmtSort === "desc" ? "newest first" : "oldest first"));
  });

  stmtGrid.addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-zoom-src]");
    if (!btn) return;
    openLightbox(btn);
  });

  document.addEventListener("click", function (event) {
    var copyLinkBtn = event.target.closest("button[data-copy-id]");
    if (!copyLinkBtn) return;
    var targetId = copyLinkBtn.getAttribute("data-copy-id");
    var url = buildPermalinkUrl(targetId);
    copyText(url).then(function () {
      copyLinkBtn.textContent = "Copied";
      copyLinkBtn.classList.add("is-copied");
      announce("Copied direct link for " + targetId);
      if (copyLinkBtn._resetTimer) clearTimeout(copyLinkBtn._resetTimer);
      copyLinkBtn._resetTimer = setTimeout(function () {
        copyLinkBtn.textContent = "Copy link";
        copyLinkBtn.classList.remove("is-copied");
      }, 1800);
    }).catch(function () {});
  });

  lightboxClose.addEventListener("click", closeLightbox);
  lightboxPrev.addEventListener("click", function () { stepLightbox(-1); });
  lightboxNext.addEventListener("click", function () { stepLightbox(1); });
  lightbox.addEventListener("click", function (event) {
    if (event.target === lightbox) closeLightbox();
  });

  document.addEventListener("keydown", function (event) {
    var focusables;
    var first;
    var last;
    if (lightbox.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeLightbox();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepLightbox(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepLightbox(-1);
    } else if (event.key === "Tab") {
      focusables = [lightboxClose, lightboxPrev, lightboxNext].filter(function (el) {
        return el && !el.disabled;
      });
      if (!focusables.length) return;
      first = focusables[0];
      last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  var copyBtn = document.getElementById("copyCmdBtn");
  copyBtn.addEventListener("click", function () {
    copyText(data.forensicAudit.command).then(function () {
      copyBtn.textContent = "Copied";
      announce("Forensic verification command copied");
      if (copyBtn._resetTimer) clearTimeout(copyBtn._resetTimer);
      copyBtn._resetTimer = setTimeout(function () { copyBtn.textContent = "Copy command"; }, 1800);
    }).catch(function () {});
  });

  filtersNode.addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-filter]");
    if (!btn) return;
    state.filter = btn.getAttribute("data-filter");
    renderFilters();
    renderFeed();
  });

  searchInput.addEventListener("input", function () {
    state.query = normalize(searchInput.value.trim());
    renderFeed();
  });

  sortButton.addEventListener("click", function () {
    state.sort = state.sort === "desc" ? "asc" : "desc";
    sortButton.textContent = state.sort === "desc" ? "Newest first" : "Oldest first";
    renderFeed();
  });

  window.addEventListener("hashchange", function () {
    applyTargetHighlight(true);
  });

  renderSyncChip();
  renderHeroAndStatus();
  renderTicker();
  renderStmtFilters();
  renderStatements();
  renderForensics();
  renderScorecard();
  renderFilters();
  renderFeed();
  applyTargetHighlight(true);
})();
