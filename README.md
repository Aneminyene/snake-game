# Snake Arcade

A responsive, zero-friction browser Snake game built with Vite, TypeScript (strict mode), Tailwind CSS, HTML5 Canvas, and the Web Audio API.

## Features

- **60 FPS Canvas Rendering:** DPR-aware HTML5 `<canvas>` with smooth tick interpolation, directional snake head eyes, pulsing food targets, and particle bursts.
- **Responsive Input Buffering:** 2-slot FIFO direction queue supports rapid double-tap U-turns while preventing accidental 180-degree self-collisions.
- **Escalating Gameplay Loop:**
  - Standard food (`+10` points) with a quick-eat combo multiplier (up to `4x`).
  - Progressive speed scaling every 5 foods eaten (`130ms` down to `55ms`).
  - Timed bonus food (`+50 * comboMultiplier`) with a live countdown ring every 5 foods.
- **Desktop & Mobile Controls:**
  - Keyboard: `Arrow Keys` or `WASD` to steer, `P` / `Esc` to pause, `M` to mute, `Space` / `Enter` to restart.
  - Touch: Swipe anywhere on the board or toggle the on-screen D-Pad.
  - Auto-pauses when switching browser tabs (`visibilitychange`).
- **Synthesized Retro Audio:** Zero-asset Web Audio API oscillator sound effects for turns, eating, combos, speed-ups, and game over.
- **Accessibility & Persistence:** High-contrast color separation, distinct shapes (circle vs. diamond) for food types, `prefers-reduced-motion` support, SVG icons throughout, and `localStorage` persistence for high score, games played, mute state, and D-Pad preference.

## Tech Stack

- **Build & Tooling:** Vite + TypeScript (`strict: true`)
- **Styling:** Tailwind CSS v4
- **Rendering:** Native HTML5 2D Canvas
- **Audio:** Native Web Audio API
- **Testing:** Node.js built-in test runner (`node --test`)

## Getting Started

```bash
# Install dependencies
npm install

# Start the development server
npm run dev

# Run unit tests
npm test

# Typecheck and build for production
npm run build
```

## Project Structure

```text
├── index.html          # App shell, HUD, overlays, and SVG favicon
├── src/
│   ├── main.ts         # Game loop, input bindings, and UI synchronization
│   ├── engine.ts       # Grid simulation, 2-slot input queue, combos, and collisions
│   ├── renderer.ts     # DPR-aware Canvas 2D renderer, particles, and screen shake
│   ├── audio.ts        # Web Audio API retro sound synthesizer
│   ├── storage.ts      # localStorage persistence for scores and settings
│   ├── icons.ts        # Inline SVG icon definitions
│   ├── types.ts        # TypeScript interfaces and types
│   └── style.css       # Tailwind CSS imports and touch/motion rules
└── tests/
    └── engine.test.ts  # Unit tests for SnakeEngine
```
