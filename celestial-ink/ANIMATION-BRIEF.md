# Celestial Ink: brief for Claude Code

This folder holds the source files for the site's Celestial Ink theme and its wallpaper. It sits outside `public/`, so none of it is deployed. Copy into `public/` only what the site actually serves.

## What is already live

- `public/celestial-desktop.jpg`, `.avif`, `-2x.avif` and `public/celestial-mobile.jpg`, `.avif` are flat renders of the current wallpaper (with the hooded angel), used as the page backdrop in `public/style.css` (around lines 246–300).
- The fonts (Cinzel, Jost and JetBrains Mono) are self-hosted in `public/fonts/`.
- The theme tokens (`--bg`, `--ink`, `--nebula` and so on) are already in `public/style.css`.

Keep the flat images as the fallback and the first paint. The animation goes on top of them.

## Files here

| File | What it is |
| --- | --- |
| `celestial-ink-desktop.svg` | Vector wallpaper, viewBox 1920×1080, about 1.2 MB, split into named layers |
| `celestial-ink-mobile.svg` | Vector wallpaper, viewBox 645×1398, about 0.7 MB, same layers |
| `generate_wallpaper.py` | The script that draws both: `python3 generate_wallpaper.py desktop out.svg [seed]` (seed 7 is the live art). Render with `rsvg-convert -w 3840 out.svg -o out.png` |
| `tokens.json` | Design tokens: colours for both themes, type, spacing, radius, shadow |
| `components.css` | The theme's ready-made component classes (`.ci-btn`, `.ci-card`, `.ci-code`, `.ci-nav`, `.ci-backdrop` …) |
| `BRAND.md` | The brand book: voice, colour roles, type, do and don't |

## Layers in each SVG

These are top-level `<g id>` groups, listed in paint order:

`milky-way`, `starfield`, `sky-arcs`, `sun`, `compass`, `planets`, `constellations`, `orrery`, `wing-right`, `wing-left`, `figure`, `falling-feathers`, `sparkles`, `film-grain`

Inside `figure` are `crescent` (the moon held at the chest), `halo-ring` and `pendant` (the dotted line and star below the hem).

## Pivot points (in viewBox units)

| Point | Desktop (1920×1080) | Mobile (645×1398) |
| --- | --- | --- |
| Orrery and emblem centre | 1180, 560 | 322, 720 |
| Right wing shoulder | 1216, 528 | 342, 702 |
| Left wing shoulder | 1144, 528 | 302, 702 |
| Halo centre | 1180, 384 | 322, 622 |
| Crescent | 1180, 590 | 322, 737 |

Use `transform-box: view-box` with these as `transform-origin`.

## Intended motion

Everything is slow, calm and looping. Nothing should draw the eye away from the page content.

1. **Stars twinkle.** Pick 30–60 elements in `sparkles` and fade their opacity between 0.5 and 1 over 3–7 s, each with a random delay. Do not animate the thousands of circles in `starfield`.
2. **The orrery turns.** Rotate `orrery` once every 240 s around the emblem centre, linear and infinite.
3. **The wings breathe.** Rotate `wing-right` from 0° to −2.5° and `wing-left` from 0° to 2.5° around their shoulders, over 6 s, ease-in-out, alternating.
4. **The angel floats.** Move `figure` and both wings together, translating y by 0 to −6 units over 6 s, in sync with the breathing.
5. **The halo glows.** Pulse the opacity of `halo-ring` between 0.75 and 1 over 4 s.
6. **The eyes flicker.** Every 8–12 s, briefly dip the two eye-light ellipses in `figure` (the small `rx`/`ry` ellipses near the hood) to opacity 0.3 for about 150 ms.
7. **Feathers fall.** Drift the paths in `falling-feathers` down about 40 units and fade them out over 12–18 s, then reset. Stagger them.

## Constraints

- **Performance.** Don't inline the whole 1.2 MB SVG into `index.html`. Two options:
  - **Recommended:** keep the static backdrop image for `milky-way`, `starfield`, `sky-arcs`, `sun`, `compass`, `planets`, `constellations` and `film-grain`. Add `generate_wallpaper.py` flags that emit (a) a render without the animated layers, to become the new backdrop image (export to AVIF and JPEG like the current files), and (b) a small overlay SVG holding only `orrery`, the wings, `figure`, `falling-feathers` and `sparkles`. Inline (b), positioned over the backdrop with the same `viewBox` and `preserveAspectRatio="xMidYMid slice"` so the two stay registered.
  - **Simpler:** embed the full SVG with `<object>` or `<img>` (no animation via `<img>`), and accept the weight.
- Animate only `transform` and `opacity`. Add `will-change` only to the wing and figure groups.
- Under `@media (prefers-reduced-motion: reduce)`, show the static image only, with no overlay animation.
- Pause the animation when the tab is hidden (`document.visibilitychange`) or the hero is off screen (`IntersectionObserver`).
- Use the mobile SVG and its pivots below 600px, matching the current breakpoint in `style.css`.
- Keep text readable: the existing veil over the backdrop stays, and nothing animated passes behind body text.
- Test with `npm run dev` (vercel dev) on desktop and at a phone width.
