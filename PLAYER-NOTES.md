# Constraints worth knowing before changing the player or the pages

Written during the unified-player work and kept because the rules outlive it.
Line numbers are against `main` and will drift; the quoted code is the durable
part.

## The Content-Security-Policy is generated, not written

`vercel.json` is **output**. The source of truth is the `DIRECTIVES` table in
[`csp-hashes.py`](csp-hashes.py). Edit `vercel.json` by hand and it will look
correct, work once, and then fail the next commit anybody makes:
`.githooks/pre-commit` runs `csp-hashes.py --check` and refuses the commit when
the file and the pages have drifted.

```
./csp-hashes.py --check    # exit 1 if vercel.json is stale
./csp-hashes.py --write    # regenerate it
```

Change the Python table, run `--write`, commit both.

The hook is **opt-in per clone** — `core.hooksPath` lives in `.git/config` and
does not travel. On a fresh checkout:

```
git config core.hooksPath .githooks
```

Without that, nothing stops a stale `vercel.json` from being committed.

## What the policy currently allows

```
media-src 'self'      same-origin mp4 only
worker-src 'none'
connect-src 'self'
script-src 'self' + three sha256 hashes
img-src 'self'
frame-src 'self' + clips.twitch.tv, itzon.tv, player.twitch.tv, www.twitch.tv
```

`media-src 'self'` was opened up from `'none'` so `public/media/*.mp4` can play.
It still allows nothing else:

| Source | Works today | What it would need |
|---|---|---|
| same-origin mp4 | yes | — |
| mp4 on a CDN | no | that origin in `media-src` |
| HLS, native in Safari | no | the segment origin in `media-src` |
| HLS via hls.js | no | `media-src blob:`, the segment origin in `connect-src`, **and** `worker-src blob:` |

A CSP media block is quiet. The element simply never plays and the only sign is
a violation line in the console.

**hls.js could not come from a CDN.** `script-src` is `'self'` plus three
pinned hashes and nothing else — there is no third-party JavaScript anywhere on
this site. It would have to be vendored into `public/`.

## Inline scripts are hash-pinned

`csp-hashes.py` hashes the one inline `<script>` in each of `index.html`,
`privacy.html` and `404.html` (`PAGES`, [csp-hashes.py:22](csp-hashes.py:22)).
Change one character inside one of those blocks and the browser silently
refuses to run it. After any such edit, run `--write`.

Editing visible prose does **not** require this. Only `<script>` contents.
Tags with a `src` are not hashed, and `application/ld+json` is skipped as data.

A new page not in `PAGES` gets no hashes at all, so its scripts must live in
external files. That is why [`public/clip.js`](public/clip.js) and
[`public/recordings.js`](public/recordings.js) are files rather than inline.

## Pictures never come from a third party

Twitch, Riot and Last.fm images are fetched through `/api/img`
([api/_img.js:17](api/_img.js:17)) against an `ALLOWED_HOSTS` allowlist, so no
outside host is contacted to draw the page and no visitor IP is handed to
Twitch. `proxiedImage()` returns `null` for a host not on the list.

New image host? Add it to the allowlist. Pointing an `<img>` straight at it
will be blocked by `img-src 'self'` regardless.

## Embeds load on click, never on page load

Nothing contacts Twitch or ITZon until someone presses a card or a gate button.
[public/script.js:907](public/script.js:907):

```js
// The click on a card is the consent for that one embed, the same bargain
// the gate elsewhere offers: nothing is contacted until it is asked for.
```

The CSP will not enforce this — `frame-src` already permits those hosts, so an
autoloading embed fails open and silently hands every visitor's IP to Twitch.
It is a review check, not a build check.

The consent gate must also stay **mounted across polls**. `checkLive()` runs
every 60 seconds; rebuilding the gate each time throws keyboard focus back to
`<body>`. That regressed once already.

## Twitch embeds need the real hostname

A Twitch embed is rejected when its `parent` does not match the page it is on.
[public/clip.js:21](public/clip.js:21) reads `location.hostname` rather than a
baked-in domain, so embeds keep working on preview deployments.

## Optional MP4 recordings

`public/recordings.js` publishes `window.grandpaRecordings` only after it
initialises successfully, and `script.js` falls back to an inert stub if it
does not. Keep that: the optional player must never be able to take the live
stream down with it.

The catalogue is empty by default
([recordings.js:3](public/recordings.js:3)). To add one, put an H.264/AAC mp4
in `public/media/` and add an entry — see the "Player and chat" section of
[README.md](README.md). Every path goes through `mediaURL()`, which demands a
normalised same-origin `/media/*.mp4`; validate in `play()`, not only when
filtering a list.

**The repository and the site are public.** Anything in `public/media/` is
published.

## Watch the perf tiers

[`public/sky.js`](public/sky.js:169) steps the site down through rungs
(`perf-flat`, `perf-calm`, `perf-bare`) on weaker machines. Any new blurred
surface needs a matching `.perf-flat` rule, or it keeps compositing on exactly
the machines that can least afford it.

There is no blanket `prefers-reduced-motion` rule either — `style.css` opts out
component by component, so a new transition needs its own opt-out.

## Palette

`:root` in [`public/style.css`](public/style.css:69) is a monochrome ink scale
plus one violet accent. `--live-red` is reserved for live state; borrowing it
for player chrome would read as "live" when it is not.

The icons are a separate matter and have their own rules — see the Icons
section of [README.md](README.md). They do **not** update themselves when the
palette changes.
