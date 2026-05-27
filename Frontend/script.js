function homeCarouselVisibleCount(total) {
  const isMobile = window.matchMedia("(max-width: 767px)").matches;
  return Math.min(isMobile ? 1 : 3, total);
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

function getBackendApiBase(apiBaseCandidates = []) {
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

async function initSeoSettings(pageKey = "home") {
  const apiBase = getBackendApiBase([
    typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
    window.location.origin || "",
    "http://localhost:5001",
    "http://127.0.0.1:5001"
  ]);
  try {
    const response = await fetch(`${apiBase}/api/seo/${encodeURIComponent(pageKey)}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    applySeoSettings(data.settings || {});
  } catch (_error) {
    // Static meta remains as fallback.
  }
}

/* ==========================================================================
   HOME PROJECTS FEATURE SECTION (DB POWERED)
   - Admin panel me add kiye project yahan auto-render honge.
   - Home page par category wise featured project show hoga.
   - More Project page ke liye links + extra/video/github buttons support.
   ========================================================================== */
function initProjectFilter() {
  const featuredGrid = document.querySelector("#featuredProjectsGrid");
  const filterBtns = Array.from(document.querySelectorAll("#projects .filter-tabs .filter-btn[data-filter]"));
  const projectsSearchInput = document.querySelector("#projectsSearchInput");
  const fallbackProjects = Array.isArray(window.PROJECTS_DATA) ? window.PROJECTS_DATA : [];
  const apiBaseCandidates = Array.from(new Set([
    typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
    window.location.origin || "",
    "http://localhost:5001",
    "http://127.0.0.1:5001"
  ].filter(Boolean)));

  if (!featuredGrid || !filterBtns.length) return;

  const categoryOrder = ["ai", "web", "viz"];
  let featuredProjects = [];
  let activeFilter = "all";
  let projectSearchTerm = "";
  let projectSlideIndex = 0;
  let projectSlideTimer = null;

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
      categoryLabel: project.categoryLabel || project.category_label || "",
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
      extraLabel: project.extraLabel || project.extra_label || "",
      extraUrl: project.extraUrl || project.extra_url || "",
      isPublished: Number(project.isPublished ?? project.is_published ?? 1),
      isFeatured: Number(project.isFeatured ?? project.is_featured ?? 0),
      displayOrder: Number(project.displayOrder ?? project.display_order ?? 0)
    };
  }

  function resolveImagePath(rawPath = "") {
    const imagePath = normalizeExternalImageUrl(rawPath);
    if (!imagePath) return "image/Portfolio UI.png";
    if (/^https?:\/\//i.test(imagePath)) return imagePath;
    if (imagePath.startsWith("/api/uploads/image/") || imagePath.startsWith("api/uploads/image/")) {
      const apiBase = getBackendApiBase(apiBaseCandidates);
      const normalizedPath = imagePath.startsWith("/") ? imagePath : `/${imagePath}`;
      const separator = normalizedPath.includes("?") ? "&" : "?";
      const freshPath = `${normalizedPath}${separator}cb=${Date.now()}`;
      return `${apiBase}${freshPath}`;
    }
    if (imagePath.startsWith("../")) return imagePath.replace(/^\.\.\//, "");
    if (imagePath.startsWith("./")) return imagePath.replace(/^\.\//, "");
    return imagePath;
  }

  function resolveDemoPath(rawPath = "") {
    if (!rawPath) return "#";
    if (rawPath.includes("/") || rawPath.startsWith("http://") || rawPath.startsWith("https://")) return rawPath;
    return `moreproject/${rawPath}`;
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
    return `moreproject/project-detail.html?${params.toString()}`;
  }

  function actionButtons(project) {
    const buttons = [];
    buttons.push(`<a href="${escapeHtml(buildProjectDetailUrl(project))}" class="btn project-link">View Project</a>`);

    if (isValidActionUrl(project.demoUrl)) {
      buttons.push(`<a href="${escapeHtml(resolveDemoPath(project.demoUrl))}" class="btn project-link">Live Demo</a>`);
    }
    if (isValidActionUrl(project.githubUrl)) {
      buttons.push(`<a href="${escapeHtml(project.githubUrl)}" target="_blank" rel="noopener" class="btn">GitHub</a>`);
    }
    if (isValidActionUrl(project.linkedinUrl)) {
      buttons.push(`<a href="${escapeHtml(project.linkedinUrl)}" target="_blank" rel="noopener" class="btn">LinkedIn</a>`);
    }
    if (isValidActionUrl(project.videoUrl)) {
      buttons.push(`<a href="${escapeHtml(project.videoUrl)}" target="_blank" rel="noopener" class="btn">Video</a>`);
    }
    if (isValidActionUrl(project.extraUrl) && project.extraLabel) {
      buttons.push(`<a href="${escapeHtml(project.extraUrl)}" target="_blank" rel="noopener" class="btn">${escapeHtml(project.extraLabel)}</a>`);
    }

    return buttons.join("");
  }

  function createProjectCard(project) {
    return `
      <div class="project-card ${project.category}">
        <img src="${escapeHtml(resolveImagePath(project.image))}" alt="${escapeHtml(project.title)}" class="project-screenshot" loading="lazy" />
        <div class="project-info">
          <h3>${escapeHtml(project.title)}</h3>
          <p><strong>Tech:</strong> ${escapeHtml(project.tech || "N/A")}</p>
          <p>${escapeHtml(project.description || "No description available.")}</p>
          <div class="project-links">
            ${actionButtons(project)}
          </div>
        </div>
      </div>
    `;
  }

  function pickFeatured(projects) {
    return categoryOrder
      .map((category) => {
        const inCategory = projects.filter((item) => item.category === category);
        const featuredInCategory = inCategory.find((item) => Number(item.isFeatured) === 1);
        return featuredInCategory || inCategory[0] || null;
      })
      .filter(Boolean);
  }

  function sortProjectsForHome(projects = []) {
    return projects.slice().sort((a, b) => {
      const orderDiff = Number(a.displayOrder || 0) - Number(b.displayOrder || 0);
      if (orderDiff !== 0) return orderDiff;
      return Number(b.id || 0) - Number(a.id || 0);
    });
  }

  function projectsForHome(projects = []) {
    const published = projects.filter((project) => Number(project.isPublished) === 1);
    const source = published.length ? published : projects;
    const featured = source.filter((project) => Number(project.isFeatured) === 1);
    return sortProjectsForHome(featured.length ? featured : source).slice(0, 4);
  }

  function matchesProjectSearch(project, query = "") {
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

  function renderFeatured(filter = "all", searchTerm = "") {
    const projectsToRender = (filter === "all"
      ? featuredProjects
      : featuredProjects.filter((project) => project.category === filter))
      .filter((project) => matchesProjectSearch(project, searchTerm));

    if (projectSlideTimer) {
      clearInterval(projectSlideTimer);
      projectSlideTimer = null;
    }

    if (!projectsToRender.length) {
      featuredGrid.innerHTML = '<p style="color:#ccc;text-align:center;">No project found for this search.</p>';
      return;
    }

      const renderWindow = () => {
      const visibleCount = Math.min(3, projectsToRender.length);
      const mobileVisibleCount = homeCarouselVisibleCount(projectsToRender.length);
      const visibleProjects = Array.from({ length: visibleCount }, (_, offset) => {
        return projectsToRender[(projectSlideIndex + offset) % projectsToRender.length];
      }).slice(0, mobileVisibleCount);
        featuredGrid.innerHTML = visibleProjects.map(createProjectCard).join("");
        Array.from(featuredGrid.querySelectorAll(".project-card")).forEach((card, i) => {
          card.style.setProperty("--slide-order", i);
        });
      };

    projectSlideIndex = projectSlideIndex % projectsToRender.length;
    renderWindow();

    if (projectsToRender.length > 1) {
      projectSlideTimer = setInterval(() => {
        projectSlideIndex = (projectSlideIndex + 1) % projectsToRender.length;
        renderWindow();
      }, 4200);
    }
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.getAttribute("data-filter") || "all";
      projectSlideIndex = 0;
      filterBtns.forEach((tab) => tab.classList.remove("active"));
      btn.classList.add("active");
      renderFeatured(activeFilter, projectSearchTerm);
    });
  });

  if (projectsSearchInput) {
    projectsSearchInput.addEventListener("input", () => {
      projectSearchTerm = String(projectsSearchInput.value || "").trim();
      projectSlideIndex = 0;
      renderFeatured(activeFilter, projectSearchTerm);
    });
  }

  window.addEventListener("resize", () => {
    renderFeatured(activeFilter, projectSearchTerm);
  });

  async function fetchProjectsFromApi() {
    for (const base of apiBaseCandidates) {
      try {
        const response = await fetch(`${base}/api/projects?published=1&featured=1&limit=4`);
        if (!response.ok) continue;
        const data = await response.json();
        if (Array.isArray(data)) return data.map(normalizeProject);
      } catch (_error) {
        // Try next base
      }
    }
    return [];
  }

  async function loadProjects() {
    const fallbackNormalized = fallbackProjects.map(normalizeProject);
    featuredProjects = projectsForHome(fallbackNormalized);
    renderFeatured(activeFilter, projectSearchTerm);

    const dbProjects = await fetchProjectsFromApi();
    if (dbProjects.length) {
      featuredProjects = projectsForHome(dbProjects);
      const activeBtn = filterBtns.find((btn) => btn.classList.contains("active"));
      activeFilter = activeBtn?.getAttribute("data-filter") || "all";
      renderFeatured(activeFilter, projectSearchTerm);
    }
  }

  loadProjects();
}



(() => {
  "use strict";

  /* -----------------------------
     Helpers
     ----------------------------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  /* -----------------------------
     Mobile Navbar Toggle
     - toggles mobile nav open/close
     - closes nav when any nav link is clicked
     ----------------------------- */
  function initMobileNavbar() {
    const hamburger = $(".hamburger");
    const navLinks = $(".nav-links");

    if (!hamburger || !navLinks) return;

    hamburger.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("active");
      hamburger.classList.toggle("open", isOpen); // for hamburger animation
      hamburger.setAttribute("aria-expanded", String(isOpen));
      document.body.classList.toggle("nav-open", isOpen);
    });

    // Close menu when any nav link is clicked (mobile)
    $$(".nav-links a").forEach(link =>
      link.addEventListener("click", () => {
        navLinks.classList.remove("active");
        hamburger.classList.remove("open");
        hamburger.setAttribute("aria-expanded", "false");
        document.body.classList.remove("nav-open");
      })
    );
  }

  /* -----------------------------
     Active Navbar Link
     - Underlines the nav item for the section currently in view
     ----------------------------- */
  function initActiveNavbar() {
    const navItems = $$(".nav-links a[href^='#']:not(.btn)");
    const sectionIds = navItems
      .map((link) => String(link.getAttribute("href") || "").replace("#", ""))
      .filter(Boolean);
    const sections = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (!navItems.length || !sections.length) return;

    function setActiveNav(id) {
      navItems.forEach((link) => {
        const linkId = String(link.getAttribute("href") || "").replace("#", "");
        link.classList.toggle("active", linkId === id);
      });
    }

    navItems.forEach((link) => {
      link.addEventListener("click", () => {
        const id = String(link.getAttribute("href") || "").replace("#", "");
        if (id) setActiveNav(id);
      });
    });

    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

      if (visible?.target?.id) {
        setActiveNav(visible.target.id);
      }
    }, {
      root: null,
      rootMargin: "-34% 0px -54% 0px",
      threshold: [0.08, 0.18, 0.32, 0.5]
    });

    sections.forEach((section) => observer.observe(section));
    setActiveNav((window.location.hash || "#home").replace("#", "") || "home");
  }

  /* -----------------------------
     Hire Me Modal
     - Opens premium WhatsApp + Email quick action panel
     ----------------------------- */
  function initHireModal() {
    const hireBtn = $("#hireMeBtn");
    const modal = $("#hireModal");
    if (!hireBtn || !modal) return;

    const closeEls = $$("[data-hire-close]", modal);

    function openModal(event) {
      event.preventDefault();
      modal.classList.add("active");
      modal.setAttribute("aria-hidden", "false");
      document.body.classList.add("hire-modal-open");
    }

    function closeModal() {
      modal.classList.remove("active");
      modal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("hire-modal-open");
    }

    hireBtn.addEventListener("click", openModal);
    closeEls.forEach((el) => el.addEventListener("click", closeModal));

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && modal.classList.contains("active")) {
        closeModal();
      }
    });
  }

  /* -----------------------------
     Admin Return URL
     - Saves the exact portfolio page/section before opening admin
     ----------------------------- */
  function initAdminReturnUrl() {
    const adminLink = $("#adminAccessLink");
    if (!adminLink) return;

    adminLink.addEventListener("click", (event) => {
      event.preventDefault();
      sessionStorage.setItem("admin_return_url", window.location.href);
      localStorage.setItem("admin_return_url", window.location.href);
      const adminTab = window.open(adminLink.href, "_blank");
      if (adminTab) {
        adminTab.focus();
        return;
      }
      window.location.href = adminLink.href;
    });
  }

  /* -----------------------------
     Typing Effect
     - Rotates through an array of roles and types/deletes text
     - Requires an element with id="typing-text"
     ----------------------------- */
  function initTypingEffect() {
    const el = $("#typing-text");
    if (!el) return;

    const roles = ["Engineer...", "Freelancer...", "Youtuber..."];
    let roleIndex = 0;
    let charIndex = 0;
    let isDeleting = false;
    let timer = null;

    function step() {
      const current = roles[roleIndex];
      // update text
      el.textContent = isDeleting
        ? current.substring(0, Math.max(0, charIndex--))
        : current.substring(0, Math.min(current.length, charIndex++));

      // state transitions
      if (!isDeleting && charIndex === current.length) {
        isDeleting = true;
        timer = setTimeout(step, 1000); // pause before deleting
      } else if (isDeleting && charIndex < 0) {
        isDeleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
        charIndex = 0;
        timer = setTimeout(step, 300);
      } else {
        timer = setTimeout(step, isDeleting ? 70 : 120);
      }
    }

    step();
  }

  /* -----------------------------
     Particles (background)
     - Uses particles.js (third party)
     - Element: <div id="particles-js"></div>
     - Include particles.js script in HTML before this script
     ----------------------------- */
  function initParticles() {
    if (!window.particlesJS || !$("#particles-js")) return;

    particlesJS("particles-js", {
      particles: {
        number: { value: 80, density: { enable: true, value_area: 800 } },
        color: { value: "#00ffcc" },
        shape: { type: "circle" },
        opacity: { value: 0.5, random: true },
        size: { value: 3, random: true },
        line_linked: {
          enable: true,
          distance: 150,
          color: "#00ffcc",
          opacity: 0.4,
          width: 1
        },
        move: { enable: true, speed: 3 }
      },
      interactivity: {
        detect_on: "canvas",
        events: {
          onhover: { enable: true, mode: "repulse" },
          onclick: { enable: true, mode: "push" }
        },
        modes: {
          repulse: { distance: 100 },
          push: { particles_nb: 4 }
        }
      },
      retina_detect: true
    });
  }

  /* -----------------------------
     About Section Data Loader
     - Loads about text + experience cards from backend
     - Uses fallback when backend is not reachable
     ----------------------------- */
  async function initAboutSection() {
    const taglineEl = $("#aboutTagline");
    const headlineEl = $("#aboutHeadline");
    const para1El = $("#aboutParagraph1");
    const para2El = $("#aboutParagraph2");
    const para3El = $("#aboutParagraph3");
    const summaryEl = $("#aboutExperienceSummary");
    const expListEl = $("#aboutExperienceList");

    if (!taglineEl || !headlineEl || !para1El || !summaryEl || !expListEl) return;

    const apiBaseCandidates = Array.from(new Set([
      typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
    window.location.origin || "",
    "http://localhost:5001",
      "http://127.0.0.1:5001"
    ].filter(Boolean)));

    const fallbackAbout = {
      tagline: "Data Scientist | AI Enthusiast | Problem Solver",
      headline: "Building data-driven products with real business impact",
      paragraph_1: "Hi, I’m Chandan. I turn raw data into useful insights and practical solutions.",
      paragraph_2: "From analytics dashboards to AI workflows, I focus on clarity, performance, and measurable outcomes.",
      paragraph_3: "I enjoy solving real problems through technology and creating products people can actually use.",
      experience_summary: "1+ Years of Hands-on Experience"
    };

    const fallbackExperiences = [
      {
        year_label: "2025 - Present",
        company_name: "GT24 TECH / Freelance",
        job_role: "Data Analyst",
        position_title: "Founder & Builder",
        description: "Building analytics, AI, and admin-driven web products."
      },
      {
        year_label: "2024 - 2025",
        company_name: "Self Projects Lab",
        job_role: "Web Developer",
        position_title: "Frontend + Backend Developer",
        description: "Created modern UI with SQL-backed dynamic content."
      }
    ];

    function escapeHtml(value) {
      return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function normalizeAbout(value = {}) {
      return {
        tagline: value.tagline || fallbackAbout.tagline,
        headline: value.headline || fallbackAbout.headline,
        paragraph_1: value.paragraph_1 || fallbackAbout.paragraph_1,
        paragraph_2: value.paragraph_2 || fallbackAbout.paragraph_2,
        paragraph_3: value.paragraph_3 || fallbackAbout.paragraph_3,
        experience_summary: value.experience_summary || fallbackAbout.experience_summary
      };
    }

    function normalizeExperience(value = {}) {
      return {
        year_label: value.year_label || "",
        company_name: value.company_name || "",
        job_role: value.job_role || "",
        position_title: value.position_title || "",
        description: value.description || ""
      };
    }

    function renderAbout(aboutData, experiencesData) {
      taglineEl.textContent = aboutData.tagline;
      headlineEl.textContent = aboutData.headline;
      para1El.textContent = aboutData.paragraph_1;
      if (para2El) para2El.textContent = aboutData.paragraph_2 || "";
      if (para3El) para3El.textContent = aboutData.paragraph_3 || "";
      summaryEl.textContent = aboutData.experience_summary;

      const safeExperiences = Array.isArray(experiencesData) && experiencesData.length
        ? experiencesData
        : fallbackExperiences;

      expListEl.innerHTML = safeExperiences.map((item) => `
        <article class="about-v3-exp-card">
          <p class="about-v3-exp-year">${escapeHtml(item.year_label)}</p>
          <h5 class="about-v3-exp-role">${escapeHtml(item.position_title || item.job_role)}</h5>
          <p class="about-v3-exp-company">${escapeHtml(item.company_name)}</p>
          <p class="about-v3-exp-meta">${escapeHtml(item.job_role)}</p>
          ${item.description ? `<p class="about-v3-exp-desc">${escapeHtml(item.description)}</p>` : ""}
        </article>
      `).join("");
    }

    renderAbout(normalizeAbout(fallbackAbout), fallbackExperiences.map(normalizeExperience));

    for (const base of apiBaseCandidates) {
      try {
        const response = await fetch(`${base}/api/about`);
        if (!response.ok) continue;
        const data = await response.json();

        const aboutData = normalizeAbout(data?.about || {});
        const experiences = Array.isArray(data?.experiences)
          ? data.experiences.map(normalizeExperience)
          : [];

        renderAbout(aboutData, experiences);
        break;
      } catch (_error) {
        // Try next base
      }
    }
  }

  /* -----------------------------
     About Section Entrance Animation
     - Triggers on scroll when section becomes visible
     ----------------------------- */
  function initAboutAnimation() {
    const aboutSection = $(".about-v3");
    const aboutMedia = $(".about-v3-media");
    const aboutContent = $(".about-v3-content");
    if (!aboutSection || !aboutMedia || !aboutContent) return;

    aboutMedia.style.opacity = "0";
    aboutMedia.style.transform = "translateX(-48px)";
    aboutMedia.style.transition = "all 0.7s ease-out";

    aboutContent.style.opacity = "0";
    aboutContent.style.transform = "translateX(48px)";
    aboutContent.style.transition = "all 0.7s ease-out 0.2s";

    function animateIfVisible() {
      const top = aboutSection.getBoundingClientRect().top;
      if (top < window.innerHeight - 100) {
        aboutMedia.style.opacity = "1";
        aboutMedia.style.transform = "translateX(0)";
        aboutContent.style.opacity = "1";
        aboutContent.style.transform = "translateX(0)";
        window.removeEventListener("scroll", animateIfVisible);
      }
    }

    window.addEventListener("scroll", animateIfVisible);
    animateIfVisible();
  }

  /* -----------------------------
     Skills Progress Bars Animation
     - Elements with .progress and data-progress attribute
     ----------------------------- */
  function initProgressBars() {
    const bars = $$(".progress");
    if (!bars.length) return;

    function animate() {
      bars.forEach(bar => {
        const top = bar.getBoundingClientRect().top;
        if (top < window.innerHeight - 50) {
          const target = parseInt(bar.getAttribute("data-progress"), 10) || 0;
          bar.style.width = target + "%";
        }
      });
    }

    window.addEventListener("scroll", animate);
    animate();
  }

  /* -----------------------------
     Timeline Intersection Animation
     - Items with .timeline-item get .visible when in view
     ----------------------------- */
  function initTimelineObserver() {
    const items = $$(".timeline-item");
    if (!items.length) return;

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) entry.target.classList.add("visible");
        });
      },
      { threshold: 0.3 }
    );

    items.forEach(item => observer.observe(item));
  }

  /* --------------------------------------------------------------------------
   Testimonials Slider Function
   Kaam: Backend se reviews lana, slider dikhana aur naye reviews add karna.
   -------------------------------------------------------------------------- */
function initTestimonials() {
    // 1. DOM Elements ko select karna
    const slider = $("#testimonialSlider"); // Jahan cards dikhenge
    const nav = $("#testimonialNav");       // Dots (navigation) ke liye
    const reviewForm = $("#review-form");   // Input form
    const statusEl = $("#review-form-status"); // Success/Error message dikhane ke liye
    const photoInput = $("#review-photo");
    const reviewMetric = $("#reviewMetric");
    const reviewMetricMobile = $("#reviewMetricMobile");
    const verifiedReviewers = $("#verifiedReviewers");
    const isReviewListEnabled = Boolean(slider && nav); // Check ki slider HTML mein hai ya nahi

    if (!reviewForm) return;

    // 2. API Connection Settings
    // Backend localhost par chal raha hai
    const currentOrigin = window.location.origin || "";
    const isFrontendDevOrigin = /:(5500|5501|5173|3000)$/i.test(currentOrigin);
    const apiBaseCandidates = Array.from(new Set([
        typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
        isFrontendDevOrigin ? "http://localhost:5001" : "",
        currentOrigin,
        "http://localhost:5001",
        "http://127.0.0.1:5001"
    ].filter(Boolean)));

    let reviews = []; // Reviews store karne ke liye array
    let index = 0;                         // Current dikhne wale review ka number
    let slideInterval = null;              // Auto-slide timing control karne ke liye
    let dotTargets = [];                   // Map shown dots to real review indices (max 3)

    // 4. Utility Functions
    // XSS attack se bachne ke liye HTML characters ko clean karna
    const escapeHtml = (value) =>
        String(value || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

    const getInitials = (name) => String(name || "Reviewer")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("") || "R";

    const avatarHtml = (review, className = "testimonial-avatar") => {
        const imageUrl = String(review.image_url || review.imageUrl || "").trim();
        if (imageUrl) {
            return `<img class="${className}" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(review.name || "Reviewer")}" loading="lazy">`;
        }
        return `<div class="${className}">${getInitials(review.name)}</div>`;
    };

    const isRealReview = (review = {}) => {
        const name = String(review.name || "").trim();
        const text = String(review.text || "").trim();
        const rating = Number(review.rating);
        const lowQualityText = /^[\\W_]+$/.test(text) || /^[a-z]{1,10}$/i.test(text);
        return name.length >= 2 && text.length >= 20 && rating >= 1 && rating <= 5 && !lowQualityText;
    };

    function setReviewShowcaseVisible(isVisible) {
        const showcase = slider?.closest(".testimonial-art");
        if (showcase) showcase.classList.toggle("is-empty", !isVisible);
        if (reviewMetricMobile) reviewMetricMobile.style.display = isVisible ? "" : "none";
    }

    const resizeReviewPhoto = (file) => new Promise((resolve, reject) => {
        if (!file) return resolve("");
        if (!file.type || !file.type.startsWith("image/")) {
            reject(new Error("Please upload an image file."));
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const size = 240;
                const canvas = document.createElement("canvas");
                const ctx = canvas.getContext("2d");
                const scale = Math.max(size / img.width, size / img.height);
                const width = img.width * scale;
                const height = img.height * scale;
                canvas.width = size;
                canvas.height = size;
                ctx.drawImage(img, (size - width) / 2, (size - height) / 2, width, height);
                resolve(canvas.toDataURL("image/jpeg", 0.78));
            };
            img.onerror = () => reject(new Error("Could not read uploaded image."));
            img.src = String(reader.result || "");
        };
        reader.onerror = () => reject(new Error("Could not read uploaded image."));
        reader.readAsDataURL(file);
    });

    // Rating number (5) ko stars (★★★★★) mein badalna
    const starString = (rating) => {
        const safeRating = Math.min(5, Math.max(1, Number(rating) || 5));
        return "★".repeat(safeRating) + "☆".repeat(5 - safeRating);
    };

    // Form ke niche success ya error message dikhana
    function showStatus(message, type = "") {
        if (!statusEl) return;
        statusEl.className = `review-form-status ${type}`.trim();
        statusEl.textContent = message;
    }

    // 5. Slider Logic
    // Auto-sliding rokna
    function stopAutoSlide() {
        if (slideInterval) { clearInterval(slideInterval); slideInterval = null; }
    }

    // Har 6 second mein agla review dikhana
    function startAutoSlide() {
        stopAutoSlide();
        if (reviews.length <= 1) return;
        slideInterval = setInterval(() => {
            index = (index + 1) % reviews.length;
            showTestimonial(index);
        }, 6000);
    }

    // CSS classes toggle karke card ko screen par "active" dikhana
    function showTestimonial(n) {
        if (!isReviewListEnabled) return;
        const cards = $$(".testimonial-card", slider);
      const dots = $$(".dot", nav);
      const nextIndex = reviews.length > 1 ? (n + 1) % reviews.length : -1;
      cards.forEach((card, i) => {
        card.classList.toggle("active", i === n);
        card.classList.toggle("next", i === nextIndex);
      });

      // Determine which dot should be active for the current review index
      if (!dotTargets.length) {
        dots.forEach((dot, i) => dot.classList.toggle("active", i === n));
        return;
      }

      let activeDotIndex = 0;
      if (reviews.length <= 3) {
        activeDotIndex = n; // one-to-one mapping
      } else {
        if (n === 0) activeDotIndex = 0;
        else if (n === reviews.length - 1) activeDotIndex = dotTargets.length - 1;
        else activeDotIndex = 1; // all middle items map to center dot
      }

      dots.forEach((dot, i) => dot.classList.toggle("active", i === activeDotIndex));
    }

    // 6. UI Rendering (Sabse Important)
    // 'reviews' array ko HTML mein badal kar screen par render karna
    function renderReviews() {
        if (!isReviewListEnabled) return;
        if (!reviews.length) {
            setReviewShowcaseVisible(false);
            slider.innerHTML = `
                <div class="testimonial-card testimonial-empty active">
                    <div class="testimonial-avatar">CK</div>
                    <p>"Client feedback will appear here as new reviews are submitted."</p>
                    <div class="testimonial-author">
                        <div class="stars">★★★★★</div>
                        <h4>Portfolio Reviews<span class="testimonial-role">Ready for first review</span></h4>
                    </div>
                </div>
            `;
            nav.innerHTML = "";
            if (verifiedReviewers) verifiedReviewers.innerHTML = "";
            return;
        }
        setReviewShowcaseVisible(true);

        // Card ka HTML structure banana
        slider.innerHTML = reviews.map((review, i) => `
            <div class="testimonial-card ${i === index ? "active" : ""}">
                ${avatarHtml(review)}
                <p>"${escapeHtml(review.text)}"</p>
                <div class="testimonial-author">
                    <div class="stars">${starString(review.rating)}</div>
                    <h4>${escapeHtml(review.name)}${review.role ? `<span class="testimonial-role">${escapeHtml(review.role)}</span>` : ""}</h4>
                </div>
            </div>
        `).join("");

        const totalRating = reviews.reduce((sum, review) => sum + (Number(review.rating) || 5), 0);
        const averageRating = Math.max(1, Math.min(5, totalRating / reviews.length));
        const averageRating10 = averageRating * 2;
        const metricHtml = `
            <strong>${averageRating10.toFixed(1)}/10</strong>
            <span class="stars">${starString(Math.round(averageRating))}</span>
            <small>Based on ${reviews.length} ratings</small>
          `;
        if (reviewMetric) reviewMetric.innerHTML = metricHtml;
        if (reviewMetricMobile) reviewMetricMobile.innerHTML = metricHtml;

        if (verifiedReviewers) {
          verifiedReviewers.innerHTML = reviews.slice(0, 3).map((review) => `
            <div class="verified-person">
              ${avatarHtml(review, "verified-avatar")}
              <strong>${escapeHtml(review.name)}</strong>
            </div>
          `).join("");
        }

        showTestimonial(index);

        // Build dot targets (limit to max 3 dots)
        if (reviews.length <= 3) {
          dotTargets = reviews.map((_, i) => i);
        } else {
          const mid = Math.floor((reviews.length - 1) / 2);
          dotTargets = [0, mid, reviews.length - 1];
        }

        // Render dots (each dot stores its real target index in data-target)
        nav.innerHTML = dotTargets.map((t, i) => `<span class="dot ${dotTargets[i] === index ? "active" : ""}" data-target="${t}" data-dot-index="${i}"></span>`).join("");

        // Dots par click karne ka event (map to real review index)
        $$(".dot", nav).forEach((dot) => {
          dot.addEventListener("click", () => {
            const target = Number(dot.dataset.target);
            if (!Number.isFinite(target)) return;
            index = target;
            showTestimonial(index);
            startAutoSlide();
          });
        });
        startAutoSlide();
    }

    // 7. API Handling
    // Backend se data mangne ya bhejne ka main function
    async function requestReviewApi(endpointPath, options = undefined) {
        for (const base of apiBaseCandidates) {
            try {
                const url = new URL(endpointPath, base).toString();
                const response = await fetch(url, options);
                if (response.ok || ![404, 405].includes(response.status)) return response;
            } catch (error) { continue; }
        }
        throw new Error("Review API unavailable");
    }

    // Backend se reviews LOAD karna
    async function loadReviews() {
        if (!isReviewListEnabled) return;
        try {
            const res = await requestReviewApi("/api/reviews");
            const data = await res.json();

            // Check: Kya data array hai ya object?
            const fetched = Array.isArray(data) ? data : (data.reviews || []);
            reviews = fetched.filter(isRealReview);

            renderReviews(); // UI update karein
        } catch (error) {
            reviews = [];
            renderReviews();
        }
    }

    // 8. Form Submission (Naya Review add karna)
    reviewForm.addEventListener("submit", async (e) => {
        e.preventDefault(); // Page refresh hone se rokna

        // Form values nikalna
        const name = $("#review-name").value.trim();
        const role = $("#review-role").value.trim();
        const rating = Number($("#review-rating").value);
        const text = $("#review-text").value.trim();

        try {
            showStatus("Submitting...", "");
            const image_url = await resizeReviewPhoto(photoInput?.files?.[0]);
            // Backend ko POST request bhejna
            const res = await requestReviewApi("/api/reviews", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, role, rating, text, image_url })
            });

            if (res.ok) {
                reviewForm.reset();
                showStatus("Success!", "success");
                index = 0; // Slider ko pehle card par set karein
                await loadReviews(); // Naya review dikhane ke liye firse fetch karein
            } else {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || "Review submit failed");
            }
        } catch (error) {
            showStatus("Error submitting.", "error");
        }
    });

    // 9. Initial Load
    // Page load hote hi reviews render karna aur backend se fetch karna
    if (isReviewListEnabled) {
        renderReviews();
        loadReviews();
    }
}

  /* -----------------------------
     Blog Cards Fade-in (IntersectionObserver)
     ----------------------------- */
  function initBlogObserver(blogCards = $$(".blog-card")) {
    if (!blogCards.length) return;

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("fade-in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.2 }
    );

    blogCards.forEach(card => observer.observe(card));
  }

  /* -----------------------------
     Blog Section (DB Powered)
     - Admin panel se add kiye blog cards same UI me render honge
     ----------------------------- */
  async function initBlogsSection() {
    const blogGrid = $("#blogGrid");
    const newBlogsBtn = $("#newBlogsBtn");
    const moreBlogsBtn = $("#moreBlogsBtn");
    const blogSearchInput = $("#blogSearchInput");
    if (!blogGrid) return;

    const apiBaseCandidates = Array.from(new Set([
      typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
    window.location.origin || "",
    "http://localhost:5001",
      "http://127.0.0.1:5001"
    ].filter(Boolean)));

    const fallbackBlogs = [
      {
        id: 3,
        title: "The Future of AI in India",
        summary: "A deep dive into how AI is transforming industries and creating opportunities in India.",
        image_url: "image/Portfolio UI 2.png",
        content: "AI adoption in India is growing rapidly across fintech, health-tech, education, and manufacturing."
      },
      {
        id: 2,
        title: "Top 5 Data Visualization Techniques",
        summary: "Explore creative and effective ways to visualize your data for maximum impact.",
        image_url: "image/Pawer BI.png",
        content: "Clear visual storytelling turns complex analysis into fast business decisions."
      },
      {
        id: 1,
        title: "Getting Started with Machine Learning",
        summary: "A beginner-friendly guide to understanding ML basics and practical applications.",
        image_url: "image/AI UI.png",
        content: "Machine Learning starts with good data, clean features, and practical model evaluation."
      }
    ];

    const escapeHtml = (value) =>
      String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#39;");

    function normalizeBlog(row = {}) {
      return {
        id: Number(row.id || 0),
        slug: row.slug || "",
        createdAt: row.createdAt || row.created_at || "",
        title: row.title || "Untitled Blog",
        summary: row.summary || "",
        content: row.content || "",
        imageUrl: row.imageUrl || row.image_url || "",
        readMoreUrl: row.readMoreUrl || row.read_more_url || "",
        videoUrl: row.videoUrl || row.video_url || "",
        githubUrl: row.githubUrl || row.github_url || "",
        linkedinUrl: row.linkedinUrl || row.linkedin_url || "",
        extraUrl: row.extraUrl || row.extra_url || "",
        extraLabel: row.extraLabel || row.extra_label || ""
      };
    }

    function resolveImagePath(rawPath = "") {
      const imagePath = normalizeExternalImageUrl(rawPath);
      if (!imagePath) return "image/Portfolio UI.png";
      if (/^https?:\/\//i.test(imagePath)) return imagePath;
      if (imagePath.startsWith("/api/uploads/image/") || imagePath.startsWith("api/uploads/image/")) {
        const apiBase = getBackendApiBase(apiBaseCandidates);
        const normalizedPath = imagePath.startsWith("/") ? imagePath : `/${imagePath}`;
        const separator = normalizedPath.includes("?") ? "&" : "?";
        const freshPath = `${normalizedPath}${separator}cb=${Date.now()}`;
        return `${apiBase}${freshPath}`;
      }
      if (imagePath.startsWith("../")) return imagePath.replace(/^\.\.\//, "");
      if (imagePath.startsWith("./")) return imagePath.replace(/^\.\//, "");
      return imagePath;
    }

    function linkButton(url, label, extraClass = "", openInNewTab = true) {
      if (!url || !label) return "";
      const classes = `btn ${extraClass}`.trim();
      const isExternal = /^https?:\/\//i.test(url);
      const targetAttrs = openInNewTab && isExternal ? ' target="_blank" rel="noopener"' : "";
      return `<a href="${escapeHtml(url)}" class="${classes}"${targetAttrs}>${escapeHtml(label)}</a>`;
    }

    function buildReadMoreUrl(blog) {
      const params = new URLSearchParams({
        slug: blog.slug || "",
        id: String(blog.id || ""),
        title: blog.title || "",
        summary: blog.summary || "",
        content: blog.content || blog.summary || "",
        image: blog.imageUrl || "",
        source: blog.readMoreUrl || "",
        github: blog.githubUrl || "",
        linkedin: blog.linkedinUrl || "",
        video: blog.videoUrl || "",
        extraLabel: blog.extraLabel || "",
        extraUrl: blog.extraUrl || ""
      });
      return `morebloge/blog-detail.html?${params.toString()}`;
    }

    function blogCardTemplate(blog) {
      const readMoreUrl = buildReadMoreUrl(blog);
      const actions = [
        linkButton(readMoreUrl, "Read More", "", false),
        linkButton(blog.linkedinUrl, "LinkedIn"),
      ].filter(Boolean).join("");

      return `
        <article class="project-card blog-project-card">
          <img src="${escapeHtml(resolveImagePath(blog.imageUrl))}" alt="${escapeHtml(blog.title)}" class="project-screenshot" loading="lazy" />
          <div class="project-info">
            <h3>${escapeHtml(blog.title)}</h3>
            <p>${escapeHtml(blog.summary || "No summary available yet.")}</p>
            <div class="project-links">${actions || '<a href="#" class="btn">Read More</a>'}</div>
          </div>
        </article>
      `;
    }

    async function fetchBlogsFromApi() {
      for (const base of apiBaseCandidates) {
        try {
          const response = await fetch(`${base}/api/blogs?published=1&latest=1`);
          if (!response.ok) continue;
          const data = await response.json();
          if (Array.isArray(data)) return data.map(normalizeBlog);
        } catch (_error) {
          // try next base
        }
      }
      return [];
    }

    function toTimestamp(value) {
      const t = Date.parse(String(value || ""));
      return Number.isFinite(t) ? t : 0;
    }

    function sortNewest(blogs = []) {
      return blogs.slice().sort((a, b) => {
        const timeDiff = toTimestamp(b.createdAt) - toTimestamp(a.createdAt);
        if (timeDiff !== 0) return timeDiff;
        return Number(b.id || 0) - Number(a.id || 0);
      });
    }

    function latestBlogs(blogs = [], limit = 3) {
      return sortNewest(blogs).slice(0, limit);
    }

    function matchesBlogSearch(blog, query = "") {
      const q = String(query || "").toLowerCase().trim();
      if (!q) return true;
      const bag = [
        blog.title,
        blog.summary,
        blog.content
      ].join(" ").toLowerCase();
      return bag.includes(q);
    }

    let blogSlideIndex = 0;
    let blogSlideTimer = null;

    function renderBlogs(cards = [], query = "") {
      const filteredCards = cards.filter((blog) => matchesBlogSearch(blog, query));

      if (blogSlideTimer) {
        clearInterval(blogSlideTimer);
        blogSlideTimer = null;
      }

      if (!filteredCards.length) {
        blogGrid.innerHTML = '<p style="color:#ccc;text-align:center;">No blog found for this search.</p>';
        return;
      }

      const renderWindow = () => {
        const visibleCount = Math.min(3, filteredCards.length);
        const mobileVisibleCount = homeCarouselVisibleCount(filteredCards.length);
        const visibleBlogs = Array.from({ length: visibleCount }, (_, offset) => {
          return filteredCards[(blogSlideIndex + offset) % filteredCards.length];
        }).slice(0, mobileVisibleCount);
        blogGrid.innerHTML = visibleBlogs.map(blogCardTemplate).join("");
        $$(".project-card", blogGrid).forEach((card, i) => {
          card.style.setProperty("--slide-order", i);
        });
        initBlogObserver($$(".blog-card, .blog-project-card", blogGrid));
      };

      blogSlideIndex = blogSlideIndex % filteredCards.length;
      renderWindow();

      if (filteredCards.length > 1) {
        blogSlideTimer = setInterval(() => {
          blogSlideIndex = (blogSlideIndex + 1) % filteredCards.length;
          renderWindow();
        }, 4500);
      }
    }

    function renderNewBlogs(query = "") {
      renderBlogs(latestBlogs(allBlogs), query);
    }

    function renderAllBlogPreview(query = "") {
      renderBlogs(sortNewest(allBlogs), query);
    }

    let blogSearchTerm = "";

    if (blogSearchInput) {
      blogSearchInput.addEventListener("input", () => {
        blogSearchTerm = String(blogSearchInput.value || "").trim();
        blogSlideIndex = 0;
        const isNewMode = newBlogsBtn?.classList.contains("active");
        if (isNewMode) renderNewBlogs(blogSearchTerm);
        else renderAllBlogPreview(blogSearchTerm);
      });
    }

    function setBlogActionState(activeKey = "new") {
      if (newBlogsBtn) newBlogsBtn.classList.toggle("active", activeKey === "new");
      if (moreBlogsBtn) moreBlogsBtn.classList.toggle("active", activeKey === "more");
    }

    let allBlogs = fallbackBlogs.map(normalizeBlog);

    async function reloadBlogsFromApi() {
      const fetchedBlogs = await fetchBlogsFromApi();
      if (fetchedBlogs.length) {
        allBlogs = fetchedBlogs;
      }
      return allBlogs;
    }

    renderNewBlogs(blogSearchTerm);
    const firstFetch = await reloadBlogsFromApi();
    allBlogs = firstFetch;
    renderNewBlogs(blogSearchTerm);
    setBlogActionState("new");

    if (newBlogsBtn) {
      newBlogsBtn.addEventListener("click", async () => {
        setBlogActionState("new");
        blogSlideIndex = 0;
        const freshBlogs = await reloadBlogsFromApi();
        allBlogs = freshBlogs;
        renderNewBlogs(blogSearchTerm);
      });
    }

    if (moreBlogsBtn) {
      moreBlogsBtn.addEventListener("click", () => {
        setBlogActionState("more");
        blogSlideIndex = 0;
        renderAllBlogPreview(blogSearchTerm);
      });
    }

    window.addEventListener("resize", () => {
      const isNewMode = newBlogsBtn?.classList.contains("active");
      if (isNewMode) renderNewBlogs(blogSearchTerm);
      else renderAllBlogPreview(blogSearchTerm);
    });
  }

  function initFaqSection() {
    const faqList = document.querySelector("#faqList");
    if (!faqList) return;

    const apiBaseCandidates = Array.from(new Set([
      typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
      window.location.origin || "",
      "http://localhost:5001",
      "http://127.0.0.1:5001"
    ].filter(Boolean)));

    function escapeFaqHtml(value) {
      return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    async function fetchFaqs() {
      for (const base of apiBaseCandidates) {
        try {
          const res = await fetch(`${base}/api/faqs?t=${Date.now()}`, { cache: "no-store" });
          if (!res.ok) continue;
          const data = await res.json();
          if (Array.isArray(data)) return data;
        } catch (_error) {
          // Try next API base.
        }
      }
      return [];
    }

    function renderFaqs(items = []) {
      if (!items.length) return;
      faqList.innerHTML = items.map((item, index) => `
        <details class="faq-item" ${index === 0 ? "open" : ""}>
          <summary>${escapeFaqHtml(item.question)}</summary>
          <p>${escapeFaqHtml(item.answer)}</p>
        </details>
      `).join("");
    }

    fetchFaqs().then(renderFaqs);
  }

  /* -----------------------------
     Contact Location + Map (DB powered)
     - Admin panel se location/map change hoga to yahan auto update hoga
     ----------------------------- */
function initContactLocationMap() {
  const locationEl = document.querySelector("#contactLocationText");
  const mapFrameEl = document.querySelector("#contactMapFrame");
  const openMapEl = document.querySelector("#contactMapOpenLink");
  if (!locationEl || !mapFrameEl) return;

  const defaultLocation = "Indore, India";
  const defaultEmbed = "https://www.google.com/maps?q=Indore%2C%20India&output=embed";
  const apiBaseCandidates = Array.from(new Set([
    typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
    window.location.origin || "",
    "http://localhost:5001",
    "http://127.0.0.1:5001"
  ].filter(Boolean)));

  function cleanText(value = "", max = 160) {
    return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
  }

  function safeMapUrl(value = "") {
    const url = String(value || "").trim();
    if (!url) return "";
    const lower = url.toLowerCase();
    if (!lower.startsWith("http://") && !lower.startsWith("https://")) return "";
    if (lower.startsWith("javascript:") || lower.startsWith("data:")) return "";
    return url;
  }

  function embedFromLocation(locationText = "") {
    const query = cleanText(locationText, 220) || defaultLocation;
    return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
  }

  function mapOpenUrl(mapEmbedUrl = "", locationText = "") {
    try {
      const parsed = new URL(mapEmbedUrl);
      const q = parsed.searchParams.get("q");
      if (q) return `https://www.google.com/maps?q=${encodeURIComponent(q)}`;
    } catch (_err) {
      // fallback below
    }
    const query = cleanText(locationText, 220) || defaultLocation;
    return `https://www.google.com/maps?q=${encodeURIComponent(query)}`;
  }

  function applyContactSettings(settings = {}) {
    const locationText = cleanText(settings.location_text || settings.locationText, 160) || defaultLocation;
    const mapEmbedUrl = safeMapUrl(settings.map_embed_url || settings.mapEmbedUrl) || embedFromLocation(locationText);

    locationEl.innerHTML = '<i class="fas fa-map-marker-alt"></i> ';
    locationEl.append(document.createTextNode(locationText));

    mapFrameEl.src = mapEmbedUrl;
    const finalOpenUrl = mapOpenUrl(mapEmbedUrl, locationText);
    if (openMapEl) openMapEl.href = finalOpenUrl;
  }

  async function fetchContactSettings() {
    for (const base of apiBaseCandidates) {
      try {
        const res = await fetch(`${base}/api/contact-settings?t=${Date.now()}`, {
          cache: "no-store"
        });
        if (!res.ok) continue;
        const data = await res.json();
        return data?.settings || {};
      } catch (_error) {
        // try next base
      }
    }
    return {};
  }

  applyContactSettings({
    location_text: defaultLocation,
    map_embed_url: defaultEmbed
  });

  fetchContactSettings().then((settings) => {
    applyContactSettings(settings || {});
  });
}

  /* -----------------------------
     Contact Form Submission (AJAX)
     - Form id: #contact-form
     - Expects JSON response { success: bool, message: string }
     - Uses fetch to POST to your backend endpoint
     ----------------------------- */
 function initContactForm() {
  const contactForm = document.querySelector("#contact-form");
  if (!contactForm) return;

  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.querySelector("#name").value.trim();
    const email = document.querySelector("#email").value.trim();
    const message = document.querySelector("#message").value.trim();

    if (!name || !email || !message) {
      alert("❌ Fill all fields");
      return;
    }

    try {
      const apiBase = "http://localhost:5001";
     const res = await fetch(`${apiBase}/api/contact`, {
  method: "POST",   // ✅ THIS WAS MISSING
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({ name, email, message })
});

      const data = await res.json();

      if (data.success) {
        alert("✅ Message sent successfully!");
        contactForm.reset();
      } else {
        alert("❌ Failed");
      }

    } catch (err) {
      console.error(err);
      alert("❌ Server error");
    }
  });
}

  /* -----------------------------
     showAlert helper (same as your original)
     - Inserts an alert into #contact section (or top of body if not found)
     ----------------------------- */
  function showAlert(message, type = "info") {
    const existing = $(".alert");
    if (existing) existing.remove();

    const alert = document.createElement("div");
    alert.className = `alert alert-${type}`;
    alert.textContent = message;

    // Inline styles (you can move to CSS)
    alert.style.padding = "12px 20px";
    alert.style.borderRadius = "4px";
    alert.style.margin = "10px 0";
    alert.style.fontSize = "14px";
    alert.style.fontWeight = "500";

    if (type === "success") {
      alert.style.backgroundColor = "#d4edda";
      alert.style.color = "#155724";
      alert.style.border = "1px solid #c3e6cb";
    } else if (type === "error") {
      alert.style.backgroundColor = "#f8d7da";
      alert.style.color = "#721c24";
      alert.style.border = "1px solid #f5c6cb";
    } else {
      alert.style.backgroundColor = "#e2e3e5";
      alert.style.color = "#383d41";
      alert.style.border = "1px solid #d6d8db";
    }

    const contactSection = $("#contact") || document.body;
    contactSection.insertBefore(alert, contactSection.firstChild);

    setTimeout(() => {
      alert.style.transition = "opacity 0.5s";
      alert.style.opacity = "0";
      setTimeout(() => alert.remove(), 500);
    }, 5000);
  }

  /* -----------------------------
     Scroll to Top Button (Footer)
     - Element id: #scrollToTopBtn
     ----------------------------- */
  function initScrollToTop() {
    const btn = $("#scrollToTopBtn");
    if (!btn) return;

    window.addEventListener("scroll", () => {
      btn.style.display = window.scrollY > 200 ? "block" : "none";
    });

    btn.addEventListener("click", () =>
      window.scrollTo({ top: 0, behavior: "smooth" })
    );
  }

  /* -----------------------------
     3D Pointer Tilt Utility
     - Adds subtle 3D tilt on mousemove (and optional touch)
     ----------------------------- */
  function init3DTilt(selector = ".profile-wrap", options = {}) {
    const els = $$(selector);
    if (!els.length) return;

    const isTouchDevice = window.matchMedia && window.matchMedia("(hover: none), (pointer: coarse)").matches;
    const config = {
      desktopDepth: Number(options.desktopDepth ?? 18),
      touchDepth: Number(options.touchDepth ?? 10),
      desktopImgZ: Number(options.desktopImgZ ?? 28),
      touchImgZ: Number(options.touchImgZ ?? 12),
      enableTouch: options.enableTouch !== false
    };

    els.forEach(el => {
      const img = el.querySelector(".profile-image, .about-v3-image");
      const elementAllowTouch = String(el.getAttribute("data-tilt-touch") || "").toLowerCase() !== "off";
      const allowTouch = config.enableTouch && elementAllowTouch;
      const depth = isTouchDevice ? config.touchDepth : config.desktopDepth;
      const imgZ = isTouchDevice ? config.touchImgZ : config.desktopImgZ;
      let raf = null;

      function onMove(e) {
        const pointerX = e.touches ? e.touches[0].clientX : e.clientX;
        const pointerY = e.touches ? e.touches[0].clientY : e.clientY;
        const rect = el.getBoundingClientRect();
        const px = (pointerX - rect.left) / rect.width; // 0..1
        const py = (pointerY - rect.top) / rect.height; // 0..1
        const rx = (py - 0.5) * depth * -1;
        const ry = (px - 0.5) * depth;

        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) scale(1.02)`;
          if (img) {
            img.style.transform = `translateZ(${imgZ}px) rotateX(${(rx/3).toFixed(2)}deg) rotateY(${(ry/3).toFixed(2)}deg) scale(1.02)`;
          }
        });
      }

      function onLeave() {
        cancelAnimationFrame(raf);
        el.style.transition = "transform 400ms ease";
        el.style.transform = "";
        if (img) {
          img.style.transition = "transform 400ms ease";
          img.style.transform = "";
        }
        setTimeout(() => {
          el.style.transition = "";
          if (img) img.style.transition = "";
        }, 420);
      }

      if (isTouchDevice) {
        if (!allowTouch) return;
        el.addEventListener("touchstart", onMove, { passive: true });
        el.addEventListener("touchmove", onMove, { passive: true });
        el.addEventListener("touchend", onLeave);
        el.addEventListener("touchcancel", onLeave);
      } else {
        el.addEventListener("mousemove", onMove);
        el.addEventListener("mouseleave", onLeave);
        el.addEventListener("mousedown", () => el.classList.add("is-grabbing"));
        window.addEventListener("mouseup", () => el.classList.remove("is-grabbing"));
      }
    });
  }

  /* -----------------------------
     Resume ATS Score Badge
     - Shows uploaded CV score on the About section
     ----------------------------- */
  async function initResumeAtsBadge() {
    const badge = $("#resumeAtsMini");
    if (!badge) return;

    const apiBaseCandidates = Array.from(new Set([
      typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
    window.location.origin || "",
    "http://localhost:5001",
      "http://127.0.0.1:5001"
    ].filter(Boolean)));

    for (const base of apiBaseCandidates) {
      try {
        const response = await fetch(`${base}/api/resume?t=${Date.now()}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Resume API failed");
        const data = await response.json();
        const score = Number(data?.upload?.ats_score || 0);
        badge.innerText = data?.upload ? `ATS Score: ${score}/100` : "ATS Score: Upload CV";
        badge.classList.toggle("is-empty", !data?.upload);
        return;
      } catch (_error) {
        // Try next local backend URL.
      }
    }

    badge.innerText = "ATS Score: Offline";
    badge.classList.add("is-empty");
  }

  function ensureAiChatbotWidget() {
    if ($("#aiChatbot")) return;

    const widget = document.createElement("div");
    widget.className = "ai-chatbot";
    widget.id = "aiChatbot";
    widget.setAttribute("aria-live", "polite");
    widget.innerHTML = `
      <div class="ai-chatbot-pop" id="aiChatbotPop">
        <button type="button" class="ai-chatbot-pop-close" id="aiChatbotPopClose" aria-label="Hide chatbot greeting">&times;</button>
        <p>Hey! I am Chandan AI Assistant i can help you</p>
      </div>

      <button type="button" class="ai-chatbot-toggle" id="aiChatbotToggle" aria-label="Open AI chatbot">
        <span class="chatbot-robot-icon" aria-hidden="true">
          <span class="chatbot-robot-antenna"></span>
          <span class="chatbot-robot-head">
            <span class="chatbot-robot-face"><span></span><span></span></span>
          </span>
        </span>
      </button>

      <div class="ai-chatbot-panel" id="aiChatbotPanel" aria-hidden="true">
        <div class="ai-chatbot-header">
          <div class="ai-chatbot-brand">
            <span class="ai-chatbot-avatar">
              <span class="chatbot-robot-icon small" aria-hidden="true">
                <span class="chatbot-robot-antenna"></span>
                <span class="chatbot-robot-head">
                  <span class="chatbot-robot-face"><span></span><span></span></span>
                </span>
              </span>
            </span>
            <div>
              <span>Chandan AI Assistant</span>
              <small><i class="fas fa-circle"></i> Services & projects guide</small>
            </div>
          </div>
          <button type="button" id="aiChatbotClose" aria-label="Close AI chatbot">&times;</button>
        </div>

        <div class="ai-chatbot-messages" id="aiChatbotMessages"></div>

        <div class="ai-chatbot-suggestions" id="aiChatbotSuggestions">
          <button type="button" data-chatbot-action="projects">View Projects</button>
          <button type="button" data-chatbot-action="services">Services</button>
          <button type="button" data-chatbot-action="resume">Resume</button>
          <button type="button" data-chatbot-action="hire">Hire Me</button>
          <button type="button" data-chatbot-action="contact">Contact</button>
          <button type="button" data-chatbot-action="blogs">Blogs</button>
        </div>

        <form class="ai-chatbot-form" id="aiChatbotForm">
          <input type="text" id="aiChatbotInput" placeholder="Ask about services or projects..." maxlength="600" autocomplete="off" />
          <button type="submit" aria-label="Send chatbot message"><i class="fas fa-paper-plane"></i></button>
        </form>

        <div class="ai-chatbot-footer">
          <div class="ai-chatbot-footer-title">
            <span><i class="fas fa-bolt"></i> Ask about any service</span>
            <a href="index.html#contact">Contact</a>
          </div>
          <div class="ai-chatbot-service-chips">
            <button type="button" data-chatbot-question="Tell me about Portfolio Website Build service">Website</button>
            <button type="button" data-chatbot-question="Tell me about Power BI dashboard service">Dashboard</button>
            <button type="button" data-chatbot-question="Tell me about AI chatbot service">AI Chatbot</button>
            <button type="button" data-chatbot-question="Tell me about resume service">Resume</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(widget);
  }

  function initAiChatbot() {
    const root = $("#aiChatbot");
    const toggle = $("#aiChatbotToggle");
    const closeBtn = $("#aiChatbotClose");
    const panel = $("#aiChatbotPanel");
    const messages = $("#aiChatbotMessages");
    const form = $("#aiChatbotForm");
    const input = $("#aiChatbotInput");
    const suggestions = $("#aiChatbotSuggestions");
    const greetingPop = $("#aiChatbotPop");
    const greetingPopClose = $("#aiChatbotPopClose");
    const serviceChips = root.querySelector(".ai-chatbot-service-chips");
    if (!root || !toggle || !panel || !messages || !form || !input) return;

    const chatbotApi = String(window.__CHATBOT_API__ || "http://localhost:5055").replace(/\/+$/, "");
    const websiteApi = getBackendApiBase([
      typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
      window.location.origin || "",
      "http://localhost:5001",
      "http://127.0.0.1:5001"
    ]);
    const isMobileChatbot = () => window.matchMedia("(max-width: 768px)").matches;
    let hasGreeted = false;
    let chatbotScrollY = 0;
    let typingEl = null;
    let leadStep = "";
    const leadDraft = {};
    const dataCache = {
      projects: null,
      services: null,
      faqs: null,
      blogs: null,
      reviews: null
    };
    const fallbackServices = [
      {
        title: "Portfolio Website Development",
        category: "Web Development",
        short_description: "Modern responsive portfolio, service, and business websites with clean UI, mobile layout, contact forms, and admin-ready sections."
      },
      {
        title: "AI Chatbot / ML Prototype",
        category: "AI",
        short_description: "AI chatbot flows, ML model prototypes, and practical automation tools for portfolio, service, and business use cases."
      },
      {
        title: "Power BI / Data Dashboard",
        category: "Data Analytics",
        short_description: "Interactive Power BI, Excel, SQL, and analytics dashboards with KPIs, filters, and business-ready reports."
      },
      {
        title: "Resume Writing",
        category: "Career Tools",
        short_description: "ATS-friendly resume/CV structure, professional wording, keyword optimization, and clean presentation."
      }
    ];
    const fallbackFaqs = [
      {
        question: "How does pricing work?",
        answer: "Pricing depends on project scope, pages, integrations, dashboard complexity, and delivery timeline. Share your requirement for a fixed quote."
      },
      {
        question: "What is the usual timeline?",
        answer: "Small portfolio or landing pages usually take 3-7 days. Dashboards, AI tools, and admin-driven websites can take 1-3 weeks."
      }
    ];

    function escapeChatHtml(value) {
      return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function normalizeText(value) {
      return String(value || "").toLowerCase().replace(/\s+/g, " ").trim();
    }

    function truncateText(value, max = 120) {
      const text = String(value || "").replace(/\s+/g, " ").trim();
      return text.length > max ? `${text.slice(0, max - 3).trim()}...` : text;
    }

    function resolveChatImage(rawPath = "") {
      const imagePath = normalizeExternalImageUrl(rawPath || "");
      if (!imagePath) return "image/Portfolio UI.png";
      if (/^https?:\/\//i.test(imagePath)) return imagePath;
      if (imagePath.startsWith("/api/uploads/image/") || imagePath.startsWith("api/uploads/image/")) {
        const normalizedPath = imagePath.startsWith("/") ? imagePath : `/${imagePath}`;
        return `${websiteApi}${normalizedPath}`;
      }
      if (imagePath.startsWith("../")) return imagePath.replace(/^\.\.\//, "");
      if (imagePath.startsWith("./")) return imagePath.replace(/^\.\//, "");
      return imagePath;
    }

    function safeUrl(value = "", fallback = "#") {
      const url = String(value || "").trim();
      if (!url) return fallback;
      if (/^(javascript|data|vbscript):/i.test(url)) return fallback;
      return url;
    }

    function addMessage(type, text, sources = []) {
      const item = document.createElement("div");
      item.className = `ai-chatbot-message ${type}`;
      const safeText = escapeChatHtml(text).replace(/\n/g, "<br>");
      const sourceHtml = sources.length
        ? `<div class="ai-chatbot-sources">${sources.map((source) => {
            const title = escapeChatHtml(source.title || "Source");
            const url = String(source.url || "").trim();
            if (url) return `<a href="${escapeChatHtml(url)}" target="_blank" rel="noopener">${title}</a>`;
            return `<span>${title}</span>`;
          }).join("")}</div>`
        : "";
      item.innerHTML = `${safeText}${sourceHtml}`;
      messages.appendChild(item);
      messages.scrollTop = messages.scrollHeight;
    }

    function addRichNode(node) {
      const wrapper = document.createElement("div");
      wrapper.className = "ai-chatbot-rich";
      wrapper.appendChild(node);
      messages.appendChild(wrapper);
      messages.scrollTop = messages.scrollHeight;
    }

    function setTyping(isTyping) {
      if (isTyping) {
        if (typingEl) return;
        typingEl = document.createElement("div");
        typingEl.className = "ai-chatbot-typing";
        typingEl.innerHTML = "<span></span><span></span><span></span>";
        messages.appendChild(typingEl);
        messages.scrollTop = messages.scrollHeight;
        return;
      }
      if (typingEl) {
        typingEl.remove();
        typingEl = null;
      }
    }

    function botReply(text, delay = 320) {
      setTyping(true);
      window.setTimeout(() => {
        setTyping(false);
        addMessage("bot", text);
      }, delay);
    }

    function trackChatbot(eventType, question = "", serviceInterest = "") {
      fetch(`${websiteApi}/api/chatbot/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_type: eventType,
          question,
          service_interest: serviceInterest,
          page: window.location.pathname + window.location.hash
        })
      }).catch(() => {});
    }

    async function fetchJson(path, fallback = []) {
      try {
        const response = await fetch(`${websiteApi}${path}`, { cache: "no-store" });
        if (!response.ok) throw new Error("API failed");
        const data = await response.json();
        return Array.isArray(data) ? data : fallback;
      } catch (_error) {
        return fallback;
      }
    }

    async function getProjects() {
      if (dataCache.projects) return dataCache.projects;
      const fallback = Array.isArray(window.PROJECTS_DATA) ? window.PROJECTS_DATA : [];
      dataCache.projects = await fetchJson("/api/projects?published=1&limit=12", fallback);
      return dataCache.projects;
    }

    async function getServices() {
      if (dataCache.services) return dataCache.services;
      const services = await fetchJson("/api/services?active=1", []);
      dataCache.services = services.length ? services : fallbackServices;
      return dataCache.services;
    }

    async function getFaqs() {
      if (dataCache.faqs) return dataCache.faqs;
      const faqs = await fetchJson("/api/faqs", []);
      dataCache.faqs = faqs.length ? faqs : fallbackFaqs;
      return dataCache.faqs;
    }

    async function getBlogs() {
      if (dataCache.blogs) return dataCache.blogs;
      dataCache.blogs = await fetchJson("/api/blogs?published=1&latest=1&limit=4", []);
      return dataCache.blogs;
    }

    async function getReviews() {
      if (dataCache.reviews) return dataCache.reviews;
      dataCache.reviews = await fetchJson("/api/reviews", []);
      return dataCache.reviews;
    }

    function greet() {
      if (hasGreeted) return;
      hasGreeted = true;
      botReply("Hi 👋 I’m Chandan AI Assistant. How can I help you today?", 260);
    }

    function lockMobilePage() {
      if (!isMobileChatbot() || document.body.classList.contains("ai-chatbot-mobile-lock")) return;
      chatbotScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      document.body.style.setProperty("--chatbot-scroll-y", `-${chatbotScrollY}px`);
      document.body.classList.add("ai-chatbot-mobile-lock");
    }

    function unlockMobilePage() {
      if (!document.body.classList.contains("ai-chatbot-mobile-lock")) return;
      document.body.classList.remove("ai-chatbot-mobile-lock");
      document.body.style.removeProperty("--chatbot-scroll-y");
      window.scrollTo(0, chatbotScrollY);
    }

    function setOpen(open) {
      root.classList.toggle("open", open);
      panel.setAttribute("aria-hidden", open ? "false" : "true");
      toggle.setAttribute("aria-label", open ? "Close AI chatbot" : "Open AI chatbot");
      if (open) {
        lockMobilePage();
        greet();
        if (!isMobileChatbot()) {
          setTimeout(() => input.focus(), 80);
        }
      } else {
        unlockMobilePage();
      }
    }

    function navigateTo(target) {
      const routes = {
        projects: { selector: "#projects", url: "index.html#projects", label: "projects" },
        contact: { selector: "#contact", url: "index.html#contact", label: "contact" },
        faq: { selector: "#faq", url: "index.html#faq", label: "FAQ" },
        blogs: { selector: "#blog", url: "index.html#blog", label: "blogs" },
        testimonials: { selector: "#testimonials", url: "index.html#testimonials", label: "testimonials" },
        services: { selector: "#servicesOverview", url: "services.html", label: "services" },
        resume: { selector: "#about", url: "resume/resume.html", label: "resume" }
      };
      const route = routes[target];
      if (!route) return false;
      const section = document.querySelector(route.selector);
      if (section) {
        section.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (target === "services" && /services\.html/i.test(window.location.pathname)) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        window.location.href = route.url;
      }
      botReply(`Opening ${route.label} for you.`);
      trackChatbot("navigation", target);
      return true;
    }

    function projectMatches(project, category) {
      const haystack = normalizeText([
        project.category,
        project.category_label,
        project.categoryLabel,
        project.title,
        project.tech,
        project.tags,
        project.description
      ].join(" "));
      if (category === "ai") return /(ai|chatbot|machine learning|ml|python|nlp)/i.test(haystack);
      if (category === "web") return /(web|website|portfolio|wordpress|html|css|javascript|node)/i.test(haystack);
      if (category === "data") return /(data|dashboard|power bi|excel|sql|analytics|dax|viz)/i.test(haystack);
      return true;
    }

    function buildCard({ image, title, description, meta, actions = [] }) {
      const card = document.createElement("article");
      card.className = "ai-chatbot-card";
      const actionHtml = actions.length
        ? `<div class="ai-chatbot-card-actions">${actions.map((action) => (
            `<a href="${escapeChatHtml(safeUrl(action.href))}" ${action.external ? 'target="_blank" rel="noopener"' : ""}>${escapeChatHtml(action.label)}</a>`
          )).join("")}</div>`
        : "";
      card.innerHTML = `
        ${image ? `<img src="${escapeChatHtml(resolveChatImage(image))}" alt="${escapeChatHtml(title)}" loading="lazy" />` : ""}
        <strong>${escapeChatHtml(title || "Suggestion")}</strong>
        ${meta ? `<small>${escapeChatHtml(meta)}</small>` : ""}
        <p>${escapeChatHtml(truncateText(description || "", 150))}</p>
        ${actionHtml}
      `;
      return card;
    }

    async function showProjects(category = "all") {
      const projects = (await getProjects()).filter((project) => projectMatches(project, category)).slice(0, 3);
      if (!projects.length) {
        botReply("I could not find matching projects yet. You can open the full projects page.");
        navigateTo("projects");
        return;
      }
      botReply(category === "all" ? "Here are featured projects:" : `Here are ${category} projects:`);
      window.setTimeout(() => {
        projects.forEach((project) => {
          const idOrSlug = project.slug ? `slug=${encodeURIComponent(project.slug)}` : `id=${encodeURIComponent(project.id || project.title || "")}`;
          addRichNode(buildCard({
            image: project.image_url || project.image,
            title: project.title,
            description: project.description || project.content,
            meta: project.tech ? `Tech: ${project.tech}` : (project.category_label || project.category || ""),
            actions: [
              { label: "View Project", href: `moreproject/project-detail.html?${idOrSlug}` },
              ...(project.github_url || project.githubUrl ? [{ label: "GitHub", href: project.github_url || project.githubUrl, external: true }] : []),
              ...(project.live_demo_url || project.demoUrl ? [{ label: "Live Demo", href: project.live_demo_url || project.demoUrl, external: /^https?:\/\//i.test(project.live_demo_url || project.demoUrl) }] : [])
            ]
          }));
        });
      }, 380);
      trackChatbot("project_recommendation", category);
    }

    function serviceMatches(service, topic) {
      const haystack = normalizeText([service.title, service.category, service.short_description, service.description].join(" "));
      if (topic === "website") return /(website|web|portfolio|wordpress|landing)/i.test(haystack);
      if (topic === "ai") return /(ai|chatbot|ml|machine learning|prototype|automation)/i.test(haystack);
      if (topic === "dashboard") return /(dashboard|power bi|data|analytics|excel|sql)/i.test(haystack);
      if (topic === "resume") return /(resume|cv|ats)/i.test(haystack);
      return true;
    }

    async function showServices(topic = "all") {
      const services = (await getServices()).filter((service) => serviceMatches(service, topic)).slice(0, 3);
      if (!services.length) {
        botReply("Services page has the full list. Opening it for you.");
        navigateTo("services");
        return;
      }
      botReply("These services match your requirement:");
      window.setTimeout(() => {
        services.forEach((service) => {
          addRichNode(buildCard({
            title: service.title,
            description: service.short_description || service.description,
            meta: service.category || service.service_type || "Service",
            actions: [
              { label: "View Services", href: "services.html" },
              { label: "Hire Me", href: "#contact" }
            ]
          }));
        });
      }, 380);
      trackChatbot("service_recommendation", topic, topic);
    }

    function showResume() {
      const card = buildCard({
        title: "Download Chandan Kumar Resume",
        description: "Get the latest resume/CV and connect for hiring, freelance, dashboard, AI, or web development work.",
        meta: "ATS-friendly profile",
        actions: [
          { label: "Download CV", href: "image/Chandan CV-2.pdf", external: true },
          { label: "Resume Page", href: "resume/resume.html" },
          { label: "Hire Chandan", href: "#contact" }
        ]
      });
      addRichNode(card);
      trackChatbot("resume_request", "resume");
    }

    async function showFaq(query) {
      const faqs = await getFaqs();
      const q = normalizeText(query);
      const matched = faqs.find((faq) => {
        const text = normalizeText(`${faq.question} ${faq.answer}`);
        return q.split(" ").some((word) => word.length > 3 && text.includes(word));
      }) || faqs[0];
      if (!matched) {
        botReply("Pricing and timeline depend on scope. For exact quote, share your requirement and Chandan will reply soon.");
        return;
      }
      botReply(`${matched.question}\n${matched.answer}`);
      trackChatbot("faq", query);
    }

    async function showBlogs() {
      const blogs = (await getBlogs()).slice(0, 3);
      if (!blogs.length) {
        botReply("Blog section is available on the homepage. Opening blogs for you.");
        navigateTo("blogs");
        return;
      }
      botReply("Here are latest blog recommendations:");
      window.setTimeout(() => {
        blogs.forEach((blog) => {
          const detailUrl = blog.slug
            ? `morebloge/blog-detail.html?slug=${encodeURIComponent(blog.slug)}`
            : `morebloge/blog-detail.html?id=${encodeURIComponent(blog.id || "")}`;
          addRichNode(buildCard({
            image: blog.image_url || blog.imageUrl,
            title: blog.title,
            description: blog.summary || blog.content,
            meta: "Blog",
            actions: [{ label: "Read More", href: detailUrl }]
          }));
        });
      }, 380);
      trackChatbot("blog_recommendation", "blogs");
    }

    async function showTestimonials() {
      const reviews = (await getReviews()).slice(0, 3);
      if (!reviews.length) {
        botReply("Testimonials are available on the homepage. Opening reviews for you.");
        navigateTo("testimonials");
        return;
      }
      botReply("Here are client reviews:");
      window.setTimeout(() => {
        reviews.forEach((review) => {
          addRichNode(buildCard({
            title: review.name || "Client",
            description: review.text || review.review || "",
            meta: `${"★".repeat(Math.max(1, Math.min(5, Number(review.rating || 5))))}${review.role ? ` • ${review.role}` : ""}`,
            image: review.image_url || ""
          }));
        });
      }, 380);
      trackChatbot("testimonial_request", "reviews");
    }

    function startLeadCollection(service = "") {
      leadStep = "name";
      leadDraft.service = service;
      botReply("Great. Please share your name first.");
      trackChatbot("lead_started", "hire", service);
    }

    async function handleLeadMessage(message) {
      if (leadStep === "name") {
        if (message.length < 2) return botReply("Please enter a valid name.");
        leadDraft.name = message;
        leadStep = "email";
        return botReply("Thanks. Now share your email address.");
      }
      if (leadStep === "email") {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(message)) {
          return botReply("Please enter a valid email address.");
        }
        leadDraft.email = message;
        leadStep = "requirement";
        return botReply("Perfect. Tell me your project requirement in one or two lines.");
      }
      if (leadStep === "requirement") {
        if (message.length < 8) return botReply("Please add a little more detail about the requirement.");
        leadDraft.requirement = message;
        leadStep = "";
        setTyping(true);
        try {
          const response = await fetch(`${websiteApi}/api/chatbot/leads`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: leadDraft.name,
              email: leadDraft.email,
              requirement: leadDraft.requirement,
              interested_service: leadDraft.service || ""
            })
          });
          const data = await response.json();
          if (!response.ok || !data.success) throw new Error(data.error || "Lead save failed");
          setTyping(false);
          addMessage("bot", data.message || "Thank you! Chandan will contact you soon 🚀");
        } catch (_error) {
          setTyping(false);
          addMessage("bot", "Sorry, I could not save the lead right now. Please use the contact form or WhatsApp.");
        }
        Object.keys(leadDraft).forEach((key) => delete leadDraft[key]);
        return true;
      }
      return false;
    }

    async function fallbackAskBot(message) {
      try {
        const response = await fetch(`${chatbotApi}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message })
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || "Chatbot unavailable");
        addMessage("bot", data.answer || "I found the answer.", Array.isArray(data.sources) ? data.sources : []);
      } catch (_error) {
        addMessage("bot", "I can help with projects, services, resume, blogs, FAQ, testimonials, and hiring. Try: “Show AI projects” or “Website banana hai”.");
      }
    }

    async function handleSmartIntent(message) {
      const q = normalizeText(message);
      if (await handleLeadMessage(message)) return;

      trackChatbot("message", message, /(website|web|portfolio|wordpress)/i.test(q) ? "website" : /(ai|chatbot|ml)/i.test(q) ? "ai" : /(dashboard|power bi|data)/i.test(q) ? "dashboard" : "");

      if (/(show|open|go to|view).*(project)|project.*(dikhao|show)|ai project|web project|data analysis project|dashboard project/i.test(q)) {
        if (/(ai|chatbot|ml|machine learning)/i.test(q)) return showProjects("ai");
        if (/(web|website|portfolio|wordpress)/i.test(q)) return showProjects("web");
        if (/(data|dashboard|power bi|analytics|excel|sql)/i.test(q)) return showProjects("data");
        navigateTo("projects");
        return showProjects("all");
      }
      if (/(open|show|view|go to).*(service)|service|website banana|website chahiye|dashboard banana|ai tool|chatbot banana/i.test(q)) {
        if (/(website|web|portfolio|wordpress|banana)/i.test(q)) return showServices("website");
        if (/(ai|chatbot|ml|machine learning|automation)/i.test(q)) return showServices("ai");
        if (/(dashboard|power bi|data|analytics|excel|sql)/i.test(q)) return showServices("dashboard");
        navigateTo("services");
        return showServices("all");
      }
      if (/(resume|cv|download cv|hire chandan)/i.test(q)) {
        showResume();
        if (/hire/i.test(q)) startLeadCollection("Hiring");
        return;
      }
      if (/(hire|contact me|i want|need|project requirement|freelance|work with|quote|budget)/i.test(q)) {
        return startLeadCollection(/(website|web|portfolio)/i.test(q) ? "Website" : /(dashboard|power bi|data)/i.test(q) ? "Dashboard" : /(ai|chatbot|ml)/i.test(q) ? "AI" : "");
      }
      if (/(contact|go to contact)/i.test(q)) return navigateTo("contact");
      if (/(faq|question|cost|price|pricing|kitna|timeline|time|support|revision)/i.test(q)) return showFaq(message);
      if (/(blog|latest blog|ai blog|open blogs)/i.test(q)) return showBlogs();
      if (/(testimonial|review|client review|people say)/i.test(q)) return showTestimonials();
      if (/(home|about|skill|journey)/i.test(q)) {
        const target = q.includes("skill") ? "#skills" : q.includes("journey") ? "#education-experience" : q.includes("about") ? "#about" : "#home";
        const section = document.querySelector(target);
        if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
        return botReply("Taking you there.");
      }
      setTyping(true);
      window.setTimeout(async () => {
        setTyping(false);
        await fallbackAskBot(message);
      }, 420);
    }

    async function askBot(message) {
      addMessage("user", message);
      input.value = "";
      input.disabled = true;

      try {
        await handleSmartIntent(message);
      } catch (_error) {
        addMessage("bot", "Something went wrong. Please try again or use the contact form.");
      } finally {
        input.disabled = false;
        if (!isMobileChatbot()) {
          input.focus();
        }
      }
    }

    toggle.addEventListener("click", () => setOpen(!root.classList.contains("open")));
    if (closeBtn) closeBtn.addEventListener("click", () => setOpen(false));
    if (greetingPopClose) {
      greetingPopClose.addEventListener("click", (event) => {
        event.stopPropagation();
        greetingPop?.classList.add("is-hidden");
      });
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const message = String(input.value || "").trim();
      if (message) askBot(message);
    });

    if (suggestions) {
      suggestions.addEventListener("click", (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        const action = String(button.dataset.chatbotAction || "").trim();
        const message = String(button.textContent || "").trim();
        setOpen(true);
        if (action === "projects") return showProjects("all");
        if (action === "services") return showServices("all");
        if (action === "resume") return showResume();
        if (action === "hire") return startLeadCollection("Hiring");
        if (action === "contact") return navigateTo("contact");
        if (action === "blogs") return showBlogs();
        if (message) askBot(message);
      });
    }

    if (serviceChips) {
      serviceChips.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-chatbot-question]");
        if (!button) return;
        const message = String(button.dataset.chatbotQuestion || "").trim();
        if (message) {
          setOpen(true);
          askBot(message);
        }
      });
    }
  }

  /* -----------------------------
     Initialize everything after DOM content loaded
     ----------------------------- */
  document.addEventListener("DOMContentLoaded", () => {
    initSeoSettings("home");
    initMobileNavbar();
    initActiveNavbar();
    initHireModal();
    ensureAiChatbotWidget();
    initAiChatbot();
    initAdminReturnUrl();
    initTypingEffect();
    initTsParticles();
    initAboutSection();
    initResumeAtsBadge();
    initAboutAnimation();
    initProgressBars();
    initProjectFilter();
    initTimelineObserver();
    initTestimonials();
    initBlogsSection();
    initContactLocationMap();
    initFaqSection();
    initContactForm();
    initScrollToTop();
    init3DTilt(".profile-wrap"); // hero 3D card
    init3DTilt(".about-v3-image-wrap", {
      desktopDepth: 14,
      desktopImgZ: 20,
      enableTouch: false
    });
  });

})(); // end IIFE


// ================= ANALYTICS TRACKING =================
(() => {
  const apiBaseCandidates = Array.from(new Set([
    typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
    window.location.origin || "",
    "http://localhost:5001",
    "http://127.0.0.1:5001"
  ].filter(Boolean)));

  const startedAt = Date.now();
  let tracked = false;

  function getApiUrl(pathValue = "/api/visit") {
    const base = apiBaseCandidates[0] || "http://localhost:5001";
    return `${base}${pathValue}`;
  }

  function postVisit() {
    fetch(getApiUrl("/api/visit"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ page: window.location.pathname })
    }).catch(() => {});
  }

  function flushTimeSpent() {
    if (tracked) return;
    tracked = true;

    const timeSpent = Math.max(0, Date.now() - startedAt);
    const payload = JSON.stringify({
      time: timeSpent,
      page: window.location.pathname
    });
    const targetUrl = getApiUrl("/api/visit-time");

    try {
      const blob = new Blob([payload], { type: "application/json" });
      if (navigator.sendBeacon && navigator.sendBeacon(targetUrl, blob)) {
        return;
      }
    } catch (_error) {
      // Fallback fetch below
    }

    fetch(targetUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true
    }).catch(() => {});
  }

  postVisit();
  window.addEventListener("pagehide", flushTimeSpent);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushTimeSpent();
    }
  });
})();


// ================= VISITOR COUNT (REAL DB TOTAL) =================
(function loadRealVisitorCount() {
  const visitorCountEl = document.getElementById("visitorCount");
  if (!visitorCountEl) return;

  const apiBaseCandidates = Array.from(new Set([window.location.origin || "", "http://localhost:5001", "http://127.0.0.1:5001"].filter(Boolean)));

  function formatNumber(num) {
    return Number(num || 0).toLocaleString("en-IN");
  }

  async function fetchVisitorCount(index = 0) {
    const base = apiBaseCandidates[index];
    if (!base) return;

    try {
      const response = await fetch(`${base}/api/visit-count?t=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Visitor count unavailable");
      const data = await response.json();
      visitorCountEl.innerText = formatNumber(data.totalVisits);
    } catch (_error) {
      fetchVisitorCount(index + 1);
    }
  }

  fetchVisitorCount();
})();

// Background anamation

function initTsParticles() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduceMotion) {
    const particleLayer = document.getElementById("tsparticles");
    if (particleLayer) particleLayer.style.display = "none";
    return;
  }

  tsParticles.load("tsparticles", {
    particles: {
      number: { value: 80 },
      color: { value: "#14f1d9" },
      links: {
        enable: true,
        distance: 150,
        color: "#14f1d9",
        opacity: 0.3,
        width: 1
      },
      move: { enable: true, speed: 1.5 },
      size: { value: 2 },
      opacity: { value: 0.6 }
    },
    interactivity: {
      events: {
        onHover: {
          enable: true,
          mode: "grab"
        }
      },
      modes: {
        grab: {
          distance: 140,
          links: { opacity: 0.8 }
        }
      }
    }
  });
}
