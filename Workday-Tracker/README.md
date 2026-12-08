# Workday Tracker

A lightweight, single-file browser utility for tracking daily shift progress in real time.

**[Launch Workday Tracker](https://gunnhil25.github.io/nics-tools/Workday-Tracker/)** *(via GitHub Pages)*

---

## Features

- **Live Clock & 1-Second Refresh:** Displays the current local time and recalculates shift progress every second.
- **Configurable Shift Times:** Adjust **Start Shift** (default `07:45`) and **Finish Shift** (default `16:30`) using native time pickers.
- **Client-Side Persistence:** Automatically saves your start and finish times to `localStorage` (`work_start` and `work_end`) so preferences persist across reloads.
- **Progress Bar & Countdown:** Shows a visual progress bar, completion percentage (`0.0%`–`100.0%`), and time remaining (or time until shift start).
- **Status Badges:**
  - `Shift Not Started` (before start time)
  - `On The Clock ⏳` (during shift)
  - `Off The Clock` (at or after finish time)
- **End-of-Shift Celebration:** Displays a completion banner and triggers an HTML5 `<canvas>` fireworks particle animation once the shift finishes.

---

## Usage

No build step, server, or dependencies are required:

1. Open [the live app](https://gunnhil25.github.io/nics-tools/Workday-Tracker/) (or open `index.html` directly in any modern web browser).
2. Set your **Start Shift** and **Finish Shift** times.
3. Keep the tab open to monitor progress throughout the day.

---

## Files

- `index.html` — Self-contained HTML5, CSS, and vanilla JavaScript application.
