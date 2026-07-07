# Case Study: Breakout — Collision Math, Rendered in True 3D

## 1. One-line pitch

A fully tested Breakout with hand-built collision physics and a real WebGL 3D renderer — shipped the same day it was green-lit, with git proof that the 3D rewrite never touched the game rules.

## 2. Why this exists — the problem

This is the second of four small games on my portfolio, each shipped as its own repo with one distinct engineering lesson. Snake owned the **game loop**; Breakout owns **collision mathematics in continuous space**. Snake's collisions are trivial — everything lives on a grid, so "did we hit?" is an equality check. Breakout is the first project where collision is *math*: a circle moving through continuous space against rectangles, where the wrong detection test or the wrong bounce response produces the two most famous bugs in the genre (balls tunneling through brick corners, balls bouncing in nonsense directions).

It also carries a second, deliberate job: it is the portfolio's **first true-3D project**. A later, much bigger project (a voxel sandbox) bets everything on Three.js/WebGL — Breakout is the small, contained warm-up that de-risks it.

## 3. AI capability demonstrated

**Multi-agent orchestration with an enforced architectural contract.** The same supervisor → builder → testing pattern that built Snake, but this build adds a stricter discipline: after the play-test phase, `logic.js` was declared frozen, and the entire renderer was replaced (Canvas-2D → Three.js), then restyled again to an Arkanoid-cabinet look on my request — across four commits — with **zero changes to game logic and zero changes to tests**. `git log -- src/breakout/logic.js` proves it: the file's history ends before the first 3D commit begins. The AI story isn't a gimmick inside the game; it's a team of agents held to a contract, audited in git.

## 4. AI tools used

- **Claude Code (Claude Fable 5)** running the 4-agent pattern: supervisor (read-only strategy + review) → frontend-builder → testing agent, with me as PM and final QA.
- **The supervisor's pre-build static review caught two spec-vs-code lies before a line was written.** "Mouse paddle control already exists" turned out to be half a feature — `logic.js` *accepts* a `paddleX` action, but nothing anywhere produced one; the socket existed, nothing plugged into it. And the start screen promised "Click / press any key to serve" while the code auto-launched the ball instantly — no serve state existed at all. Both became scoped work items instead of mid-build surprises. Lesson: *"the API accepts X" is not "X works."*
- **Ten minutes of reading trigonometry replaced an open-ended bug hunt.** The plan budgeted play-test time for the two classic Breakout defects: the ball trapped in a horizontal loop, and wrong angles off the paddle edge. The supervisor proved both structurally impossible from the formulas (a paddle hit always yields `vy < 0`; wall bounces only flip signs, never zero a component; edge hits clamp to exactly ±60°) and redirected the play-test budget to the real risk. Static analysis and play-testing find different bug classes — use each where it's strong.
- **A lesson about robot fingers:** automated play-testing first reported that pause and restart were broken. Both were phantoms — Playwright's `keyboard.press()` fires down-and-up faster than one game tick, so a level-triggered input never saw the key as held. The fix was test technique (`keyboard.down()` → wait a tick → `keyboard.up()`), not product code, and it's now a standing note for every game project.

## 5. Other tech

Vanilla JavaScript game logic (no engine) · **Three.js for rendering only** — the project's first runtime dependency · Vite · Vitest (33 headless tests: 29 logic + 4 persistence) · GitHub Actions CI · Vercel static hosting · localStorage.

## 6. Architecture decisions & trade-offs

