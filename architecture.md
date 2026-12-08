# Architecture

## Stack
- Bun (runtime, package manager, test runner), TypeScript strict, Vite for the browser build, Canvas 2D for the game, Hono on Bun for a small API, SQLite through `bun:sqlite` for run records.
- Why: the bootcamp's supported stack, with the same commands on Windows, macOS and Linux. A game loop needs no UI framework; the server exists only because the bet needs run telemetry.
- The scaffolded React screen stays only as a thin shell that mounts the canvas. No React in the game loop.

## How it runs
- Install: `bun install`
- Develop: `bun run dev` (Vite dev server for the game, with the API server beside it)
- Start (production mode): `bun run start`: one Bun process serves the API and the built game from `dist/` on `PORT` (default 3000). Open `http://localhost:3000`.
- Health: `GET /health` answers `200 ok` once the app is ready.
- Test everything: `bun run check` (`tsc --noEmit`, then `bun test`). CI runs exactly this.
- The bet's command: `bun run stats`

## Shape
- Browser game -> HTTP API -> one SQLite file.
- `src/web/App.tsx`: mounts the canvas and starts the game. Replaces the placeholder screen.
- `src/web/game/`: the game in plain TypeScript.
  - The simulation (player, light, oil, exit, floors, later enemies) is pure: it advances by a time step from input and state, with no canvas, DOM or clock access, so `bun test` covers it.
  - The loop runs on `requestAnimationFrame` with a fixed time step and draws the state to the canvas.
  - Input maps arrow keys, WASD, R and F.
  - Telemetry (`telemetry.ts`) sends run start and run end to the API without blocking the loop; failures are logged to the console and dropped. It watches `isOver` after every step, so it keeps no second idea of when a run ends.
  - Floor generation takes the run's seed and a depth and returns a floor: one open room with oil and an exit until Phase 2 adds rooms and walls. Randomness comes only from the seeded generator in `random.ts`.
- `src/server/app.ts`: `/health`, `POST /api/events` to record a run's start or end (1 KB cap; 204 stored, 400 not a run event, 413 too large), and (Phase 4) a route to list a player's recent runs.
- `src/server/events.ts`: `EVENT_TYPES` (`run_started`, `run_ended`), `DEATH_CAUSES` (`darkness`, and in Phase 3 `enemy`), the shape of each run event, and `parseRunEvent`, which accepts only a well-formed one. It imports nothing, so the game imports it too.
- `src/server/db.ts`: the SQLite file and its tables; it adds missing columns to a file made by an older version. Writes run events and reads them back. Schema changes are additive.
- `src/server/stats.ts`: works out the bet's four lines from the recorded run events, with no database or clock.
- `src/server/main.ts`: production entry; reads `PORT` and `DATA_DIR` (default `data/`).
- `scripts/stats.ts`: `bun run stats`. Reads run events from `DATA_DIR` and prints the four lines defined in `PRD.md`'s bet, zeros included.
- Tests are `*.test.ts` beside the code.
- Data lives in one SQLite file under `DATA_DIR`, created on first start, never committed.

## Data
- **Player:** a random id the browser creates on first visit and keeps in local storage. No account.
- **Run:** one per life. Recorded as two events in the scaffold's `events` table: `run_started` (run id, player id, seed, time) and `run_ended` (run id, depth reached, length, cause). A run with no `run_ended` was abandoned (tab closed).
- **Time:** an event's time is the server's clock when the event arrives. The browser sends no clock, so the 60-second rule compares two times from the same clock.
- **Seed:** each run has one. The page's first comes from `crypto.getRandomValues`; each restart derives the next from the last, so the simulation holds no randomness.
- **Restart within 60s:** derived by `bun run stats`, never stored: a finished run counts when the same player's next `run_started` is within 60 seconds of its `run_ended`. A start that reaches the server up to 60 seconds before the death also counts, as long as that run started after the dead one: with R held, the death and the next start are sent in the same frame and can arrive in either order.
- **Median run length:** over finished runs, in whole seconds.

## Boundaries
- No API keys and no outside services. The app starts and `bun run check` passes with no `.env`.
- No auth: the server is meant for the owner's machine and the playtest group on their network. It accepts only well-formed run events and caps their size.
- Nothing the player does depends on a server response; the game is fully playable with the API down.

## Decisions deferred
- How friends reach the game during the playtest (local network or a tunnel). Settle before the playtest week.
- Light drain, oil value and floor size numbers: start with "no oil lasts 60 to 90 seconds" and tune from the first playtest. One rule holds whatever the numbers: oil clearly grows the light on floor 1 (at least a tenth of a full light) and is worth a fixed share less on each floor deeper, so all the oil a run could ever take adds up to a bounded amount of light and every run ends, however it is played (a test plays a player who takes every oil and expects the dark within 8 minutes). Phase 2 retunes these numbers for its larger floors.
- Sprite art versus simple shapes: shapes until the bet says the game is worth more.
