import { EXIT_RADIUS, type GameState, isOver, OIL_RADIUS, PLAYER_RADIUS, ROOM_HEIGHT, ROOM_WIDTH } from "./sim";

const PALE = "#f4dca8"; // the player, the exit's edge and the words
const OIL = "#e8a33c";

// The words on screen for a state, kept apart from the drawing so a test can read them. With
// no title screen, the run is where the depth and the movement keys are shown; the death screen
// says how the run went and which key starts the next one.
export function screenText(state: GameState): readonly string[] {
  if (!isOver(state)) return [`Depth ${state.depth}`, "Arrows / WASD to move"];
  return ["The light went out", `Depth ${state.depth}`, `Time ${formatRunTime(state.time)}`, "R to go again"];
}

// Draws one frame of the state with plain shapes. It reads the state and decides nothing.
export function draw(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
  if (isOver(state)) {
    writeLines(ctx, screenText(state), ROOM_HEIGHT / 2, 28);
    return;
  }

  // Only what lies inside the light is drawn; everything else stays black. That includes the
  // oil and the exit: the light is how far the player can see.
  const { x, y } = state.player;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, state.light, 0, Math.PI * 2);
  ctx.clip();
  const glow = ctx.createRadialGradient(x, y, 0, x, y, state.light);
  glow.addColorStop(0, "#7a5c34");
  glow.addColorStop(1, "#2a1e12");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);

  const { exit, oil } = state.floor;
  const side = 2 * EXIT_RADIUS;
  ctx.fillStyle = "#000";
  ctx.fillRect(exit.x - EXIT_RADIUS, exit.y - EXIT_RADIUS, side, side);
  ctx.strokeStyle = PALE;
  ctx.lineWidth = 2;
  ctx.strokeRect(exit.x - EXIT_RADIUS, exit.y - EXIT_RADIUS, side, side);
  ctx.fillStyle = OIL;
  for (const can of oil) {
    ctx.beginPath();
    ctx.arc(can.x, can.y, OIL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "#a08a6a";
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
  ctx.restore();

  // The depth and the keys sit small along the bottom edge, clear of the player's starting place.
  writeLines(ctx, screenText(state), ROOM_HEIGHT - 40, 18);

  // The player is drawn last and outside the clip, so they stay visible as the light closes in.
  ctx.fillStyle = PALE;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
}

// Writes `lines`, `size` pixels tall, centred across the canvas and around height `y`.
function writeLines(ctx: CanvasRenderingContext2D, lines: readonly string[], y: number, size: number): void {
  const lineHeight = size * 1.6;
  ctx.fillStyle = PALE;
  ctx.font = `${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => {
    ctx.fillText(line, ROOM_WIDTH / 2, y + (i - (lines.length - 1) / 2) * lineHeight);
  });
}

// m:ss to the nearest second. Rounding down would show 75 s of steps, which add up to
// 74.99999…, as 1:14.
function formatRunTime(seconds: number): string {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
