import { isOppositeDirection } from "./direction-queue";
import { stepCoordinate } from "./grid";
import type { Direction, GridPoint, WallTopology } from "./types";

const ALL_DIRECTIONS: Direction[] = ["UP", "RIGHT", "DOWN", "LEFT"];

/**
 * Safety-verified pathfinding solver:
 * 1. Computes shortest BFS path from head to food.
 * 2. Simulates moving along the first step and verifies the virtual snake can
 *    still reach its own tail (preventing dead-end self-trapping loops).
 * 3. Falls back to chasing the farthest-from-food safe tail path when direct
 *    food pursuit would seal the snake inside a cavity.
 */
export function computeAutopilotDirection(
  segments: ReadonlyArray<GridPoint>,
  currentDirection: Direction,
  food: GridPoint | null,
  cols: number,
  rows: number,
  topology: WallTopology
): Direction {
  const head = segments[0];
  if (!head || !food) {
    return currentDirection;
  }

  const legalDirs = ALL_DIRECTIONS.filter((dir) => {
    if (segments.length > 1 && isOppositeDirection(dir, currentDirection)) {
      return false;
    }
    const next = stepCoordinate(head, dir, cols, rows, topology);
    if (!next) return false;
    return isMoveLegal(next, segments, food);
  });

  if (legalDirs.length === 0) {
    return currentDirection;
  }

  // 1. Try shortest path to food if resulting configuration preserves tail reachability
  const pathToFood = bfsShortestPath(head, food, segments, cols, rows, topology, true);
  if (pathToFood && pathToFood.length > 0) {
    const firstDir = pathToFood[0] as Direction;
    if (legalDirs.includes(firstDir)) {
      const nextPos = stepCoordinate(head, firstDir, cols, rows, topology)!;
      const virtualSegments = simulateSingleStep(segments, nextPos, food);
      const virtualTail = virtualSegments[virtualSegments.length - 1]!;
      const tailPath = bfsShortestPath(
        nextPos,
        virtualTail,
        virtualSegments,
        cols,
        rows,
        topology,
        true
      );
      if (tailPath !== null) {
        return firstDir;
      }
    }
  }

  // 2. Fallback: pick a move that maintains a path to our own tail and maximizes breathing room
  let bestSafeDir: Direction | null = null;
  let bestDistance = -1;

  for (const dir of legalDirs) {
    const nextPos = stepCoordinate(head, dir, cols, rows, topology)!;
    const virtualSegments = simulateSingleStep(segments, nextPos, food);
    const virtualTail = virtualSegments[virtualSegments.length - 1]!;
    const tailPath = bfsShortestPath(
      nextPos,
      virtualTail,
      virtualSegments,
      cols,
      rows,
      topology,
      true
    );
    if (tailPath !== null) {
      const dist = manhattanDistance(nextPos, food, cols, rows, topology);
      if (dist > bestDistance) {
        bestDistance = dist;
        bestSafeDir = dir;
      }
    }
  }

  if (bestSafeDir !== null) {
    return bestSafeDir;
  }

  // 3. Last resort: pick legal move with largest reachable flood-fill component
  let bestFloodDir = legalDirs[0] as Direction;
  let maxArea = -1;
  for (const dir of legalDirs) {
    const nextPos = stepCoordinate(head, dir, cols, rows, topology)!;
    const virtualSegments = simulateSingleStep(segments, nextPos, food);
    const area = floodFillCount(nextPos, virtualSegments, cols, rows, topology);
    if (area > maxArea) {
      maxArea = area;
      bestFloodDir = dir;
    }
  }

  return bestFloodDir;
}

function isMoveLegal(
  target: GridPoint,
  segments: ReadonlyArray<GridPoint>,
  food: GridPoint
): boolean {
  const willGrow = target.x === food.x && target.y === food.y;
  const checkLimit = willGrow ? segments.length : segments.length - 1;
  for (let i = 0; i < checkLimit; i++) {
    const seg = segments[i]!;
    if (seg.x === target.x && seg.y === target.y) {
      return false;
    }
  }
  return true;
}

