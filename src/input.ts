import type { Direction } from "./types";

const KEY_TO_DIRECTION: Record<string, Direction> = {
  ArrowUp: "UP",
  KeyW: "UP",
  ArrowDown: "DOWN",
  KeyS: "DOWN",
  ArrowLeft: "LEFT",
  KeyA: "LEFT",
  ArrowRight: "RIGHT",
  KeyD: "RIGHT",
};

export class SnakeInputController {
  private touchStartX = 0;
  private touchStartY = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onDirection: (dir: Direction) => void,
    onTogglePause: () => void
  ) {
    window.addEventListener("keydown", (e) => {
      const mapped = KEY_TO_DIRECTION[e.code];
      if (mapped) {
        e.preventDefault();
        onDirection(mapped);
        return;
      }
      if ((e.code === "Space" || e.code === "KeyP") && !e.repeat) {
        e.preventDefault();
        onTogglePause();
      }
    });

    canvas.addEventListener("pointerdown", (e) => {
      this.touchStartX = e.clientX;
      this.touchStartY = e.clientY;
    });

    canvas.addEventListener("pointerup", (e) => {
      const dx = e.clientX - this.touchStartX;
      const dy = e.clientY - this.touchStartY;
      const threshold = 22;

      if (Math.hypot(dx, dy) < threshold) {
        onTogglePause();
        return;
      }

      if (Math.abs(dx) > Math.abs(dy)) {
        onDirection(dx > 0 ? "RIGHT" : "LEFT");
      } else {
        onDirection(dy > 0 ? "DOWN" : "UP");
      }
    });
  }
}
