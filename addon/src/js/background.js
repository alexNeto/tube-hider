// Burn: removes YouTube cookies (also in private windows) and site data.
const YT_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"];

const removeCookies = async (storeId) => {
  const query = { domain: "youtube.com", storeId };
  let cookies;
  try {
    cookies = await browser.cookies.getAll({ ...query, firstPartyDomain: null, partitionKey: {} });
  } catch (e) {
    cookies = await browser.cookies.getAll(query);
  }

  await Promise.all(
    cookies.map((cookie) => {
      const host = cookie.domain.replace(/^\./, "");
      const details = {
        url: `http${cookie.secure ? "s" : ""}://${host}${cookie.path}`,
        name: cookie.name,
        storeId: cookie.storeId,
      };
      if (cookie.firstPartyDomain !== undefined) details.firstPartyDomain = cookie.firstPartyDomain;
      if (cookie.partitionKey) details.partitionKey = cookie.partitionKey;
      return browser.cookies.remove(details).catch(() => {});
    })
  );
};

const removeSiteData = async () => {
  for (const type of ["localStorage", "indexedDB", "serviceWorkers"]) {
    try {
      await browser.browsingData.remove({ hostnames: YT_HOSTS }, { [type]: true });
    } catch (e) {}
  }
};

browser.runtime.onMessage.addListener((message, sender) => {
  if (!message || message.type !== "burn") return undefined;
  const tab = sender.tab || {};
  return Promise.all([
    removeCookies(tab.cookieStoreId),
    tab.incognito ? null : removeSiteData(),
  ]).then(() => ({ ok: true }));
});
