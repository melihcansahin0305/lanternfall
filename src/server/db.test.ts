import { afterEach, beforeEach, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb, readRunEvents, recordEvent } from "./db";
import { DARKNESS, RUN_ENDED, RUN_STARTED } from "./events";

let dir: string;
let path: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "db-test-"));
  path = join(dir, "app.db");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true }); // each test closes its databases first (Windows)
});

const START = { type: RUN_STARTED, runId: "run-1", playerId: "player-1", seed: 7 };
const END = { type: RUN_ENDED, runId: "run-1", depth: 1, seconds: 75, cause: DARKNESS };

test("recorded runs are still there after the database is closed and opened again", () => {
  const first = openDb(path);
  recordEvent(first, START, new Date("2026-01-01T10:00:00Z"));
  recordEvent(first, END, new Date("2026-01-01T10:01:15Z"));
  first.close();

  const again = openDb(path);
  expect(readRunEvents(again)).toEqual([
    { ...START, at: new Date("2026-01-01T10:00:00Z") },
    { ...END, at: new Date("2026-01-01T10:01:15Z") },
  ]);
  again.close();
});

test("a database made before runs were recorded gains their columns and keeps working", () => {
  const scaffold = new Database(path, { create: true });
  scaffold.exec("CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, at TEXT NOT NULL);");
  scaffold.exec("INSERT INTO events (type, at) VALUES ('opened', '2025-12-31T09:00:00.000Z');");
  scaffold.close();

  const db = openDb(path);
  recordEvent(db, START, new Date("2026-01-01T10:00:00Z"));
  expect(readRunEvents(db)).toEqual([{ ...START, at: new Date("2026-01-01T10:00:00Z") }]);
  db.close();
});
