import { expect, spyOn, test } from "bun:test";
import { DARKNESS, parseRunEvent, RUN_ENDED, RUN_STARTED, type RunEvent } from "../../server/events";
import { type GameState, type Input, isOver, newRun, step, STEP_SECONDS } from "./sim";
import { playerId, postRunEvent, watchRuns } from "./telemetry";

const NOTHING: Input = { up: false, down: false, left: false, right: false, restart: false };
const SEED = 1;

// A browser's local storage, held in memory.
function memoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const items = new Map<string, string>();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value) };
}

test("a browser keeps the player id it made on the first visit, and another browser makes its own", () => {
  const storage = memoryStorage();
  const first = playerId(() => storage);
  expect(playerId(() => storage)).toBe(first);
  expect(playerId(() => memoryStorage())).not.toBe(first);
});

test("a browser that blocks local storage still gets a player id", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {});
  try {
    const id = playerId(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });
    expect(id.length).toBeGreaterThan(0);
  } finally {
    warn.mockRestore();
  }
});

test("a run posts its start, its end when the light goes out, and R's next run posts a new start", () => {
  const player = playerId(() => memoryStorage());
  const posted: RunEvent[] = [];
  const seeRun = watchRuns(player, (event) => posted.push(event));
  // The loop shows telemetry the state after every step.
  const advance = (state: GameState, input: Input) => {
    const next = step(state, input, STEP_SECONDS);
    seeRun(next);
    return next;
  };

  let state = newRun(SEED);
  while (!isOver(state) && state.time < 200) state = advance(state, NOTHING);
  const dark = state;
  for (let i = 0; i < 10; i++) state = advance(state, NOTHING);
  const next = advance(state, { ...NOTHING, restart: true });
  advance(next, NOTHING);

  expect(posted).toEqual([
    { type: RUN_STARTED, runId: expect.any(String), playerId: player, seed: SEED },
    { type: RUN_ENDED, runId: posted[0]!.runId, depth: 1, seconds: dark.time, cause: DARKNESS },
    { type: RUN_STARTED, runId: expect.any(String), playerId: player, seed: next.seed },
  ]);
  expect(posted[2]!.runId).not.toBe(posted[0]!.runId);
  // The server accepts every event the game sends, ids included.
  expect(posted.map(parseRunEvent)).toEqual(posted);
});

test("a send that fails returns at once and is logged with the run id", async () => {
  const errors = spyOn(console, "error").mockImplementation(() => {});
  try {
    const event: RunEvent = { type: RUN_ENDED, runId: "run-42", depth: 1, seconds: 75, cause: DARKNESS };
    expect(postRunEvent(event, () => Promise.reject(new TypeError("Failed to fetch")))).toBeUndefined();
    expect(postRunEvent(event, async () => new Response(null, { status: 500 }))).toBeUndefined();
    await Bun.sleep(0); // both sends settle
    expect(errors).toHaveBeenCalledTimes(2);
    for (const call of errors.mock.calls) expect(call.join(" ")).toContain("run-42");
  } finally {
    errors.mockRestore();
  }
});
