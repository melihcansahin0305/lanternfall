// The run events the game sends and the server stores, named once. The game, the server and
// `bun run stats` all import these names rather than typing the strings. This file imports
// nothing, so the game can load it in the browser: db.ts cannot go there, as it needs bun:sqlite.

export const EVENT_TYPES = ["run_started", "run_ended"] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export const [RUN_STARTED, RUN_ENDED] = EVENT_TYPES;

// Why a run ended. Phase 3 adds "enemy".
export const DEATH_CAUSES = ["darkness"] as const;
export type DeathCause = (typeof DEATH_CAUSES)[number];
export const [DARKNESS] = DEATH_CAUSES;

export type RunStarted = { type: typeof RUN_STARTED; runId: string; playerId: string; seed: number };
// `seconds` is the run's length; `depth` the floor it ended on.
export type RunEnded = { type: typeof RUN_ENDED; runId: string; depth: number; seconds: number; cause: DeathCause };
export type RunEvent = RunStarted | RunEnded;

const ID = /^[A-Za-z0-9_-]{1,64}$/;

// The run event `body` holds, as a new object with only its type's fields, or undefined when
// `body` is not a well-formed one. The server reads requests with it, and db.ts its own rows.
export function parseRunEvent(body: unknown): RunEvent | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const { type, runId, playerId, seed, depth, seconds, cause } = body as Record<string, unknown>;
  if (!isId(runId)) return undefined;
  if (type === RUN_STARTED && isId(playerId) && isInteger(seed, 0, 0xffffffff)) {
    return { type, runId, playerId, seed };
  }
  if (type === RUN_ENDED && isInteger(depth, 1, 10_000) && isNumber(seconds, 0, 86_400) && isCause(cause)) {
    return { type, runId, depth, seconds, cause };
  }
  return undefined;
}

function isId(value: unknown): value is string {
  return typeof value === "string" && ID.test(value);
}

function isNumber(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && value >= min && value <= max;
}

function isInteger(value: unknown, min: number, max: number): value is number {
  return isNumber(value, min, max) && Number.isInteger(value);
}

function isCause(value: unknown): value is DeathCause {
  return (DEATH_CAUSES as readonly unknown[]).includes(value);
}
