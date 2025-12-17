# Single Day Calendar

A lightweight static page that renders a one-day 24 hour calendar and exposes `window.renderDay(events)` for the evaluator to drive from the browser console. Source is in TypeScript (`calendar.ts`) with compiled output (`calendar.js`).

## Usage

- **Event format:** each event is an object with numeric `start`/`end` representing minutes after the configured day start (e.g., `{ start: 90, end: 150 }` is 1:30 after the day start). Events must end after they start and fit within the configured day length.
- **Rendering:** call `window.renderDay(events)` in the console or use the “Render sample events” button. When the “Randomize” toggle is on, the demo button generates a random set; the adjacent slider (0–100) controls how many are generated.
- **Tests:** run `window.runCalendarTests()` in the console for quick layout checks (no horizontal overlap, narrow-text hiding).

## Running

Open `index.html` in a modern Chromium-based browser (no server needed). Use the "Render sample set" button or call `window.renderDay` yourself.

```js
window.renderDay([
  { start: 30, end: 120 },
  { start: 300, end: 330 },
  { start: 290, end: 330 }
]);
```
