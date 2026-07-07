# Breakout

[![CI](https://github.com/Rahul4u-stack/breakout-game/actions/workflows/ci.yml/badge.svg)](https://github.com/Rahul4u-stack/breakout-game/actions/workflows/ci.yml)

Classic Breakout in **true 3D** — hand-built collision physics in vanilla JavaScript, rendered with Three.js/WebGL in an Arkanoid-cabinet look. The 3D renderer replaced a Canvas-2D stub with **zero changes to game logic and zero changes to tests** — the logic/render split, proven.

**Live demo:** https://breakout-game-delta.vercel.app

![Breakout gameplay — 3D bricks, glossy ball with motion trail, capsule paddle](docs/screenshot.png)

## Highlights

- **Circle-vs-rectangle collision** (closest-point test, not plain AABB) with **reflection axis chosen by penetration depth** — the math that stops balls tunneling through brick corners
- **Paddle english** — exit angle depends on where the ball strikes the paddle (center = straight up, edges clamp to ±60°): deliberately broken physics that turns bouncing into aiming
- **True-3D renderer, 2D physics** — lit beveled bricks, glossy sphere with motion trail, particle bursts, hex-tile floor; gameplay stays on a flat plane, so the 33 logic tests never knew the renderer changed
- **Pure-function game logic** (`src/breakout/logic.js`) — every rule unit-tested headlessly with Vitest (33 tests, deterministic serves via injectable rng)
- **Keyboard + mouse + touch first-class** — arrows/WASD, pointer steers the paddle directly, on-screen buttons on touch devices
- **Zero backend** — high scores persist in localStorage; the whole game is a static site

## Controls

| Action | Input |
| --- | --- |
| Move paddle | Arrow keys / A D, or move the mouse over the field (drag on mobile) |
| Serve | Space, click/tap the field, or just start moving |
| Pause / Resume | P or Esc |
| Restart | Enter or R |

## Run locally

```bash
npm install
npm run dev        # play at localhost:5173
npx vitest run     # 33 logic + persistence tests
npm run build      # production bundle (~138 kB gzipped incl. Three.js)
```

## Architecture

```
src/
├── main.js            # start screen ↔ game wiring, HUD
├── breakout/
│   ├── logic.js       # pure game rules (tested)
│   └── render3d.js    # Three.js scene — drawing only
└── shell/             # battle-tested shell inherited from snake-game
    ├── gameLoop.js    # fixed-timestep rAF loop
    ├── input.js       # keyboard/pointer/touch → normalized actions
    ├── scores.js      # localStorage high scores
    ├── overlay.js     # pause / game-over overlays
    └── sound.js       # WebAudio beeps (no audio files)
```

The logic/rendering split is the load-bearing decision: `logic.js` is a pure state machine, which is why the entire renderer could be swapped from Canvas-2D to WebGL — and later restyled — without touching a single rule or test (`git log -- src/breakout/logic.js` shows it).

Built with a multi-agent Claude Code workflow (supervisor → builder → testing agents) — full story in [CASE_STUDY.md](CASE_STUDY.md).
