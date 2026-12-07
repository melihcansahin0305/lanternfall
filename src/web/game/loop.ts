import { draw } from "./draw";
import { listenToKeyboard } from "./input";
import { newRun, ROOM_HEIGHT, ROOM_WIDTH, step, STEP_SECONDS } from "./sim";
import { playerId, postRunEvent, watchRuns } from "./telemetry";

// At most this much real time is caught up in one frame. A hidden tab gets no frames, so
// coming back to it does not drain the light in one jump: the run pauses instead.
const MAX_FRAME_SECONDS = 0.25;

// Starts a run on the canvas at once and returns the function that stops the game.
// Each frame steps the simulation in fixed steps for the real time that passed, then draws it.
// Telemetry sees the state after every step, not once per frame: with R held, one frame can hold
// a death and the next run's start. It is fed from frames rather than when the game starts, so
// the start that React StrictMode cancels in development, which never gets a frame, records no run.
export function startGame(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Lanternfall needs a 2D canvas, and this browser did not provide one.");
  canvas.width = ROOM_WIDTH;
  canvas.height = ROOM_HEIGHT;

  const keyboard = listenToKeyboard();
  const seeRun = watchRuns(playerId(), postRunEvent);
  let state = newRun(crypto.getRandomValues(new Uint32Array(1))[0]!);
  let unstepped = 0;
  let lastFrame: number | undefined;
  let frame = requestAnimationFrame(function tick(now: number) {
    if (lastFrame !== undefined) unstepped += Math.min((now - lastFrame) / 1000, MAX_FRAME_SECONDS);
    lastFrame = now;
    while (unstepped >= STEP_SECONDS) {
      state = step(state, keyboard.input, STEP_SECONDS);
      seeRun(state);
      unstepped -= STEP_SECONDS;
    }
    draw(ctx, state);
    frame = requestAnimationFrame(tick);
  });

  return () => {
    cancelAnimationFrame(frame);
    keyboard.stop();
  };
}
