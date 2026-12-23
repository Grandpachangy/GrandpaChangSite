// One real page per clip, so a shared clip link previews as that clip.
//
// The home page builds its cards in the browser, which a scraper never sees:
// it reads the HTML as delivered and stops. So every clip posted anywhere got
// the same site-wide card, saying nothing about what was being shared. Open
// Graph tags have to be present in the markup as it arrives, which means this
// page is rendered here rather than assembled on the client.
//
// No image is composed. og:image points at the clip's own Twitch thumbnail
// through api/img.js, which already serves that host for the cards on the home
// page -- the preview is a picture Twitch made, and generating one would be
// work for a worse result.
//
// Served from /clip/<id> by the rewrite in vercel.json.

const { twitchFetch } = require("./_twitch");
const { proxiedImage } = require("./_img");
const { ownOrigin } = require("./_origin");

// Twitch clip slugs are words joined by hyphens, with the odd underscore.
// Checked before the id reaches the API call or the markup: it arrives in a
// URL, it is echoed back into the page, and being shaped like a slug is not a
// reason to trust it.
const CLIP_ID = /^[A-Za-z0-9_-]{1,100}$/;

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// Clip titles are written by whoever made the clip -- not by the broadcaster --
// so every one is a stranger's text landing in both an attribute and a text
// node. Everything interpolated below goes through this, with no exceptions.
function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

function formatCount(n) {
  if (!Number.isFinite(n)) return "0";
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1000) return Math.round(n / 1000) + "K";
  return String(n);
}

function formatDate(iso) {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return "";
  return new Date(t).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function page({ title, description, head, body, origin }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="icon" href="/favicon.svg" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="stylesheet" href="/style.css" />
<meta property="og:site_name" content="GrandpaChang" />
<meta name="theme-color" content="#050506" />
${head}
</head>
<body>
<main class="clip-page">
${body}
</main>
</body>
</html>
`;
}

function notFound(origin) {
  return page({
    origin,
    title: "Clip not found | GrandpaChang",
    description: "That clip is no longer available.",
    // Deliberately no og:image and a robots exclusion: an expired clip should
    // not accumulate link previews or sit in an index.
    head: '<meta name="robots" content="noindex" />',
    body: `  <a class="clip-page__back" href="/">&larr; GrandpaChang</a>
  <h1 class="clip-page__title">Clip not found</h1>
  <p class="clip-page__meta">It may have been deleted, or the link may be wrong.</p>`,
  });
}

module.exports = async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).end();
    return;
  }

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  const origin = ownOrigin(req);
  const id = (req.query && req.query.id) || "";

  if (typeof id !== "string" || !CLIP_ID.test(id)) {
    // Same page as a missing clip. A malformed id and a deleted one are the
    // same thing to whoever followed the link, and saying which is which only
    // tells a prober that their guess was well-formed.
    res.setHeader("Cache-Control", "public, s-maxage=3600");
    res.status(404).end(notFound(origin));
    return;
  }

  let clip = null;
  try {
    const data = await twitchFetch(`/clips?id=${encodeURIComponent(id)}`);
    clip = (data && data.data && data.data[0]) || null;
  } catch (err) {
    console.error("clip page: Twitch lookup failed:", err);
    // Not cached: this is our failure, not a verdict about the clip, and a
    // cached 503 would keep a working clip broken for everyone who follows.
    res.setHeader("Cache-Control", "no-store");
    res.status(503).end(notFound(origin));
    return;
  }

  if (!clip) {
    res.setHeader("Cache-Control", "public, s-maxage=3600");
    res.status(404).end(notFound(origin));
    return;
  }

  const title = clip.title || "Clip";
  const creator = clip.creator_name || "someone";
  const meta = [
    `Clipped by ${creator}`,
    `${formatCount(clip.view_count)} views`,
    formatDate(clip.created_at),
  ].filter(Boolean).join(" \u00b7 ");

  const thumb = proxiedImage(clip.thumbnail_url);
  // og:image has to be absolute -- a scraper resolves it against nothing. With
  // no origin to build one from, the tag is dropped rather than emitted
  // relative, which would render as a broken preview instead of a plain one.
  const ogImage = origin && thumb ? `${origin}${thumb}` : null;
  const canonical = origin ? `${origin}/clip/${encodeURIComponent(id)}` : null;

  const head = [
    '<meta property="og:type" content="video.other" />',
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(meta)}" />`,
    canonical ? `<link rel="canonical" href="${esc(canonical)}" />` : "",
    canonical ? `<meta property="og:url" content="${esc(canonical)}" />` : "",
    ogImage ? `<meta property="og:image" content="${esc(ogImage)}" />` : "",
    ogImage ? '<meta name="twitter:card" content="summary_large_image" />'
            : '<meta name="twitter:card" content="summary" />',
  ].filter(Boolean).join("\n");

  const poster = thumb
    ? `<img src="${esc(thumb)}" alt="" width="1280" height="720" />`
    : "";

  const body = `  <a class="clip-page__back" href="/">&larr; GrandpaChang</a>
  <h1 class="clip-page__title">${esc(title)}</h1>
  <p class="clip-page__meta">${esc(meta)}</p>
  <div class="clip-page__stage" id="clip-stage" data-clip-id="${esc(id)}">
${poster}
    <button type="button" class="clip-page__play" id="clip-play" aria-label="Play this clip">&#9654;</button>
  </div>
  <p class="clip-page__note">
    Plays from Twitch, and nothing is loaded from them until you press play.
    <a href="${esc(clip.url || "https://twitch.tv/grandpachang")}" target="_blank" rel="noopener">Watch on Twitch &#8599;</a>
  </p>
  <script src="/clip.js" defer></script>`;

  // Ten minutes at the edge. The title and creator never change; only the view
  // count drifts, and nobody is refreshing a clip page to watch it tick.
  res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=3600");
  if (req.method === "HEAD") {
    res.status(200).end();
    return;
  }
  res.status(200).end(page({
    origin,
    title: `${title} | GrandpaChang`,
    description: meta,
    head,
    body,
  }));
};
