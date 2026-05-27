/* ============================================================
   BLOG DETAIL PAGE SCRIPT SECTION
   - Read More button se aane wale blog ka full detail yahan load hota hai.
   ============================================================ */
(() => {
  "use strict";

  /* ================= API + QUERY SECTION ================= */
  const params = new URLSearchParams(window.location.search);
  const blogId = Number(params.get("id") || 0);
  const blogSlugFromQuery = String(params.get("slug") || "").trim();
  const blogSlugFromPath = (() => {
    const match = window.location.pathname.match(/\/blog\/([^/?#]+)/i);
    return match ? decodeURIComponent(match[1] || "").trim() : "";
  })();
  const blogSlug = blogSlugFromPath || blogSlugFromQuery;
  const apiBaseCandidates = Array.from(new Set([
    typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
    window.location.origin || "",
    "http://localhost:5001",
    "http://127.0.0.1:5001"
  ].filter(Boolean)));

  /* ================= DOM SECTION ================= */
  const titleEl = document.getElementById("blogTitle");
  const summaryEl = document.getElementById("blogSummary");
  const imageEl = document.getElementById("blogHeroImage");
  const contentEl = document.getElementById("blogContent");
  const actionsEl = document.getElementById("blogActions");

  /* ================= HELPERS SECTION ================= */
  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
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

  function normalizeBlog(row = {}) {
    return {
      id: Number(row.id || 0),
      slug: row.slug || "",
      title: row.title || "Untitled Blog",
      summary: row.summary || "",
      content: row.content || "",
      imageUrl: row.imageUrl || row.image_url || "",
      readMoreUrl: row.readMoreUrl || row.read_more_url || "",
      githubUrl: row.githubUrl || row.github_url || "",
      linkedinUrl: row.linkedinUrl || row.linkedin_url || "",
      videoUrl: row.videoUrl || row.video_url || "",
      extraUrl: row.extraUrl || row.extra_url || "",
      extraLabel: row.extraLabel || row.extra_label || ""
    };
  }

  function createLink(url, label, ghost = false) {
    if (!url || !label) return "";
    const isExternal = /^https?:\/\//i.test(url);
    const target = isExternal ? ' target="_blank" rel="noopener"' : "";
    const className = ghost ? "blog-action-btn ghost" : "blog-action-btn";
    return `<a class="${className}" href="${escapeHtml(url)}"${target}>${escapeHtml(label)}</a>`;
  }

  /* ================= API FETCH SECTION ================= */
  async function fetchBlogById(id) {
    for (const base of apiBaseCandidates) {
      try {
        const response = await fetch(`${base}/api/blogs/${id}`);
        if (!response.ok) continue;

        const data = await response.json();
        if (data?.success && data?.blog) {
          return normalizeBlog(data.blog);
        }
      } catch (_error) {
        // next API candidate
      }
    }
    return null;
  }

  async function fetchBlogBySlug(slug) {
    const safeSlug = String(slug || "").trim();
    if (!safeSlug) return null;

    for (const base of apiBaseCandidates) {
      try {
        const response = await fetch(`${base}/api/blogs/slug/${encodeURIComponent(safeSlug)}`);
        if (!response.ok) continue;

        const data = await response.json();
        if (data?.success && data?.blog) {
          return normalizeBlog(data.blog);
        }
      } catch (_error) {
        // next API candidate
      }
    }
    return null;
  }

  /* ================= RENDER SECTION ================= */
  function renderBlog(blog) {
    const safeBlog = normalizeBlog(blog);

    document.title = `${safeBlog.title} | Blog Detail`;
    titleEl.textContent = safeBlog.title;
    summaryEl.textContent = safeBlog.summary || "No summary added yet.";
    imageEl.src = resolveImagePath(safeBlog.imageUrl);
    imageEl.alt = safeBlog.title;
    imageEl.onerror = () => {
      imageEl.onerror = null;
      imageEl.src = "../image/Portfolio UI.png";
    };

    const fullContent = String(safeBlog.content || "");
    contentEl.textContent = fullContent || safeBlog.summary || "Blog detail not available yet.";

    const actions = [
      createLink(safeBlog.readMoreUrl, "Source Link", true),
      createLink(safeBlog.videoUrl, "Video", true),
      createLink(safeBlog.githubUrl, "GitHub", true),
      createLink(safeBlog.extraUrl, safeBlog.extraLabel || "More", true)
    ].filter(Boolean);

    actionsEl.innerHTML = actions.join("");
  }

  function renderNotFound() {
    renderBlog({
      title: "Blog not found",
      summary: "This blog detail is not available.",
      content: "Please go back and try another blog post.",
      image_url: "../image/Portfolio UI.png"
    });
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

  /* ================= BOOTSTRAP SECTION ================= */
  async function init() {
    if (blogSlug) {
      const blog = await fetchBlogBySlug(blogSlug);
      if (blog) {
        renderBlog(blog);
        return;
      }
    }

    if (blogId > 0) {
      const blog = await fetchBlogById(blogId);
      if (blog) {
        renderBlog(blog);
        return;
      }
    }

    const fallbackBlog = {
      title: params.get("title") || "",
      summary: params.get("summary") || "",
      content: params.get("content") || "",
      image_url: params.get("image") || "",
      read_more_url: params.get("source") || "",
      github_url: params.get("github") || "",
      linkedin_url: params.get("linkedin") || "",
      video_url: params.get("video") || "",
      extra_label: params.get("extraLabel") || "",
      extra_url: params.get("extraUrl") || ""
    };

    if (fallbackBlog.title || fallbackBlog.summary || fallbackBlog.content || fallbackBlog.image_url) {
      renderBlog(fallbackBlog);
      return;
    }

    renderNotFound();
  }

  initAnalyticsTracking();
  init();
})();
