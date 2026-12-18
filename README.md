# nics-tools

A personal monorepo of standalone utilities, small web apps, and scripts.

---

## Tools & Sub-Projects

| Directory | Tech / Stack | Description | Docs | Launch |
| :--- | :--- | :--- | :--- | :--- |
| **`Workday-Tracker/`** | HTML5, Vanilla CSS, JS | Lightweight shift progress and workday countdown tracker with `localStorage` persistence and an end-of-shift fireworks celebration. | [README](Workday-Tracker/README.md) | [Launch Webapp](https://gunnhil25.github.io/nics-tools/Workday-Tracker/) |
| **`VLAN-Planner/`** | HTML5, Vanilla CSS, JS | Client-side VLSM subnetting and VLAN segmentation planner with visual IP space map, templates, and CSV/JSON/Markdown export. | [README](VLAN-Planner/README.md) | [Launch Webapp](https://gunnhil25.github.io/nics-tools/VLAN-Planner/) |
| **`Rack-Planner/`** | HTML5, Vanilla CSS, JS | Interactive visual 19" server &amp; network rack builder with drag-and-drop U slots, power estimation, and CSV/JSON/Markdown export. | [README](Rack-Planner/README.md) | [Launch Webapp](https://gunnhil25.github.io/nics-tools/Rack-Planner/) |
| **`PC-Builder/`** | HTML5, Vanilla CSS, JS | PCPartPicker-style PC system builder with multi-build saving, curated + custom part catalog, compatibility checks, wattage &amp; budget tracking, and CSV/JSON/Markdown export. | [README](PC-Builder/README.md) | [Launch Webapp](https://gunnhil25.github.io/nics-tools/PC-Builder/) |
| **`pwrotate-tracker/`** | HTML5, Vanilla CSS, JS | Zero-secret credential hygiene and password rotation tracker with in-memory Bitwarden JSON sanitization, auto-triage, weekly focus queue, and backup export. | [README](pwrotate-tracker/README.md) | [Launch Webapp](https://gunnhil25.github.io/nics-tools/pwrotate-tracker/) |
| **`Appliance-Kwh/`** | HTML5, Vanilla CSS, JS | Household appliance kWh &amp; electricity cost calculator with nameplate specs (V, Hz, W, A), custom run durations, `localStorage` preset sidebar, household totals, and JSON/CSV export. | [README](Appliance-Kwh/README.md) | [Launch Webapp](https://gunnhil25.github.io/nics-tools/Appliance-Kwh/) |
| **`hardware-tracker/`** | React, TypeScript, Express, SQLite, Docker | Apple iOS-inspired homelab hardware inventory, storage &amp; SMART health inspector, purchase/sold history, and wishlist web app. | [README](hardware-tracker/README.md) | Docker / GHCR |

---

## Repository Structure

```text
nics-tools/
├── README.md
├── Appliance-Kwh/
│   ├── README.md
│   └── index.html
├── hardware-tracker/
│   ├── README.md
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── client/
│   └── server/
├── PC-Builder/
│   ├── README.md
│   └── index.html
├── pwrotate-tracker/
│   ├── README.md
│   ├── app.js
│   ├── index.html
│   ├── manifest.json
│   └── styles.css
├── Rack-Planner/
│   ├── README.md
│   └── index.html
├── VLAN-Planner/
│   ├── README.md
│   └── index.html
└── Workday-Tracker/
    ├── README.md
    └── index.html
```
