# Engineering

- **One command checks everything:** `bun run check` runs type checks and every test. Every change keeps it green.
- **Tests:** every behavior change comes with a test that fails without it. Tests are `*.test.ts` beside the code. Game rules (light drain, oil, exit, death, enemy movement, floor reachability) are tested on the pure simulation by stepping it with fixed inputs, never through the canvas or real time.
- **Deterministic game logic:** the simulation never reads `Date.now`, `Math.random` or the DOM. Time comes in as a step, randomness from a seeded generator.
- **Frame budget:** no allocation-heavy work or network waits inside the frame loop. A change that adds per-frame work states its cost on floor 5 with the F readout in the pull request.
- **Runs everywhere:** commands and scripts work on Windows, macOS and Linux, and CI runs the checks on Linux and Windows. No bash-only scripts in the app, and no hard-coded paths or path separators. Tests close every file and database handle before deleting their temporary folders (Windows refuses to delete an open file).
- **Dependencies:** add one only when it removes real work. Say why in the pull request. No game engine.
- **Data:** never commit `data/`. Schema changes are additive.
- **Failures are never silent, and never stop play:** a failed run record is logged with the run id and the game carries on. Once a run event is saved, the request succeeds even if a follow-up write fails; log that failure instead, so a retry never duplicates a run.
- **UI state follows the server:** screens that show server data (run history) render what the server returned, never a copy taken before the request.
- **Event and cause names live in one list:** `EVENT_TYPES` and `DEATH_CAUSES` in `src/server/events.ts`; code imports them rather than typing the strings. That file imports nothing, so the game loads it too; nothing under `src/web` may import `src/server/db.ts`, which needs `bun:sqlite` (`bun run build` fails, `bun run check` does not notice).
- **Secrets:** none this release. If one is ever added, read it from the environment and list it in `.env.example` with a fake value.
- **UI:** keyboard only; every action has a key shown on screen where it is used (R on the death screen).
- **Small changes:** one outcome per pull request.
