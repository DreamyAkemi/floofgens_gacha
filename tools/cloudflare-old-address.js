// The OLD address (floofgens-gacha.erlyndoe.workers.dev), kept alive as a forwarding page after the game moved to
// floofquest.erlyndoe.workers.dev. Not part of the game: paste it into a Cloudflare Worker named "floofgens-gacha"
// (Workers & Pages -> Create -> Worker -> Edit code) once the game's own Worker has been renamed to "floofquest".
//
// A visit to a page: a tiny page reads this browser's FloofQuest saves (best scores, skins, sound, Studio edits), then opens the
// same page on the new address with them in the link (#carry=...). js/carry-over.js on the new address stores them.
// Anything else (pictures, scripts, sounds): a permanent redirect to the same file on the new address.
const NEW_HOST = "floofquest.erlyndoe.workers.dev";

const page = target => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>FloofQuest has moved</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;display:grid;place-items:center;height:100vh;background:#2a1a0e;color:#f3e3c3;font:16px system-ui,sans-serif;text-align:center}a{color:#f2d48a}</style>
</head><body><div><h1>FloofQuest has moved!</h1><p>Taking you to the new address with your saves…</p>
<p><a id="go" href="${target}">Click here if nothing happens</a></p></div>
<script>
(() => {
  const target = ${JSON.stringify(target)};
  let carry = "";
  try {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (/^(floofquest-|fq-|fg-)/.test(k)) data[k] = localStorage.getItem(k);
    }
    if (Object.keys(data).length) {
      const bytes = new TextEncoder().encode(JSON.stringify(data));
      let bin = ""; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
      carry = "carry=" + btoa(bin).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
    }
  } catch (e) { /* no saves readable: just go */ }
  const url = new URL(target);
  url.hash = carry ? (url.hash ? url.hash + "&" : "#") + carry : url.hash;
  document.getElementById("go").href = url.toString();
  location.replace(url.toString());
})();
</script></body></html>`;

export default {
  async fetch(request) {
    const url = new URL(request.url);
    url.hostname = NEW_HOST;
    url.port = "";
    const wantsPage = (request.headers.get("Accept") || "").includes("text/html");
    if (request.method === "GET" && wantsPage)
      return new Response(page(url.toString()), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    return Response.redirect(url.toString(), 301);
  },
};
