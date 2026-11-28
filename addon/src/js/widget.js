// Draggable button with the burn button and quick toggles.
// Default spot: YouTube's top bar, next to the 3-dots menu.
(() => {
  const SECTIONS = [
    [
      "Hide",
      [
        ["hideHome", "Home feed"],
        ["hideRecs", "Recommendations"],
        ["hideSearchPlaylists", "Playlists in search"],
      ],
    ],
    [
      "Watch",
      [
        ["wideVideo", "Wide video when recommendations are hidden"],
        ["noAutoplay", "Turn off autoplay"],
      ],
    ],
    [
      "Links",
      [
        ["cleanUrls", "Strip radio / playlist from links"],
        ["keepPlaylists", "Keep real playlists (radio still stripped)"],
        ["playAfterClean", "Play video after cleaning"],
      ],
    ],
  ];

  const POS_KEY = "widgetPos";
  const MARGIN = 8;
  const DRAG_THRESHOLD = 5;
  const BURN_LABEL = "Burn session";

  const { el } = TH;

  // Burn button: first click arms it, second click burns.
  const buildBurnButton = () => {
    let armedTimer = null;
    const button = el("button", {
      type: "button",
      class: "th-button th-burn",
      textContent: BURN_LABEL,
      onclick: () => {
        if (!button.classList.contains("th-armed")) {
          button.classList.add("th-armed");
          button.textContent = "Click again to burn";
          armedTimer = setTimeout(() => {
            button.classList.remove("th-armed");
            button.textContent = BURN_LABEL;
          }, 3000);
          return;
        }
        clearTimeout(armedTimer);
        button.textContent = "Burning...";
        button.disabled = true;
        TH.burnSession();
      },
    });
    return button;
  };

  // Toggle rows, grouped in sections, kept in sync with the settings.
  const buildSections = () => {
    const checkboxes = {};
    const sections = SECTIONS.map(([title, options]) =>
      el("div", { class: "th-section" }, [
        el("div", { class: "th-section-title", textContent: title }),
        ...options.map(([key, label]) => {
          checkboxes[key] = el("input", {
            type: "checkbox",
            class: "th-switch-input",
            onchange: (event) => TH.set({ [key]: event.target.checked }),
          });
          return el("label", { class: "th-option" }, [
            el("span", { class: "th-option-label", textContent: label }),
            checkboxes[key],
            el("span", { class: "th-switch" }),
          ]);
        }),
      ])
    );

    const sync = (settings) => {
      for (const [key, box] of Object.entries(checkboxes)) box.checked = !!settings[key];
    };
    sync(TH.get());
    TH.onChange(sync);
    return sections;
  };

  const buildWidget = () => {
    if (document.getElementById("th-widget")) return;

    const resetButton = el("button", {
      type: "button",
      class: "th-button th-reset",
      textContent: "Reset position",
      onclick: () => resetPosition(),
    });

    const panel = el("div", { class: "th-panel", hidden: true }, [
      el("div", { class: "th-title", textContent: "Tube-hider" }),
      ...buildSections(),
      el("div", { class: "th-footer" }, [buildBurnButton(), resetButton]),
    ]);

    const fab = el(
      "button",
      { type: "button", class: "th-button th-fab", title: "Tube-hider (drag to move)" },
      [TH.icon("tune")]
    );

    const widget = el("div", { id: "th-widget" }, [panel, fab]);
    document.body.append(widget);

    // --- Position ---

    // Open the panel toward the side of the screen that has room.
    const updatePanelSide = () => {
      const rect = fab.getBoundingClientRect();
      widget.classList.toggle("th-open-down", rect.top + rect.height / 2 < innerHeight / 2);
      widget.classList.toggle("th-align-left", rect.left + rect.width / 2 < innerWidth / 2);
    };

    const place = (left, top) => {
      const maxLeft = innerWidth - fab.offsetWidth - MARGIN;
      const maxTop = innerHeight - fab.offsetHeight - MARGIN;
      widget.style.left = `${Math.round(Math.min(Math.max(left, MARGIN), maxLeft))}px`;
      widget.style.top = `${Math.round(Math.min(Math.max(top, MARGIN), maxTop))}px`;
      widget.style.right = "auto";
      updatePanelSide();
    };

    const defaultPos = () => {
      const menu = document.querySelector("ytd-masthead #end ytd-topbar-menu-button-renderer");
      const rect = menu && menu.getBoundingClientRect();
      if (!rect || !rect.width) return null;
      return {
        left: rect.left - fab.offsetWidth - 4,
        top: rect.top + (rect.height - fab.offsetHeight) / 2,
      };
    };

    let savedPos = null;

    // Returns false while the top bar isn't there yet.
    const applyPosition = () => {
      const pos = savedPos || defaultPos();
      widget.classList.toggle("th-docked", !savedPos);
      if (!pos) return false;
      place(pos.left, pos.top);
      return true;
    };

    const applyWhenReady = () => {
      if (applyPosition()) return;
      let tries = 0;
      const timer = setInterval(() => {
        tries += 1;
        if (applyPosition() || tries > 40) clearInterval(timer);
      }, 500);
    };

    const resetPosition = () => {
      savedPos = null;
      TH.store.remove(POS_KEY);
      applyWhenReady();
    };

    TH.store.get(POS_KEY, null).then((pos) => {
      savedPos = pos;
      applyWhenReady();
    });
    addEventListener("resize", applyPosition);
    addEventListener("yt-navigate-finish", applyPosition);

    // --- Drag ---
    // Listen on window in the capture phase so the YouTube player (when the
    // button sits over the video) never gets these events before us.
    let drag = null;
    let suppressClick = false;
    const onFab = (event) => fab.contains(event.target);

    window.addEventListener(
      "mousedown",
      (event) => {
        if (onFab(event)) event.stopPropagation();
      },
      true
    );

    window.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0 || !onFab(event)) return;
        event.preventDefault();
        event.stopPropagation();
        const rect = fab.getBoundingClientRect();
        drag = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
        try {
          fab.setPointerCapture(event.pointerId);
        } catch (e) {}
      },
      true
    );

    window.addEventListener(
      "pointermove",
      (event) => {
        if (!drag) return;
        event.stopPropagation();
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        if (!drag.moved) {
          drag.moved = true;
          panel.hidden = true;
          widget.classList.remove("th-docked");
          widget.classList.add("th-dragging");
        }
        place(drag.left + dx, drag.top + dy);
      },
      true
    );

    const endDrag = (event) => {
      if (!drag) return;
      event.stopPropagation();
      if (drag.moved) {
        const rect = fab.getBoundingClientRect();
        savedPos = { left: rect.left, top: rect.top };
        TH.store.set(POS_KEY, savedPos);
        suppressClick = true;
      }
      widget.classList.remove("th-dragging");
      drag = null;
    };
    window.addEventListener("pointerup", endDrag, true);
    window.addEventListener("pointercancel", endDrag, true);

    // --- Open / close ---
    fab.addEventListener("click", () => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      updatePanelSide();
      panel.hidden = !panel.hidden;
    });

    document.addEventListener("click", (event) => {
      if (!panel.hidden && !widget.contains(event.target)) panel.hidden = true;
    });
  };

  if (document.body) buildWidget();
  else document.addEventListener("DOMContentLoaded", buildWidget);
})();
