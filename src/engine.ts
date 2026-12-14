import { computeAutopilotDirection } from "./autopilot";
import { DirectionQueue } from "./direction-queue";
import { OccupancyGrid, stepCoordinate } from "./grid";
import type {
  Direction,
  GameStatus,
  GridPoint,
  SnakeConfig,
  SnakeEvent,
  SnakeSnapshot,
  WallTopology,
} from "./types";

export const DEFAULT_SNAKE_CONFIG: SnakeConfig = {
  cols: 20,
  rows: 20,
  initialLength: 3,
  baseStepsPerSec: 9,
  maxStepsPerSec: 20,
  speedRampPerFood: 0.25,
  pointsPerFood: 10,
  topology: "bounded",
};

const HIGH_SCORE_KEY = "jmjlabs.game-snake.highscore";

export class SnakeEngine {
  private config: SnakeConfig;
  private readonly grid: OccupancyGrid;
  private readonly turnQueue = new DirectionQueue(2);
  private readonly rng: () => number;

  private status: GameStatus = "READY";
  private autopilot = false;
  private direction: Direction = "RIGHT";
  private segments: GridPoint[] = [];
  private prevSegments: GridPoint[] = [];
  private food: GridPoint | null = null;

  private score = 0;
  private highScore = 0;
  private foodsEaten = 0;
  private accumulator = 0;

  private readonly listeners: Array<(ev: SnakeEvent) => void> = [];

  constructor(overrides: Partial<SnakeConfig> = {}, rng: () => number = Math.random) {
    this.config = { ...DEFAULT_SNAKE_CONFIG, ...overrides };
    this.grid = new OccupancyGrid(this.config.cols, this.config.rows);
    this.rng = rng;
    this.highScore = this.loadHighScore();
    this.reset();
  }

  public onEvent(listener: (ev: SnakeEvent) => void): void {
    this.listeners.push(listener);
  }

  public setTopology(topology: WallTopology): void {
    this.config = { ...this.config, topology };
    this.reset();
  }

  public setAutopilot(enabled: boolean): void {
    this.autopilot = enabled;
    this.turnQueue.clear();
    if (enabled && this.status === "READY") {
      this.status = "RUNNING";
    }
  }

  public toggleAutopilot(): boolean {
    this.setAutopilot(!this.autopilot);
    return this.autopilot;
  }

  public queueDirection(dir: Direction): boolean {
    if (this.autopilot) return false;
    const accepted = this.turnQueue.enqueue(dir, this.direction);
    if (this.status === "READY" && (accepted || dir === this.direction)) {
      this.status = "RUNNING";
    }
    return accepted;
  }

  public startOrTogglePause(): void {
    if (this.status === "READY") {
      this.status = "RUNNING";
    } else if (this.status === "RUNNING") {
      this.status = "PAUSED";
    } else if (this.status === "PAUSED") {
      this.status = "RUNNING";
    } else if (this.status === "GAME_OVER" || this.status === "VICTORY") {
      this.reset();
      this.status = "RUNNING";
    }
  }

  public reset(): void {
    this.turnQueue.clear();
    this.direction = "RIGHT";
    this.score = 0;
    this.foodsEaten = 0;
    this.accumulator = 0;

    const startX = Math.floor(this.config.cols / 2);
    const startY = Math.floor(this.config.rows / 2);

    this.segments = [];
    for (let i = 0; i < this.config.initialLength; i++) {
      this.segments.push({ x: startX - i, y: startY });
    }
    this.prevSegments = this.segments.map((s) => ({ ...s }));

    this.grid.syncSegments(this.segments);
    this.food = this.grid.sampleFreeCell(this.rng);
    this.status = this.autopilot ? "RUNNING" : "READY";
  }

  public currentStepsPerSec(): number {
    return Math.min(
      this.config.maxStepsPerSec,
      this.config.baseStepsPerSec + this.foodsEaten * this.config.speedRampPerFood
    );
  }

