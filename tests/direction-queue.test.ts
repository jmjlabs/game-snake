import { describe, expect, test } from "bun:test";
import { DirectionQueue } from "../src/direction-queue";

describe("DirectionQueue Turn Buffering", () => {
  test("prevents fatal 180-degree self-reversal when two keys are pressed within one tick", () => {
    const q = new DirectionQueue(2);
    // Snake is moving RIGHT. Player quickly taps UP then LEFT before next tick runs.
    expect(q.enqueue("UP", "RIGHT")).toBe(true);
    expect(q.enqueue("LEFT", "RIGHT")).toBe(true);

    // Tick 1 executes UP (perpendicular, legal)
    const tick1Heading = q.dequeue("RIGHT");
    expect(tick1Heading).toBe("UP");

    // Tick 2 executes LEFT (perpendicular to UP, legal! Without buffering, LEFT vs RIGHT would have been rejected or caused instant 180° death)
    const tick2Heading = q.dequeue(tick1Heading);
    expect(tick2Heading).toBe("LEFT");
  });

  test("rejects direct opposite reversal and duplicate redundant inputs", () => {
    const q = new DirectionQueue(2);
    expect(q.enqueue("LEFT", "RIGHT")).toBe(false);
    expect(q.enqueue("RIGHT", "RIGHT")).toBe(false);
    expect(q.size()).toBe(0);

    expect(q.enqueue("DOWN", "RIGHT")).toBe(true);
    // Once DOWN is queued, UP would reverse against the queued DOWN
    expect(q.enqueue("UP", "RIGHT")).toBe(false);
    expect(q.size()).toBe(1);
  });
});
