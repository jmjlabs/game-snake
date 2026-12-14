import type { Direction } from "./types";

const OPPOSITES: Record<Direction, Direction> = {
  UP: "DOWN",
  DOWN: "UP",
  LEFT: "RIGHT",
  RIGHT: "LEFT",
};

export function isOppositeDirection(a: Direction, b: Direction): boolean {
  return OPPOSITES[a] === b;
}

/**
 * Bounded FIFO turn queue that validates every incoming command against the
 * effective heading after prior queued turns, preventing the classic single-tick
 * 180-degree self-collision bug when a player taps two perpendicular keys rapidly.
 */
export class DirectionQueue {
  private readonly queue: Direction[] = [];
  private readonly maxDepth: number;

  constructor(maxDepth = 2) {
    this.maxDepth = Math.max(1, maxDepth);
  }

  public enqueue(candidate: Direction, currentHeading: Direction): boolean {
    if (this.queue.length >= this.maxDepth) {
      return false;
    }

    const reference =
      this.queue.length > 0
        ? (this.queue[this.queue.length - 1] as Direction)
        : currentHeading;

    if (candidate === reference || isOppositeDirection(candidate, reference)) {
      return false;
    }

    this.queue.push(candidate);
    return true;
  }

  public dequeue(fallbackHeading: Direction): Direction {
    return this.queue.shift() ?? fallbackHeading;
  }

  public clear(): void {
    this.queue.length = 0;
  }

  public size(): number {
    return this.queue.length;
  }
}
