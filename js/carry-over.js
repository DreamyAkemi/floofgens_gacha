// Moving saves to a new address. Browser saves (best scores, skins, sound, Studio edits) belong to one web address, so when the
// game moved from floofgens-gacha.erlyndoe.workers.dev to floofquest.erlyndoe.workers.dev, the old address became a small page
// (tools/cloudflare-old-address.js) that reads them and opens the new address with them in the link: #carry=<data>.
// This script runs before anything else reads the saves: it stores them here, keeps anything this address already has (the
// higher best score wins), then removes the data from the address bar. Loaded first by index.html and studio/index.html.
(() => {
  const PREFIXES = ["floofquest-", "fq-", "fg-"];   // every key the game and the Studio save
  const m = /[#&]carry=([^&]*)/.exec(location.hash);
  if (!m) return;
  try {
    const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
    const text = new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    const data = JSON.parse(text);
    for (const [key, value] of Object.entries(data)) {
      if (typeof value !== "string" || !PREFIXES.some(p => key.startsWith(p))) continue;
      const here = localStorage.getItem(key);
      if (here === null) localStorage.setItem(key, value);
      else if (key.startsWith("fq-best-") && Number(value) > Number(here)) localStorage.setItem(key, value);   // keep the better score
    }
    localStorage.setItem("floofquest-carried", new Date().toISOString());
  } catch (e) { /* bad or cut-off data: start fresh rather than break the page */ }
  const rest = location.hash.replace(/[#&]carry=[^&]*/, "").replace(/^&/, "#");
  history.replaceState(null, "", location.pathname + location.search + (rest === "#" ? "" : rest));
})();
