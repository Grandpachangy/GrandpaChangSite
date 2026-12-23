# GrandpaChang site

Shows a live banner + embedded player whenever twitch.tv/grandpachang is live, and a grid of recent VODs embedded via Twitch's own player (no re-encoding, so no quality/audio loss).

## 1. Create a Twitch developer app

1. Go to https://dev.twitch.tv/console/apps and log in with your Twitch account.
2. Click **Register Your Application**.
3. Fill in:
   - **Name**: anything unique, e.g. `GrandpaChang Site`
   - **OAuth Redirect URLs**: `http://localhost:3000` (not actually used for this flow, but required by the form)
   - **Category**: `Website Integration`
4. Click **Create**, then open the app and click **New Secret** to generate a Client Secret.
5. Copy the **Client ID** and **Client Secret**.

## 2. Configure environment variables

Copy `.env.example` to `.env` and fill in the values from step 1:

```bash
cp .env.example .env
```

```
TWITCH_CLIENT_ID=xxxxxxxxxxxx
TWITCH_CLIENT_SECRET=xxxxxxxxxxxx
```

Never commit `.env` — it's already in `.gitignore`.

## 3. Run locally

```bash
npm install
npm run dev
```

This runs `vercel dev`, which serves `public/` as static files and `api/*.js` as serverless functions on `http://localhost:3000`.

## 4. Deploy (when ready)

```bash
npx vercel
```

Follow the prompts, then add `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` as Environment Variables in the Vercel project dashboard (Settings → Environment Variables) before your first production deploy.

## Git hooks

Once per clone:

```bash
git config core.hooksPath .githooks
```

That enables `.githooks/pre-commit`, which refuses a commit whose
Content-Security-Policy has drifted from the pages it protects.

The policy in `vercel.json` permits the three inline bootstraps by sha256
hash. Edit one by a single character without regenerating, and the browser
silently refuses to run it -- there is no build error and no console warning
on the way in, just a page that has quietly lost its `js` class and its
backdrop. The hook is the only thing that catches it.

To regenerate the policy by hand after editing a bootstrap:

```bash
./csp-hashes.py
```

Then stage `vercel.json` along with the page. `./csp-hashes.py --check`
reports drift without rewriting anything, and is what the hook runs.

## Asset caching

Vercel serves everything in `public/` with `max-age=0, must-revalidate` by
default, so every repeat visit revalidates every file before rendering.
`vercel.json` overrides that, and the split is deliberate (JSON can't carry
comments, hence this note):

| Files | Policy | Why |
| --- | --- | --- |
| `fonts/*` | 1 year, `immutable` | Never edited in place. Changing a face means a new filename. |
| `.svg .png .ico .webmanifest` | 1 week, then 30 days `stale-while-revalidate` | Generated art and icons. Rarely change, and a stale week is harmless. |
| `.jpg .jpeg .webp .avif` | 1 day, then 1 week `stale-while-revalidate` | `avatar.jpg` and `og.jpg` are the ones most likely to be swapped, so the staleness window is short. |

`index.html`, `style.css` and `script.js` are deliberately **left revalidating**.
They aren't content-hashed, so caching them would mean a deploy doesn't reach
returning visitors until the cache expires — and a stale stylesheet against
fresh markup renders broken. A 304 on those is cheap; the win here is the
fonts, the eight branch SVGs and the icons.

## Icons

There are **two** SVG sources, because two platforms refuse a rounded icon.

`public/favicon.svg` — rounded corners, transparent outside them. Feeds the
browser tab and the manifest's ordinary entries:

```
sips -s format png --resampleWidth 32  public/favicon.svg --out public/favicon-32.png
sips -s format png --resampleWidth 192 public/favicon.svg --out public/icon-192.png
sips -s format png --resampleWidth 512 public/favicon.svg --out public/icon-512.png
```

`public/icon-square.svg` — the same mark, full bleed, no transparency at all:

```
sips -s format png --resampleWidth 180 public/icon-square.svg --out public/apple-touch-icon.png
sips -s format png --resampleWidth 512 public/icon-square.svg --out public/icon-512-maskable.png
```

iOS rounds `apple-touch-icon` itself, and Android masks the `maskable` entry to
the launcher's own shape. Give either one corners that are already rounded and
transparent and you get double-rounded edges or black corners. The maskable
icon also has to keep anything important inside the middle 80% — the star
spans about 48% of the width, centred, so it clears that comfortably.

Edit the SVGs, never a PNG, and **keep the two SVGs in step by hand**: a change
to one is a change to both. Each PNG is rendered at its own size rather than
downscaled from one big render, which keeps the 32px edges crisp.

To confirm a render did what you meant: `apple-touch-icon.png` and
`icon-512-maskable.png` must have no transparent pixels anywhere, and the other
three must have transparent corners.

Two things that bite:

- **`sips` fails silently if you redirect its output.** An invalid SVG leaves
  the old PNG in place and reports nothing useful, so the icon looks
  unchanged and nothing says why. Check the files actually changed.
- **XML forbids `--` inside a comment.** Writing CSS variable names like
  `--void` in the SVG's comment makes the file unparseable — by `sips` and by
  every browser. The comment spells them without the leading dashes for this
  reason.

The colours are the theme's, so the icon tracks `:root` in `style.css`. If the
palette changes, the icon has to be regenerated: nothing automates that.

## Notes on ads

Twitch's embedded player doesn't expose a parameter to disable ads — ad insertion is controlled by Twitch's own backend based on your channel's monetization settings, not by embedding sites. There's no supported way for this site to suppress them.

## Player and chat

The live endpoint checks Twitch and the public ITZon JSON badge independently.
A null source indicates an unavailable check. The browser keeps its previous
state for that source. ITZon is preferred when both are live. Switching to
Twitch puts the site's controls below its iframe. Use /?preview to exercise
the two-source layout without a broadcast.

For an optional MP4, put a public file in public/media/ and add an entry to
the catalogue array in public/recordings.js. For example, use

    { kind: "clip", src: "/media/example.mp4", title: "Example",
      date: "2026-12-23T10:00:00Z", label: "0:24", poster: "/media/example.jpg" }

Use kind "vod" for the VOD carousel. Poster and label are optional. Clip
dates determine the 7-day and 30-day filters. Use browser-compatible MP4
with H.264 and AAC. The site and repository are public. Only add files you
intend to publish. Twitch recordings continue to use official embeds.

After changes, run python3 csp-hashes.py --check and node --test tests/live.test.js.
Check chat as a signed-in broadcaster in the affected browsers before release.
