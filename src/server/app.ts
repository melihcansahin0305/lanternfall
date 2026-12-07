import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Database } from "bun:sqlite";
import { recordEvent } from "./db";
import { parseRunEvent } from "./events";

// A run event is about 150 bytes; a body far past that is not one.
const MAX_EVENT_BYTES = 1024;

// The API. Every route the UI calls lives under /api. /health answers once the app can serve.
export function createApp(db: Database): Hono {
  const app = new Hono();
  app.get("/health", (c) => c.text("ok"));
  // The game posts each run's start and end here: 204 stored, 400 not a run event, 413 too large.
  app.post("/api/events", bodyLimit({ maxSize: MAX_EVENT_BYTES }), async (c) => {
    const event = parseRunEvent(await c.req.json().catch(() => undefined));
    if (!event) return c.text("Not a run event", 400);
    recordEvent(db, event);
    return c.body(null, 204);
  });
  return app;
}
