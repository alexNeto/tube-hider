// Removes radio / playlist params from watch links so a video plays on its own.
(() => {
  const DIRTY_PARAMS = ["list", "start_radio", "index"];
  const PLAY_FLAG = "th-play-after-clean";

  // Returns the clean URL, or null when nothing needs to change.
  const cleanWatchUrl = (href) => {
    let url;
    try {
      url = new URL(href, location.origin);
    } catch (e) {
      return null;
    }
    const params = url.searchParams;
    if (!/(^|\.)youtube\.com$/.test(url.hostname) || url.pathname !== "/watch") return null;
    if (!params.has("list") && !params.has("start_radio")) return null;
    if (TH.get().keepPlaylists && !TH.isRadio(params)) return null;
    DIRTY_PARAMS.forEach((param) => params.delete(param));
    return url.toString();
  };

  // Fast path: edit YouTube's in-page navigation before it happens (no reload).
  const stripEndpoint = (endpoint) => {
    if (!endpoint) return;
    const meta = endpoint.commandMetadata && endpoint.commandMetadata.webCommandMetadata;
    let stripped = false;
    if (meta && meta.url) {
      const clean = cleanWatchUrl(meta.url);
      if (clean) {
        const url = new URL(clean);
        meta.url = url.pathname + url.search;
        stripped = true;
      }
    }
    const watch = endpoint.watchEndpoint;
    const keep = TH.get().keepPlaylists && !stripped;
    if (watch && watch.playlistId && (!keep || watch.playlistId.startsWith("RD"))) {
      delete watch.playlistId;
      delete watch.index;
      delete watch.params;
      delete watch.playlistSetVideoId;
    }
  };

  window.addEventListener(
    "yt-navigate",
    (event) => {
      if (!TH.get().cleanUrls) return;
      try {
        const raw = event.wrappedJSObject || event;
        stripEndpoint(raw.detail && raw.detail.endpoint);
      } catch (e) {}
    },
    true
  );

  // Fix the href so middle-click / "open in new tab" also gets a clean link.
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!TH.get().cleanUrls) return;
      const link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
      const clean = link && cleanWatchUrl(link.href);
      if (clean) link.href = clean;
    },
    true
  );

  // Backup: anything that still lands on a dirty URL gets reloaded clean.
  const cleanCurrentUrl = () => {
    if (!TH.get().cleanUrls) return;
    const clean = cleanWatchUrl(location.href);
    if (!clean) return;
    try {
      sessionStorage.setItem(PLAY_FLAG, "1");
    } catch (e) {}
    location.replace(clean);
  };

  // After a backup reload, start the video if the option is on.
  const playAfterClean = () => {
    let flagged = false;
    try {
      flagged = sessionStorage.getItem(PLAY_FLAG) === "1";
      sessionStorage.removeItem(PLAY_FLAG);
    } catch (e) {}
    if (!flagged || !TH.get().playAfterClean) return;

    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      const video = TH.video();
      if (video && video.readyState >= 1) {
        clearInterval(timer);
        if (video.paused) video.play().catch(() => {});
      } else if (tries > 40) {
        clearInterval(timer);
      }
    }, 250);
  };

  TH.ready.then(() => {
    cleanCurrentUrl();
    playAfterClean();
  });
  window.addEventListener("yt-navigate-finish", cleanCurrentUrl);
  window.addEventListener("popstate", cleanCurrentUrl);
})();
