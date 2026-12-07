import { expect, test } from "bun:test";
import {
  type GameState,
  type Input,
  isOver,
  LIGHT_FULL,
  newRun,
  PLAYER_RADIUS,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  step,
  STEP_SECONDS,
} from "./sim";

const NOTHING: Input = { up: false, down: false, left: false, right: false, restart: false };
const SEED = 1;

// Steps the simulation `seconds` of game time with the same keys held, the way the loop does.
function play(state: GameState, seconds: number, held: Partial<Input> = {}): GameState {
  const input = { ...NOTHING, ...held };
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) state = step(state, input, STEP_SECONDS);
  return state;
}

// Plays a fresh run with no keys until the light is out, giving up at 200 s so a light that
// never drains fails the test instead of hanging it.
function playUntilDark(): GameState {
  let state = newRun(SEED);
  while (!isOver(state) && state.time < 200) state = step(state, NOTHING, STEP_SECONDS);
  return state;
}

test("the light shrinks steadily and, from full, runs out between 60 and 90 seconds in", () => {
  const halfway = play(newRun(SEED), 30);
  expect(halfway.light).toBeLessThan(LIGHT_FULL);
  expect(halfway.light).toBeGreaterThan(0);

  const dark = playUntilDark();
  expect(isOver(dark)).toBe(true);
  expect(dark.time).toBeGreaterThanOrEqual(60);
  expect(dark.time).toBeLessThanOrEqual(90);
});

test("each direction moves the player that way, and opposite keys cancel", () => {
  const from = newRun(SEED).player;
  const after = (held: Partial<Input>) => play(newRun(SEED), 0.5, held).player;

  expect(after({ up: true }).y).toBeLessThan(from.y);
  expect(after({ down: true }).y).toBeGreaterThan(from.y);
  expect(after({ left: true }).x).toBeLessThan(from.x);
  expect(after({ right: true }).x).toBeGreaterThan(from.x);
  expect(after({ up: true, down: true, left: true, right: true })).toEqual(from);
});

test("moving diagonally covers the same distance as moving straight", () => {
  const from = newRun(SEED).player;
  const straight = play(newRun(SEED), 0.5, { right: true }).player.x - from.x;
  const diagonal = play(newRun(SEED), 0.5, { right: true, down: true }).player;
  expect(Math.hypot(diagonal.x - from.x, diagonal.y - from.y)).toBeCloseTo(straight);
});

test("the player cannot leave the room", () => {
  expect(play(newRun(SEED), 30, { up: true, left: true }).player).toEqual({ x: PLAYER_RADIUS, y: PLAYER_RADIUS });
  expect(play(newRun(SEED), 30, { down: true, right: true }).player).toEqual({
    x: ROOM_WIDTH - PLAYER_RADIUS,
    y: ROOM_HEIGHT - PLAYER_RADIUS,
  });
});

test("R does nothing while the light lasts", () => {
  expect(play(newRun(SEED), 10, { restart: true })).toEqual(play(newRun(SEED), 10));
});

test("once the light is out the run stays over on floor 1 until R starts a new run, with its own seed, on the next step", () => {
  const dark = playUntilDark();
  expect(dark.depth).toBe(1);

  const waited = play(dark, 5, { right: true, down: true });
  expect(waited).toEqual(dark);

  const next = step(waited, { ...NOTHING, restart: true }, STEP_SECONDS);
  expect(next).toEqual(newRun(next.seed));
  expect(next.seed).not.toBe(dark.seed);
  // The rules hold no randomness: the same dead run always restarts into the same seed.
  expect(step(waited, { ...NOTHING, restart: true }, STEP_SECONDS)).toEqual(next);
});
