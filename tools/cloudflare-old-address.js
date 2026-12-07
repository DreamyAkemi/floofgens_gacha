// The OLD address (floofgens-gacha.erlyndoe.workers.dev), kept alive only so old links still work after the game moved to
// floofquest.erlyndoe.workers.dev. Not part of the game: paste it into a Cloudflare Worker named "floofgens-gacha"
// (Workers & Pages -> Create -> Worker -> Edit code). Every request is sent to the same path on the new address.
// Saves are not carried over: browser saves belong to one address, so players start fresh on the new one.
const NEW_HOST = "floofquest.erlyndoe.workers.dev";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    url.hostname = NEW_HOST;
    url.port = "";
    return Response.redirect(url.toString(), 301);
  },
};
