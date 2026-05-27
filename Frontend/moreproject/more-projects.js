/* ============================================================
   MORE PROJECTS PAGE SCRIPT (DB POWERED)
   - Admin panel se add kiye projects yahan auto-list honge.
   ============================================================ */
(() => {
  "use strict";

  /* ================= BASE DATA + DOM SECTION ================= */
  const fallbackProjects = Array.isArray(window.PROJECTS_DATA) ? window.PROJECTS_DATA.slice() : [];
  const apiBaseCandidates = Array.from(new Set([
    typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
    window.location.origin || "",
    "http://localhost:5001",
    "http://127.0.0.1:5001"
  ].filter(Boolean)));

  const grid = document.getElementById("allProjectsGrid");
  const filterTabs = document.getElementById("allProjectsFilterTabs");
  let tabs = Array.from(document.querySelectorAll("#allProjectsFilterTabs .filter-btn"));
  const meta = document.getElementById("projectsMeta");
  const searchInput = document.getElementById("allProjectsSearch");

  if (!grid) return;

  /* ================= HELPERS SECTION ================= */
  function applySeoSettings(settings = {}) {
    if (!settings || typeof settings !== "object") return;
    if (settings.title) document.title = settings.title;

    const setMeta = (selector, attr, value) => {
      if (!value) return;
      let el = document.head.querySelector(selector);
      if (!el) {
        el = document.createElement("meta");
        const match = selector.match(/\[(name|property)="([^"]+)"\]/);
        if (match) el.setAttribute(match[1], match[2]);
        document.head.appendChild(el);
      }
      el.setAttribute(attr, value);
    };

    setMeta('meta[name="description"]', "content", settings.description);
    setMeta('meta[name="keywords"]', "content", settings.keywords);
    setMeta('meta[property="og:title"]', "content", settings.title);
    setMeta('meta[property="og:description"]', "content", settings.description);
    setMeta('meta[property="og:image"]', "content", settings.og_image);
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeProject(project = {}) {
    return {
      id: project.id || "",
      slug: project.slug || "",
      category: String(project.category || "web").toLowerCase(),
      categoryLabel: project.categoryLabel || project.category_label || "Project",
      title: project.title || "Untitled Project",
      tech: project.tech || "",
      tags: project.tags || "",
      description: project.description || "",
      content: project.content || "",
      image: project.image || project.image_url || "",
      demoUrl: project.demoUrl || project.demo_url || project.live_demo_url || "",
      githubUrl: project.githubUrl || project.github_url || "",
      linkedinUrl: project.linkedinUrl || project.linkedin_url || "",
      videoUrl: project.videoUrl || project.video_url || "",
      extraUrl: project.extraUrl || project.extra_url || "",
      extraLabel: project.extraLabel || project.extra_label || "",
      isPublished: Number(project.isPublished ?? project.is_published ?? 1)
    };
  }

  function formatCategoryLabel(project = {}) {
    const label = project.categoryLabel || project.category_label || project.category || "Project";
    return String(label)
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  function projectTags(project = {}) {
    return String(project.tags || project.tech || "")
      .split(/[,|]/)
      .map((tag) => tag.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .slice(0, 8);
  }

  function normalizeExternalImageUrl(rawPath = "") {
    const value = String(rawPath || "").trim();
    if (!/^https?:\/\//i.test(value)) return value;

    try {
      const url = new URL(value);
      const host = url.hostname.replace(/^www\./i, "").toLowerCase();

      if (host === "google.com" || host.endsWith(".google.com")) {
        const redirected = url.searchParams.get("imgurl") || url.searchParams.get("url") || url.searchParams.get("q");
        if (redirected && /^https?:\/\//i.test(redirected)) {
          return normalizeExternalImageUrl(decodeURIComponent(redirected));
        }
      }

      if (host === "drive.google.com" || host === "docs.google.com") {
        let id = url.searchParams.get("id") || "";
        const match = value.match(/\/(?:file\/)?d\/([^/?#]+)/i);
        if (!id && match) id = match[1] || "";
        if (id) return `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1200`;
      }
    } catch (_error) {
      return value;
    }

    return value;
  }

  function getBackendApiBase() {
    const isFrontendDevOrigin = (value = "") => /:(3000|5173|5500|5501|8080)$/i.test(value);
    const configured = typeof window.__API_BASE__ === "string" ? window.__API_BASE__.trim() : "";
    const configuredOrigin = configured.replace(/\/+$/, "");
    if (configuredOrigin && /^https?:\/\//i.test(configuredOrigin) && !isFrontendDevOrigin(configuredOrigin)) {
      return configuredOrigin;
    }

    const currentOrigin = /^https?:\/\//i.test(window.location.origin || "")
      ? window.location.origin.replace(/\/+$/, "")
      : "";
    if (currentOrigin && !isFrontendDevOrigin(currentOrigin)) return currentOrigin;

    const backendCandidate = apiBaseCandidates.find((base) => {
      const value = String(base || "").replace(/\/+$/, "");
      return /^https?:\/\//i.test(value) && !isFrontendDevOrigin(value);
    });

    return (backendCandidate || "http://localhost:5001").replace(/\/+$/, "");
  }

  async function initSeoSettings() {
    try {
      const response = await fetch(`${getBackendApiBase()}/api/seo/projects?t=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      applySeoSettings(data.settings || {});
    } catch (_error) {
      // Static meta remains as fallback.
    }
  }

  function resolveImagePath(rawPath = "") {
    const imagePath = normalizeExternalImageUrl(rawPath);
    if (!imagePath) return "../image/Portfolio UI.png";
    if (/^https?:\/\//i.test(imagePath)) return imagePath;
    if (imagePath.startsWith("/api/uploads/image/") || imagePath.startsWith("api/uploads/image/")) {
      const apiBase = getBackendApiBase();
      const normalizedPath = imagePath.startsWith("/") ? imagePath : `/${imagePath}`;
      const separator = normalizedPath.includes("?") ? "&" : "?";
      const freshPath = `${normalizedPath}${separator}cb=${Date.now()}`;
      return `${apiBase}${freshPath}`;
    }
    if (imagePath.startsWith("../")) return imagePath;
    if (imagePath.startsWith("./")) return imagePath.replace(/^\.\//, "");
    return `../${imagePath}`;
  }

  function resolveDemoPath(rawPath = "") {
    if (!rawPath) return "#";
    if (rawPath.startsWith("http://") || rawPath.startsWith("https://")) return rawPath;
    if (rawPath.startsWith("../") || rawPath.startsWith("./")) return rawPath;
    if (rawPath.startsWith("moreproject/")) return rawPath.replace(/^moreproject\//, "");
    return rawPath;
  }

  function isValidActionUrl(rawPath = "") {
    const value = String(rawPath || "").trim();
    if (!value || /^[a-z0-9_-]{1,24}$/i.test(value)) return false;
    if (/^https?:\/\//i.test(value)) {
      try {
        return Boolean(new URL(value).hostname.includes("."));
      } catch (_error) {
        return false;
      }
    }
    return value.startsWith("#") || value.startsWith("./") || value.startsWith("../") || value.includes("/");
  }

  function buildProjectDetailUrl(project) {
    const params = new URLSearchParams();
    if (project.slug) params.set("slug", project.slug);
    else if (project.id && /^\d+$/.test(String(project.id))) params.set("id", String(project.id));
    else if (project.id) params.set("slug", String(project.id));
    else params.set("title", project.title || "");
    return `project-detail.html?${params.toString()}`;
  }

  function actionButtons(project) {
    const buttons = [];
    buttons.push(`<a class="btn btn-primary action-view" href="${escapeHtml(buildProjectDetailUrl(project))}"><i class="fas fa-eye"></i><span>View</span></a>`);

    if (isValidActionUrl(project.linkedinUrl)) {
      buttons.push(`<a class="btn btn-primary action-linkedin" href="${escapeHtml(project.linkedinUrl)}" target="_blank" rel="noopener"><i class="fab fa-linkedin-in"></i><span>LinkedIn</span></a>`);
    }

    return buttons.join("");
  }

  /* ================= CARD TEMPLATE SECTION ================= */
  function projectCardTemplate(project) {
    const tags = projectTags(project);
    return `
      <article class="project-card ${project.category || ""}">
        <img src="${escapeHtml(resolveImagePath(project.image))}" alt="${escapeHtml(project.title)}" loading="lazy" />
        <div class="project-info">
          <h3>${escapeHtml(project.title)}</h3>
          <p class="project-tech"><strong>Tech:</strong> ${escapeHtml(project.tech || "N/A")}</p>
          ${tags.length ? `<p class="project-tags">${tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</p>` : ""}
          <p class="project-desc">${escapeHtml(project.description || "No description added yet.")}</p>
          <div class="project-links">
            ${actionButtons(project)}
          </div>
        </div>
      </article>
    `;
  }

  /* ================= DATA FETCH SECTION ================= */
  async function fetchProjectsFromApi() {
    for (const base of apiBaseCandidates) {
      try {
        const response = await fetch(`${base}/api/projects?published=1`);
        if (!response.ok) continue;
        const data = await response.json();
        if (Array.isArray(data)) return data.map(normalizeProject);
      } catch (_error) {
        // try next API base
      }
    }
    return [];
  }

  /* ================= RENDER SECTION ================= */
  let allProjects = fallbackProjects.map(normalizeProject);
  let activeFilter = "all";
  let searchTerm = "";

  function bindFilterTabs() {
    tabs = Array.from(document.querySelectorAll("#allProjectsFilterTabs .filter-btn"));
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        activeFilter = tab.getAttribute("data-filter") || "all";
        tabs.forEach((btn) => btn.classList.remove("active"));
        tab.classList.add("active");
        renderProjects(activeFilter, searchTerm);
      });
    });
  }

  function renderFilterTabs() {
    if (!filterTabs) return;

    const categories = new Map([
      ["all", "All Work"],
      ["ai", "AI"],
      ["web", "Web Development"],
      ["viz", "Data Analyst"]
    ]);

    allProjects.forEach((project) => {
      const category = String(project.category || "").toLowerCase().trim();
      if (!category || categories.has(category)) return;
      categories.set(category, formatCategoryLabel(project));
    });

    const commonTags = ["Power BI", "SQL", "AI", "Web", "Excel", "Python"];
    commonTags.forEach((tag) => {
      const key = `tag:${tag.toLowerCase()}`;
      const exists = allProjects.some((project) => {
        const haystack = projectTags(project).join(" ").toLowerCase();
        return haystack.includes(tag.toLowerCase()) || String(project.categoryLabel || "").toLowerCase().includes(tag.toLowerCase());
      });
      if (exists) categories.set(key, tag);
    });

    if (!categories.has(activeFilter)) activeFilter = "all";
    filterTabs.innerHTML = Array.from(categories, ([value, label]) => (
      `<button class="filter-btn ${value === activeFilter ? "active" : ""}" data-filter="${escapeHtml(value)}">${escapeHtml(label)}</button>`
    )).join("");
    bindFilterTabs();
  }

  function matchesSearch(project, query = "") {
    const q = String(query || "").toLowerCase().trim();
    if (!q) return true;
    const bag = [
      project.title,
      project.tech,
      project.tags,
      project.description,
      project.categoryLabel,
      project.category
    ].join(" ").toLowerCase();
    return bag.includes(q);
  }

  function renderProjects(filter = "all", query = "") {
    const filtered = (filter === "all"
      ? allProjects
      : filter.startsWith("tag:")
        ? allProjects.filter((project) => {
            const tag = filter.replace(/^tag:/, "");
            return projectTags(project).join(" ").toLowerCase().includes(tag);
          })
        : allProjects.filter((project) => project.category === filter))
      .filter((project) => matchesSearch(project, query));

    if (!filtered.length) {
      grid.innerHTML = '<div class="empty-state">Is category me abhi project add nahi hua hai.</div>';
      if (meta) meta.textContent = "0 projects";
      return;
    }

    grid.innerHTML = filtered.map(projectCardTemplate).join("");
    animateProjectCards();
    if (meta) meta.textContent = `${filtered.length} project${filtered.length > 1 ? "s" : ""} showing`;
  }

  function animateProjectCards() {
    const cards = Array.from(grid.querySelectorAll(".project-card"));
    cards.forEach((card, index) => {
      card.classList.remove("is-visible");
      card.style.setProperty("--slide-order", index);
      // Force a reflow so the keyframe restarts after search/filter rerenders.
      void card.offsetWidth;
      const delay = Math.min(index * 70, 420);
      setTimeout(() => {
        card.classList.add("is-visible");
      }, delay);
    });
  }

  bindFilterTabs();

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      searchTerm = String(searchInput.value || "").trim();
      renderProjects(activeFilter, searchTerm);
    });
  }

  async function loadData() {
    renderFilterTabs();
    renderProjects(activeFilter, searchTerm);
    const dbProjects = await fetchProjectsFromApi();
    if (dbProjects.length) {
      allProjects = dbProjects;
      activeFilter = tabs.find((btn) => btn.classList.contains("active"))?.getAttribute("data-filter") || "all";
      renderFilterTabs();
      renderProjects(activeFilter, searchTerm);
    }
  }

  function initAnalyticsTracking() {
    const startedAt = Date.now();
    let sent = false;

    function apiUrl(pathValue = "/api/visit") {
      const base = apiBaseCandidates[0] || "http://localhost:5001";
      return `${base}${pathValue}`;
    }

    fetch(apiUrl("/api/visit"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ page: window.location.pathname })
    }).catch(() => {});

    function flush() {
      if (sent) return;
      sent = true;
      const payload = JSON.stringify({
        time: Math.max(0, Date.now() - startedAt),
        page: window.location.pathname
      });
      const target = apiUrl("/api/visit-time");

      try {
        const blob = new Blob([payload], { type: "application/json" });
        if (navigator.sendBeacon && navigator.sendBeacon(target, blob)) return;
      } catch (_error) {
        // fallback fetch
      }

      fetch(target, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true
      }).catch(() => {});
    }

    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  }

  initSeoSettings();
  initAnalyticsTracking();
  loadData();
})();
