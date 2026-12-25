# CalisFlow — Zero-Equipment Calisthenics & Auto-Progressive Jogging PWA

A 100% static, offline-first **Progressive Web App (PWA)** for home calisthenics with **strictly zero equipment** (body, floor, and optional bare wall only) plus an **automatic progressive jogging planner**. Built with pure HTML5, modern CSS3, and modular Vanilla ES6 JavaScript—zero build step, zero external CDNs, ready for **GitHub Pages**.

## Key Features

- **100% Zero Equipment**: Exercises covering Push, Floor Pull / Back, Legs, Core, Warm-up & Mobility, and Cool-down—strictly no pull-up bars, chairs, tables, towels, or bands.
- **Smart Weekly & Multi-Week Planner**: Onboarding configurator (Beginner / Intermediate / Advanced, 2–6 days/week, preferred weekdays, 20/30/45 min, automatic Full Body / Upper-Lower / Push-Pull-Legs splits), automatic rest & active recovery distribution, and back-to-back muscle-group conflict protection.
- **Guilt-Free Adaptive Rescheduler (`js/scheduler.js`)**: Automatically detects missed workouts and adds a **"Can't train today / Reschedule"** dialog on today's session with 4 recovery-safe options: Swap with Next Rest Day (cross-week muscle conflict protection), Proportional Cascade Shift, 10–12 min Quick Session ("Minimum Viable Workout"), and Clean Skip & Next-Week Rebalance—plus Clean Restart / ~70% Gentle Comeback for 3+ missed days.
- **Auto-Progressive Jogging Planner (`js/running.js`)**: Optional hands-free running plan (Starter Walk/Jog, Easy Runner, or Steady Runner) that auto-places runs on non-leg-heavy days, slowly increases duration/volume automatically, inserts built-in cutback recovery weeks every 4th stage, and uses post-run RPE feedback to protect joints.
- **Guided Workout & Run Player (`js/workoutPlayer.js`)**: Interactive set/rep tracker, 3-second prep + countdown hold timers, structured rest timer with `-15s / +15s / Skip`, post-workout feedback (`Too Easy` / `Just Right` / `Too Hard`) that automatically adjusts upcoming matching exercises (+1–2 reps / +5s or gentle relief), inline progression swaps, guided walk/jog interval audio & vibration cues (offline Web Audio API), and Screen Wake Lock.
- **Local-First & Portable (`js/storage.js`)**: Versioned `localStorage` persistence + JSON Export & Import backups.
- **GitHub Pages Ready**: Strictly relative paths (`./...`) across `index.html`, `manifest.json`, and `sw.js`.

## Project Structure

```text
.
├── index.html
├── manifest.json
├── sw.js
├── assets/
│   ├── icon.svg
│   ├── icon-192.png
│   └── icon-512.png
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   ├── audio.js
│   ├── exercises.js
│   ├── running.js
│   ├── scheduler.js
│   ├── storage.js
│   ├── ui.js
│   └── workoutPlayer.js
└── tests/
    └── scheduler.test.mjs
```

## Hosting on GitHub Pages

1. Push this repository to GitHub.
2. Go to **Settings → Pages → Source: Deploy from a branch** (`main`, `/ (root)`).
3. Open `https://<username>.github.io/<repo>/` on Android Chrome or iOS Safari and choose **Install App** / **Add to Home Screen**.

## Running Unit Tests

```bash
node --test tests/scheduler.test.mjs
```
