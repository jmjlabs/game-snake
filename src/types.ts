export type Direction = "UP" | "DOWN" | "LEFT" | "RIGHT";
export type WallTopology = "bounded" | "toroidal";
export type GameStatus = "READY" | "RUNNING" | "PAUSED" | "GAME_OVER" | "VICTORY";

export interface GridPoint {
  x: number;
  y: number;
}

export interface SnakeConfig {
  cols: number;
  rows: number;
  initialLength: number;
  baseStepsPerSec: number;
  maxStepsPerSec: number;
  speedRampPerFood: number;
  pointsPerFood: number;
  topology: WallTopology;
}

export type SnakeEvent =
  | { type: "FOOD_EATEN"; score: number }
  | { type: "COLLISION"; reason: "wall" | "self" }
  | { type: "VICTORY"; score: number };

export interface SnakeSnapshot {
  status: GameStatus;
  topology: WallTopology;
  autopilot: boolean;
  cols: number;
  rows: number;
  segments: ReadonlyArray<GridPoint>;
  prevSegments: ReadonlyArray<GridPoint>;
  direction: Direction;
  food: GridPoint | null;
  score: number;
  highScore: number;
  stepsPerSec: number;
  occupancyRatio: number;
}
