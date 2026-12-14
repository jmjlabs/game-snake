import { describe, expect, test } from "bun:test";
import { SnakeEngine } from "../src/engine";

describe("SnakeEngine Mechanics & Edge Cases", () => {
  test("allows chasing directly into the cell currently vacated by the tail tip", () => {
    const engine = new SnakeEngine({ cols: 6, rows: 6 });
    // 2x2 closed loop: Head (2,1) -> (1,1) -> (1,2) -> Tail (2,2); moving DOWN into (2,2)
    engine.loadCustomState(
      [
        { x: 2, y: 1 },
        { x: 1, y: 1 },
        { x: 1, y: 2 },
        { x: 2, y: 2 },
      ],
      "DOWN",
      { x: 5, y: 5 }
    );

    engine.stepTick();
    const snap = engine.getSnapshot();
    expect(snap.status).toBe("RUNNING");
    expect(snap.segments[0]).toEqual({ x: 2, y: 2 });
    expect(snap.segments.length).toBe(4);
  });

  test("triggers VICTORY when eating the final free cell on the board", () => {
    const engine = new SnakeEngine({ cols: 2, rows: 2 });
    // 3 cells occupied, 1 cell holds food at (1, 1)
    engine.loadCustomState(
      [
        { x: 1, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 1 },
      ],
      "DOWN",
      { x: 1, y: 1 }
    );

    engine.stepTick();
    const snap = engine.getSnapshot();
    expect(snap.status).toBe("VICTORY");
    expect(snap.segments.length).toBe(4);
    expect(snap.food).toBeNull();
    expect(snap.occupancyRatio).toBe(1);
  });

  test("autopilot safely navigates multiple consecutive food pickups without crashing", () => {
    let seed = 42;
    const deterministicRng = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const engine = new SnakeEngine({ cols: 10, rows: 10 }, deterministicRng);
    engine.setAutopilot(true);

    for (let i = 0; i < 220; i++) {
      engine.stepTick();
      const snap = engine.getSnapshot();
      if (snap.status === "VICTORY") break;
      expect(snap.status).toBe("RUNNING");
    }

    expect(engine.getSnapshot().score).toBeGreaterThanOrEqual(50);
  });
});
