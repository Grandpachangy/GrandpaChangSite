# Celestial Ink

An engraved star chart for the screen: starlight on void, one quiet nebula accent.

Celestial Ink is a monochrome night theme built from seven reference wallpapers: an astronaut adrift among hand-drawn constellations, a lone figure watching ringed planets, two Milky Way photographs, a dense planetary nebula scene, and two winged figures in ink. It keeps what they share (black fields, white line work, fine engraving and a single source of light) and turns it into a site theme and a pair of original wallpapers.

## The idea

Every screen is a page from an old celestial atlas printed in white ink on black. Line work does the work colour usually does: hairlines divide, double rules frame, dotted lines trace orbits. The ornament is the four-point sparkle, the brightest star on the chart, and it is used sparingly. Colour appears once, as **nebula**, the faint violet cast of the Milky Way, for links and focus.

At the heart of the wallpaper stands an engraved angel: a hooded figure whose face is lost in shadow except for two faint points of light, wings spread wide and a halo above. It holds a crescent moon at its chest and wears a robe embroidered with a constellation. The whole emblem sits inside an astrolabe ring with Roman numerals, orbits and zodiac stations.

## Wallpapers

Two original, procedurally engraved wallpapers live in the **Wallpapers** asset group:

| File | Size | Use |
| --- | --- | --- |
| `celestial-ink-desktop-4k.png` | 3840 × 2160 | Desktop wallpaper and the site's hero background |
| `celestial-ink-mobile.png` | 1290 × 2796 | Phone lock and home screens; the hero background under 600px |
| `celestial-ink-desktop.svg` | 1920 × 1080 vector | Rescale to any size, or edit the layers |
| `celestial-ink-mobile.svg` | 645 × 1398 vector | The same, for portrait |

What is in them: a diagonal Milky Way with dust rifts and around 14,000 stars; an engraved sun with 140 rays; five line-art planets (ringed, cratered moon, banded gas giant, hatched and contour-mapped); a compass rose; dotted great-circle arcs; five constellations; the astrolabe ring with 360 degree ticks; the winged emblem with around 600 hand-barbed feathers; the hooded angel between the wings, with a hatched and draped robe, star embroidery, a scalloped mantle, a tasselled cord and fabric trailing from the hem; loose feathers falling below it; and film grain with a soft vignette.

When text sits on a wallpaper, lay a `bg`-coloured veil at `veil` opacity behind it, or use the **Backdrop** component's left-to-right veil, and keep text in the left third, away from the emblem.

## Content fundamentals

- **Voice:** calm, precise and a little literary. Short sentences. The tone of a navigator's log, not a sci-fi trailer.
- **Case:** sentence case for UI text, buttons and labels. Cinzel provides the capitals on its own, so never type headings in all caps.
- **Words to reach for:** chart, orbit, plate, session, light. Avoid "galaxy-brain", "stellar!", rockets and emoji.
- **Numbers:** tabular and plain. Times in 24-hour format in logs.

## Visual foundations

### Colour

The palette is almost entirely greyscale, a scale from `bg` (void) to `nova` (pure light).

- `bg` → `surface` → `raised` → `hover` step upward in small increments; stack them, never skip two steps.
- `hairline` draws dividers and quiet borders; `orbit` draws control borders and engraved frames (3:1 against `bg`).
- `ink` is all primary text and line work; `muted` is secondary text; `dust` is decoration only and never carries words.
- `nebula` is the single accent. Use it on links, focus rings, the current-tab underline and keywords in code. If more than about 5% of a screen is nebula, it is overused.
- Signal colours (`success`, `warning`, `danger`, `info`) are desaturated so they sit inside the night palette. They always come with a word or an icon.

Two themes share one set of token names. **Void** (dark) is primary and is what the wallpaper belongs to. **Vellum** (light) is the same chart printed in black ink on paper, and swaps every value while keeping the roles.

### Type

| Role | Family | Why |
| --- | --- | --- |
| Display | **Cinzel** (Google Fonts) | Inscriptional capitals, like the lettering engraved on an astrolabe |
| Text | **Jost** (Google Fonts) | Geometric, open and Futura-like: the lettering of mid-century star atlases |
| Code | **JetBrains Mono** (Google Fonts) | Clear at small sizes in the terminal |

Use Cinzel only at 24px and above, for titles and the brand. Everything you read for more than a line is in Jost. Load all three with:

```html
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400..700&family=Jost:wght@300..600&family=JetBrains+Mono:wght@400;600&display=swap">
```

### Line, shape and depth

- **Lines over shadows.** Edges are 1px `hairline` or `orbit` rules. The only shadows are `glow-star` (floating menus) and `glow-focus`.
- **Radii are small:** `radius-md` (6px) for controls and `radius-lg` (12px) for cards. `radius-none` is for engraved plates and tables, and `radius-orbit` for planet discs and avatars.
- **Spacing** is a 4px grid: `space-1` through `space-16`.
- **Grain:** large dark fields may carry film grain at `grain` opacity. The wallpapers already have it.
- **Motion:** slow and sparse. A 150ms colour fade on hover, and at most one slow twinkle on a hero sparkle. Everything is off under `prefers-reduced-motion`.

## Iconography

- Line icons drawn at a 1.5px stroke in `ink`, with square caps and no fills. Lucide or Phosphor Light match closely.
- The **sparkle** (`.ci-spark`, a four-point star made of four quadratic curves) is the system's single ornament. Use it for the brand mark, the primary action and file headers in code blocks, and nowhere else.
- Celestial glyphs (crescent, ringed planet, compass point) are allowed as decorative section markers, drawn in the same line style as the wallpaper.

## Applying it to your Claude Code site

1. Load the fonts (above) and this system's `tokens.css`. Its custom properties are named after the tokens: `--bg`, `--ink`, `--nebula`, `--space-4`, `--radius-md`, `--font-display` and so on.
2. Set `data-theme="dark"` on `<html>` (or `"light"` for Vellum) and add `class="ci-root"` to `<body>`.
3. Load `components/bundle.css` for the ready-made classes: `.ci-btn`, `.ci-card`, `.ci-input`, `.ci-badge`, `.ci-code`, `.ci-nav` and `.ci-backdrop`.
4. For the hero, set the desktop wallpaper as the `background-image` of `.ci-backdrop`, and swap in the mobile wallpaper under 600px.

A minimal override, if your site already has its own variable names:

```css
:root {
  --background: #050506;   /* bg */
  --card: #0c0c0e;         /* surface */
  --border: #2c2c31;       /* hairline */
  --foreground: #f2f2ee;   /* ink */
  --muted-foreground: #9a9aa2; /* muted */
  --accent: #bdb9dc;       /* nebula */
  --radius: 6px;
  font-family: Jost, system-ui, sans-serif;
}
```

## Do and don't

- **Do** let the black breathe; empty sky is part of the composition.
- **Do** frame featured content as an engraved plate (`.ci-card--plate`).
- **Don't** add blue-purple gradients, neon glows or coloured cards. The only colour is a whisper of nebula.
- **Don't** place body text directly on the bright Milky Way band without a veil.
- **Don't** use `dust` for text, or the sparkle more than three times on one screen.
