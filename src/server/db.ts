import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { parseRunEvent, RUN_ENDED, RUN_STARTED, type RunEvent } from "./events";

// The columns a run event fills in the scaffold's `events` table, beside its `type` and `at`.
// A row leaves NULL in the columns its event type does not have.
const RUN_COLUMNS = {
  run_id: "TEXT",
  player_id: "TEXT",
  seed: "INTEGER",
  depth: "INTEGER",
  seconds: "REAL",
  cause: "TEXT",
};

// One SQLite file holds the app's data. Tables are created here, and schema changes
// are additive: add a table or a column, never drop or rename one. A file made before a
// column existed gets it here too, so every database is brought to the same shape.
export function openDb(path: string): Database {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path, { create: true });
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    at TEXT NOT NULL
  );`);
  const columns = db.query("PRAGMA table_info(events)").all() as { name: string }[];
  const present = new Set(columns.map((column) => column.name));
  for (const [name, type] of Object.entries(RUN_COLUMNS)) {
    if (!present.has(name)) db.exec(`ALTER TABLE events ADD COLUMN ${name} ${type};`);
  }
  return db;
}

// A run event as stored: `at` is the server's clock when the event arrived.
export type RecordedRunEvent = RunEvent & { at: Date };

export function recordEvent(db: Database, event: RunEvent, at = new Date()): void {
  const started = event.type === RUN_STARTED ? event : undefined;
  const ended = event.type === RUN_ENDED ? event : undefined;
  db.query(
    "INSERT INTO events (type, at, run_id, player_id, seed, depth, seconds, cause) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    event.type,
    at.toISOString(),
    event.runId,
    started?.playerId ?? null,
    started?.seed ?? null,
    ended?.depth ?? null,
    ended?.seconds ?? null,
    ended?.cause ?? null,
  );
}

// Every run event recorded, oldest first. Rows that are not run events (the scaffold's
// `opened`) are left out.
export function readRunEvents(db: Database): RecordedRunEvent[] {
  const rows = db
    .query(
      `SELECT type, at, run_id AS runId, player_id AS playerId, seed, depth, seconds, cause
       FROM events ORDER BY at, id`,
    )
    .all() as Record<string, unknown>[];
  return rows.flatMap((row) => {
    const event = parseRunEvent(row);
    return event ? [{ ...event, at: new Date(row.at as string) }] : [];
  });
}