  public advanceFrame(elapsedSec: number): number {
    if (this.status !== "RUNNING") {
      return 1;
    }

    const clamped = Math.min(Math.max(0, elapsedSec), 0.15);
    this.accumulator += clamped;

    const stepInterval = 1 / this.currentStepsPerSec();
    while (this.accumulator >= stepInterval && this.status === "RUNNING") {
      this.stepTick();
      this.accumulator -= stepInterval;
    }

    return Math.min(1, this.accumulator / (1 / this.currentStepsPerSec()));
  }

  public stepTick(): void {
    if (this.status !== "RUNNING" && this.status !== "READY") {
      return;
    }
    this.status = "RUNNING";
    this.prevSegments = this.segments.map((s) => ({ ...s }));

    if (this.autopilot) {
      this.direction = computeAutopilotDirection(
        this.segments,
        this.direction,
        this.food,
        this.config.cols,
        this.config.rows,
        this.config.topology
      );
    } else {
      this.direction = this.turnQueue.dequeue(this.direction);
    }

    const head = this.segments[0]!;
    const nextHead = stepCoordinate(
      head,
      this.direction,
      this.config.cols,
      this.config.rows,
      this.config.topology
    );

    if (!nextHead) {
      this.status = "GAME_OVER";
      this.emit({ type: "COLLISION", reason: "wall" });
      return;
    }

    const eatingFood =
      this.food !== null &&
      nextHead.x === this.food.x &&
      nextHead.y === this.food.y;

    // Moving into the current tail cell on a non-growing tick is valid because the tail vacates simultaneously
    const tail = this.segments[this.segments.length - 1]!;
    const vacatingTail = !eatingFood && nextHead.x === tail.x && nextHead.y === tail.y;

    if (!vacatingTail && this.grid.isOccupied(nextHead.x, nextHead.y)) {
      this.status = "GAME_OVER";
      this.emit({ type: "COLLISION", reason: "self" });
      return;
    }

    if (!eatingFood) {
      const removedTail = this.segments.pop()!;
      this.grid.setOccupied(removedTail.x, removedTail.y, false);
    }

    this.segments.unshift(nextHead);
    this.grid.setOccupied(nextHead.x, nextHead.y, true);

    if (eatingFood) {
      this.foodsEaten += 1;
      this.score += this.config.pointsPerFood;
      if (this.score > this.highScore) {
        this.highScore = this.score;
        this.saveHighScore(this.highScore);
      }

      const nextFood = this.grid.sampleFreeCell(this.rng);
      this.food = nextFood;

      if (nextFood === null) {
        this.status = "VICTORY";
        this.emit({ type: "VICTORY", score: this.score });
      } else {
        this.emit({ type: "FOOD_EATEN", score: this.score });
      }
    }
  }

  /** Test helper for deterministic positioning */
  public loadCustomState(
    segments: GridPoint[],
    direction: Direction,
    food: GridPoint | null
  ): void {
    this.segments = segments.map((s) => ({ ...s }));
    this.prevSegments = segments.map((s) => ({ ...s }));
    this.direction = direction;
    this.food = food ? { ...food } : null;
    this.turnQueue.clear();
    this.grid.syncSegments(this.segments);
    this.status = "RUNNING";
  }

  public getSnapshot(): SnakeSnapshot {
    return {
      status: this.status,
      topology: this.config.topology,
      autopilot: this.autopilot,
      cols: this.config.cols,
      rows: this.config.rows,
      segments: this.segments.map((s) => ({ ...s })),
      prevSegments: this.prevSegments.map((s) => ({ ...s })),
      direction: this.direction,
      food: this.food ? { ...this.food } : null,
      score: this.score,
      highScore: this.highScore,
      stepsPerSec: this.currentStepsPerSec(),
      occupancyRatio: this.segments.length / this.grid.totalCells(),
    };
  }

  private emit(ev: SnakeEvent): void {
    for (const fn of this.listeners) {
      fn(ev);
    }
  }

  private loadHighScore(): number {
    try {
      if (typeof localStorage === "undefined") return 0;
      const raw = localStorage.getItem(HIGH_SCORE_KEY);
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveHighScore(val: number): void {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(HIGH_SCORE_KEY, String(val));
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
}
