# Freight Class Lab — LTL freight class & density calculator

Free, static, client-side tools for LTL shippers: pallet and carton dimensions in, cubic feet, density
(pcf) and a freight class on the **NMFC 13-subprovision density scale** out, plus a printable BOL density
worksheet. No build step, no backend, no third-party scripts, no signup.

Live: https://shining-startree.github.io/ltl-freight-class-calculator/

## Pages

| Page | URL | What it does |
| --- | --- | --- |
| Freight Class & Density Calculator | `/` | Multiple handling units (description, qty, L×W×H, weight), in/cm and lb/kg with in-place conversion, per-unit and per-line cube and weight, per-line and shipment density and class, next-class boundary in pounds and cube, copy summary, printable BOL worksheet. |
| 13-band density table | `/density-table/` | The printable chart (Class 400 under 1 pcf → Class 50 at 50 pcf) with NMFTA's wording, the boundary rule, the five off-scale classes, 2025 changes, Item 170. |
| Cubic feet calculator | `/cubic-feet-calculator/` | in/cm → ft³ and m³, × quantity, density and class when a weight is added; hands the figures to the class calculator. |
| Guides | `/guides/` | Four guides: the 13-step scale, measuring a pallet, reweigh/reclass fees by carrier, class vs NMFC code. |
| About / Contact / Privacy | `/about.html` etc. | Trust pages; contact is dovmfvkdl574@gmail.com and GitHub issues. |

## The scale

NMFC Docket 2025-1 (Disposition Bulletin 1371, 21 March 2025), effective **19 July 2025**. Thirteen
subprovisions, Class 400 (under 1 pcf) to Class 50 (50 pcf or more). Bands are half-open: exactly
15.00 pcf is Class 70, 14.99 is Class 85. Classes 77.5, 110, 150, 200 and 500 are **not** on the scale
and the calculator never returns them — those come from an older 18-row guidance table, which is the
most common reason two freight class calculators disagree.

## Files

```
index.html              calculator markup, JSON-LD (SoftwareApplication, FAQPage), OG/meta
app.js                  calculator UI: rows, totals, unit conversion, BOL preview, print sheet, localStorage
core.js                 pure maths: scale table, classify(), conversions, next-band (no DOM; UMD)
cubic.js                cubic feet page logic
styles.css              design system: 4-layer tokens, aurora/grid/grain texture, cards, buttons, motion
freight.css             calculator, density gauge, 13-band explorer, BOL table, 404, print stylesheet
site.js                 interaction layer: live gauge, band explorer, spotlight, scroll reveal, glass header
DESIGN.md               the design system in prose — tokens, components, motion, data rules, budget
favicon.svg/-32/-192, apple-touch-icon.png   brand mark in every slot browsers ask for
density-table/          chart page
cubic-feet-calculator/  volume page
guides/                 guide index and four articles
og-image.png            1200×630 social card
sitemap.xml robots.txt llms.txt llms-full.txt
d46700ce11ce0d4b4340a05ca3128f4c.txt   IndexNow key (do not delete)
```

## Notes for editing

- Everything is hand-written static HTML; there is no templating step. The header nav and footer are
  duplicated per page — change them together (six nav links, same order, `../` prefixes in subfolders).
- Bump `?v=` on `styles.css`, `freight.css`, `core.js`, `app.js`, `cubic.js`, `site.js` when changing those
  files: GitHub Pages serves HTML/assets with `max-age=600`. `styles.css` and `freight.css` are at `?v=2`
  since the v11 design system; the scripts carry their own versions.
- Read `DESIGN.md` before adding a component. New colours, radii and shadows come from the tokens there;
  the gauge and the explorer read their bands from `LTLCore.SCALE`, so the scale is defined once.
- If the density scale changes, edit `SCALE` in `core.js` **and** `SCALE_VERSION`, the chart in
  `density-table/index.html`, and the tables in the guides, then re-ping IndexNow.
- The print stylesheet is scoped: `body.print-calc` prints only `#print-sheet`; every other page prints
  itself with header, footer and CTA hidden.
- The calculator accepts `?l=&w=&h=&wt=&qty=&u=in|cm` to prefill one handling unit (used by the cubic
  feet page).

## Local preview

```sh
python3 -m http.server 8080
# then open http://localhost:8080/
```

## Tests

`../tests/test_ltl.py` runs the boundary table (0.999 → 400 … 50.00 → 50), the conversion factors, the
calculator UI in a headless browser at 360/390/768/1366 px, console errors, and horizontal overflow.
It starts its own server on 127.0.0.1:8099, so it can be run straight from the workspace:
`python3 work/tests/test_ltl.py`. On this machine Chromium needs the extracted libs:
`LD_LIBRARY_PATH=/workspace/tmp/libs/usr/lib/x86_64-linux-gnu python3 work/tests/test_ltl.py`.

---

Estimates only. The class that is billed is the one in the commodity's NMFC item (ClassIT+). NMFC® and
ClassIT+® are registered trademarks of the National Motor Freight Traffic Association, Inc.; this site is
independent and not affiliated with or endorsed by NMFTA.
