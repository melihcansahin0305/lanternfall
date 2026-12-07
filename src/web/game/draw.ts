import { type GameState, isOver, PLAYER_RADIUS, ROOM_HEIGHT, ROOM_WIDTH } from "./sim";

// Draws one frame of the state with plain shapes. It reads the state and decides nothing.
export function draw(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
  if (isOver(state)) {
    drawDeathScreen(ctx, state);
    return;
  }

  // Only what lies inside the light is drawn; everything else stays black.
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
  ctx.strokeStyle = "#a08a6a";
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
  ctx.restore();

  // The player is drawn outside the clip, so they stay visible as the light closes in.
  ctx.fillStyle = "#f4dca8";
  ctx.beginPath();
  ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
}

export function deathScreenLines(state: GameState): string[] {
  return ["The light went out", `Depth ${state.depth}`, `Time ${formatRunTime(state.time)}`, "R to go again"];
}

function drawDeathScreen(ctx: CanvasRenderingContext2D, state: GameState): void {
  const lines = deathScreenLines(state);
  const lineHeight = 44;
  ctx.fillStyle = "#f4dca8";
  ctx.font = "28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => {
    ctx.fillText(line, ROOM_WIDTH / 2, ROOM_HEIGHT / 2 + (i - (lines.length - 1) / 2) * lineHeight);
  });
}

// m:ss to the nearest second. Rounding down would show 75 s of steps, which add up to
// 74.99999…, as 1:14.
function formatRunTime(seconds: number): string {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
