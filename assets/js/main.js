/**
 * Omar Ahmed Abdelrahem — Portfolio & Digital CV Interactions
 * Vanilla JS, zero dependencies, accessible tabs, scroll progress, mailto composer.
 */

(function () {
  "use strict";

  const header = document.getElementById("site-header");
  const progressBar = document.getElementById("scroll-progress");
  const navToggle = document.getElementById("nav-toggle");
  const mobileMenu = document.getElementById("mobile-menu");
  const navLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
  const sections = Array.from(document.querySelectorAll("main section[id]"));
  const toastEl = document.getElementById("toast");
  const copyEmailBtn = document.getElementById("copy-email-btn");
  const printCvBtn = document.getElementById("print-cv-btn");
  const contactForm = document.getElementById("contact-form");
  const formFeedback = document.getElementById("form-feedback");
  const yearEl = document.getElementById("current-year");

  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.hidden = true;
    }, 2800);
  }

  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  /* Sticky header elevation + top reading progress bar */
  function updateScrollUI() {
    if (header) header.classList.toggle("scrolled", window.scrollY > 18);
    if (progressBar) {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
  }
  updateScrollUI();
  window.addEventListener("scroll", updateScrollUI, { passive: true });

  /* Mobile menu drawer */
  function closeMobileMenu() {
    if (!navToggle || !mobileMenu) return;
    navToggle.setAttribute("aria-expanded", "false");
    mobileMenu.hidden = true;
  }

  if (navToggle && mobileMenu) {
    navToggle.addEventListener("click", () => {
      const isOpen = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", String(!isOpen));
      mobileMenu.hidden = isOpen;
    });
    mobileMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMobileMenu);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMobileMenu();
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 940) closeMobileMenu();
    });
  }

  /* Active section navigation highlighting */
  if (sections.length && navLinks.length && "IntersectionObserver" in window) {
    const navMap = new Map(navLinks.map((l) => [l.getAttribute("href").slice(1), l]));
    const activeObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const matching = navMap.get(entry.target.id);
          if (!matching) return;
          navLinks.forEach((l) => l.classList.remove("active"));
          matching.classList.add("active");
        });
      },
      { rootMargin: "-32% 0px -56% 0px", threshold: 0 }
    );
    sections.forEach((sec) => {
      if (navMap.has(sec.id)) activeObserver.observe(sec);
    });
  }

  /* Accessible Tab Switchers (Skills Explorer & ROOH Flagship Tabs) */
  document.querySelectorAll("[data-tab-group]").forEach((group) => {
    const tabs = Array.from(group.querySelectorAll('[role="tab"]'));
    const scope = group.closest("[data-tab-scope]") || group.parentElement;
    const panels = Array.from(scope.querySelectorAll('[role="tabpanel"]'));

    function activate(tab) {
      const target = tab.dataset.tabTarget;
      tabs.forEach((t) => {
        const selected = t === tab;
        t.setAttribute("aria-selected", String(selected));
        t.tabIndex = selected ? 0 : -1;
      });
      panels.forEach((panel) => {
        if (target === "all") {
          panel.hidden = false;
        } else {
          panel.hidden = panel.id !== target;
        }
      });
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => activate(tab));
      tab.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const nextIdx = e.key === "ArrowRight"
          ? (idx + 1) % tabs.length
          : (idx - 1 + tabs.length) % tabs.length;
        tabs[nextIdx].focus();
        activate(tabs[nextIdx]);
      });
    });
  });

  /* Subtle scroll reveal animations — instant fallback on hash jump or rapid scroll */
  const revealItems = Array.from(document.querySelectorAll(".reveal"));
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function revealVisibleNow() {
    const vh = window.innerHeight || 900;
    revealItems.forEach((el) => {
      if (el.classList.contains("is-visible")) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 1.15 && rect.bottom > -120) {
        el.classList.add("is-visible");
      }
    });
  }
  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach((el) => el.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px 80px 0px", threshold: 0.01 }
    );
    revealItems.forEach((el) => revealObserver.observe(el));
    revealVisibleNow();
    window.addEventListener("hashchange", () => setTimeout(revealVisibleNow, 120));
    window.addEventListener("scroll", revealVisibleNow, { passive: true });
    // Safety net: ensure nothing ever remains hidden after initial load
    window.setTimeout(() => {
      revealItems.forEach((el) => el.classList.add("is-visible"));
    }, 1800);
  }

  /* Copy email button */
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = copyEmailBtn.dataset.copy || "omarahmedabdelra7em@gmail.com";
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(email);
        } else {
          const temp = document.createElement("textarea");
          temp.value = email;
          temp.setAttribute("readonly", "");
          temp.style.position = "absolute";
          temp.style.left = "-9999px";
          document.body.appendChild(temp);
          temp.select();
          document.execCommand("copy");
          document.body.removeChild(temp);
        }
        copyEmailBtn.textContent = "Copied";
        showToast("Email address copied to clipboard.");
        window.setTimeout(() => {
          copyEmailBtn.textContent = "Copy";
        }, 2200);
      } catch {
        showToast("Please copy the email address manually.");
      }
    });
  }

  /* Print portfolio page via print.css */
  if (printCvBtn) {
    printCvBtn.addEventListener("click", () => window.print());
  }

  /* Client-side email composer via mailto: */
  if (contactForm && formFeedback) {
    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = (document.getElementById("sender-name")?.value || "").trim();
      const org = (document.getElementById("sender-org")?.value || "").trim();
      const subject = (document.getElementById("sender-subject")?.value || "").trim();
      const message = (document.getElementById("sender-message")?.value || "").trim();

      if (!name || !subject || !message) {
        formFeedback.textContent = "Please complete your name, subject, and message.";
        formFeedback.classList.add("error");
        return;
      }

      formFeedback.classList.remove("error");
      const fullSubject = org ? `${subject} — ${org}` : subject;
      const bodyLines = [
        "Hello Omar,",
        "",
        message,
        "",
        "Best regards,",
        name,
        ...(org ? [org] : []),
      ];
      const mailtoUrl =
        "mailto:omarahmedabdelra7em@gmail.com" +
        `?subject=${encodeURIComponent(fullSubject)}` +
        `&body=${encodeURIComponent(bodyLines.join("\n"))}`;

      formFeedback.textContent = "Opening your default email application with your drafted message.";
      showToast("Opening email client...");
      window.location.href = mailtoUrl;
    });
  }

  /* Optional direct Gmail button inside composer */
  const gmailDraftBtn = document.getElementById("gmail-draft-btn");
  if (gmailDraftBtn && formFeedback) {
    gmailDraftBtn.addEventListener("click", () => {
      const name = (document.getElementById("sender-name")?.value || "").trim();
      const org = (document.getElementById("sender-org")?.value || "").trim();
      const subject = (document.getElementById("sender-subject")?.value || "").trim() || "Opportunity to Connect";
      const message = (document.getElementById("sender-message")?.value || "").trim();
      const fullSubject = org ? `${subject} — ${org}` : subject;
      const bodyLines = message
        ? ["Hello Omar,", "", message, "", "Best regards,", name || "Hiring Team", ...(org ? [org] : [])]
        : ["Hello Omar,", "", "I reviewed your portfolio and CV and would like to connect.", "", "Best regards,", ...(name ? [name] : [])];
      const gmailUrl =
        "https://mail.google.com/mail/?view=cm&fs=1" +
        `&to=${encodeURIComponent("omarahmedabdelra7em@gmail.com")}` +
        `&su=${encodeURIComponent(fullSubject)}` +
        `&body=${encodeURIComponent(bodyLines.join("\n"))}`;
      formFeedback.textContent = "Opening Gmail compose window with your message.";
      showToast("Opening Gmail...");
      window.open(gmailUrl, "_blank", "noopener,noreferrer");
    });
  }
})();
