(() => {
  "use strict";

  const root = document.documentElement;
  root.classList.remove("no-js");
  root.classList.add("js");

  const I18N = window.CODETYPE_I18N;
  const SUPPORTED = I18N ? Object.keys(I18N.languages) : ["zh-CN"];
  const LANGUAGE_KEY = "codetype.site.lang";
  const SELECTOR = document.getElementById("languageSelect");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let currentLanguage = I18N ? I18N.default : "zh-CN";
  let serviceOnline = null;

  const t = (key) => {
    const language = I18N && I18N.languages[currentLanguage];
    const fallback = I18N && I18N.languages[I18N.default];
    return (language && language.strings[key]) || (fallback && fallback.strings[key]) || key;
  };

  function detectLanguage() {
    const fromQuery = new URLSearchParams(window.location.search).get("lang");
    if (fromQuery && SUPPORTED.includes(fromQuery)) return fromQuery;
    const stored = window.localStorage.getItem(LANGUAGE_KEY);
    if (stored && SUPPORTED.includes(stored)) return stored;
    const candidates = navigator.languages || [navigator.language || "en"];
    for (const raw of candidates) {
      const value = String(raw || "").toLowerCase();
      if (value.startsWith("zh")) {
        return /tw|hk|mo|hant/.test(value) ? "zh-TW" : "zh-CN";
      }
      if (value.startsWith("en")) return "en";
      if (value.startsWith("ja")) return "ja";
      if (value.startsWith("ko")) return "ko";
      if (value.startsWith("es")) return "es";
      if (value.startsWith("fr")) return "fr";
      if (value.startsWith("de")) return "de";
    }
    return "en";
  }

  function renderServiceStatus() {
    const status = document.getElementById("serviceStatus");
    if (!status) return;
    const text = status.querySelector("span[data-i18n]") || status;
    if (serviceOnline === false) {
      status.classList.add("is-offline");
      text.textContent = t("download.offline");
    } else {
      status.classList.remove("is-offline");
      text.textContent = t("download.online");
    }
  }

  function applyLanguage(code, updateUrl) {
    if (!I18N || !I18N.languages[code]) code = I18N ? I18N.default : "zh-CN";
    currentLanguage = code;
    const language = I18N.languages[code];
    root.lang = code;
    document.title = language.title;
    const description = document.getElementById("metaDescription");
    if (description) description.setAttribute("content", language.description);
    if (SELECTOR) SELECTOR.value = code;

    document.querySelectorAll("[data-i18n]").forEach((element) => {
      const key = element.dataset.i18n;
      const value = language.strings[key];
      if (typeof value === "string") element.textContent = value;
    });
    document.querySelectorAll("[data-i18n-html]").forEach((element) => {
      const key = element.dataset.i18nHtml;
      const value = language.strings[key];
      if (typeof value === "string") element.innerHTML = value;
    });
    document.querySelectorAll(".copy-btn").forEach((button) => {
      if (!button.classList.contains("is-copied")) button.textContent = t("download.copy");
    });
    renderServiceStatus();
    window.localStorage.setItem(LANGUAGE_KEY, code);
    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set("lang", code);
      window.history.replaceState(null, "", url);
    }
  }

  currentLanguage = detectLanguage();
  applyLanguage(currentLanguage, true);

  if (SELECTOR) {
    SELECTOR.addEventListener("change", () => {
      applyLanguage(SELECTOR.value, true);
    });
  }

  const header = document.getElementById("siteHeader");
  const updateHeader = () => {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });

  const revealItems = Array.from(document.querySelectorAll(".reveal"));
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  } else {
    const observer = new IntersectionObserver(
      (entries, instance) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          instance.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    revealItems.forEach((item) => observer.observe(item));
  }

  const ua = navigator.userAgent || "";
  let detectedOS = null;
  if (/Windows/i.test(ua)) detectedOS = "win";
  else if (/Linux/i.test(ua) && !/Android/i.test(ua)) detectedOS = "linux";
  else if (/Macintosh|Mac OS X|iPhone|iPad|Android/i.test(ua)) detectedOS = "web";

  if (detectedOS) {
    document.querySelectorAll(".download-card").forEach((card) => {
      card.classList.toggle("is-current", card.dataset.os === detectedOS);
    });
  }

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.className = "copy-fallback";
    document.body.appendChild(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    if (!ok) throw new Error("copy failed");
  };

  document.querySelectorAll(".copy-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await copyText(button.dataset.copy || "");
        button.textContent = t("copy.copied");
        button.classList.add("is-copied");
      } catch {
        button.textContent = t("copy.failed");
      }
      window.setTimeout(() => {
        button.textContent = t("download.copy");
        button.classList.remove("is-copied");
      }, 1600);
    });
  });

  async function checkService() {
    try {
      const local = await fetch("/healthz", { cache: "no-store" });
      if (!local.ok) throw new Error("no local health endpoint");
      serviceOnline = true;
    } catch {
      try {
        const remote = await fetch("https://api.github.com/repos/zhongyihang172-maker/codetype/releases/latest", {
          cache: "no-store",
          headers: { Accept: "application/vnd.github+json" }
        });
        serviceOnline = remote.ok;
      } catch {
        serviceOnline = false;
      }
    }
    renderServiceStatus();
  }

  checkService();
})();
