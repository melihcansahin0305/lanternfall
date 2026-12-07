import { expect, test } from "bun:test";
import { screenText } from "./draw";
import { newRun } from "./sim";

const SEED = 1;

test("a run shows the keys that move the player", () => {
  const text = screenText(newRun(SEED)).join("\n");
  expect(text).toContain("Arrows");
  expect(text).toContain("WASD");
});

test("the death screen shows the depth, the run time to the second and the key that starts again", () => {
  // 65 seconds of fixed steps, as the float sum of the steps comes out.
  const text = screenText({ ...newRun(SEED), time: 64.99999999999, light: 0 }).join("\n");
  expect(text).toContain("Depth 1");
  expect(text).toContain("1:05");
  expect(text).toContain("R to go again");
});
