# Hardware Tracker

An Apple iOS / iPadOS-inspired homelab hardware inventory, storage & SMART health monitor, purchase/sold history ledger, and upgrade wishlist web app.

## Features

- **Overview Dashboard**: Glanceable KPIs for active nodes, combined storage capacity, net hardware spend, SMART drive health, and wishlist budget.
- **Active Hardware**: Organize servers, NAS units, mini PCs, switches, and routers (e.g. `HP EliteDesk 800 G4 SFF`) with per-component tables (**Category | Model / Description | Summary**), inline quick-add, reordering, and custom variables.
- **Purchase & Sold History**: Fully sortable ledger with item, category, quantity, unit cost, sold price, net cost, purchase/sold dates, vendor, and short descriptions.
- **Mass Storage Drives + SMART Inspector**: Track SSDs, HDDs, Portable SSDs, and USB drives with built-in SMART report parsing (`smartctl -a -j` JSON, `smartctl -a` text, and `CrystalDiskInfo` text exports).
- **Wishlist**: Plan future hardware upgrades by role, brand, model, priority, and estimated cost — with one-tap **Mark Purchased** conversion into Purchase History.
- **Fully Customizable**: Add custom categories, roles, statuses, and reusable custom variable templates in any form or in **Settings**.
- **Single-Container SQLite Persistence**: Zero external database required — uses Node's built-in `node:sqlite` stored in a persistent Docker volume (`/app/data/hardware-tracker.db`).

---

## Quick Deploy (Proxmox LXC / Docker Host)

```bash
git clone https://github.com/gunnhil25/nics-tools.git
cd nics-tools/hardware-tracker
docker compose pull
docker compose up -d
```

Open `http://<your-server-ip>:3080` in your browser.

To use a custom port:

```bash
PORT=8085 docker compose up -d
```

---

## Generating SMART Data

Inside the **Storage Drives → SMART** sheet there is a built-in copyable command guide. Quick reference:

- **Proxmox / Linux (Recommended JSON)**:
  ```bash
  smartctl -a -j /dev/sda > smart.json
  # For NVMe:
  smartctl -a -j /dev/nvme0n1 > smart.json
  ```
- **Proxmox / Linux (Plain Text)**:
  ```bash
  smartctl -a /dev/sda > smart.txt
  ```
- **Windows (CrystalDiskInfo)**:
  Open CrystalDiskInfo → select drive → **Edit → Copy** (or **File → Save (text)**) and paste directly into the SMART importer.

---

## Local Development

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend API (Express + SQLite): `http://localhost:3000`

Run tests and typechecks:

```bash
npm run typecheck
npm test
npm run build
```
