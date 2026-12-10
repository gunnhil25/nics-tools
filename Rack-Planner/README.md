# Rack Planner

A lightweight, single-file visual 19" server and network rack builder for planning U layouts, power draw, and hardware placement.

**[Launch Rack Planner](https://gunnhil25.github.io/nics-tools/Rack-Planner/)** *(via GitHub Pages)*

---

## Features

- **Interactive Visual Rack Cabinet:** Drag and drop equipment blocks between `U` slots with live valid/collision drop highlighting, or click any device to inspect and edit it.
- **Configurable Rack Size & Numbering:** Supports `4U–48U` racks (with `9U`, `12U`, `18U`, `24U`, `42U` quick picks) and **Bottom-to-Top (EIA-310)** or **Top-to-Bottom** `U` numbering.
- **Quick-Add Equipment Palette:** One-click presets for patch panels, PoE switches, firewalls, 1U/2U/4U servers & NAS chassis, UPS units, PDUs, shelves, and cable management.
- **Power & Capacity Summary:** Tracks used vs. free `U` space, total estimated Watts, and Amperage at `120V` and `240V`, plus collision/out-of-bounds detection.
- **Local-First & Portable:** Auto-saves to `localStorage`; supports **Export CSV**, **Export JSON**, **Import JSON**, **Copy Markdown**, and **Print**.

---

## Files

- `index.html` — Self-contained HTML5, CSS, and vanilla JavaScript application.
