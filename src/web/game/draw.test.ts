import { expect, test } from "bun:test";
import { deathScreenLines } from "./draw";
import { newRun } from "./sim";

test("the death screen shows the depth, the run time to the second and the key that starts again", () => {
  // 65 seconds of fixed steps, as the float sum of the steps comes out.
  const text = deathScreenLines({ ...newRun(), time: 64.99999999999, light: 0 }).join("\n");
  expect(text).toContain("Depth 1");
  expect(text).toContain("1:05");
  expect(text).toContain("R to go again");
});
