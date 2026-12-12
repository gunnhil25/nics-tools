# PC Builder

A lightweight, single-file PCPartPicker-inspired PC system builder for creating builds, selecting or entering custom hardware parts, checking compatibility, comparing builds, and tracking spend and purchases.

**[Launch PC Builder](https://gunnhil25.github.io/nics-tools/PC-Builder/)** *(via GitHub Pages)*

---

## Features

- **Multi-Build Manager & Side-by-Side Comparison:** Create, rename, duplicate, switch between, and delete multiple builds with automatic `localStorage` persistence, starter templates, and a **Compare Builds** modal showing cost/wattage deltas and part differences across 2–3 builds.
- **PCPartPicker-Style System Table & Purchase Checklist:** Pick parts across CPU, CPU Cooler, Motherboard, Memory, Storage, Video Card, Case, Power Supply, OS, Monitor, and Accessories — with inline quantity, unit price, shipping cost, and **Bought** checkboxes tracking **Purchased** vs. **Remaining to Buy** totals.
- **Curated Catalog, My Saved Parts Library & Custom Parts:** Browse modern PC components with realistic AUD pricing, search/sort, and a **Compatible only** filter; star or save reusable parts to **My Saved Parts**; or enter any custom/manual part with retailer link and full compatibility specs.
- **Expanded Live Compatibility & Wattage Checks:** Automatically flags CPU/Motherboard/Cooler socket mismatches, DDR4/DDR5 RAM type & DIMM slot counts, M.2 & SATA drive slot limits, Case/Motherboard form factor issues, GPU length, air cooler height, AIO radiator clearance, and PSU wattage headroom.
- **Visual Cost Breakdown & Sharing:** Live SVG donut chart breaking down spend by category, optional target budget bar, **Share Link** (URL hash `#build=...`), currency switcher (`AUD`, `USD`, `EUR`, `GBP`), **Copy Markdown**, **Export CSV**, **Export/Import JSON**, **Print**, and **Dark/Light Mode**.

---

## Files

- `index.html` — Self-contained HTML5, CSS, and vanilla JavaScript application.
