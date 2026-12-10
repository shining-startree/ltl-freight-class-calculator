# DESIGN.md — Freight Class Lab

The design system behind [Freight Class Lab](https://ltl.starlightweblab.com/):
an LTL freight class and density calculator for freight brokers, warehouse leads and e-commerce
sellers who quote their own pallets.

This document is the source of truth for tokens, components and motion. `styles.css` holds the
shared system, `freight.css` holds the freight-specific components, and `site.js` holds the
interaction layer. Everything below is implemented — if a rule here is not in the CSS, the CSS
is wrong.

**Tone.** A freight desk, not a startup landing page. Numbers are the product: density in pcf,
class on the NMFC 13-subprovision scale, cube in cubic feet. Decoration exists to make a figure
easier to trust, never to replace it. No mascots, no stock photography, no illustration inside
the calculator's working area.

---

## 1. Tokens

Four layers, top to bottom. Components read the semantic layer only, so the palette can change
without touching a component rule.

### L0 · Raw palette

| Token | Value | Use |
| --- | --- | --- |
| `--navy-950` | `#040E1C` | deepest well (print sheet, code blocks) |
| `--navy-900` | `#061122` | canvas bottom, footer |
| `--navy-800` | `#0B1E3A` | canvas top |
| `--navy-700` | `#102A4C` | raised surface |
| `--navy-600` | `#16345C` | surface edge |
| `--teal-300` | `#7FE9DE` | marker, focus halo |
| `--teal-400` | `#35DACB` | hover accent |
| `--teal-500` | `#20C7B8` | brand accent — the only accent |
| `--teal-600` | `#159B90` | accent shadow side |
| `--ink-100` | `#E8F0F8` | primary text |
| `--ink-200` | `#C3D3E4` | body text |
| `--ink-300` | `#93A9C2` | muted text, labels |
| `--ink-400` | `#6C8098` | disabled text |
| `--amber-500` | `#F0B45E` | warning, "moved by the docket" |
| `--red-500` | `#F0776E` | invalid input |
| `--green-500` | `#3FD6A8` | success (copied, complete) |

One accent, one warning, one error. A second accent colour is how a tool starts looking
like a dashboard template.

### L1 · Semantic roles

`--color-canvas`, `--color-canvas-deep`, `--color-surface`, `--color-surface-sunken`,
`--color-surface-raised`, `--color-glass`, `--color-text`, `--color-text-secondary`,
`--color-text-muted`, `--color-accent`, `--color-accent-hover`, `--color-accent-soft`,
`--color-accent-line`, `--color-border`, `--color-border-strong`, `--color-good`,
`--color-warn`, `--color-bad`, `--color-on-accent`.

Legacy aliases (`--teal`, `--ink`, `--muted`, `--line`, `--radius`, `--shadow`) point at the
semantic layer so older rules keep working. New rules use the semantic names.

### L2 · Type scale (6 steps)

| Token | Value | Use |
| --- | --- | --- |
| `--type-xs` | `0.76rem` | captions, table heads, axis labels |
| `--type-sm` | `0.86rem` | helper text, secondary UI |
| `--type-md` | `1rem` | body |
| `--type-lg` | `1.18rem` | card headings |
| `--type-xl` | `clamp(1.32rem, 2.2vw, 1.7rem)` | section headings |
| `--type-2xl` | `clamp(2rem, 4.4vw, 3.05rem)` | page title, one per page |

`--tracking-display: -0.022em` on the page title; `--tracking-caps: 0.08em` on uppercase
labels. Body leading `1.6`. Numbers that can change get `font-variant-numeric: tabular-nums`
so a live density does not shift the layout as it is typed.

### L3 · Shape scale (6 steps)

`--rad-xs: 4px` · `--rad-sm: 6px` · `--rad-md: 8px` · `--rad-lg: 12px` · `--rad-xl: 16px` ·
`--rad-pill: 9999px`.

Money-adjacent things (buttons, the class badge, unit switches) are pills. Data surfaces
(cards, tables, inputs) are 8–16px. Nothing on this site is unrounded.

### L4 · Elevation (5 steps)

| Token | Use |
| --- | --- |
| `--elev-0` | flat cells, table rows |
| `--elev-1` | inputs, chips |
| `--elev-2` | cards, FAQ rows |
| `--elev-3` | hovered card, result card |
| `--elev-4` | dialog-level only (not used on page) |

Depth is carried by shadow and a 1px top-edge light (`card::before`), not by borders alone.
A card that needs a heavier border is a card with the wrong elevation.

---

## 2. Surface and texture

Three layers sit behind every page, all fixed, all `pointer-events: none`, all at `z-index: -1`:

1. **Aurora** — two large teal radial fields, blurred, drifting on a 64s alternate loop.
   Only `transform` animates.
2. **Grid** — a 24px `linear-gradient` lattice, masked to fade out by ~55% of the viewport,
   so the top of the page has structure and the reading area stays clean.
3. **Grain** — an SVG `feTurbulence` data URI at ~0.5 opacity. This is what stops a dark
   navy gradient from banding on a 6-bit laptop panel.

The header is glass: `rgba(6,17,34,.72)` with `backdrop-filter: blur(14px) saturate(150%)`.
It gains a shadow after 6px of scroll (`.is-scrolled`) so it separates from the page without
a hard rule.

---

## 3. Components

### Buttons
`--rad-pill`, 9px/16px padding, 0.87rem. Primary is a teal gradient with an inner top highlight
and a 6px shadow; ghost is a transparent surface with a strong border that turns teal on hover.
Press state drops 1px. Focus is always a 2px `--teal-300` ring at 2px offset.

### Cards
`--rad-xl`, surface gradient navy-700 → navy-800 with a corner radial tint, `--elev-2`, and a
1px top hairline gradient. Hover lifts the shadow one step (`--elev-3`) — no transform, because
a card that moves under the cursor in a dense tool feels unstable.

### Inputs
Sunken navy (`rgba(6,17,34,.72)`), 1px strong border, `--rad-lg`. Focus swaps the border to teal
and adds a 3px `rgba(32,199,184,.16)` halo. Invalid is `--bad` on the border only; the field
keeps its value.

### Pills and chips
Pills are status ("Free · no signup", "Prints on one page"). Chips are features in the hero.
Both are `--rad-pill`, 0.75–0.79rem, teal text on a teal-soft fill.

### Class badge
The single loudest element in the tool: uppercase "Freight class" over a 1.9–2.4rem number,
on a teal-edged gradient block. When the number changes, `is-pop` runs a 0.42s 1.045 scale
bump so a keystroke visibly lands. Empty state shows `—`, never `0`.

### Density gauge (`#res-gauge`, `#cf-gauge`)
The live position of the shipment on the scale, drawn under the result metrics.

- 13 equal segments, one per subprovision, coloured by cost direction: amber on the light end
  (Class 400, highest rate), slate in the middle, teal on the dense end (Class 50, lowest rate).
- The active segment fills with the teal gradient and a 16px glow.
- A 2px marker with a 9px dot is positioned **inside** the band on a log axis
  (`fracInBand`), so 13.06 pcf sits left-of-centre in the 12–15 band rather than at its edge.
  A linear axis would pin almost every real pallet to the last three segments.
- The readout is `Class 85 · sub 8 of 13`; the note spells out the half-open rule.
- `role="img"` with an `aria-label` carrying the density, the sub, the class and the wording —
  a screen reader gets the same sentence a sighted user reads off the bar.

### 13-band explorer (`[data-explorer]`)
Interactive version of the chart: a 54px-tall bar of 13 segments with the class printed in
each, a transparent range input laid over the whole bar (drag, click to seek, arrow keys), and
a detail panel (`aria-live` via `aria-valuetext` on the range) with wording, class, typical
freight and the docket note.

- Default stop is Sub 9 / Class 70 — the boundary the site is built around.
- A two-button switch flips the scale version. On "Before the docket" the three bands at
  30 pcf and above show Class 60 and the panel explains the 11-subprovision scale that
  preceded Docket 2025-1. Bands under 30 pcf say plainly that they did not move.
- The three moved bands carry an amber underline, repeated in a legend line under the bar.
- It hides in print — the printable chart is the table on the same page.

Every band, wording and class comes from `LTLCore.SCALE` in `core.js`; the explorer never
holds its own copy of the scale.

### Tables
Number columns right-aligned, tabular numerals, 0.7rem uppercase heads. On phones the BOL
table becomes stacked cards (`data-label` rows) rather than a horizontal scroll.

### Next-step block (`.next-step`)
Sits directly under the calculator's result column and nowhere else: a 3px left accent border, the
accent-soft gradient, `--rad-lg`. Its job is to say what the number does not cover (a reweigh or
reclass, an NMFC item with its own class) before offering the two next moves — the printable scale
and the landed-cost calculator. A mono pill carries the one idea ("One band"), then one bold
sentence, prose, buttons, a fine-print line, and a `.ns-lab` row of links in the same lab. It is
never placed above a result and never carries a countdown or a discount.

### Print sheet
`@page letter portrait`, 14mm margins, Arial 10.5pt, black on white, `print-color-adjust: exact`
only where a grey fill carries meaning. The calculator page prints nothing but `#print-sheet`.

### 404
Gradient `404` numerals, a truck-and-scale line drawing, and six direct links. It keeps the
header and footer, uses the same empty-state language as the tool ("not on the manifest"),
and stays `noindex,follow`.

---

## 4. Motion

| Effect | Duration | Property |
| --- | --- | --- |
| Hero entrance (eyebrow → title → lede → chips) | 0.62s, 70ms stagger | opacity, translateY(14px) |
| Scroll reveal (cards, FAQ, hub cards) | 0.55s, 70ms stagger | opacity, translateY(16px) |
| Cursor spotlight | 0.28s fade | radial-gradient position |
| Marker travel on the gauge | 0.5s | `left` on a zero-width pin |
| Class badge pop | 0.42s | transform scale |
| Aurora drift | 64s alternate | transform |

Rules: `transform` and `opacity` carry the motion; the one exception is the gauge marker's
zero-width pin, which moves with `left` (a percentage translate would be measured against the
2px line, not the track, so the marker could not be placed inside a band that way). Nothing
loops louder than 6°/second, and the working area of the calculator never animates its layout. `prefers-reduced-motion: reduce` switches off
the aurora, the entrance, the reveal, the marker transition and the badge pop — the page then
renders in its final state on first paint.

---

## 5. Data and honesty rules

These are design constraints, not copy notes:

1. **Never print a class the density scale does not produce.** 77.5, 110, 150, 200 and 500 are
   real NMFC classes and all five are off this scale. A gauge segment, a badge or a table cell
   never invents one. The single exception is the "then and now" table in the 19 July 2025
   section, where they appear only in a column headed "Older chart" with a note that the page
   cannot return them.
2. **Bands are half-open.** Lower figure included, upper excluded. 15.00 pcf is Class 70;
   14.99 pcf is Class 85. The explorer, the gauge note and the FAQ all state it the same way.
3. **Scale version travels with the number.** Every result, the BOL sheet and the printed
   worksheet carry `NMFC 13-subprovision density scale · Docket 2025-1 · effective 2025-07-19`.
4. **Density is an estimate, said out loud.** The result card and the print sheet both say the
   commodity's NMFC item decides the billed class.
5. **No number without its unit.** ft³, m³, lb, kg, pcf, kg/m³ — both systems, every result.

---

## 6. Accessibility

- Contrast: body `--ink-200` on navy ≥ 10:1; muted labels `--ink-300` ≥ 5.4:1; teal on navy
  is used for large text, borders and fills, never for 12px body copy.
- Focus: `:focus-visible` 2px teal ring, 2px offset, on every interactive element including the
  invisible range over the explorer bar (the ring is drawn on the bar via `:focus-within`).
- The gauge is decorative-plus: the bar is `role="img"` with a full sentence label, and the
  same information exists as text in the readout and the note.
- The explorer is a real `<input type="range">` — arrow keys, Home/End, and the platform's
  own touch behaviour work without a pointer.
- Keyboard order follows visual order: units → rows → actions → result → print/copy → explorer.
- Status changes (`#calc-status`, the explorer panel) are announced, not just coloured.
- Print styles never rely on colour.

---

## 7. Performance budget

| Item | Limit | Current |
| --- | --- | --- |
| JavaScript, all files, unminified | ≤ 60KB | core.js 7.5 + app.js 21.5 + cubic.js 4.1 + site.js 9.6 ≈ 43KB |
| External bundles / CDNs | 0 | 0 |
| Web fonts | 0 | system stack only |
| Images on the calculator page | 2 (favicon, og) | 0 in the layout |
| Animation properties | transform, opacity | as above |
| LCP | ≤ 2.5s on mobile 4G | static HTML, no blocking assets beyond two CSS files |

The site sells accuracy and speed to people who quote freight for a living; a slow calculator
is a credibility problem before it is a UX problem.

---

## 8. Do and don't

**Do**
- Put the number first, then the unit, then the caveat.
- Use one accent (teal) and one warning (amber) — amber means "the docket changed this".
- Let the density gauge carry the explanation: position on the scale is easier to trust than a
  paragraph about position on the scale.
- Keep both unit systems in every result; the metric number is often the one that gets checked.
- Bump `?v=` on CSS/JS when they change (GitHub Pages caches for 10 minutes).

**Don't**
- Don't add a second accent colour, gradient text in body copy, or a dark-mode toggle.
- Don't animate the layout or the table.
- Don't put illustration inside the working area of the calculator.
- Don't show a class the scale cannot produce, even as a joke or an example.
- Don't print a number without the scale version beside it.
- Don't use brand marks or logos from the design references this system learned from.

---

## 9. Lineage

The token architecture and texture language follow the public design-system write-ups collected
in `VoltAgent/awesome-design-md` (MIT): Stripe's gradient restraint, Linear's dark surface
stack, Vercel's type discipline and six-step radius scale. No code, brand name, logo or asset
from those companies is used or reproduced here; only the structural lessons. The density gauge,
the explorer and the freight components are original to this site and derived from the NMFC
13-subprovision scale, not from any template.

---

*Last revised 2026-12-09 — design system v11 (tokens, texture, gauge, explorer, 404).*
