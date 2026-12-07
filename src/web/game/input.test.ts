import { expect, test } from "bun:test";
import { controlFor } from "./input";

test("arrow keys and WASD steer, R restarts, and other keys do nothing", () => {
  expect(["ArrowUp", "KeyW"].map(controlFor)).toEqual(["up", "up"]);
  expect(["ArrowDown", "KeyS"].map(controlFor)).toEqual(["down", "down"]);
  expect(["ArrowLeft", "KeyA"].map(controlFor)).toEqual(["left", "left"]);
  expect(["ArrowRight", "KeyD"].map(controlFor)).toEqual(["right", "right"]);
  expect(controlFor("KeyR")).toBe("restart");
  expect(["KeyF", "Space", "KeyQ"].map(controlFor)).toEqual([undefined, undefined, undefined]);
});