function simulateSingleStep(
  segments: ReadonlyArray<GridPoint>,
  nextHead: GridPoint,
  food: GridPoint
): GridPoint[] {
  const grows = nextHead.x === food.x && nextHead.y === food.y;
  const body = grows ? segments.slice() : segments.slice(0, segments.length - 1);
  return [nextHead, ...body];
}

function bfsShortestPath(
  start: GridPoint,
  goal: GridPoint,
  segments: ReadonlyArray<GridPoint>,
  cols: number,
  rows: number,
  topology: WallTopology,
  allowGoalCell: boolean
): Direction[] | null {
  const total = cols * rows;
  const blocked = new Uint8Array(total);
  for (let i = 0; i < segments.length - 1; i++) {
    const s = segments[i]!;
    blocked[s.y * cols + s.x] = 1;
  }
  const tail = segments[segments.length - 1];
  if (tail && !(allowGoalCell && tail.x === goal.x && tail.y === goal.y)) {
    blocked[tail.y * cols + tail.x] = 1;
  }
  if (allowGoalCell) {
    blocked[goal.y * cols + goal.x] = 0;
  }

  const visited = new Uint8Array(total);
  const parentIdx = new Int32Array(total).fill(-1);
  const parentDir: Array<Direction | null> = new Array(total).fill(null);

  const startIdx = start.y * cols + start.x;
  const goalIdx = goal.y * cols + goal.x;
  visited[startIdx] = 1;

  const queue: GridPoint[] = [start];
  let headPtr = 0;

  while (headPtr < queue.length) {
    const curr = queue[headPtr++]!;
    const currIdx = curr.y * cols + curr.x;

    if (currIdx === goalIdx && currIdx !== startIdx) {
      const path: Direction[] = [];
      let trace = goalIdx;
      while (trace !== startIdx && trace !== -1) {
        const d = parentDir[trace];
        if (d) path.push(d);
        trace = parentIdx[trace]!;
      }
      path.reverse();
      return path;
    }

    for (const dir of ALL_DIRECTIONS) {
      const next = stepCoordinate(curr, dir, cols, rows, topology);
      if (!next) continue;
      const nIdx = next.y * cols + next.x;
      if (visited[nIdx] === 1 || blocked[nIdx] === 1) continue;

      visited[nIdx] = 1;
      parentIdx[nIdx] = currIdx;
      parentDir[nIdx] = dir;
      queue.push(next);
    }
  }

  return null;
}

function floodFillCount(
  start: GridPoint,
  segments: ReadonlyArray<GridPoint>,
  cols: number,
  rows: number,
  topology: WallTopology
): number {
  const total = cols * rows;
  const blocked = new Uint8Array(total);
  for (const s of segments) {
    blocked[s.y * cols + s.x] = 1;
  }
  const startIdx = start.y * cols + start.x;
  blocked[startIdx] = 0;

  const visited = new Uint8Array(total);
  visited[startIdx] = 1;
  const queue: GridPoint[] = [start];
  let ptr = 0;

  while (ptr < queue.length) {
    const curr = queue[ptr++]!;
    for (const dir of ALL_DIRECTIONS) {
      const next = stepCoordinate(curr, dir, cols, rows, topology);
      if (!next) continue;
      const idx = next.y * cols + next.x;
      if (visited[idx] === 1 || blocked[idx] === 1) continue;
      visited[idx] = 1;
      queue.push(next);
    }
  }

  return queue.length;
}

function manhattanDistance(
  a: GridPoint,
  b: GridPoint,
  cols: number,
  rows: number,
  topology: WallTopology
): number {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  if (topology === "toroidal") {
    return Math.min(dx, cols - dx) + Math.min(dy, rows - dy);
  }
  return dx + dy;
}
