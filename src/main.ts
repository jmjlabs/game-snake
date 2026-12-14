import { SnakeAudio } from "./audio";
import { SnakeEngine } from "./engine";
import { SnakeInputController } from "./input";
import { SnakeRenderer } from "./renderer";
import type { WallTopology } from "./types";

function bootstrap(): void {
  const canvas = document.getElementById("snake-canvas") as HTMLCanvasElement | null;
  const topologySelect = document.getElementById(
    "topology-select"
  ) as HTMLSelectElement | null;
  const autopilotBtn = document.getElementById(
    "autopilot-btn"
  ) as HTMLButtonElement | null;
  const soundBtn = document.getElementById("sound-btn") as HTMLButtonElement | null;
  const resetBtn = document.getElementById("reset-btn") as HTMLButtonElement | null;

  const scoreVal = document.getElementById("score-val");
  const bestVal = document.getElementById("best-val");
  const occVal = document.getElementById("occ-val");
  const paceVal = document.getElementById("pace-val");

  if (!canvas) {
    throw new Error("Missing #snake-canvas element");
  }

  const engine = new SnakeEngine();
  const audio = new SnakeAudio();
  const renderer = new SnakeRenderer(canvas);

  new SnakeInputController(
    canvas,
    (dir) => engine.queueDirection(dir),
    () => engine.startOrTogglePause()
  );

  engine.onEvent((ev) => {
    if (ev.type === "FOOD_EATEN") {
      audio.playEat();
    } else if (ev.type === "COLLISION") {
      audio.playCrash();
    } else if (ev.type === "VICTORY") {
      audio.playVictory();
    }
  });

  topologySelect?.addEventListener("change", () => {
    engine.setTopology(topologySelect.value as WallTopology);
  });

  autopilotBtn?.addEventListener("click", () => {
    const active = engine.toggleAutopilot();
    autopilotBtn.textContent = `Autopilot: ${active ? "On" : "Off"}`;
    autopilotBtn.classList.toggle("btn-active", active);
  });

  soundBtn?.addEventListener("click", () => {
    const on = audio.toggle();
    soundBtn.textContent = `Audio: ${on ? "On" : "Off"}`;
  });

  resetBtn?.addEventListener("click", () => {
    engine.reset();
  });

  let prevTime = performance.now();

  const loop = (now: number): void => {
    const dt = (now - prevTime) / 1000;
    prevTime = now;

    const alpha = engine.advanceFrame(dt);
    const snap = engine.getSnapshot();
    renderer.render(snap, alpha);

    if (scoreVal) scoreVal.textContent = String(snap.score);
    if (bestVal) bestVal.textContent = String(snap.highScore);
    if (occVal) occVal.textContent = `${(snap.occupancyRatio * 100).toFixed(1)}%`;
    if (paceVal) paceVal.textContent = `${snap.stepsPerSec.toFixed(1)} Hz`;

    requestAnimationFrame(loop);
  };

  requestAnimationFrame(loop);
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  bootstrap();
}
