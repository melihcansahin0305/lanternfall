// `bun run stats`: prints the four lines of PRD.md's bet (src/server/stats.ts works them out) from
// the run events in DATA_DIR's database. A fresh clone has no database yet: it reads an empty
// in-memory one rather than creating the file, so the zeros come out the same way real numbers do.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { openDb, readRunEvents } from "../src/server/db";
import { betLines } from "../src/server/stats";

const path = join(process.env.DATA_DIR ?? "data", "app.db");
const db = openDb(existsSync(path) ? path : ":memory:");
for (const line of betLines(readRunEvents(db))) console.log(line);
db.close();
