import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Database } from "bun:sqlite";
import { createApp } from "./app";
import { openDb, readRunEvents } from "./db";
import { postRunEvent } from "../web/game/telemetry";
import { DARKNESS, RUN_ENDED, RUN_STARTED, type RunEnded, type RunStarted } from "./events";

let dir: string;
let db: Database;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "app-test-"));
  db = openDb(join(dir, "app.db"));
});

afterEach(() => {
  db.close(); // close before deleting: Windows refuses to delete an open file
  rmSync(dir, { recursive: true, force: true });
});

const START: RunStarted = { type: RUN_STARTED, runId: "run-1", playerId: "player-1", seed: 4_000_000_000 };
const END: RunEnded = { type: RUN_ENDED, runId: "run-1", depth: 1, seconds: 75.2, cause: DARKNESS };

async function post(body: string): Promise<Response> {
  return createApp(db).request("/api/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

test("health answers ok", async () => {
  const res = await createApp(db).request("/health");
  expect(res.status).toBe(200);
  expect(await res.text()).toBe("ok");
});

test("a run's start and end, as the game sends them, are stored with their fields and the time they arrived", async () => {
  const app = createApp(db);
  const before = Date.now();
  for (const event of [START, END]) {
    let answer: Promise<Response> | undefined;
    postRunEvent(event, (url, init) => (answer = Promise.resolve(app.request(url, init))));
    expect((await answer!).status).toBe(204);
  }

  const stored = readRunEvents(db);
  expect(stored.map(({ at, ...event }) => event)).toEqual([START, END]);
  for (const { at } of stored) {
    expect(at.getTime()).toBeGreaterThanOrEqual(before);
    expect(at.getTime()).toBeLessThanOrEqual(Date.now());
  }
});

test("a body that is not a well-formed run event is refused and nothing is stored", async () => {
  const malformed = [
    "{not json",
    JSON.stringify(null),
    JSON.stringify({ ...START, type: "opened" }),
    JSON.stringify({ ...START, runId: undefined }),
    JSON.stringify({ ...START, runId: "has spaces" }),
    JSON.stringify({ ...START, playerId: undefined }),
    JSON.stringify({ ...START, seed: 1.5 }),
    JSON.stringify({ ...END, depth: 0 }),
    JSON.stringify({ ...END, seconds: -1 }),
    JSON.stringify({ ...END, cause: "boredom" }),
  ];
  for (const body of malformed) expect({ body, status: (await post(body)).status }).toEqual({ body, status: 400 });
  expect(readRunEvents(db)).toEqual([]);
});

test("a body over the size cap is refused and nothing is stored", async () => {
  const res = await post(JSON.stringify({ ...START, padding: "x".repeat(2048) }));
  expect(res.status).toBe(413);
  expect(readRunEvents(db)).toEqual([]);
});
