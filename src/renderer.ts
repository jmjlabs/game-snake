import type { GridPoint, SnakeSnapshot } from "./types";

const PALETTE = {
  charcoal: "#111312",
  gridHairline: "#1D201F",
  paper: "#FAF9F6",
  emeraldDeep: "#1B634B",
  emeraldBright: "#56C29C",
};

export class SnakeRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly logicalSize = 640;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Failed to acquire 2D context");
    }
    this.ctx = ctx;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = this.logicalSize * dpr;
    canvas.height = this.logicalSize * dpr;
    this.ctx.scale(dpr, dpr);
  }

  public render(snapshot: SnakeSnapshot, alpha: number): void {
    const { ctx } = this;
    const cellW = this.logicalSize / snapshot.cols;
    const cellH = this.logicalSize / snapshot.rows;

    // Background
    ctx.fillStyle = PALETTE.charcoal;
    ctx.fillRect(0, 0, this.logicalSize, this.logicalSize);

    // Subtle grid lines
    ctx.strokeStyle = PALETTE.gridHairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < snapshot.cols; c++) {
      const x = c * cellW;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.logicalSize);
    }
    for (let r = 1; r < snapshot.rows; r++) {
      const y = r * cellH;
      ctx.moveTo(0, y);
      ctx.lineTo(this.logicalSize, y);
    }
    ctx.stroke();

    // Food beacon
    if (snapshot.food) {
      const fx = (snapshot.food.x + 0.5) * cellW;
      const fy = (snapshot.food.y + 0.5) * cellH;
      const radius = Math.min(cellW, cellH) * 0.34;

      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.arc(fx, fy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = PALETTE.emeraldBright;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Snake body segments with sub-tick interpolation
    const pad = 2.5;
    for (let i = snapshot.segments.length - 1; i >= 0; i--) {
      const curr = snapshot.segments[i]!;
      const prev = snapshot.prevSegments[i] ?? curr;
      const pos = this.interpolateCell(prev, curr, alpha);

      const x = pos.x * cellW + pad;
      const y = pos.y * cellH + pad;
      const w = cellW - pad * 2;
      const h = cellH - pad * 2;

      if (i === 0) {
        ctx.fillStyle = PALETTE.emeraldBright;
        ctx.fillRect(x, y, w, h);

        // Minimal directional eye markers
        ctx.fillStyle = PALETTE.charcoal;
        ctx.fillRect(x + w * 0.32, y + h * 0.32, w * 0.36, h * 0.36);
      } else {
        ctx.fillStyle = i % 2 === 0 ? PALETTE.emeraldDeep : "#217458";
        ctx.fillRect(x, y, w, h);
      }
    }

    if (snapshot.status !== "RUNNING") {
      this.renderOverlay(snapshot);
    }
  }

  private interpolateCell(prev: GridPoint, curr: GridPoint, alpha: number): GridPoint {
    // Skip lerping across toroidal wrap jumps (> 1 cell distance)
    if (Math.abs(curr.x - prev.x) > 1 || Math.abs(curr.y - prev.y) > 1) {
      return curr;
    }
    return {
      x: prev.x + (curr.x - prev.x) * alpha,
      y: prev.y + (curr.y - prev.y) * alpha,
    };
  }

  private renderOverlay(snapshot: SnakeSnapshot): void {
    const { ctx } = this;
    const cx = this.logicalSize / 2;
    const cy = this.logicalSize / 2;

    let title = "";
    let hint = "";

    switch (snapshot.status) {
      case "READY":
        title = "GRID READY";
        hint = "Press WASD / Arrows or Swipe to Begin";
        break;
      case "PAUSED":
        title = "SIMULATION PAUSED";
        hint = "Press SPACE or P to Resume";
        break;
      case "GAME_OVER":
        title = `TERMINATED | SCORE ${snapshot.score}`;
        hint = "Press SPACE or Click Reset Grid";
        break;
      case "VICTORY":
        title = `100% GRID SATURATION | ${snapshot.score}`;
        hint = "Board Cleared — Press SPACE for New Run";
        break;
    }

    ctx.fillStyle = PALETTE.charcoal;
    ctx.fillRect(cx - 210, cy - 42, 420, 82);
    ctx.strokeStyle = PALETTE.emeraldBright;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 210, cy - 42, 420, 82);

    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '700 18px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillText(title, cx, cy - 8);

    ctx.fillStyle = PALETTE.emeraldBright;
    ctx.font = '400 13px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillText(hint, cx, cy + 18);
  }
}
