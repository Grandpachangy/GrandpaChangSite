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

function ownOrigin(req) {
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  return SITE_HOSTS.has(host) ? `https://${host}` : null;
}

module.exports = { SITE_HOSTS, ownOrigin };
