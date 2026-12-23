#!/usr/bin/env python3
"""Build the Content-Security-Policy and keep it in step with the pages.

The policy allows no inline script at all. The three pages each carry one
small bootstrap in the head -- it has to run before the body parses, so it
cannot be moved to a file without costing a blocking request before first
paint -- and those are permitted by hash instead.

That is the trap this script exists to close. Edit a bootstrap by a single
character and its hash changes; the browser then silently refuses to run it,
the backdrop choice and the `js` class never get applied, and nothing in the
build says a word. So the policy is generated from the pages rather than
written by hand, and `--check` fails the moment the two drift apart.

usage:
  csp-hashes.py            rewrite the policy in vercel.json
  csp-hashes.py --check    exit 1 if vercel.json is out of date
"""
import base64, hashlib, io, json, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
PAGES = ("index.html", "privacy.html", "404.html")
VERCEL = os.path.join(ROOT, "vercel.json")

# Everything the page actually reaches for, and nothing else. Images, fonts,
# styles, scripts and every fetch are same-origin -- the Twitch, Riot and
# Last.fm pictures are proxied through /api/img so no third party is contacted
# to draw the page, and Vercel serves its analytics from /_vercel. That leaves
# the three embed hosts as the only outside sources in the whole policy.
DIRECTIVES = [
    ("default-src", ["'self'"]),
    ("script-src", ["'self'", "<hashes>"]),
    ("style-src", ["'self'"]),
    ("img-src", ["'self'"]),
    ("font-src", ["'self'"]),
    ("connect-src", ["'self'"]),
    ("manifest-src", ["'self'"]),
    # 'self' covers the two iframes that start with an empty src, which
    # resolves to about:blank.
    # clips.twitch.tv is its own origin: clip embeds are not served by
    # player.twitch.tv, so the clip cards need it named here.
    ("frame-src", ["'self'", "https://clips.twitch.tv", "https://itzon.tv",
                   "https://player.twitch.tv", "https://www.twitch.tv"]),
    ("frame-ancestors", ["'self'"]),
    ("base-uri", ["'none'"]),
    ("object-src", ["'none'"]),
    ("form-action", ["'none'"]),
    ("media-src", ["'self'"]),
    ("worker-src", ["'none'"]),
]

INLINE = re.compile(r"<script(?![^>]*\bsrc=)([^>]*)>(.*?)</script>", re.S)


def hashes():
    """Every executable inline script across the pages, as CSP hash tokens."""
    found = []
    for name in PAGES:
        path = os.path.join(ROOT, "public", name)
        html = io.open(path, encoding="utf-8").read()
        for attrs, body in INLINE.findall(html):
            if "application/ld+json" in attrs:
                continue          # data, never executed, never hashed
            digest = hashlib.sha256(body.encode("utf-8")).digest()
            token = "'sha256-%s'" % base64.b64encode(digest).decode()
            if token not in found:
                found.append(token)
    if not found:
        sys.exit("ERROR: no inline scripts found -- has the markup moved?")
    return sorted(found)


def policy():
    out = []
    for name, sources in DIRECTIVES:
        parts = []
        for s in sources:
            parts.extend(hashes() if s == "<hashes>" else [s])
        out.append(name + " " + " ".join(parts))
    return "; ".join(out)


def main():
    want = policy()
    cfg = json.load(io.open(VERCEL, encoding="utf-8"))
    rule = next((r for r in cfg["headers"] if r["source"] == "/(.*)"), None)
    if rule is None:
        sys.exit("ERROR: no global header rule in vercel.json to put the policy in")
    header = next((h for h in rule["headers"]
                   if h["key"] == "Content-Security-Policy"), None)

    if "--check" in sys.argv:
        if header is None:
            sys.exit("ERROR: vercel.json has no Content-Security-Policy")
        if header["value"] != want:
            sys.exit("ERROR: the policy in vercel.json no longer matches the pages.\n"
                     "       Run csp-hashes.py to regenerate it.\n"
                     f"  have: {header['value']}\n"
                     f"  want: {want}")
        print("CSP is in step with the pages")
        return

    if header is None:
        rule["headers"].append({"key": "Content-Security-Policy", "value": want})
    else:
        header["value"] = want
    io.open(VERCEL, "w", encoding="utf-8").write(json.dumps(cfg, indent=2) + "\n")
    print("wrote the policy into vercel.json")
    for token in hashes():
        print("  inline script allowed:", token)


if __name__ == "__main__":
    main()
