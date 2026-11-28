// Shared helpers for all content scripts (loaded first).
// Feature files only talk to each other through this TH object.
const TH = (() => {
  const DEFAULTS = {
    hideHome: true,
    hideRecs: true,
    wideVideo: true,
    hideSearchPlaylists: true,
    cleanUrls: true,
    keepPlaylists: false,
    playAfterClean: true,
    noAutoplay: true,
  };

  // Storage: browser.storage.local, so burning the session never erases it.
  const store = {
    get: (key, fallback) =>
      browser.storage.local
        .get(key)
        .then((result) => result[key] ?? fallback)
        .catch(() => fallback),
    set: (key, value) => browser.storage.local.set({ [key]: value }),
    remove: (key) => browser.storage.local.remove(key),
    watch: (key, fn) =>
      browser.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && changes[key]) fn(changes[key].newValue);
      }),
  };

  // Settings
  let settings = { ...DEFAULTS };
  const listeners = [];
  const applySettings = (saved) => {
    settings = { ...DEFAULTS, ...(saved || {}) };
    listeners.forEach((fn) => fn(settings));
    return settings;
  };
  const ready = store.get("settings", {}).then(applySettings);
  store.watch("settings", applySettings);

  // URLs
  const params = (href = location.href) => {
    try {
      return new URL(href, location.origin).searchParams;
    } catch (e) {
      return new URLSearchParams();
    }
  };
  // Radio / mix lists start with "RD"; real playlists (PL..., albums OLAK...) don't.
  const isRadio = (searchParams) =>
    searchParams.has("start_radio") || (searchParams.get("list") || "").startsWith("RD");
  const isWatchPage = () => location.pathname === "/watch";
  const video = () => document.querySelector("video.html5-main-video, #movie_player video");

  // One shared timer for features that watch the player. Runs only on watch
  // pages while the tab is visible; each task sets how often it runs.
  const tasks = [];
  const runTasks = (force = false) => {
    if (!isWatchPage() || document.hidden) return;
    const now = Date.now();
    for (const task of tasks) {
      if (!force && now - task.last < task.every) continue;
      task.last = now;
      try {
        task.fn();
      } catch (e) {}
    }
  };
  setInterval(runTasks, 250);
  window.addEventListener("yt-navigate-finish", () => runTasks(true));
  const onWatchTick = (fn, every) => tasks.push({ fn, every, last: 0 });

  // DOM
  const el = (tag, props = {}, children = []) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === "class") node.className = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else if (key in node) node[key] = value;
      else node.setAttribute(key, value);
    }
    for (const child of [].concat(children)) node.append(child);
    return node;
  };

  // Material icons (same set YouTube uses).
  const ICONS = {
    tune: "M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z",
    close: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
    undo: "M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z",
  };

  const icon = (name) => {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", ICONS[name]);
    svg.append(path);
    return svg;
  };

  return {
    ready,
    get: () => settings,
    set: (patch) => {
      applySettings({ ...settings, ...patch });
      return store.set("settings", settings);
    },
    onChange: (fn) => listeners.push(fn),
    store,
    params,
    isRadio,
    isWatchPage,
    video,
    onWatchTick,
    el,
    icon,
    burnSession: null, // set by burn.js
  };
})();
