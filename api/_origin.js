// Where this deployment actually lives.
//
// x-forwarded-host and Host both arrive from outside. Trusting either lets a
// crafted header point a server-side fetch at another machine and have its
// bytes served back under this origin -- which is how api/og.js could once
// have been made to serve someone else's picture as the site's link preview.
// VERCEL_URL is the deployment's real host, set by the platform and not by the
// request; the allowlist is the fallback for running this anywhere that does
// not set it.
//
// Shared rather than copied: two endpoints now need an absolute URL of their
// own, and a security check that exists twice is one that eventually only gets
// fixed once. Any further domain the site serves on has to be added here.

const SITE_HOSTS = new Set(["grandpachang.com", "www.grandpachang.com"]);

// For fetching something on this same deployment -- see api/og.js. Not for
// anything that ends up in the page; use publicOrigin for that.
function ownOrigin(req) {
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  return SITE_HOSTS.has(host) ? `https://${host}` : null;
}

// The domain the site is actually served on, for URLs that leave the building:
// canonical, og:url, og:image. VERCEL_URL is wrong for these -- it is the
// hostname of one deployment (grandpa-chang-...-projects.vercel.app), which
// changes every push and which no link preview or search result should ever
// show. A canonical URL is canonical precisely because it does not depend on
// which machine answered, so this takes no input from the request at all.
const CANONICAL_HOST = process.env.SITE_CANONICAL_HOST || "grandpachang.com";

function publicOrigin() {
  return `https://${CANONICAL_HOST}`;
}

module.exports = { SITE_HOSTS, ownOrigin, publicOrigin };
