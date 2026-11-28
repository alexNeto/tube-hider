// Lets you skip videos inside a YouTube playlist (saved per playlist).
// Skipped videos are dimmed in the side panel and jumped over while playing.
(() => {
  const STORE_KEY = "playlistSkips";
  let skips = {};
  let lastSkipHandled = "";

  const isSkipped = (listId, videoId) =>
    !!listId && !!videoId && (skips[listId] || []).includes(videoId);

  const panelItems = () => {
    const panels = [...document.querySelectorAll("ytd-watch-flexy ytd-playlist-panel-renderer")];
    const panel = panels.find((p) => p.offsetHeight > 0) || panels[0];
    return panel ? [...panel.querySelectorAll("ytd-playlist-panel-video-renderer")] : [];
  };

  const itemLink = (item) => item.querySelector("a#wc-endpoint, a[href*='/watch']");

  const itemVideoId = (item) => {
    const link = itemLink(item);
    return link ? TH.params(link.href).get("v") : null;
  };

  const toggleSkip = (listId, videoId) => {
    const set = new Set(skips[listId] || []);
    if (set.has(videoId)) set.delete(videoId);
    else set.add(videoId);

    const next = { ...skips };
    if (set.size) next[listId] = [...set];
    else delete next[listId];
    skips = next;
    TH.store.set(STORE_KEY, next);
    refresh();
  };

  const decoratePanel = (listId) => {
    for (const item of document.querySelectorAll("ytd-playlist-panel-video-renderer")) {
      let button = item.querySelector(":scope > .th-skip");
      if (!button) {
        button = TH.el("button", {
          type: "button",
          class: "th-button th-skip",
          onclick: (event) => {
            event.preventDefault();
            event.stopPropagation();
            const videoId = itemVideoId(item);
            const currentList = TH.params().get("list");
            if (videoId && currentList) toggleSkip(currentList, videoId);
          },
        });
        item.append(button);
      }
      const skipped = isSkipped(listId, itemVideoId(item));
      item.classList.toggle("th-skipped", skipped);
      const state = skipped ? "undo" : "close";
      if (button.dataset.state !== state) {
        button.dataset.state = state;
        button.replaceChildren(TH.icon(state));
        button.title = skipped ? "Put back in this playlist" : "Skip in this playlist";
      }
    }
  };

  // If the current video is skipped, go to the next one that isn't.
  // No next one left: stop, so the playlist really ends.
  const skipIfNeeded = (listId) => {
    const videoId = TH.params().get("v");
    if (!isSkipped(listId, videoId)) return;

    const key = `${listId}:${videoId}`;
    if (lastSkipHandled === key) return;

    const items = panelItems();
    const index = items.findIndex((item) => itemVideoId(item) === videoId);
    if (index === -1) return; // panel not loaded yet
    lastSkipHandled = key;

    const next = items.slice(index + 1).find((item) => !isSkipped(listId, itemVideoId(item)));
    const link = next && itemLink(next);
    if (link) {
      link.click();
    } else {
      const video = TH.video();
      if (video) video.pause();
    }
  };

  const refresh = () => {
    if (!TH.isWatchPage()) return;
    const listId = TH.params().get("list");
    if (!listId) return;
    decoratePanel(listId);
    skipIfNeeded(listId);
  };

  TH.store.get(STORE_KEY, {}).then((saved) => {
    skips = saved;
    refresh();
  });
  TH.store.watch(STORE_KEY, (value) => {
    skips = value || {};
    refresh();
  });
  TH.onWatchTick(refresh, 700);
})();
