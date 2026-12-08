// The game's rules and nothing else: no canvas, DOM or clock, and randomness only from the run's
// seed. Time arrives as a step and the player's intent as `Input`, so `bun test` can play it
// without a browser.

import { seededRandom } from "./random";

export const STEP_SECONDS = 1 / 60;

export const ROOM_WIDTH = 960;
export const ROOM_HEIGHT = 540;
export const PLAYER_RADIUS = 12;
const PLAYER_SPEED = 220; // world units per second

export type Point = Readonly<{ x: number; y: number }>;
// Where the player stands at the start of every floor.
export const START: Point = { x: ROOM_WIDTH / 2, y: ROOM_HEIGHT / 2 };

// `light` is the radius of the circle the player can see, in world units. That one number is
// also their health and their clock: it drains with time and the run is over when it is gone.
// Oil adds to this number and later rules (enemy hits) take from it; nothing keeps a second one
// beside it.
export const LIGHT_FULL = 240;
// How long a full light lasts with nothing else happening. The PRD asks for 60 to 90 seconds;
// the drain is derived from this so the rule is stated once.
const FULL_LIGHT_SECONDS = 75;
const LIGHT_DRAIN_PER_SECOND = LIGHT_FULL / FULL_LIGHT_SECONDS;

// Each floor is the one room with a few oil pickups and an exit. These are starting numbers, to
// tune after the first playtest. Oil is worth seconds of light, stated the same way as a full light:
// enough on floor 1 that a pickup clearly grows the light, and a fixed share less on each floor
// deeper. All the oil a run could ever take then adds up to OIL_PER_FLOOR × OIL_SECONDS /
// (1 − OIL_DECAY) = 200 s, so no run outlasts 75 + 200 s however it is played: the light stays
// the clock.
export const OIL_RADIUS = 8;
export const EXIT_RADIUS = 18;
const OIL_PER_FLOOR = 3;
const OIL_SECONDS = 10; // on floor 1
const OIL_DECAY = 0.85; // on each floor, oil is worth this share of what it was worth one floor up
// Items keep this far from the start and from each other, so a player standing on one touches
// no other.
const SPACING = 80;
const WALL_MARGIN = 40;

export type Input = { up: boolean; down: boolean; left: boolean; right: boolean; restart: boolean };

export type Floor = Readonly<{ exit: Point; oil: readonly Point[] }>;

export type GameState = Readonly<{
  // The run's seed, recorded when the run starts. With `depth` it lays out each floor (the oil and
  // the exit, later its rooms), so nothing else a run does is random.
  seed: number;
  depth: number; // the floor, starting at 1
  time: number; // seconds since the run started; stops when the light is out
  player: Point;
  light: number;
  floor: Floor; // what is still on this floor
}>;

export function newRun(seed: number): GameState {
  return { seed, depth: 1, time: 0, player: START, light: LIGHT_FULL, floor: newFloor(seed, 1) };
}

// Places a floor's exit and oil at random spots in the room, decided by the run's seed and the
// depth alone, so the same seed and depth always give the same floor.
export function newFloor(seed: number, depth: number): Floor {
  const random = seededRandom((seed ^ Math.imul(depth, 0x9e3779b9)) >>> 0);
  const placed: Point[] = [START];
  // The area kept clear is a small share of the room, so a spot settles in a few draws.
  const place = (): Point => {
    let spot: Point;
    do {
      spot = {
        x: WALL_MARGIN + random() * (ROOM_WIDTH - 2 * WALL_MARGIN),
        y: WALL_MARGIN + random() * (ROOM_HEIGHT - 2 * WALL_MARGIN),
      };
    } while (placed.some((other) => distance(spot, other) < SPACING));
    placed.push(spot);
    return spot;
  };
  const exit = place();
  return { exit, oil: Array.from({ length: OIL_PER_FLOOR }, place) };
}

// The one definition of a run being over. Drawing and telemetry ask this.
export function isOver(state: GameState): boolean {
  return state.light <= 0;
}

// Advances the run by `dt` seconds. Returns a new state and never changes the one it is given.
// On the death screen nothing moves until `restart` starts the next run; mid-run `restart` does
// nothing, so a run only ends when the light does.
export function step(state: GameState, input: Input, dt: number): GameState {
  if (isOver(state)) return input.restart ? newRun(nextSeed(state.seed)) : state;

  const dx = Number(input.right) - Number(input.left);
  const dy = Number(input.down) - Number(input.up);
  // Diagonals are no faster than straight lines.
  const travel = (PLAYER_SPEED * dt) / (Math.hypot(dx, dy) || 1);
  const player = {
    x: clamp(state.player.x + dx * travel, PLAYER_RADIUS, ROOM_WIDTH - PLAYER_RADIUS),
    y: clamp(state.player.y + dy * travel, PLAYER_RADIUS, ROOM_HEIGHT - PLAYER_RADIUS),
  };
  const time = state.time + dt;

  // Oil sits SPACING apart, so one step reaches one oil at most. Taking it uses it up.
  const taken = state.floor.oil.findIndex((oil) => touches(player, oil, OIL_RADIUS));
  const floor = taken < 0 ? state.floor : { ...state.floor, oil: state.floor.oil.filter((_, i) => i !== taken) };
  const light = Math.max(0, state.light - LIGHT_DRAIN_PER_SECOND * dt) + (taken < 0 ? 0 : oilLight(state.depth));

  // The exit starts the next floor one level deeper. The light goes down with the player as it
  // is: only oil grows it.
  if (touches(player, floor.exit, EXIT_RADIUS)) {
    const depth = state.depth + 1;
    return { ...state, depth, time, player: START, light, floor: newFloor(state.seed, depth) };
  }
  return { ...state, time, player, light, floor };
}

// How much light one oil gives on floor `depth`.
function oilLight(depth: number): number {
  return LIGHT_DRAIN_PER_SECOND * OIL_SECONDS * OIL_DECAY ** (depth - 1);
}

function touches(player: Point, item: Point, radius: number): boolean {
  return distance(player, item) < PLAYER_RADIUS + radius;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// The seed of the run after a run with `seed`. The page's first seed comes from the loop; each
// restart derives the next one, so the rules stay free of randomness. It mixes all 32 bits rather
// than adding 1, so a generator that combines seed and depth does not repeat a floor across runs.
function nextSeed(seed: number): number {
  let h = (seed + 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
