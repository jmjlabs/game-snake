import type { Direction, GridPoint, WallTopology } from "./types";

export const DIRECTION_DELTAS: Record<Direction, GridPoint> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

export function stepCoordinate(
  origin: GridPoint,
  direction: Direction,
  cols: number,
  rows: number,
  topology: WallTopology
): GridPoint | null {
  const delta = DIRECTION_DELTAS[direction];
  let nx = origin.x + delta.x;
  let ny = origin.y + delta.y;

  if (topology === "toroidal") {
    nx = ((nx % cols) + cols) % cols;
    ny = ((ny % rows) + rows) % rows;
    return { x: nx, y: ny };
  }

  if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) {
    return null;
  }
  return { x: nx, y: ny };
}

/**
 * Maintains O(1) cell occupancy queries via a flat Uint8Array bitmap and
 * deterministic single-pass free-cell sampling that never hangs at 99% fill.
 */
export class OccupancyGrid {
  public readonly cols: number;
  public readonly rows: number;
  private readonly cells: Uint8Array;
  private occupiedCount = 0;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.cells = new Uint8Array(cols * rows);
  }

  public clear(): void {
    this.cells.fill(0);
    this.occupiedCount = 0;
  }

  public index(x: number, y: number): number {
    return y * this.cols + x;
  }

  public isOccupied(x: number, y: number): boolean {
    return this.cells[this.index(x, y)] === 1;
  }

  public setOccupied(x: number, y: number, occupied: boolean): void {
    const idx = this.index(x, y);
    const current = this.cells[idx] === 1;
    if (current === occupied) return;
    this.cells[idx] = occupied ? 1 : 0;
    this.occupiedCount += occupied ? 1 : -1;
  }

  public syncSegments(segments: ReadonlyArray<GridPoint>): void {
    this.clear();
    for (const seg of segments) {
      this.setOccupied(seg.x, seg.y, true);
    }
  }

  public freeCellCount(): number {
    return this.cols * this.rows - this.occupiedCount;
  }

  public totalCells(): number {
    return this.cols * this.rows;
  }

  /**
   * Uniformly picks one unoccupied coordinate in a single O(cols * rows) scan
   * without rejection-sampling retries. Returns null when board is 100% full.
   */
  public sampleFreeCell(rng: () => number = Math.random): GridPoint | null {
    const freeTotal = this.freeCellCount();
    if (freeTotal <= 0) {
      return null;
    }

    let targetRank = Math.min(freeTotal - 1, Math.floor(rng() * freeTotal));
    for (let y = 0; y < this.rows; y++) {
      const rowOffset = y * this.cols;
      for (let x = 0; x < this.cols; x++) {
        if (this.cells[rowOffset + x] === 0) {
          if (targetRank === 0) {
            return { x, y };
          }
          targetRank -= 1;
        }
      }
    }

    return null;
  }
}