- **Chose circle-vs-rectangle closest-point detection over plain AABB** because the ball is a circle: box-vs-box overestimates hits at brick corners. The correct test — clamp the ball's center to the brick to find the closest point, then compare against the radius — costs two `Math.max/min` lines and eliminates a whole class of corner false-positives.
- **Chose reflection axis by penetration depth, not by guesswork.** Detecting a hit isn't enough; the ball must bounce off the *correct side*. The code compares horizontal vs. vertical overlap at the point of contact: smaller horizontal overlap → side hit → flip `vx`; otherwise flip `vy`. Getting this wrong is the #1 defect in amateur Breakout clones — tunneling and nonsense bounces.
- **Chose to deliberately break physics at the paddle.** A realistic reflection (angle in = angle out) makes Breakout a skill-free screensaver: the player controls nothing. Instead, exit angle depends on *where the ball strikes the paddle* — center is straight up, edges clamp to ±60°. It's the single design decision that turns bouncing into aiming. Knowing when to violate the physics model in favor of the player is a product call, not a math one.
- **Chose Three.js for rendering, and only rendering — it is not a game engine.** The loop, input, physics, and state stay hand-built; Three.js rasterizes triangles, one abstraction above raw WebGL — the game plays in 2D on a flat plane inside a lit, perspective 3D scene. The proof the boundary held: the renderer was swapped wholesale (and later restyled) with zero logic diffs and 33/33 tests passing unchanged throughout. When the first 3D draft fused every brick row into one solid bar — a renderer bug as fundamental as they come — fixing it required *zero* logic or test changes. The split contained the blast radius exactly as designed.
- **Accepted a real bundle cost for real 3D.** Snake ships 3.7 kB gzipped; Breakout ships ~138 kB gzipped, almost all of it Three.js. That's a conscious trade: still a static site, still $0 infra, loads in well under a second on Vercel — and it buys lighting, materials, particles, and the Three.js experience the voxel project needs.
- **Kept localStorage over a backend leaderboard**, same reasoning as Snake: the product need (your own best score) doesn't justify auth + a service. The persistence layer came from Snake's battle-tested shell — inherited *with* its regression tests, including the localStorage-blocked edge case Snake's build discovered.

## 7. What I'd do differently

- **Treat 3D scene composition as a budgeted iteration loop from day one.** Camera angles can't be specified on paper — the strategy doc's suggested numbers produced a scene that was too dark and clipped the paddle. Every framing decision was ultimately made by looking at rendered screenshots and adjusting. The plan predicted this; the voxel project will budget for it explicitly.
- **Performance validation on real hardware, not just DevTools.** The renderer holds 60 fps on a fixed-timestep loop with deliberately cheap tricks (fake blob shadows instead of shadow maps, capped devicePixelRatio) — but the "mid-range phone" bar was verified by emulation. I'd want real-device profiling and a quality-scaling fallback before calling that claim complete.
- **Sound stayed at shell-level beeps.** The visual juice is there (particle bursts, scale-pops, motion trail); audio design is not. Game feel is the fourth game's dedicated lesson, but Breakout's satisfying *thock* deserves better than a sawtooth beep.

## 8. Outcome

- **Shipped:** 2026-07-07 — same day the project was green-lit; the whole history from empty scaffold to shipped-with-docs is 12 commits
- **Live:** https://breakout-game-delta.vercel.app
- **Repo:** https://github.com/Rahul4u-stack/breakout-game — 33/33 tests in CI on every push
- **Quality bar:** 60 fps on a fixed-timestep loop; keyboard, mouse *and* touch paddle control; high scores survive private browsing; ~138 kB gzipped including all of Three.js
- **Testing found zero logic defects:** the only two "failures" in the fresh 33-test suite were wrong assumptions in the tests themselves — both were corrected against the play-tested design and now document it as regression guards

## 9. The hardest bug

Mobile rendered a blank green void — no bricks, no paddle, no ball — while the identical code framed desktop perfectly, with not a single console error. Root cause: the `ResizeObserver` watched the canvas *wrapper*, whose `contentRect` excludes its own asymmetric padding. At narrow widths that skewed the measured aspect ratio from the intended 0.8 to ~0.93 — enough to push the entire scene outside the camera frustum. The fix was one decision: observe the canvas element itself, so the measured box is the actual rendered surface. In responsive WebGL, *which element you measure* is a correctness decision, not plumbing.

It had a sibling: the paddle vanished off-camera, but **only** when pinned at the exact far-left or far-right clamp — every position exercised during normal play looked perfect. Visual verification needs boundary values exactly like unit tests do ("hold the paddle at max" is the rendering equivalent of testing `x = 0`).

And a meta-lesson, one build after Snake's: after the builder and the visual-verifier agents both reported green against their checklists, a final whole-composition review still caught two obvious-in-hindsight defects — a green brick row nearly invisible against the green field, and the playfield shrunk to half the canvas by an earlier camera fix. Neither fails any checklist item ("bricks render: yes"). **Checklists catch broken; only the gestalt look catches ugly.** The verification stack now has both layers by design.
