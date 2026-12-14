import { describe, expect, test } from "bun:test";
import { OccupancyGrid, stepCoordinate } from "../src/grid";

describe("OccupancyGrid & Coordinate Topology", () => {
  test("samples the sole remaining free cell deterministically at 99% saturation and returns null at 100%", () => {
    const grid = new OccupancyGrid(4, 4);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        if (!(x === 2 && y === 3)) {
          grid.setOccupied(x, y, true);
        }
      }
    }

    expect(grid.freeCellCount()).toBe(1);
    expect(grid.sampleFreeCell(() => 0.99)).toEqual({ x: 2, y: 3 });

    grid.setOccupied(2, 3, true);
    expect(grid.freeCellCount()).toBe(0);
    expect(grid.sampleFreeCell()).toBeNull();
  });

  test("supports both bounded walls and toroidal wrap topologies", () => {
    expect(stepCoordinate({ x: 0, y: 2 }, "LEFT", 10, 10, "bounded")).toBeNull();
    expect(stepCoordinate({ x: 0, y: 2 }, "LEFT", 10, 10, "toroidal")).toEqual({
      x: 9,
      y: 2,
    });
    expect(stepCoordinate({ x: 9, y: 9 }, "DOWN", 10, 10, "toroidal")).toEqual({
      x: 9,
      y: 0,
    });
  });
});
