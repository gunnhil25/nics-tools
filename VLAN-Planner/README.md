# VLAN Planner

A lightweight, single-file browser utility for planning VLANs, VLSM subnets, and network segmentation schemes.

**[Launch VLAN Planner](https://gunnhil25.github.io/nics-tools/VLAN-Planner/)** *(via GitHub Pages)*

---

## Features

- **Auto-VLSM & Manual Modes:** Automatically allocates non-overlapping subnets from a base supernet CIDR (largest-first) based on required host counts, or switch to **Manual** mode to enter custom CIDRs with real-time overlap and out-of-bounds validation.
- **Visual Address Space Map:** Proportional bar chart showing allocated VLAN blocks (color-coded by security zone) alongside remaining unallocated IP space.
- **Architecture Templates:** Quick-start presets for **Homelab / Small Office**, **Enterprise Campus**, **IT / OT Purdue (PERA)**, or **Blank**.
- **Gateway & Isolation Options:** Choose first (`.1`) or last (`.254`) usable IP as the default gateway, and flag VLANs for L2 / client isolation.
- **Local-First & Portable:** Automatically saves plans to `localStorage` in your browser. Export to **CSV**, **JSON**, or copy a **Markdown** table, and import saved JSON plans anytime.

---

## Usage

No build step, server, or dependencies are required:

1. Open [the live app](https://gunnhil25.github.io/nics-tools/VLAN-Planner/) (or open `index.html` directly in any modern web browser).
2. Set your **Base Network** CIDR (e.g., `10.0.0.0/16`) and choose **Auto-VLSM** or **Manual** mode.
3. Add, edit, or load a template of VLANs, then export to CSV, JSON, or Markdown.

---

## Files

- `index.html` — Self-contained HTML5, CSS, and vanilla JavaScript application.
