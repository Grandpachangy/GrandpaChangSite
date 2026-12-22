// The link-preview image, chosen by whether the stream is actually live.
//
// A static card is the same picture whether he is mid-stream or asleep, which
// is a wasted chance every time the site gets posted in a Discord. This serves
// one of two pre-rendered cards instead (see og-card/build-og.sh).
//
// Worth knowing before judging it: scrapers cache preview images hard, and the
// page's meta tag is a fixed URL, so there is no way to bust that cache from
// here. A link posted shortly after a cached scrape can show the wrong state.
// Both cards are therefore designed to stand on their own -- the live one adds
// a badge rather than being the only presentable version -- and the rule below
// is to never claim LIVE unless Twitch has just confirmed it. Showing offline
// during a stream costs a little; showing LIVE to someone who then arrives at
// a dead channel costs more.

const { CHANNEL_LOGIN, twitchFetch } = require("./_twitch");

const LIVE_CARD = "/og-live.jpg";
const OFFLINE_CARD = "/og-offline.jpg";

// Scrapers give a page a short budget and move on. If Twitch is slow we would
// rather serve the offline card at once than risk the preview being dropped.
const TWITCH_BUDGET_MS = 1500;

// A ceiling on something going wrong upstream, as in api/img.js. The cards are
// a couple of hundred kilobytes.
const MAX_CARD_BYTES = 5 * 1024 * 1024;

// The card is a static file on this same deployment, so where it lives is ours
// to know rather than the request's to tell us. x-forwarded-host and Host both
// arrive from outside: trusting them let a crafted header point the fetch below
// at another server and have its bytes served back under this origin, as the
// site's own link preview. VERCEL_URL is the deployment's real host; the
// allowlist is the fallback for running this anywhere that does not set it.
const SITE_HOSTS = new Set(["grandpachang.com", "www.grandpachang.com"]);

function ownOrigin(req) {
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  return SITE_HOSTS.has(host) ? `https://${host}` : null;
}

async function isLive() {
  try {
    const result = await Promise.race([
      twitchFetch(`/streams?user_login=${CHANNEL_LOGIN}`),
      new Promise((resolve) => setTimeout(() => resolve(null), TWITCH_BUDGET_MS)),
    ]);
    return Boolean(result && result.data && result.data[0]);
  } catch (err) {
    console.error("og: live lookup failed, serving the offline card:", err);
    return false;
  }
}

module.exports = async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).end();
    return;
  }

  const card = (await isLive()) ? LIVE_CARD : OFFLINE_CARD;

  // Five minutes at the edge means a stream going live shows up quickly while
  // the Twitch call above runs a few times an hour rather than once a scrape.
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  res.setHeader("Content-Type", "image/jpeg");

  const origin = ownOrigin(req);

  if (!origin) {
    res.status(302).setHeader("Location", card);
    res.end();
    return;
  }

  try {
    // Served as bytes rather than as a redirect: every scraper can read an
    // image, not every scraper follows a redirect to one.
    const upstream = await fetch(`${origin}${card}`);
    if (!upstream.ok) throw new Error(`card fetch failed: ${upstream.status}`);
    // Only an image goes back out, and only one of a sane size -- both checks
    // as in api/img.js. Without them the body was buffered whole before
    // anything about it had been established.
    const type = upstream.headers.get("content-type") || "";
    if (!type.startsWith("image/")) throw new Error(`card is not an image: ${type}`);
    const declared = Number(upstream.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_CARD_BYTES) {
      throw new Error(`card too large: ${declared}`);
    }
    const body = Buffer.from(await upstream.arrayBuffer());
    if (body.length > MAX_CARD_BYTES) throw new Error(`card too large: ${body.length}`);
    res.setHeader("Content-Length", String(body.length));
    if (req.method === "HEAD") {
      res.status(200).end();
      return;
    }
    res.status(200).end(body);
  } catch (err) {
    // The card is a static file on the same deployment, so this should not
    // happen -- but a preview that redirects beats no preview at all.
    console.error("og: could not read the card, redirecting instead:", err);
    res.writeHead(302, { Location: card });
    res.end();
  }
};
