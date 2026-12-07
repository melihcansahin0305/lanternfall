import { DARKNESS, RUN_ENDED, RUN_STARTED, type RunEvent } from "../../server/events";
import { type GameState, isOver } from "./sim";

// Tells the server when each run starts and ends, so `bun run stats` can judge the bet. Recording
// is best effort: the loop never waits on it, and a failed send is logged with the run id and dropped.

const PLAYER_KEY = "lanternfall.player";

// 16 random bytes as hex. Not `crypto.randomUUID`: browsers offer it only on https and localhost,
// and friends reach the playtest over plain http.
function randomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

// The player is a random id made on the first visit and kept in local storage; there is no
// account. Where storage is blocked (even reading `localStorage` can throw), this page gets an id
// of its own and play goes on.
export function playerId(getStorage: () => Pick<Storage, "getItem" | "setItem"> = () => localStorage): string {
  try {
    const storage = getStorage();
    const known = storage.getItem(PLAYER_KEY);
    if (known) return known;
    const id = randomId();
    storage.setItem(PLAYER_KEY, id);
    return id;
  } catch (error) {
    console.warn("Lanternfall cannot keep a player id in local storage; this page uses its own.", error);
    return randomId();
  }
}

// Sends one run event and returns at once. `keepalive` lets a `run_ended` arrive even when the tab
// is closed right after the death.
export function postRunEvent(
  event: RunEvent,
  send: (url: string, init: RequestInit) => Promise<Response> = fetch,
): void {
  const failed = (why: unknown) => console.error(`Lanternfall did not record ${event.type} of run ${event.runId}:`, why);
  send("/api/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(event),
    keepalive: true,
  }).then((response) => {
    if (!response.ok) failed(`the server answered ${response.status}`);
  }, failed);
}

// Watches the run's states and posts `run_started` when a run is first seen and `run_ended` when
// `isOver` turns true. Seeing the same state again posts nothing.
export function watchRuns(playerId: string, post: (event: RunEvent) => void): (state: GameState) => void {
  let runId: string | undefined;
  return (state) => {
    if (runId === undefined && !isOver(state)) {
      runId = randomId();
      post({ type: RUN_STARTED, runId, playerId, seed: state.seed });
    } else if (runId !== undefined && isOver(state)) {
      post({ type: RUN_ENDED, runId, depth: state.depth, seconds: state.time, cause: DARKNESS });
      runId = undefined;
    }
  };
}
