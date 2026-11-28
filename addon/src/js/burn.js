// Wipes everything YouTube knows about this session, then starts fresh.
(() => {
  const steps = [
    () => localStorage.clear(),
    () => sessionStorage.clear(),
    async () => {
      const databases = await indexedDB.databases();
      databases.forEach((db) => db.name && indexedDB.deleteDatabase(db.name));
    },
    async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    },
    async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    },
    // Cookies are removed by background.js (content scripts can't reach them all).
    () => browser.runtime.sendMessage({ type: "burn" }),
  ];

  TH.burnSession = async () => {
    for (const step of steps) {
      try {
        await step();
      } catch (e) {}
    }
    location.replace("https://www.youtube.com/");
  };
})();
