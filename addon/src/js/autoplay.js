// Keeps YouTube's "autoplay next" switch off and cancels the up-next countdown.
(() => {
  let lastToggleClick = 0;

  const keepAutoplayOff = () => {
    const settings = TH.get();
    if (!settings.noAutoplay) return;

    const toggle = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
    if (toggle && Date.now() - lastToggleClick > 1500) {
      lastToggleClick = Date.now();
      (toggle.closest("button") || toggle).click();
    }

    // Inside a kept playlist the countdown leads to the next playlist video: allow it.
    const params = TH.params();
    if (params.has("list") && settings.keepPlaylists && !TH.isRadio(params)) return;

    const cancel = document.querySelector(".ytp-autonav-endscreen-upnext-cancel-button");
    if (cancel && cancel.offsetParent !== null) cancel.click();
  };

  TH.onWatchTick(keepAutoplayOff, 250);
})();
