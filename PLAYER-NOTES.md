# Notes for the unified player work

Written for whoever builds the player container on `codex/custom-player`. Only
the parts of this repo that will bite you — not a tour of the codebase.

## The Content-Security-Policy is generated, not written

`vercel.json` is **output**. The source of truth is the `DIRECTIVES` table in
[`csp-hashes.py`](csp-hashes.py). Edit `vercel.json` by hand and it will look
correct, work once, and then fail the next commit anybody makes:
`.githooks/pre-commit` runs `csp-hashes.py --check` and refuses the commit when
the file and the pages have drifted.

```
csp-hashes.py --check    # exit 1 if vercel.json is stale
csp-hashes.py --write    # regenerate it
```

So: change the Python table, run `--write`, commit both.

## The current policy blocks every non-iframe source

As of this branch, two directives stop the player dead:

```
media-src 'none'
worker-src 'none'
```

`media-src 'none'` forbids **all** media, same-origin files included. Concretely:

| Source | What happens today | What it needs |
|---|---|---|
| `<video>` + local `.mp4` | blocked | `media-src 'self'` (plus the CDN origin if the file is hosted elsewhere) |
| `.m3u8` native in Safari | blocked | `media-src` widened to the segment origin |
| HLS via hls.js | blocked three ways | `media-src blob:` for the MSE blob URL, the segment origin in `connect-src`, and `worker-src blob:` for the transmuxing worker |

A CSP media block is quiet — the element just never plays, and the only sign is
a violation line in the console. Budget a minute to open devtools before
assuming the player logic is wrong.

## hls.js cannot come from a CDN

`script-src` is `'self'` plus three pinned sha256 hashes and nothing else.
There is no third-party JavaScript anywhere on this site and no
`'unsafe-inline'`. If hls.js is the answer, it has to be vendored into
`public/` and served same-origin.

## Inline scripts are hash-pinned

`csp-hashes.py` hashes every inline `<script>` in `index.html`,
`privacy.html` and `404.html` (`PAGES` in that file). Change one character
inside one of those blocks and the browser silently refuses to run it — which
is exactly why the hashes are generated rather than hand-maintained. After any
edit to an inline script in those three pages, run `--write`.

Editing visible prose does **not** require this. Only `<script>` contents.
Script tags with a `src` are not hashed, and `application/ld+json` is skipped
as data.

A new page that is not in `PAGES` gets no hashes at all, so its scripts must
live in external files. That is why [`public/clip.js`](public/clip.js) is a
file rather than inline on the clip page.

## Pictures never come from a third party

Twitch, Riot and Last.fm images are fetched through `/api/img`
([`api/_img.js`](api/_img.js)) against an `ALLOWED_HOSTS` allowlist, so no
outside host is contacted to draw the page and no visitor IP is handed to
Twitch. `proxiedImage()` returns `null` for a host that is not on the list.

If the player shows a poster frame or thumbnail from a new host, add that host
to the allowlist rather than pointing an `<img>` straight at it — `img-src` is
`'self'` and will block it regardless.

## Embeds load on click, never on page load

A card's player stays empty until someone presses it. That click is the
consent for that one embed; nothing contacts Twitch before it. Please keep the
unified container on the same footing — an autoloading iframe would hand every
visitor's IP to Twitch whether or not they ever pressed play.

`frame-src` already names the four embed hosts:

```
frame-src 'self' https://clips.twitch.tv https://itzon.tv
          https://player.twitch.tv https://www.twitch.tv
```

`'self'` is there because two iframes start with an empty `src`, which resolves
to `about:blank`.

## Twitch embeds need the real hostname

A Twitch embed is rejected when its `parent` does not match the page it is
actually on. `public/clip.js` reads `location.hostname` instead of a baked-in
domain so embeds keep working on Vercel preview deployments. Worth copying.

## Watch the perf tiers

`public/sky.js` steps the site down through rungs (`perf-flat`, `perf-calm`,
`perf-bare`) on weaker machines. Any new blurred surface needs a matching
`.perf-flat` rule in `public/style.css`, or it will keep compositing on exactly
the machines that can least afford it.

## Palette

`:root` in `public/style.css` is a monochrome ink scale plus one violet accent.
`--live-red` is reserved for live state — a player chrome element borrowing it
would read as "live" when it isn't.
