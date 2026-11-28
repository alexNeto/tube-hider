// Toggles classes on <html>; the actual hiding lives in tube-hider.css.
(() => {
  const CLASSES = {
    hideHome: "th-hide-home",
    hideRecs: "th-hide-recs",
    hideSearchPlaylists: "th-hide-search-lists",
  };

  const apply = (settings = TH.get()) => {
    const root = document.documentElement;
    for (const [key, className] of Object.entries(CLASSES)) {
      if (root.classList.contains(className) !== !!settings[key]) {
        root.classList.toggle(className, !!settings[key]);
      }
    }
  };

  apply();
  TH.onChange(apply);

  // YouTube may rewrite <html class>, so put ours back when that happens.
  new MutationObserver(() => apply()).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
})();
