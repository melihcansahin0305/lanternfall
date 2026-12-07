// The game's rules and nothing else: no canvas, DOM, clock or randomness. Time arrives as a
// step and the player's intent as `Input`, so `bun test` can play it without a browser.

export const STEP_SECONDS = 1 / 60;

export const ROOM_WIDTH = 960;
export const ROOM_HEIGHT = 540;
export const PLAYER_RADIUS = 12;
const PLAYER_SPEED = 220; // world units per second

// `light` is the radius of the circle the player can see, in world units. That one number is
// also their health and their clock: it drains with time and the run is over when it is gone.
// Later rules (oil, enemy hits) change this number; nothing keeps a second one beside it.
export const LIGHT_FULL = 240;
// How long a full light lasts with nothing else happening. The PRD asks for 60 to 90 seconds;
// the drain is derived from this so the rule is stated once.
const FULL_LIGHT_SECONDS = 75;
const LIGHT_DRAIN_PER_SECOND = LIGHT_FULL / FULL_LIGHT_SECONDS;

export type Input = { up: boolean; down: boolean; left: boolean; right: boolean; restart: boolean };

export type GameState = Readonly<{
  depth: number; // the floor, starting at 1
  time: number; // seconds since the run started; stops when the light is out
  player: Readonly<{ x: number; y: number }>;
  light: number;
}>;

export function newRun(): GameState {
  return { depth: 1, time: 0, player: { x: ROOM_WIDTH / 2, y: ROOM_HEIGHT / 2 }, light: LIGHT_FULL };
}

// The one definition of a run being over. Drawing and (later) telemetry ask this.
export function isOver(state: GameState): boolean {
  return state.light <= 0;
}

// Advances the run by `dt` seconds. Returns a new state and never changes the one it is given.
// On the death screen nothing moves until `restart` starts the next run; mid-run `restart` does
// nothing, so a run only ends when the light does.
export function step(state: GameState, input: Input, dt: number): GameState {
  if (isOver(state)) return input.restart ? newRun() : state;

  const dx = Number(input.right) - Number(input.left);
  const dy = Number(input.down) - Number(input.up);
  // Diagonals are no faster than straight lines.
  const travel = (PLAYER_SPEED * dt) / (Math.hypot(dx, dy) || 1);
  return {
    depth: state.depth,
    time: state.time + dt,
    player: {
      x: clamp(state.player.x + dx * travel, PLAYER_RADIUS, ROOM_WIDTH - PLAYER_RADIUS),
      y: clamp(state.player.y + dy * travel, PLAYER_RADIUS, ROOM_HEIGHT - PLAYER_RADIUS),
    },
    light: Math.max(0, state.light - LIGHT_DRAIN_PER_SECOND * dt),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
