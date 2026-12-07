import { expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb, readRunEvents, recordEvent } from "./db";
import { DARKNESS, RUN_ENDED, RUN_STARTED, type RunEvent } from "./events";
import { betLines } from "./stats";

// [seconds after T0 that the server received it, the event]
type Arrival = [number, RunEvent];
const T0 = Date.parse("2026-12-01T12:00:00Z");

const start = (runId: string, playerId: string): RunEvent => ({ type: RUN_STARTED, runId, playerId, seed: 1 });
const end = (runId: string, seconds: number): RunEvent => ({ type: RUN_ENDED, runId, depth: 1, seconds, cause: DARKNESS });

// Stores the events the way the server does and prints the bet's lines from what was stored.
function linesFor(arrivals: Arrival[]): string[] {
  const db = openDb(":memory:");
  for (const [at, event] of arrivals) recordEvent(db, event, new Date(T0 + at * 1000));
  const lines = betLines(readRunEvents(db));
  db.close();
  return lines;
}

// Two players. Counted by hand: runs a1 a2 a3 b1 b2 b3; finished a1 a2 a3 b1 b3 (b2's tab was
// closed, and x never started); restarted a1 and b1.
const FIVE_FINISHED: Arrival[] = [
  [0, start("a1", "A")],
  [50, start("b1", "B")],
  [100, end("a1", 100)],
  [130, start("a2", "A")], // 30 s after a1 ended: a1 restarted
  [140, end("b1", 89.6)],
  [150, start("b2", "B")], // 10 s after b1 ended: b1 restarted. b2 never ends.
  [250, end("a2", 120)],
  [280, start("b3", "B")], // 30 s after a2 ended, but it is B's run: a2 not restarted by it
  [340, end("b3", 60)], // B never starts again
  [400, start("a3", "A")], // 150 s after a2 ended: a2 not restarted
  [461, end("a3", 61)],
  [470, end("x", 90)], // a run whose start was never recorded
];

test("the bet's lines match a hand count over an odd number of finished runs", () => {
  // Lengths 60, 61, 89.6, 100, 120: the middle one is 89.6.
  expect(linesFor(FIVE_FINISHED)).toEqual([
    "runs: 6",
    "finished_runs: 5",
    "restart_within_60s: 2/5 (40%)",
    "median_run_seconds: 90",
  ]);
});

test("the bet's lines match a hand count over an even number of finished runs", () => {
  const sixFinished: Arrival[] = [
    ...FIVE_FINISHED,
    [530, start("a4", "A")], // 69 s after a3 ended: a3 not restarted
    [606, end("a4", 76)],
  ];
  // Lengths 60, 61, 76, 89.6, 100, 120: the two middle ones average 82.8.
  expect(linesFor(sixFinished)).toEqual([
    "runs: 7",
    "finished_runs: 6",
    "restart_within_60s: 2/6 (33%)",
    "median_run_seconds: 83",
  ]);
});

test("a restart that reaches the server just before the death it follows still counts", () => {
  // With R held, a death and the next start are sent in the same frame and can arrive in either order.
  expect(linesFor([[0, start("c1", "C")], [75, start("c2", "C")], [75.01, end("c1", 75)]])).toEqual([
    "runs: 2",
    "finished_runs: 1",
    "restart_within_60s: 1/1 (100%)",
    "median_run_seconds: 75",
  ]);
});

test("later runs that started long before a death do not make that death a restart", () => {
  // Player E keeps a1 open in one tab and plays a2 and a3 in another.
  // Counted by hand: a2 restarted by a3; a1 has no start of E within 60 s of its end.
  expect(
    linesFor([
      [0, start("a1", "E")],
      [10, start("a2", "E")],
      [85, end("a2", 75)],
      [87, start("a3", "E")],
      [600, end("a1", 77)], // the hidden tab paused a1's clock
    ]),
  ).toEqual(["runs: 3", "finished_runs: 2", "restart_within_60s: 1/2 (50%)", "median_run_seconds: 76"]);
});

test("bun run stats prints zeros before DATA_DIR has a database, without making one, then the runs stored there", () => {
  const dataDir = mkdtempSync(join(tmpdir(), "stats-test-"));
  const stats = () =>
    Bun.spawnSync([process.execPath, "scripts/stats.ts"], { env: { ...process.env, DATA_DIR: dataDir }, stdout: "pipe" })
      .stdout.toString()
      .trim()
      .split(/\r?\n/);
  try {
    expect(stats()).toEqual([
      "runs: 0",
      "finished_runs: 0",
      "restart_within_60s: 0/0 (0%)",
      "median_run_seconds: 0",
    ]);
    expect(existsSync(join(dataDir, "app.db"))).toBe(false);

    const db = openDb(join(dataDir, "app.db")); // where the server keeps it
    recordEvent(db, start("d1", "D"), new Date(T0));
    recordEvent(db, end("d1", 70), new Date(T0 + 70_000));
    db.close();
    expect(stats()).toEqual([
      "runs: 1",
      "finished_runs: 1",
      "restart_within_60s: 0/1 (0%)",
      "median_run_seconds: 70",
    ]);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
});
