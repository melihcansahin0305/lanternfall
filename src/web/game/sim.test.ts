import { expect, test } from "bun:test";
import {
  EXIT_RADIUS,
  type GameState,
  type Input,
  isOver,
  LIGHT_FULL,
  newFloor,
  newRun,
  OIL_RADIUS,
  PLAYER_RADIUS,
  type Point,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  START,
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

// A run in a room with no oil and the exit out of reach, for tests about movement alone: on a
// real floor the player could walk onto the exit and be taken back to the start.
function emptyRoom(): GameState {
  return { ...newRun(SEED), floor: { oil: [], exit: { x: -1000, y: -1000 } } };
}

test("the light shrinks steadily and, from full with no oil, runs out between 60 and 90 seconds in", () => {
  const halfway = play(newRun(SEED), 30);
  expect(halfway.light).toBeLessThan(LIGHT_FULL);
  expect(halfway.light).toBeGreaterThan(0);

  const dark = playUntilDark();
  expect(isOver(dark)).toBe(true);
  expect(dark.time).toBeGreaterThanOrEqual(60);
  expect(dark.time).toBeLessThanOrEqual(90);
});

test("each direction moves the player that way, and opposite keys cancel", () => {
  const from = emptyRoom().player;
  const after = (held: Partial<Input>) => play(emptyRoom(), 0.5, held).player;

  expect(after({ up: true }).y).toBeLessThan(from.y);
  expect(after({ down: true }).y).toBeGreaterThan(from.y);
  expect(after({ left: true }).x).toBeLessThan(from.x);
  expect(after({ right: true }).x).toBeGreaterThan(from.x);
  expect(after({ up: true, down: true, left: true, right: true })).toEqual(from);
});

test("moving diagonally covers the same distance as moving straight", () => {
  const from = emptyRoom().player;
  const straight = play(emptyRoom(), 0.5, { right: true }).player.x - from.x;
  const diagonal = play(emptyRoom(), 0.5, { right: true, down: true }).player;
  expect(Math.hypot(diagonal.x - from.x, diagonal.y - from.y)).toBeCloseTo(straight);
});

test("the player cannot leave the room", () => {
  expect(play(emptyRoom(), 30, { up: true, left: true }).player).toEqual({ x: PLAYER_RADIUS, y: PLAYER_RADIUS });
  expect(play(emptyRoom(), 30, { down: true, right: true }).player).toEqual({
    x: ROOM_WIDTH - PLAYER_RADIUS,
    y: ROOM_HEIGHT - PLAYER_RADIUS,
  });
});

test("R does nothing while the light lasts", () => {
  expect(play(newRun(SEED), 10, { restart: true })).toEqual(play(newRun(SEED), 10));
});

test("once the light is out the run waits for R, which starts a run with its own seed and floors", () => {
  const dark = playUntilDark();
  expect(dark.depth).toBe(1);

  const waited = play(dark, 5, { right: true, down: true });
  expect(waited).toEqual(dark);

  const next = step(waited, { ...NOTHING, restart: true }, STEP_SECONDS);
  expect(next).toEqual(newRun(next.seed));
  expect(next.seed).not.toBe(dark.seed);
  expect(next.floor).not.toEqual(dark.floor);
  // The rules hold no randomness: the same dead run always restarts into the same seed.
  expect(step(waited, { ...NOTHING, restart: true }, STEP_SECONDS)).toEqual(next);
});

test("each floor places its oil and exit inside the room, clear of the start, from the seed and depth", () => {
  for (let seed = 0; seed < 200; seed++) {
    expect(newRun(seed).floor).toEqual(newFloor(seed, 1));
    for (let depth = 1; depth <= 5; depth++) {
      const floor = newFloor(seed, depth);
      expect(newFloor(seed, depth)).toEqual(floor);
      expect(newFloor(seed, depth + 1)).not.toEqual(floor);
      expect(floor.oil).toHaveLength(3);

      const items: [Point, number][] = [
        [floor.exit, EXIT_RADIUS],
        ...floor.oil.map((oil): [Point, number] => [oil, OIL_RADIUS]),
      ];
      for (const [item, radius] of items) {
        expect(item.x - radius).toBeGreaterThanOrEqual(0);
        expect(item.x + radius).toBeLessThanOrEqual(ROOM_WIDTH);
        expect(item.y - radius).toBeGreaterThanOrEqual(0);
        expect(item.y + radius).toBeLessThanOrEqual(ROOM_HEIGHT);
        expect(Math.hypot(item.x - START.x, item.y - START.y)).toBeGreaterThan(PLAYER_RADIUS + radius);
      }
    }
  }
});

test("stepping onto oil uses it up and grows the light, clearly on floor 1 and by less on each floor deeper", () => {
  // The light one pickup adds on floor `depth`, against the same step with that oil already gone.
  const gain = (depth: number) => {
    const run = { ...newRun(SEED), depth, floor: newFloor(SEED, depth) };
    const oil = run.floor.oil[0]!;
    const taken = step({ ...run, player: oil }, NOTHING, STEP_SECONDS);
    const withoutOil = { ...run, player: oil, floor: { ...run.floor, oil: run.floor.oil.slice(1) } };
    expect(taken.floor.oil).toHaveLength(run.floor.oil.length - 1);
    expect(taken.floor.oil).not.toContainEqual(oil);
    return taken.light - step(withoutOil, NOTHING, STEP_SECONDS).light;
  };

  expect(gain(1)).toBeGreaterThanOrEqual(LIGHT_FULL / 10);
  for (let depth = 1; depth < 10; depth++) {
    expect(gain(depth + 1)).toBeGreaterThan(0);
    expect(gain(depth + 1)).toBeLessThan(gain(depth));
  }
});

test("the exit starts the next floor one level deeper and keeps the light as it was", () => {
  // 20 s in, so a refilled light would show.
  const before = play(newRun(SEED), 20);
  const after = step({ ...before, player: before.floor.exit }, NOTHING, STEP_SECONDS);
  const stayed = step(before, NOTHING, STEP_SECONDS);

  expect(before.depth).toBe(1);
  expect(after.depth).toBe(2);
  expect(after.player).toEqual(START);
  expect(after.floor).toEqual(newFloor(SEED, 2));
  expect(after.floor).not.toEqual(before.floor);
  expect(after.light).toBe(stayed.light);
  expect(after.light).toBeLessThan(LIGHT_FULL);
});

test("a player who takes every oil and then the exit still runs out of light within 8 minutes", () => {
  // Oil is worth less on each floor deeper, so even the best collector runs out. The light drains
  // by the second, so a run lasts a full light plus the oil it takes, and taking every oil is the
  // longest run there is. This player knows where everything is and takes each floor's oil,
  // nearest first, then its exit.
  for (let seed = 0; seed < 10; seed++) {
    let state = newRun(seed);
    while (!isOver(state) && state.time < 8 * 60) {
      const { player, floor } = state;
      const away = (p: Point) => Math.hypot(p.x - player.x, p.y - player.y);
      const target = floor.oil.length ? floor.oil.reduce((a, b) => (away(a) <= away(b) ? a : b)) : floor.exit;
      const [dx, dy] = [target.x - player.x, target.y - player.y];
      state = step(state, { ...NOTHING, right: dx > 2, left: dx < -2, down: dy > 2, up: dy < -2 }, STEP_SECONDS);
    }
    expect(isOver(state)).toBe(true);
    // It outlasted the 90 s a full light may last with no oil, so it really collected.
    expect(state.time).toBeGreaterThan(90);
  }
});
