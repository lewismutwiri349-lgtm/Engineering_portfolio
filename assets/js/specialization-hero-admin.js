(function () {
  "use strict";

  const MAX_SVG_BYTES = 2 * 1024 * 1024;
  const HERO_IMAGES = {
    "control-systems": {
      label: "Control Systems",
      path: "assets/images/control-systems-hero.svg"
    },
    "machine-learning": {
      label: "Machine Learning",
      path: "assets/images/machine-learning-hero.svg"
    }
  };

  function setStatus(card, message, state) {
    const status = card.querySelector("[data-hero-status]");
    status.textContent = message;
    status.dataset.state = state || "";
  }

  function validateSvg(source) {
    if (/<!DOCTYPE|<script\b|<foreignObject\b|@import\b/i.test(source)) {
      throw new Error("SVG must not contain doctypes, scripts, foreign content, or CSS imports.");
    }
    if (/url\(\s*['"]?\s*(?:https?:|data:|\/\/|javascript:)/i.test(source)) {
      throw new Error("SVG cannot load external or data URLs.");
    }

    const document = new DOMParser().parseFromString(source, "image/svg+xml");
    const root = document.documentElement;
    if (document.querySelector("parsererror") || root.localName !== "svg" ||
        root.namespaceURI !== "http://www.w3.org/2000/svg") {
      throw new Error("The selected file is not valid SVG markup.");
    }

    for (const element of document.querySelectorAll("*")) {
      for (const attribute of element.attributes) {
        if (/^on/i.test(attribute.name)) {
          throw new Error("SVG event-handler attributes are not allowed.");
        }
        if (/^(?:href|xlink:href)$/i.test(attribute.name) &&
            attribute.value.trim() && !attribute.value.trim().startsWith("#")) {
          throw new Error("SVG links must refer only to elements within the same file.");
        }
      }
    }
  }

  async function upload(input, file) {
    const pageKey = input.dataset.heroUpload;
    const hero = HERO_IMAGES[pageKey];
    const card = input.closest("[data-hero-card]");
    if (!hero || !card) return;

    input.disabled = true;
    try {
      if (!/\.svg$/i.test(file.name)) {
        throw new Error("Choose a file with the .svg extension.");
      }
      if (file.size > MAX_SVG_BYTES) {
        throw new Error("SVG files must be 2 MB or smaller.");
      }
      validateSvg(await file.text());

      const sync = window.GitHubSync;
      const config = sync && sync.getConfig();
      if (!sync || !config || !config.token || !config.owner || !config.repo) {
        throw new Error("Configure GitHub Sync with repository access before uploading.");
      }

      setStatus(card, `Uploading ${file.name} to ${hero.path}…`, "");
      await sync.commitBinaryFile(hero.path, file, `Upload ${hero.label} hero image`, (fraction) => {
        setStatus(card, `Uploading ${file.name}: ${Math.round(fraction * 100)}%`, "");
      });

      const preview = card.querySelector(".admin-hero-upload-preview img");
      preview.onerror = null;
      if (preview.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl);
      preview.dataset.objectUrl = URL.createObjectURL(file);
      preview.src = preview.dataset.objectUrl;
      setStatus(card, `Uploaded ${hero.path}. The site will update after deployment.`, "success");
    } catch (error) {
      setStatus(card, error.message, "error");
    } finally {
      input.value = "";
      input.disabled = false;
    }
  }

  document.querySelectorAll("[data-hero-upload]").forEach((input) => {
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      if (file) upload(input, file);
    });
  });

  document.querySelectorAll("[data-hero-preview]").forEach((preview) => {
    const useFallback = () => {
      preview.onerror = null;
      preview.src = preview.dataset.fallback;
    };
    preview.onerror = useFallback;
    if (preview.complete && preview.naturalWidth === 0) useFallback();
  });
})();
