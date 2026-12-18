(() => {
  "use strict";

  const FILTER_AXES = [
    {
      key: "level",
      label: "対象レベル",
      tags: ["文系・完全初心者", "独学初級", "中級・実務"],
    },
    {
      key: "format",
      label: "学習形式",
      tags: ["読む（テキスト）", "動画講義", "ハンズオン"],
    },
    {
      key: "attributes",
      label: "属性・ハードル",
      tags: [
        "登録不要",
        "日本語",
        "英語",
        "大学正規講義",
        "公的機関",
        "公式ドキュメント",
      ],
    },
  ];

  const state = {
    sites: [],
    roadmaps: [],
    selectedTags: new Set(),
    matchMode: "AND",
    query: "",
  };

  /**
   * Validate that a URL is an http/https URL before rendering into an href.
   */
  function getSafeUrl(url) {
    if (typeof url !== "string") return "#";
    const trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return "#";
  }

  /**
   * Collect all tags belonging to a site across the 3 axes.
   */
  function getSiteTags(site) {
    return [
      ...(Array.isArray(site.level) ? site.level : []),
      ...(Array.isArray(site.format) ? site.format : []),
      ...(Array.isArray(site.attributes) ? site.attributes : []),
    ];
  }

  /**
   * Pure filtering logic: applies multi-tag (AND / OR) and case-insensitive
   * free-text search across title, provider, description, and tags.
   */
  function filterSites(sites, { selectedTags, matchMode, query }) {
    const tags = Array.from(selectedTags);
    const terms = (query || "")
      .trim()
      .toLowerCase()
      .split(/[\s\u3000]+/)
      .filter(Boolean);

    return sites.filter((site) => {
      const siteTags = getSiteTags(site);

      if (tags.length > 0) {
        const tagMatched =
          matchMode === "OR"
            ? tags.some((tag) => siteTags.includes(tag))
            : tags.every((tag) => siteTags.includes(tag));
        if (!tagMatched) return false;
      }

      if (terms.length > 0) {
        const haystack = [
          site.title || "",
          site.provider || "",
          site.description || "",
          ...siteTags,
        ]
          .join(" ")
          .toLowerCase();

        const queryMatched = terms.every((term) => haystack.includes(term));
        if (!queryMatched) return false;
      }

      return true;
    });
  }

  /**
   * Create a crisp inline SVG external-link icon.
   */
  function createExternalIcon() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "15");
    svg.setAttribute("height", "15");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("external-icon");

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute(
      "d",
      "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"
    );
    const polyline = document.createElementNS(svgNS, "polyline");
    polyline.setAttribute("points", "15 3 21 3 21 9");
    const line = document.createElementNS(svgNS, "line");
    line.setAttribute("x1", "10");
    line.setAttribute("y1", "14");
    line.setAttribute("x2", "21");
    line.setAttribute("y2", "3");

    svg.append(path, polyline, line);
    return svg;
  }

  /**
   * Render purpose-based 3-step mini roadmaps.
   */
  function renderRoadmaps(roadmaps, sites) {
    const container = document.getElementById("roadmap-list");
    container.textContent = "";

    const siteById = new Map(sites.map((site) => [site.id, site]));

    if (!roadmaps.length) {
      const empty = document.createElement("p");
      empty.className = "loading-text";
      empty.textContent = "現在公開中のロードマップはありません。";
      container.appendChild(empty);
      return;
    }

    roadmaps.forEach((roadmap) => {
      const card = document.createElement("article");
      card.className = "roadmap-card";

      const title = document.createElement("h3");
      title.className = "roadmap-title";
      title.textContent = roadmap.title;

      const desc = document.createElement("p");
      desc.className = "roadmap-desc";
      desc.textContent = roadmap.description;

      const ol = document.createElement("ol");
      ol.className = "roadmap-steps";

      const sortedSteps = [...(roadmap.steps || [])].sort(
        (a, b) => a.order - b.order
      );

      sortedSteps.forEach((step) => {
        const site = siteById.get(step.siteId);
        const li = document.createElement("li");
        li.className = "roadmap-step";

        const badge = document.createElement("span");
        badge.className = "step-badge";
        badge.textContent = String(step.order);
        badge.setAttribute("aria-label", `ステップ${step.order}`);

        const content = document.createElement("div");
        content.className = "step-content";

        const note = document.createElement("p");
        note.className = "step-note";
        note.textContent = step.note;

        content.appendChild(note);

        if (site) {
          const link = document.createElement("a");
          link.className = "step-link";
          link.href = getSafeUrl(site.url);
          link.target = "_blank";
          link.rel = "noopener noreferrer";

          const linkLabel = document.createElement("span");
          linkLabel.textContent = site.title;
          link.append(linkLabel, createExternalIcon());

          const provider = document.createElement("p");
          provider.className = "step-provider";
          provider.textContent = site.provider;

          content.append(link, provider);
        } else {
          const missing = document.createElement("p");
          missing.className = "step-provider";
          missing.textContent = `教材が見つかりません (${step.siteId})`;
          content.appendChild(missing);
        }

        li.append(badge, content);
        ol.appendChild(li);
      });

      card.append(title, desc, ol);
      container.appendChild(card);
    });
  }

  /**
   * Render filter tag chips across the 3 axes with total count per tag.
   */
  function renderFilterAxes(sites) {
    const container = document.getElementById("filter-axes");
    container.textContent = "";

    const tagCounts = new Map();
    sites.forEach((site) => {
      getSiteTags(site).forEach((tag) => {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      });
    });

    FILTER_AXES.forEach((axis) => {
      const group = document.createElement("div");
      group.className = "filter-group";
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", axis.label);

      const label = document.createElement("div");
      label.className = "filter-group-label";
      label.textContent = axis.label;

      const chipList = document.createElement("div");
      chipList.className = "chip-list";

      axis.tags.forEach((tag) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "filter-chip";
        btn.dataset.tag = tag;
        btn.setAttribute(
          "aria-pressed",
          state.selectedTags.has(tag) ? "true" : "false"
        );

        const textSpan = document.createElement("span");
        textSpan.textContent = tag;

        const countSpan = document.createElement("span");
        countSpan.className = "filter-chip-count";
        countSpan.textContent = `(${tagCounts.get(tag) || 0})`;

        btn.append(textSpan, countSpan);

        btn.addEventListener("click", () => {
          if (state.selectedTags.has(tag)) {
            state.selectedTags.delete(tag);
          } else {
            state.selectedTags.add(tag);
          }
          syncFilterUI();
          renderResources();
        });

        chipList.appendChild(btn);
      });

      group.append(label, chipList);
      container.appendChild(group);
    });
  }

  /**
   * Sync chip aria-pressed states, AND/OR toggle buttons, and reset button disabled state.
   */
  function syncFilterUI() {
    document.querySelectorAll(".filter-chip").forEach((chip) => {
      const active = state.selectedTags.has(chip.dataset.tag);
      chip.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const modeAndBtn = document.getElementById("mode-and");
    const modeOrBtn = document.getElementById("mode-or");
    if (modeAndBtn && modeOrBtn) {
      modeAndBtn.setAttribute(
        "aria-pressed",
        state.matchMode === "AND" ? "true" : "false"
      );
      modeOrBtn.setAttribute(
        "aria-pressed",
        state.matchMode === "OR" ? "true" : "false"
      );
    }

    const resetBtn = document.getElementById("reset-filters");
    if (resetBtn) {
      const hasActiveFilter =
        state.selectedTags.size > 0 || state.query.trim().length > 0;
      resetBtn.disabled = !hasActiveFilter;
    }
  }

  /**
   * Build a single resource card element.
   */
  function createResourceCard(site) {
    const card = document.createElement("article");
    card.className = "resource-card";
    card.dataset.siteId = site.id;

    const meta = document.createElement("div");
    meta.className = "card-meta";

    const provider = document.createElement("span");
    provider.className = "card-provider";
    provider.textContent = site.provider;
    meta.appendChild(provider);

    if (site.featured) {
      const badge = document.createElement("span");
      badge.className = "card-featured";
      badge.textContent = "定番・代表教材";
      meta.appendChild(badge);
    }

    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = site.title;

    const desc = document.createElement("p");
    desc.className = "card-desc";
    desc.textContent = site.description;

    const tagList = document.createElement("ul");
    tagList.className = "card-tags";
    tagList.setAttribute("aria-label", "教材タグ");

    const addTags = (values, modifier) => {
      (Array.isArray(values) ? values : []).forEach((val) => {
        const li = document.createElement("li");
        li.className = `tag-badge tag-badge--${modifier}`;
        li.textContent = val;
        tagList.appendChild(li);
      });
    };

    addTags(site.level, "level");
    addTags(site.format, "format");
    addTags(site.attributes, "attribute");

    const footer = document.createElement("div");
    footer.className = "card-footer";

    const link = document.createElement("a");
    link.className = "card-link";
    link.href = getSafeUrl(site.url);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", `${site.title} の公式サイトを新しいタブで開く`);

    const linkText = document.createElement("span");
    linkText.textContent = "公式サイトで学ぶ";
    link.append(linkText, createExternalIcon());

    footer.appendChild(link);
    card.append(meta, title, desc, tagList, footer);
    return card;
  }

  /**
   * Render filtered resource cards, result count, and empty state.
   */
  function renderResources() {
    const grid = document.getElementById("resource-list");
    const emptyState = document.getElementById("empty-state");
    const countEl = document.getElementById("result-count");

    const filtered = filterSites(state.sites, state);

    countEl.textContent = `${state.sites.length}件中 ${filtered.length}件を表示`;
    grid.textContent = "";

    if (filtered.length === 0) {
      grid.hidden = true;
      emptyState.hidden = false;
      return;
    }

    grid.hidden = false;
    emptyState.hidden = true;

    const fragment = document.createDocumentFragment();
    filtered.forEach((site) => {
      fragment.appendChild(createResourceCard(site));
    });
    grid.appendChild(fragment);
  }

  /**
   * Reset all tag selections and search text.
   */
  function resetFilters() {
    state.selectedTags.clear();
    state.query = "";
    const searchInput = document.getElementById("search-input");
    if (searchInput) {
      searchInput.value = "";
    }
    syncFilterUI();
    renderResources();
  }

  /**
   * Show graceful error UI when JSON fetch fails.
   */
  function showLoadError(error) {
    const banner = document.getElementById("load-error");
    const detail = document.getElementById("load-error-detail");
    const roadmapList = document.getElementById("roadmap-list");
    const resourceList = document.getElementById("resource-list");
    const resultCount = document.getElementById("result-count");

    if (detail) {
      detail.textContent = `詳細: ${error instanceof Error ? error.message : String(error)}`;
    }
    if (banner) banner.hidden = false;
    if (roadmapList) roadmapList.textContent = "";
    if (resourceList) resourceList.textContent = "";
    if (resultCount) resultCount.textContent = "読み込みエラー";
  }

  /**
   * Attach static control listeners.
   */
  function bindControls() {
    const searchInput = document.getElementById("search-input");
    if (searchInput) {
      searchInput.addEventListener("input", (event) => {
        state.query = event.target.value;
        syncFilterUI();
        renderResources();
      });
    }

    const modeAndBtn = document.getElementById("mode-and");
    const modeOrBtn = document.getElementById("mode-or");
    [modeAndBtn, modeOrBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.mode;
        if (nextMode === "AND" || nextMode === "OR") {
          state.matchMode = nextMode;
          syncFilterUI();
          renderResources();
        }
      });
    });

    const resetBtn = document.getElementById("reset-filters");
    if (resetBtn) {
      resetBtn.addEventListener("click", resetFilters);
    }

    const emptyResetBtn = document.getElementById("empty-reset-btn");
    if (emptyResetBtn) {
      emptyResetBtn.addEventListener("click", resetFilters);
    }
  }

  /**
   * Fetch JSON datasets and initialize the application.
   */
  async function init() {
    bindControls();

    try {
      const [sitesRes, roadmapsRes] = await Promise.all([
        fetch("data/sites.json"),
        fetch("data/roadmaps.json"),
      ]);

      if (!sitesRes.ok) {
        throw new Error(`data/sites.json の取得に失敗しました (HTTP ${sitesRes.status})`);
      }
      if (!roadmapsRes.ok) {
        throw new Error(
          `data/roadmaps.json の取得に失敗しました (HTTP ${roadmapsRes.status})`
        );
      }

      const [sites, roadmaps] = await Promise.all([
        sitesRes.json(),
        roadmapsRes.json(),
      ]);

      if (!Array.isArray(sites) || !Array.isArray(roadmaps)) {
        throw new Error("JSONデータの形式が不正です（配列である必要があります）。");
      }

      state.sites = sites;
      state.roadmaps = roadmaps;

      renderFilterAxes(state.sites);
      renderRoadmaps(state.roadmaps, state.sites);
      syncFilterUI();
      renderResources();
    } catch (error) {
      showLoadError(error);
    }
  }

  // Expose pure helpers on window for lightweight verification/testing
  window.TechResourcesMap = {
    FILTER_AXES,
    filterSites,
    getSiteTags,
    state,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
