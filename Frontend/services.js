(function () {
  const API_BASES = Array.from(new Set([
    typeof window.__API_BASE__ === "string" ? window.__API_BASE__ : "",
    window.location.origin || "",
    "http://localhost:5001",
    "http://127.0.0.1:5001"
  ].filter(Boolean)));

  const grid = document.getElementById("servicesGrid");
  const serviceTypeSelect = document.getElementById("serviceTypeSelect");
  const requestModal = document.getElementById("serviceRequestModal");
  const requestTitle = document.getElementById("serviceRequestTitle");
  const requestCopy = document.getElementById("serviceRequestCopy");
  const whatsappLink = document.getElementById("serviceWhatsappLink");
  const emailLink = document.getElementById("serviceEmailLink");
  const servicesReviewCount = document.getElementById("servicesReviewCount");
  const servicesReviewStars = document.getElementById("servicesReviewStars");
  const serviceProvidedChips = document.getElementById("serviceProvidedChips");
  const requestPhone = "919065271001";
  const requestEmail = "chandankumar122c@gmail.com";
  let services = [];
  let activeServiceType = "All";
  const serviceTypes = [
    "Web Development",
    "Graphic & Brand Design",
    "Resume Writing",
    "Video Editing",
    "Data Analytics"
  ];

  const premiumServices = [
    {
      title: "Portfolio Website Development",
      service_type: "new",
      category: "Web Development",
      short_description: "Modern, responsive portfolio and business websites with polished sections, clean hierarchy, and mobile-first UI.",
      description: "Landing pages, portfolio pages, service pages, dashboards, and conversion-focused interfaces built under one Web Development service.",
      price_label: "Contact for pricing",
      demo_url: "index.html#projects",
      cta_label: "View Work",
      image_url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80",
      icon: "fas fa-code"
    },
    {
      title: "WordPress Website Development",
      service_type: "new",
      category: "Web Development",
      short_description: "WordPress websites with clean page structure, service sections, brand styling, and easy content updates.",
      description: "Best for business pages, personal brands, service websites, and content-managed portfolios.",
      price_label: "Contact for pricing",
      demo_url: "index.html#contact",
      cta_label: "Request Service",
      image_url: "https://images.unsplash.com/photo-1467232004584-a241de8bcf5d?auto=format&fit=crop&w=900&q=80",
      icon: "fab fa-wordpress"
    },
    {
      title: "Graphic & Brand Design",
      service_type: "new",
      category: "Graphic & Brand Design",
      short_description: "Social posts, thumbnails, posters, banners, visual identity, colors, typography, and consistent brand assets.",
      description: "Design assets for digital campaigns, personal branding, product promos, business presentations, and trustworthy visual identity.",
      price_label: "Project Based",
      demo_url: "index.html#contact",
      cta_label: "Start Design",
      image_url: "https://images.unsplash.com/photo-1558655146-d09347e92766?auto=format&fit=crop&w=900&q=80",
      icon: "fas fa-pen-nib"
    },
    {
      title: "Resume Writing",
      service_type: "new",
      category: "Resume Writing",
      short_description: "ATS-friendly resume structure, professional wording, keyword optimization, and clean presentation.",
      description: "Useful for freshers, job switchers, freelancers, and professionals who need a stronger profile.",
      price_label: "Contact for pricing",
      demo_url: "resume/resume.html",
      cta_label: "View Resume",
      image_url: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80",
      icon: "fas fa-file-alt"
    },
    {
      title: "Video Editing",
      service_type: "new",
      category: "Video Editing",
      short_description: "Clean edits for reels, explainers, promos, project demos, and social media content.",
      description: "Includes trimming, pacing, titles, music sync, captions, and content-ready export.",
      price_label: "Project Based",
      demo_url: "index.html#contact",
      cta_label: "Edit Video",
      image_url: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=900&q=80",
      icon: "fas fa-video"
    },
    {
      title: "Web Development",
      service_type: "new",
      category: "Web Development",
      short_description: "Frontend, backend, admin panels, dynamic portfolios, APIs, and database-connected systems.",
      description: "Built with practical UI, responsive code, admin control, and scalable content workflows.",
      price_label: "Custom Quote",
      demo_url: "moreproject/more-projects.html",
      cta_label: "View Projects",
      image_url: "https://images.unsplash.com/photo-1517180102446-f3ece451e9d?auto=format&fit=crop&w=900&q=80",
      icon: "fas fa-code"
    }
  ];

  const visualPresets = [
    {
      keywords: ["wordpress", "cms"],
      images: [
        "https://images.unsplash.com/photo-1467232004584-a241de8bcf5d?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1481487196290-c152efe083f5?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=900&q=80"
      ],
      icon: "fab fa-wordpress"
    },
    {
      keywords: ["website", "web", "frontend", "backend", "portfolio", "landing", "app", "api", "admin", "ecommerce", "development"],
      images: [
        "https://images.unsplash.com/photo-1517180102446-f3ece451e9d?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1555949963-aa79dcee981c?auto=format&fit=crop&w=900&q=80"
      ],
      icon: "fas fa-code"
    },
    {
      keywords: ["ml", "machine learning", "model", "ai", "artificial intelligence", "prototype", "automation"],
      images: [
        "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1555255707-c07966088b7b?auto=format&fit=crop&w=900&q=80"
      ],
      icon: "fas fa-brain"
    },
    {
      keywords: ["data", "analytics", "dashboard", "power bi", "excel", "sql", "chart", "report"],
      images: [
        "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1543286386-713bdd548da4?auto=format&fit=crop&w=900&q=80"
      ],
      icon: "fas fa-chart-line"
    },
    {
      keywords: ["graphic", "brand", "logo", "poster", "banner", "thumbnail", "social", "creative", "design"],
      images: [
        "https://images.unsplash.com/photo-1558655146-d09347e92766?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1613909207039-6b173b755cc1?auto=format&fit=crop&w=900&q=80"
      ],
      icon: "fas fa-pen-nib"
    },
    {
      keywords: ["resume", "cv", "ats", "job", "profile"],
      images: [
        "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80"
      ],
      icon: "fas fa-file-alt"
    },
    {
      keywords: ["video", "editing", "reel", "shorts", "youtube", "promo", "animation"],
      images: [
        "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1536240478700-b869070f9279?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1492619375914-88005aa9e8fb?auto=format&fit=crop&w=900&q=80"
      ],
      icon: "fas fa-video"
    }
  ];

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function fetchServices() {
    for (const base of API_BASES) {
      try {
        const response = await fetch(`${base}/api/services?active=1`);
        if (!response.ok) continue;
        return await response.json();
      } catch (_error) {
        continue;
      }
    }
    return [
      {
        title: "Portfolio Website Build",
        service_type: "new",
        category: "Web Development",
        short_description: "Modern responsive portfolio with admin-managed content.",
        description: "Includes sections, project cards, review system, contact flow, and admin control.",
        price_label: "Custom Quote",
        demo_url: "moreproject/more-projects.html",
        cta_label: "View Demo"
      },
      {
        title: "Data Dashboard Service",
        service_type: "new",
        category: "Data Analytics",
        short_description: "Business dashboards using Power BI, Excel, and SQL-ready data flows.",
        description: "KPI cards, filters, clean charts, and business-friendly reporting.",
        price_label: "Project Based",
        demo_url: "moreproject/project-data.html",
        cta_label: "Open Demo"
      }
    ];
  }

  async function fetchReviews() {
    for (const base of API_BASES) {
      try {
        const response = await fetch(`${base}/api/reviews`);
        if (!response.ok) continue;
        const data = await response.json();
        return Array.isArray(data) ? data : (data.reviews || []);
      } catch (_error) {
        continue;
      }
    }
    return [];
  }

  function renderReviewRating(reviews = []) {
    if (!servicesReviewCount || !servicesReviewStars) return;
    const safeReviews = Array.isArray(reviews) ? reviews : [];
    const averageFive = safeReviews.length
      ? safeReviews.reduce((sum, review) => sum + (Number(review.rating) || 5), 0) / safeReviews.length
      : 0;
    const averageTen = Math.min(10, Math.max(0, averageFive * 2));
    const filledStars = Math.round(averageFive);
    servicesReviewCount.textContent = `${averageTen.toFixed(1)}/10`;
    servicesReviewStars.textContent = `${"★".repeat(filledStars)}${"☆".repeat(Math.max(0, 5 - filledStars))}`;
  }

  async function fetchServiceProvidedItems() {
    for (const base of API_BASES) {
      try {
        const response = await fetch(`${base}/api/service-provided`);
        if (!response.ok) continue;
        const data = await response.json();
        return Array.isArray(data) ? data : [];
      } catch (_error) {
        continue;
      }
    }
    return [];
  }

  function renderServiceProvidedItems(items = []) {
    if (!serviceProvidedChips) return;
    const labels = (Array.isArray(items) ? items : [])
      .map((item) => String(item.label || "").trim())
      .filter(Boolean);
    if (!labels.length) return;
    serviceProvidedChips.innerHTML = labels.map((label) => `<span>${escapeHtml(label)}</span>`).join("");
  }

  function serviceKey(service = {}) {
    return String(service.title || "").trim().toLowerCase();
  }

  function normalizeServiceType(value = "") {
    const label = String(value || "").trim().toLowerCase();
    if (!label) return "Web Development";
    if (label.includes("web") || label.includes("wordpress") || label.includes("website") || label.includes("frontend") || label.includes("backend")) {
      return "Web Development";
    }
    if (label.includes("graphic") || label.includes("brand") || label.includes("logo") || label.includes("poster") || label.includes("banner")) {
      return "Graphic & Brand Design";
    }
    if (label.includes("resume") || label.includes("cv") || label.includes("ats")) return "Resume Writing";
    if (label.includes("video") || label.includes("editing") || label.includes("reel")) return "Video Editing";
    if (label.includes("data") || label.includes("dashboard") || label.includes("analytics") || label.includes("ml") || label.includes("machine learning") || label.includes("model") || label.includes("ai")) {
      return "Data Analytics";
    }
    return String(value || "Web Development").trim();
  }

  function serviceFilterType(service = {}) {
    const category = String(service.category || "").trim();
    const lowerCategory = category.toLowerCase();
    if (category) {
      if (lowerCategory === "web design" || lowerCategory === "wordpress design" || lowerCategory === "wordpress development") {
        return "Web Development";
      }
      if (lowerCategory === "graphic design" || lowerCategory === "brand design") {
        return "Graphic & Brand Design";
      }
      return category;
    }
    return normalizeServiceType(service.title || "");
  }

  function serviceTypeKey(service = {}) {
    return serviceFilterType(service);
  }

  function stableHash(value = "") {
    return Array.from(String(value || "")).reduce((hash, char) => {
      return ((hash << 5) - hash + char.charCodeAt(0)) >>> 0;
    }, 0);
  }

  function pickImage(images = [], seed = "") {
    if (!Array.isArray(images) || !images.length) return "";
    return images[stableHash(seed) % images.length];
  }

  function mergeServices(apiServices = []) {
    const merged = [...premiumServices];
    const seen = new Set(merged.map(serviceKey));
    (Array.isArray(apiServices) ? apiServices : []).forEach((service) => {
      const key = serviceKey(service);
      if (!key || seen.has(key)) return;
      seen.add(key);
      merged.push(service);
    });
    return merged.map((service, index) => ({
      ...service,
      filter_type: serviceTypeKey(service),
      display_order: Number(service.display_order ?? index + 1)
    })).sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0));
  }

  function renderServiceTypeOptions() {
    if (!serviceTypeSelect) return;
    const optionTypes = new Set(["All", ...serviceTypes]);
    services.forEach((service) => {
      const type = service.filter_type || serviceTypeKey(service);
      if (type) optionTypes.add(type);
    });
    const currentValue = optionTypes.has(activeServiceType) ? activeServiceType : "All";
    serviceTypeSelect.innerHTML = Array.from(optionTypes).map((type) => {
      const label = type === "All" ? "All Services" : type;
      return `<option value="${escapeHtml(type)}">${escapeHtml(label)}</option>`;
    }).join("");
    serviceTypeSelect.value = currentValue;
    activeServiceType = currentValue;
  }

  function serviceVisual(service = {}) {
    const title = String(service.title || "").toLowerCase();
    const category = String(service.category || "").toLowerCase();
    const description = `${service.short_description || ""} ${service.description || ""}`.toLowerCase();
    const haystack = `${title} ${category} ${description}`;
    const preset = visualPresets.find((item) => item.keywords.some((keyword) => haystack.includes(keyword)));
    const found = premiumServices.find((item) => {
      const key = item.title.toLowerCase();
      return title.includes(key) || key.includes(title) || category.includes(String(item.category || "").toLowerCase());
    });
    const seed = `${service.title || ""} ${service.category || ""} ${service.display_order || ""}`;
    return {
      image: service.image_url || pickImage(preset?.images, seed) || found?.image_url || "image/Portfolio UI.png",
      icon: service.icon || preset?.icon || found?.icon || "fas fa-layer-group"
    };
  }

  function resolveServiceUrl(rawPath = "") {
    const value = String(rawPath || "").trim();
    if (!value) return "index.html#contact";
    if (/^https?:\/\//i.test(value) || value.startsWith("#")) return value;
    return value;
  }

  function compactRequestText(value = "", limit = 650) {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    return text.length > limit ? `${text.slice(0, limit - 3)}...` : text;
  }

  function requestMessage(service = {}) {
    const title = compactRequestText(service.title || "a service", 140);
    const type = compactRequestText(service.type || "Service", 120);
    const summary = compactRequestText(service.summary || "Not provided", 500);
    const detail = compactRequestText(service.detail || "Not provided", 900);

    return [
      "Hi Chandan, I want to request this service.",
      "",
      `Service: ${title}`,
      `Type: ${type}`,
      `Short Details: ${summary}`,
      `Full Details: ${detail}`,
      "",
      "Please share pricing, timeline, and process.",
      "",
      "Client Name:",
      "Budget:",
      "Timeline:",
      "Project Requirement:"
    ].join("\n");
  }

  function openServiceRequest(service = {}) {
    const label = compactRequestText(service.title || "a service", 140);
    const message = requestMessage(service);
    if (requestTitle) requestTitle.textContent = `Request ${label}`;
    if (requestCopy) requestCopy.textContent = "Choose WhatsApp or Email. The selected service details will be included automatically.";
    if (whatsappLink) whatsappLink.href = `https://wa.me/${requestPhone}?text=${encodeURIComponent(message)}`;
    if (emailLink) {
      emailLink.href = `mailto:${requestEmail}?subject=${encodeURIComponent(`Service Request: ${label}`)}&body=${encodeURIComponent(message)}`;
    }
    if (requestModal) {
      requestModal.classList.add("active");
      requestModal.setAttribute("aria-hidden", "false");
      document.body.classList.add("service-request-open");
    }
  }

  function closeServiceRequest() {
    if (!requestModal) return;
    requestModal.classList.remove("active");
    requestModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("service-request-open");
  }

  function serviceCard(service = {}) {
    const visual = serviceVisual(service);
    const serviceType = service.category || service.filter_type || serviceTypeKey(service) || "Service";
    return `
      <article class="service-page-card">
        <div class="service-card-media">
          <img src="${escapeHtml(visual.image)}" alt="${escapeHtml(service.title || "Service")}" loading="lazy" onerror="this.onerror=null;this.src='image/Portfolio UI.png';" />
          <span><i class="${escapeHtml(visual.icon)}"></i></span>
        </div>
        <h2>${escapeHtml(service.title)}</h2>
        <p>${escapeHtml(service.short_description)}</p>
        ${service.description ? `<small>${escapeHtml(service.description)}</small>` : ""}
        <div class="service-card-footer">
          <strong>Contact for pricing</strong>
          <button
            type="button"
            data-service-request
            data-service-title="${escapeHtml(service.title || "Service")}"
            data-service-type="${escapeHtml(serviceType)}"
            data-service-summary="${escapeHtml(service.short_description || "")}"
            data-service-detail="${escapeHtml(service.description || "")}"
          >Request</button>
        </div>
      </article>
    `;
  }

  function renderServices() {
    if (!grid) return;
    const visibleServices = activeServiceType === "All"
      ? services
      : services.filter((service) => (service.filter_type || serviceTypeKey(service)) === activeServiceType);
    grid.classList.toggle("single-service", visibleServices.length === 1);
    grid.innerHTML = visibleServices.length
      ? visibleServices.map(serviceCard).join("")
      : `<p class="services-empty">No services found.</p>`;
  }

  document.addEventListener("click", (event) => {
    const requestTrigger = event.target.closest("[data-service-request]");
    if (requestTrigger) {
      event.preventDefault();
      openServiceRequest({
        title: requestTrigger.getAttribute("data-service-title") || "a service",
        type: requestTrigger.getAttribute("data-service-type") || "Service",
        summary: requestTrigger.getAttribute("data-service-summary") || "",
        detail: requestTrigger.getAttribute("data-service-detail") || ""
      });
      return;
    }

    if (event.target.closest("[data-service-request-close]")) {
      event.preventDefault();
      closeServiceRequest();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeServiceRequest();
  });

  if (serviceTypeSelect) {
    serviceTypeSelect.addEventListener("change", () => {
      activeServiceType = serviceTypeSelect.value || "All";
      renderServices();
    });
  }

  const hamburger = document.getElementById("hamburger");
  const navLinks = document.getElementById("navLinks");
  if (hamburger && navLinks) {
    hamburger.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("active");
      hamburger.classList.toggle("open", isOpen);
      hamburger.setAttribute("aria-expanded", String(isOpen));
      document.body.classList.toggle("nav-open", isOpen);
    });
    Array.from(navLinks.querySelectorAll("a")).forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("active");
        hamburger.classList.remove("open");
        hamburger.setAttribute("aria-expanded", "false");
        document.body.classList.remove("nav-open");
      });
    });
  }

  fetchServices().then((items) => {
    services = mergeServices(items);
    renderServiceTypeOptions();
    renderServices();
  });

  fetchReviews().then(renderReviewRating);
  fetchServiceProvidedItems().then(renderServiceProvidedItems);
})();
