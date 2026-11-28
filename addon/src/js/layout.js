// When recommendations are hidden and the side column is empty, switch to
// theater mode so the video uses the space. Live chat / playlist keep the column.
(() => {
  let autoTheater = false;
  let userOverrideFor = "";
  let lastSizeClick = 0;

  const isShown = (node) => !!node && !node.hidden && node.offsetHeight > 0;

  const sideColumnInUse = (flexy) =>
    flexy.hasAttribute("live-chat-present") ||
    flexy.hasAttribute("live-chat-present-and-expanded") ||
    isShown(flexy.querySelector("#chat")) ||
    isShown(flexy.querySelector("ytd-playlist-panel-renderer#playlist"));

  const setWide = (wide) => {
    const root = document.documentElement;
    if (root.classList.contains("th-wide") !== wide) root.classList.toggle("th-wide", wide);
  };

  const updateLayout = () => {
    if (!TH.isWatchPage()) return setWide(false);
    const flexy = document.querySelector("ytd-watch-flexy");
    const sizeButton = document.querySelector(".ytp-size-button");
    if (!flexy || !sizeButton || Date.now() - lastSizeClick < 1500) return;

    const settings = TH.get();
    const videoId = TH.params().get("v") || "";
    const theater = flexy.hasAttribute("theater");
    const want = settings.hideRecs && settings.wideVideo && !sideColumnInUse(flexy);

    // Description and comments use the full width too (only in theater mode,
    // where the player sits above the columns).
    setWide(want && theater);

    // User left theater mode we turned on: respect it for this video.
    if (autoTheater && !theater && want) {
      autoTheater = false;
      userOverrideFor = videoId;
    }
    if (userOverrideFor === videoId) return;

    if (want && !theater) {
      lastSizeClick = Date.now();
      autoTheater = true;
      sizeButton.click();
    } else if (!want && theater && autoTheater) {
      lastSizeClick = Date.now();
      autoTheater = false;
      sizeButton.click();
    }
  };

  TH.onWatchTick(updateLayout, 500);
  TH.onChange(updateLayout);
  window.addEventListener("yt-navigate-finish", updateLayout);
})();
