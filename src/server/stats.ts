import type { RecordedRunEvent } from "./db";
import { RUN_ENDED, RUN_STARTED, type RunStarted } from "./events";

// A finished run counts as restarted when another run of its player starts within this many seconds of its end.
const RESTART_WINDOW_SECONDS = 60;

// The four lines of PRD.md's bet, worked out from the recorded run events. It reads no database
// and no clock, so a test can hand it runs counted by hand.
// - A run is counted once it has started; one with no end (the tab was closed) is not finished.
// - An end whose start was never recorded has no player, so it is not counted.
// - A finished run is restarted when one of its player's later runs started within the window of
//   its end, on either side. A start before the end counts because a restart with R held is sent
//   in the same frame as the death, and the two requests can reach the server in either order.
export function betLines(events: readonly RecordedRunEvent[]): string[] {
  const inTime = [...events].sort((a, b) => a.at.getTime() - b.at.getTime());

  const starts: (RunStarted & { at: Date })[] = []; // each run's first start, oldest first
  const startIndex = new Map<string, number>(); // run id -> its start in `starts`
  for (const event of inTime) {
    if (event.type === RUN_STARTED && !startIndex.has(event.runId)) {
      startIndex.set(event.runId, starts.push(event) - 1);
    }
  }

  const finished: { start: number; endedAt: number; seconds: number }[] = [];
  const ended = new Set<string>();
  for (const event of inTime) {
    const start = startIndex.get(event.runId);
    if (event.type !== RUN_ENDED || start === undefined || ended.has(event.runId)) continue;
    ended.add(event.runId);
    finished.push({ start, endedAt: event.at.getTime(), seconds: event.seconds });
  }

  const restarted = finished.filter(({ start, endedAt }) => {
    const player = starts[start]!.playerId;
    return starts.some(
      (run, i) =>
        i > start && run.playerId === player && Math.abs(run.at.getTime() - endedAt) <= RESTART_WINDOW_SECONDS * 1000,
    );
  }).length;
  const percent = finished.length === 0 ? 0 : Math.round((100 * restarted) / finished.length);

  return [
    `runs: ${starts.length}`,
    `finished_runs: ${finished.length}`,
    `restart_within_${RESTART_WINDOW_SECONDS}s: ${restarted}/${finished.length} (${percent}%)`,
    `median_run_seconds: ${Math.round(median(finished.map((run) => run.seconds)))}`,
  ];
}

// The middle value, the mean of the two middle values for an even count, and 0 for none.
function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}
