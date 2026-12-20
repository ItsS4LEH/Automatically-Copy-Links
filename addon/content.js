chrome.storage.local.get("isMonitoring", (data) => {
  if (!data.isMonitoring) return;

  function getPriority(link) {
    if (link.includes("priority1")) return 1;
    if (link.includes("priority2")) return 2;
    return 100;
  }

  function hasExtension(urlStr, ext) {
    try {
      return new URL(urlStr).pathname.toLowerCase().endsWith(ext);
    } catch {
      return urlStr.split(/[?#]/)[0].toLowerCase().endsWith(ext);
    }
  }

  const blockedExtensions = [
    "/favicon.ico",
    ".css",
    ".woff2",
    ".woff",
    ".ttf",
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".gif",
    ".svg",
  ];

  const blockedHosts = ["facebook.net", "facebook.com", "x.com", "bing.com"];

  function isBlockedAsset(urlStr) {
    if (blockedExtensions.some((ext) => hasExtension(urlStr, ext))) return true;
    try {
      const host = new URL(urlStr).hostname.toLowerCase();
      return blockedHosts.some((d) => host === d || host.endsWith("." + d));
    } catch {
      return false;
    }
  }

  function pushIfNotConsecutive(arr, item) {
    if (arr[arr.length - 1] !== item) {
      arr.push(item);
    }
  }

  let saveQueue = Promise.resolve();
  function saveMergedLinks(newLinks) {
    saveQueue = saveQueue.then(
      () =>
        new Promise((resolve) => {
          chrome.storage.local.get("collectedLinks", (storageData) => {
            const storedLinks = Array.isArray(storageData.collectedLinks)
              ? storageData.collectedLinks
              : [];
            const seen = new Set(storedLinks);

            newLinks.forEach((link) => {
              if (!seen.has(link)) {
                seen.add(link);
                storedLinks.push(link);
              }
            });

            chrome.storage.local.set({ collectedLinks: storedLinks }, resolve);
          });
        })
    );
  }

  function extractGoogleResults() {
    const results = [];
    const seenCards = new Set();

    document.querySelectorAll("#search cite, #rso cite").forEach((el) => {
      if (el.closest("[aria-hidden='true']")) return;
      const card =
        el.closest(".MjjYud, .tF2Cxc, .g, [data-sokoban-container]") || el;
      if (seenCards.has(card)) return;
      seenCards.add(card);

      let text = (el.textContent || "")
        .trim()
        .split(/\s*[›»]\s*/)[0]
        .trim();
      if (!text) return;
      if (!text.startsWith("http")) text = "https://" + text;
      if (text.includes(".google")) return;
      results.push(text);
    });

    return results;
  }

  function extractLinks() {
    const urlAttrs = [
      "href",
      "src",
      "action",
      "content",
      "poster",
      "cite",
      "data-href",
      "data-src",
      "data-link",
      "data-url",
      "srcset",
    ];

    const isGoogleSearch =
      window.location.hostname.includes("google.") &&
      window.location.pathname.includes("/search");

    const links = [];

    if (isGoogleSearch) {
      extractGoogleResults().forEach((item) => links.push(item));
    }

    urlAttrs.forEach((attr) => {
      document.querySelectorAll(`[${attr}]`).forEach((element) => {
        if (element.tagName === "META") return;
        const rawAttr = element.getAttribute(attr);
        if (!rawAttr) return;

        const candidates =
          attr === "srcset"
            ? rawAttr
                .split(",")
                .map((part) => part.trim().split(/\s+/)[0])
                .filter(Boolean)
            : [rawAttr.trim()];

        candidates.forEach((candidate) => {
          let href = candidate;
          if (!href) return;

          if (
            href.startsWith("mailto:") ||
            href.startsWith("tel:") ||
            href.startsWith("javascript:") ||
            href.startsWith("data:image") ||
            href.startsWith("moz-extension:") ||
            href.startsWith("chrome-extension:")
          ) {
            return;
          }

          try {
            if (
              !href.startsWith("http") &&
              !href.startsWith("https") &&
              !href.startsWith("ftp") &&
              !href.startsWith("file")
            ) {
              href = new URL(href, window.location.origin).href;
            }
          } catch {
            return;
          }

          if (
            href &&
            !href.includes(".google") &&
            !href.includes("/url?") &&
            !href.includes("/goto") &&
            !href.startsWith("javascript:") &&
            !href.startsWith("data:image") &&
            !href.startsWith("moz-extension:") &&
            !href.startsWith("chrome-extension:") &&
            !href.includes(".gstatic") &&
            !isBlockedAsset(href)
          ) {
            pushIfNotConsecutive(links, href);
          }
        });
      });
    });

    if (links.length > 0) {
      saveMergedLinks(links);
    }
  }

  let observerTimer = null;
  function startObserver() {
    extractLinks();
    const target = document.body || document.documentElement;
    if (!target) return;
    const observer = new MutationObserver(() => {
      clearTimeout(observerTimer);
      observerTimer = setTimeout(extractLinks, 150);
    });
    observer.observe(target, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startObserver, {
      once: true,
    });
  } else {
    startObserver();
  }
});
