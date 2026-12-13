# pwrotate-tracker

A lightweight, zero-backend, single-page static web application for tracking credential hygiene, passkey/2FA upgrades, and scheduled password rotation across hundreds of online accounts.

**[Launch pwrotate-tracker](https://gunnhil25.github.io/nics-tools/pwrotate-tracker/)** *(via GitHub Pages)*

---

## Strict Zero-Secret Security Guarantee

`pwrotate-tracker` tracks **only non-sensitive hygiene metadata** in your browser's `localStorage` (`pwrotate_accounts_v1`):

- **Extracted & Kept:** Account ID, name, domain, login URL, optional username/email hint, rotation tier & cadence, auth capability (`passkey`, `totp`, `password_only`), last-rotated date, status, and non-secret hygiene notes.
- **Discarded Immediately in Browser Memory:** Plaintext `password`, `totp` secret seeds, `passwordHistory`, security questions, Bitwarden `notes`, and custom `fields` are **never** stored, displayed, or written to `localStorage`.

---

## Features

- **Bitwarden JSON Importer & Auto-Triage:** Imports unencrypted Bitwarden `.json` login exports (`type === 1`), sanitizes items in memory, and auto-classifies major platforms & Australian banks (`google.com`, `apple.com`, `amazon.com`, `github.com`, `cloudflare.com`, `commbank.com.au`, `westpac.com.au`, `anz.com.au`, `nab.com.au`, `ing.com.au`, `macquarie.com.au`, `ubank.com.au`, etc.) as **Critical (180-day)** accounts while defaulting low-risk accounts to **Event-Driven** (no timer).
- **Non-Destructive Re-Sync:** Re-importing a newer Bitwarden export merges cleanly by item ID—preserving your custom tiers, cadences, flags, and notes while updating `lastRotated` and `authMethod` when newer revisions or passkeys/TOTP are detected.
- **KPI Summary & Weekly Focus Queue:** Top-level metrics (Total, Critical Due/Overdue, Breach-Flagged, % Passkey / TOTP / Password-Only breakdown, Marked for Deletion) plus a **"Next Up"** queue highlighting the top 5 most urgent accounts.
- **Fast Search, Filtering & Inline Triage:** Instant search (`/` shortcut), filter pills (`Action Needed`, `Critical`, `Standard`, `Event-Driven`, `Password-Only`, `Marked for Deletion`), one-click **Mark Rotated Today**, **Flag Breach**, inline tier/cadence selector, and **Privacy Mode** to mask username hints on screen.
- **Data Portability & Demo Mode:** Export/restore sanitized `pwrotate-backup-YYYY-MM-DD.json` snapshots or test immediately with the built-in 18-account demo dataset.
- **PWA-Ready Architecture:** Includes `manifest.json` and a decoupled `StorageAdapter` in `app.js` so `localStorage` can later be swapped for a FastAPI/SQLite backend without rewriting the UI.

---

## Bitwarden Export Instructions

1. In Bitwarden (Web Vault or Desktop), open **Tools → Export Vault**.
2. Choose **File Format: `.json`** (unencrypted).
3. In `pwrotate-tracker`, click **Import Bitwarden JSON** and select the exported file.
4. **Immediately delete the unencrypted `.json` export file** from your computer (and empty Trash/Recycle Bin) once the import toast confirms completion.

---

## Local Usage & GitHub Pages Deployment

- **Local:** Open `index.html` directly in any modern browser (`file://`), or serve the directory with any static server (e.g., `python3 -m http.server` or VS Code Live Server). No Node.js or build step required.
- **GitHub Pages:** Push the repository to GitHub with Pages enabled on the `main` branch root; the app is served at `https://gunnhil25.github.io/nics-tools/pwrotate-tracker/`.

---

## Files

- `index.html` — Semantic single-page dashboard and account modal UI.
- `styles.css` — Dark-first cybersecurity/homelab CSS theme and responsive desktop-table-to-mobile-card layout.
- `app.js` — `StorageAdapter`, Bitwarden sanitizer/re-sync engine, triage queue, and state management.
- `manifest.json` — PWA Web App Manifest.
- `README.md` — Documentation and security overview.
