(function () {
  "use strict";

  var state = {
    filter: "all",
    query: "",
    sort: "desc",
    allReports: false
  };

  var themeToggle = document.getElementById("themeToggle");
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeToggle.setAttribute("aria-pressed", theme === "beige" ? "true" : "false");
    document.querySelector('meta[name="theme-color"]').content = theme === "beige" ? "#f2ead9" : "#090a08";
  }
  applyTheme(document.documentElement.dataset.theme === "beige" ? "beige" : "dark");
  themeToggle.addEventListener("click", function () {
    var theme = document.documentElement.dataset.theme === "beige" ? "dark" : "beige";
    applyTheme(theme);
    try { localStorage.setItem("openai-watch-theme", theme); } catch (e) {}
  });

  var data = window.OPENAI_WATCH;
  var filters = [
    { key: "all", label: "All" },
    { key: "release", label: "Releases" },
    { key: "patch", label: "Patches" },
    { key: "deprecation", label: "Retired" },
    { key: "security", label: "Security" },
    { key: "ChatGPT", label: "ChatGPT" },
    { key: "API", label: "API" },
    { key: "Codex", label: "Codex" }
  ];

  var feed = document.getElementById("updateFeed");
  var filtersNode = document.getElementById("filters");
  var searchInput = document.getElementById("searchInput");
  var sortButton = document.getElementById("sortButton");
  var resultCount = document.getElementById("resultCount");
  var activeFilter = document.getElementById("activeFilter");
  var emptyState = document.getElementById("emptyState");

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

  function matchesFilter(item) {
    return state.filter === "all" || item.type === state.filter || item.channel === state.filter;
  }

  function matchesQuery(item) {
    if (!state.query) {
      return true;
    }

    var haystack = [
      item.title,
      item.summary,
      item.channel,
      item.type,
      item.tags.join(" ")
    ].map(normalize).join(" ");

    return haystack.indexOf(state.query) !== -1;
  }

  function getFilteredUpdates() {
    return data.updates
      .filter(function (item) {
        return matchesFilter(item) && matchesQuery(item);
      })
      .sort(function (a, b) {
        var diff = new Date(a.date) - new Date(b.date);
        return state.sort === "asc" ? diff : -diff;
      });
  }

  function renderFilters() {
    filtersNode.innerHTML = filters.map(function (filter) {
      return [
        '<button class="filter-button" type="button" data-filter="',
        escapeHtml(filter.key),
        '" aria-pressed="',
        filter.key === state.filter ? "true" : "false",
        '">',
        escapeHtml(filter.label),
        "</button>"
      ].join("");
    }).join("");
  }

  // The header chip shows the date of the last check, read from the data, so the
  // page can never claim a cadence the data does not back.
  function renderSyncChip() {
    var ageDays = Math.floor((Date.now() - new Date(data.verifiedAt + "T12:00:00").getTime()) / 86400000);
    var stale = ageDays > 3;
    document.getElementById("syncChip").classList.toggle("is-stale", stale);
    document.getElementById("syncLabel").textContent = stale ? "Updates late, last check" : "Last check";
    document.getElementById("syncValue").textContent = formatDate(data.verifiedAt);
  }

  function renderStatus() {
    document.getElementById("verifiedDate").textContent = formatDate(data.verifiedAt);
    document.getElementById("trackedCount").textContent = String(data.updates.length).padStart(2, "0");
    document.getElementById("statusLabel").textContent = data.statusSnapshot.label;
    document.getElementById("heroStatus").textContent = data.statusSnapshot.label;

    document.getElementById("uptimeList").innerHTML = data.statusSnapshot.uptime.map(function (item) {
      return "<dt>" + escapeHtml(item.name) + "</dt><dd>" + escapeHtml(item.value) + "</dd>";
    }).join("");
  }

  function renderTicker() {
    var latest = data.updates.slice(0, 6);
    var tickerItems = latest.map(function (item) {
      return [
        '<span class="ticker-item"><time>',
        escapeHtml(formatDate(item.date)),
        "</time>",
        escapeHtml(item.title),
        "</span>"
      ].join("");
    }).join("");

    document.getElementById("tickerTrack").innerHTML = tickerItems + tickerItems;
  }

  function renderCommunityReports() {
    var reports = Array.isArray(data.communityReports) ? data.communityReports : [];
    var reportsNode = document.getElementById("communityReports");

    var moreButton = document.getElementById("communityMore");
    var visible = state.allReports ? reports : reports.slice(0, 6);
    moreButton.hidden = reports.length <= 6;
    moreButton.setAttribute("aria-expanded", state.allReports ? "true" : "false");
    moreButton.textContent = state.allReports
      ? "Show fewer reports"
      : "Show " + (reports.length - 6) + " older reports";

    reportsNode.innerHTML = visible.map(function (report) {
      var links = report.links.map(function (link) {
        return [
          '<a href="',
          escapeHtml(link.url),
          '" target="_blank" rel="noreferrer">',
          escapeHtml(link.label),
          " +</a>"
        ].join("");
      }).join("");

      return [
        '<article class="community-card">',
        '<div class="community-meta"><time datetime="',
        escapeHtml(report.date),
        '">',
        escapeHtml(formatDate(report.date)),
        '</time><span>',
        escapeHtml(report.status),
        "</span></div>",
        "<h3>",
        escapeHtml(report.title),
        "</h3>",
        "<p>",
        escapeHtml(report.summary),
        "</p>",
        '<div class="community-links">',
        links,
        "</div></article>"
      ].join("");
    }).join("");
  }

  var leadLabels = {
    anthropic: "Claude ahead",
    openai: "OpenAI ahead",
    mixed: "Mixed",
    unknown: "Not published"
  };

  function renderComparison() {
    var comparison = data.comparison;
    if (!comparison) {
      return;
    }

    document.getElementById("compareSummary").textContent = comparison.summary;
    document.getElementById("compareAnthropic").textContent = comparison.models.anthropic;
    document.getElementById("compareOpenai").textContent = comparison.models.openai;
    document.getElementById("compareDisclosure").textContent =
      comparison.disclosure + " Checked " + formatDate(comparison.checkedAt) + ".";

    document.getElementById("compareRows").innerHTML = comparison.rows.map(function (row) {
      var links = row.links.map(function (link) {
        return [
          '<a href="',
          escapeHtml(link.url),
          '" target="_blank" rel="noreferrer">',
          escapeHtml(link.label),
          " +</a>"
        ].join("");
      }).join("");

      return [
        '<tr data-lead="',
        escapeHtml(row.lead),
        '"><th scope="row"><span class="compare-area">',
        escapeHtml(row.area),
        "</span>",
        escapeHtml(row.metric),
        row.note ? '<span class="compare-detail">' + escapeHtml(row.note) + "</span>" : "",
        '<span class="compare-links">',
        links,
        '</span></th><td data-label="',
        escapeHtml(comparison.models.anthropic),
        '">',
        escapeHtml(row.anthropic),
        '</td><td data-label="',
        escapeHtml(comparison.models.openai),
        '">',
        escapeHtml(row.openai),
        '</td><td data-label="Ahead"><span class="lead-pill">',
        escapeHtml(leadLabels[row.lead] || row.lead),
        "</span></td></tr>"
      ].join("");
    }).join("");
  }

  function renderFeed() {
    var updates = getFilteredUpdates();
    var currentFilter = filters.find(function (filter) {
      return filter.key === state.filter;
    });

    resultCount.textContent = updates.length + (updates.length === 1 ? " entry" : " entries");
    activeFilter.textContent = currentFilter ? currentFilter.label + " signals" : "Filtered signals";
    emptyState.hidden = updates.length !== 0;

    feed.innerHTML = updates.map(function (item) {
      var tags = item.tags.map(function (tag) {
        return "<span>#" + escapeHtml(tag) + "</span>";
      }).join("");

      var links = item.links.map(function (link) {
        return [
          '<a href="',
          escapeHtml(link.url),
          '" target="_blank" rel="noreferrer">',
          escapeHtml(link.label),
          " +</a>"
        ].join("");
      }).join("");

      return [
        '<li class="update-card" data-type="',
        escapeHtml(item.type),
        '">',
        '<div class="update-index" aria-hidden="true"></div>',
        '<article class="update-body">',
        '<div class="meta"><time datetime="',
        escapeHtml(item.date),
        '">',
        escapeHtml(formatDate(item.date)),
        '</time><span class="pill ',
        escapeHtml(item.type),
        '">',
        escapeHtml(item.type),
        '</span><span class="pill">',
        escapeHtml(item.channel),
        "</span></div>",
        "<h3>",
        escapeHtml(item.title),
        "</h3>",
        '<p class="summary">',
        escapeHtml(item.summary),
        "</p>",
        '<div class="tags">',
        tags,
        "</div>",
        "</article>",
        '<div class="source-links">',
        '<span class="source-count" aria-hidden="true">',
        String(item.links.length).padStart(2, "0"),
        "</span><div>",
        links,
        "</div></div></li>"
      ].join("");
    }).join("");
  }

  function render() {
    renderFilters();
    renderSyncChip();
    renderStatus();
    renderTicker();
    renderCommunityReports();
    renderComparison();
    renderFeed();
    sortButton.textContent = state.sort === "desc" ? "Newest first" : "Oldest first";
  }

  filtersNode.addEventListener("click", function (event) {
    var button = event.target.closest("button[data-filter]");
    if (!button) {
      return;
    }

    state.filter = button.getAttribute("data-filter");
    renderFilters();
    renderFeed();
  });

  document.getElementById("communityMore").addEventListener("click", function () {
    state.allReports = !state.allReports;
    renderCommunityReports();
  });

  searchInput.addEventListener("input", function () {
    state.query = normalize(searchInput.value.trim());
    renderFeed();
  });

  sortButton.addEventListener("click", function () {
    state.sort = state.sort === "desc" ? "asc" : "desc";
    renderFeed();
    sortButton.textContent = state.sort === "desc" ? "Newest first" : "Oldest first";
  });

  render();
})();
