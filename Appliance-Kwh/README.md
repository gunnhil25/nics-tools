# Appliance kWh Calculator

A lightweight, single-file electricity usage (kWh) and cost calculator for household appliances, featuring nameplate spec tracking, custom run durations, and a `localStorage` preset sidebar.

**[Launch Appliance kWh Calculator](https://gunnhil25.github.io/nics-tools/Appliance-Kwh/)** *(via GitHub Pages)*

---

## Features

- **Electrical Nameplate & Power Inputs:** Enter **Watts (W)**, **Quantity**, **Volts (V)** (supports ranges like `230-240`), **Current Type (`AC`/`DC`)**, **Frequency (`Hz`)**, and optional **Amps (A)** + **Power Factor** with a one-click **Calc W from V × A** helper.
- **Multi-Timeframe kWh & Cost Breakdown:** Live calculation of **Hourly**, **Custom Run** (user-defined hours & minutes), **Daily**, **Weekly**, **Monthly** (`~30.44` days), and **Yearly** (`365` days) energy consumption and cost, plus a **24/7 continuous** reference line.
- **Global & Per-Appliance Tariffs:** Set a default `$/kWh` rate (with `$`, `€`, or `£` currency symbols) and optionally override the tariff per appliance.
- **Saved Appliance Sidebar & Household Total:** Save, update, duplicate, filter, and delete appliance presets in `localStorage`. Check/uncheck presets to see combined **Household Total** wattage, kWh, and cost, alongside a **Yearly Cost Comparison** bar chart.
- **Export / Import & Dark/Light Mode:** Back up or share presets via **Export/Import JSON**, export a full breakdown table via **Export CSV**, and toggle between Dark and Light themes.

---

## Files

- `index.html` — Self-contained HTML5, CSS, and vanilla JavaScript application.
