(function () {
  const hamburger = document.getElementById("hamburger");
  const navLinks = document.getElementById("navLinks");
  if (!hamburger || !navLinks) return;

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

  Array.from(document.querySelectorAll(".back-btn, .top-back-btn")).forEach((button) => {
    button.addEventListener("click", (event) => {
      if (!document.referrer) return;
      let referrerUrl = null;
      try {
        referrerUrl = new URL(document.referrer);
      } catch (_error) {
        referrerUrl = null;
      }
      if (!referrerUrl || referrerUrl.origin !== window.location.origin) return;
      if (referrerUrl.href === window.location.href) return;

      event.preventDefault();
      window.history.back();
    });
  });
})();
