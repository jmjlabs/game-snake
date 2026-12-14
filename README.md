# game-snake

Grid-deterministic HTML5 Canvas Snake engine written in strict TypeScript, featuring a 2-slot turn validation queue, $O(1)$ bitmap spatial occupancy tracking, sub-tick segment interpolation, and a safety-verified BFS autopilot solver.

Live Demo: https://jmjlabs.github.io/game-snake/

---

## Architecture & Data Flow

```text
+-----------------------+                      +-------------------------------+
| SnakeInputController  |                      |      Autopilot Solver         |
| (WASD / Swipe Events) |                      | (BFS Food + Tail-Safety Check)|
+-----------+-----------+                      +---------------+---------------+
            |                                                  |
            v                                                  |
+-----------------------+                                      |
|    DirectionQueue     |                                      |
| (2-Slot FIFO Guard)   |                                      |
+-----------+-----------+                                      |
            |                                                  |
            +------------------------+-------------------------+
                                     |
                                     v
+------------------------------------------------------------------------------+
|                        SnakeEngine (Tick Accumulator)                        |
|  [FSM: READY -> RUNNING <-> PAUSED -> GAME_OVER | VICTORY]                   |
|  - Resolves Bounded vs. Toroidal step coordinates                            |
|  - Handles simultaneous tail-vacating collision exemption                    |
|  - Scales tick frequency dynamically with grid saturation                    |
+-------------------+--------------------------------------+-------------------+
                    |                                      |
                    v                                      v
     +------------------------------+       +------------------------------+
     |   OccupancyGrid (Uint8Array) |       |      SnakeRenderer (2D)      |
     | - O(1) cell collision lookup |       | - Sub-tick cell lerp (alpha) |
     | - Single-pass free sampling  |       | - Toroidal wrap jump guard   |
     +------------------------------+       +------------------------------+
```

---

## Module Responsibilities

| Module | Path | Responsibility |
| --- | --- | --- |
| Types & Contracts | `src/types.ts` | Grid coordinates, topology modes (`bounded` / `toroidal`), status union, and immutable snapshot schemas. |
| Direction Queue | `src/direction-queue.ts` | Bounded FIFO command buffer validating each turn against the effective queued heading to eliminate single-tick 180° self-reversals. |
| Occupancy Grid | `src/grid.ts` | Flat `Uint8Array` spatial bitmap providing $O(1)$ occupancy checks and retry-free uniform sampling across remaining unoccupied cells. |
| Autopilot Solver | `src/autopilot.ts` | Shortest-path BFS planner guarded by virtual lookahead tail-reachability verification and flood-fill fallback. |
| Simulation Engine | `src/engine.ts` | Deterministic tick accumulator, growth & speed-ramp rules, `localStorage` high-score persistence, and 100% board-fill victory transition. |
| Canvas Renderer | `src/renderer.ts` | HiDPI 2D Canvas renderer interpolating discrete grid steps into continuous 60/120 fps motion while skipping wrap-around discontinuities. |
| Input & Audio | `src/input.ts`, `src/audio.ts` | Keyboard + touch swipe vector recognizer and asset-free Web Audio procedural tone synthesis. |

---

## Design Decisions & Trade-offs

- **2-Slot Validated `DirectionQueue` vs. Single `nextDirection` Register:**
  - **Decision:** Buffer up to two directional transitions per tick, validating each entry against the tail of the queue rather than only the current movement vector.
  - **Trade-off:** Caps buffered lookahead at 2 steps so stale inputs cannot feel laggy, while completely eliminating accidental self-collisions during rapid U-turn double taps (`RIGHT` $\to$ `UP` + `LEFT` inside one tick).
- **Rank-Indexed Free-Cell Scan vs. Random Rejection Sampling for Food Spawning:**
  - **Decision:** Maintain an exact `occupiedCount` over a `Uint8Array` bitmap and select the $k$-th free cell in one deterministic linear pass.
  - **Trade-off:** Always scans up to $N = W \times H$ bytes ($400\text{ B}$ for $20 \times 20$) on food pickup, guaranteeing bounded worst-case execution and clean `VICTORY` detection when `freeCellCount() === 0` instead of risking unbounded rejection loops at $>98\%$ occupancy.
- **BFS + Virtual Tail-Reachability Verification for Autopilot:**
  - **Decision:** Only accept a shortest-path move toward food if simulating that step leaves at least one valid path from the virtual head to the virtual tail.
  - **Trade-off:** Runs two lightweight BFS passes per tick ($O(V + E)$ on a 400-node grid, $<0.15\text{ ms}$), dramatically outperforming greedy Manhattan heuristics that trap the snake inside closed body loops.

---

## Time & Space Complexity

| Operation | Time Complexity | Space Complexity | Notes |
| --- | --- | --- | --- |
| Turn Enqueue / Dequeue | $O(1)$ | $O(1)$ | Fixed capacity of 2 directions. |
| Self-Collision Query | $O(1)$ | $O(W \cdot H)$ | Direct index lookup in `Uint8Array(cols * rows)`. |
| Uniform Food Spawn | $O(W \cdot H)$ | $O(1)$ | Single pass over bitmap; zero retry loops at high saturation. |
| Autopilot Step Selection | $O(W \cdot H)$ | $O(W \cdot H)$ | Up to 2 BFS traversals + fallback flood-fill on 4-connected grid. |
| Interpolated Frame Render | $O(L + W + H)$ | $O(1)$ | $L \le W \cdot H$ snake segments plus grid hairlines. |

---

## Edge Cases Handled

- **Rapid Double-Key 180° Reversal:** Pressing two perpendicular keys within a single simulation interval executes across two consecutive ticks rather than overwriting the intermediate turn and colliding into the neck segment.
- **Simultaneous Tail-Vacating Move:** Stepping directly onto the coordinate currently occupied by the tail tip on a non-eating tick is explicitly permitted because the tail vacates on the exact same tick.
- **100% Grid Saturation (`VICTORY`):** Filling every cell on the board returns `null` from `sampleFreeCell` and transitions cleanly to `VICTORY` state rather than looping infinitely searching for a food slot.
- **Toroidal Interpolation Tear:** Sub-tick renderer interpolation detects wrap-around deltas ($|\Delta x| > 1$ or $|\Delta y| > 1$) and snaps across the boundary instead of streaking a segment backward across the entire canvas.
- **Storage Sandbox Restrictions:** `localStorage` reads/writes are wrapped in defensive guards so Safari private browsing, iframe sandboxes, and headless `bun test` runs operate cleanly.

---

## Usage & Verification Commands

```bash
# Install dependencies
bun install

# Typecheck strict TypeScript (zero emit)
make lint

# Run unit & integration test suite
make test

# Build production static bundle into ./dist
make build

# Preview production bundle locally
make serve
```

---

## Key Engineering Learnings

- **Discrete Grid Logic + Continuous Visual Interpolation:** Keeping all game rules strictly integer-grid-based preserves exact determinism, while lerping `prevSegments` to `segments` by the tick accumulator fraction delivers smooth high-refresh visuals.
- **Tail-Chasing Invariant in Grid Pathfinding:** In dynamic-obstacle snake routing, the snake's own tail is always a guaranteed safe sink (provided a path to it exists), making virtual tail-reachability a concise invariant against self-encirclement.
- **Bitmap Sync Discipline:** Incrementally toggling head and tail bits on `Uint8Array` keeps standard ticks $O(1)$, while exposing a full `syncSegments` rebuild simplifies custom test fixture loading without risking bitmap drift.

---

## License

MIT License © 2026 Jinto Josan / jmjlabs
