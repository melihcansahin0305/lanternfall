import { expect, test } from "bun:test";
import { setKey } from "./input";
import type { Input } from "./sim";

const nothingHeld = (): Input => ({ up: false, down: false, left: false, right: false, restart: false });

// The controls one key turns on when it is pressed by itself.
function controlsOf(code: string, key: string): (keyof Input)[] {
  const input = nothingHeld();
  setKey(input, { code, key }, true);
  return (Object.keys(input) as (keyof Input)[]).filter((control) => input[control]);
}

test("arrow keys and WASD steer, and R restarts", () => {
  expect([controlsOf("ArrowUp", "ArrowUp"), controlsOf("KeyW", "w")]).toEqual([["up"], ["up"]]);
  expect([controlsOf("ArrowDown", "ArrowDown"), controlsOf("KeyS", "s")]).toEqual([["down"], ["down"]]);
  expect([controlsOf("ArrowLeft", "ArrowLeft"), controlsOf("KeyA", "a")]).toEqual([["left"], ["left"]]);
  expect([controlsOf("ArrowRight", "ArrowRight"), controlsOf("KeyD", "d")]).toEqual([["right"], ["right"]]);
  expect(controlsOf("KeyR", "r")).toEqual(["restart"]);
});

test("the key labelled R restarts wherever the layout puts it, with Caps Lock on too", () => {
  // Turkish F: the R key sits where QWERTY has U.
  expect(controlsOf("KeyU", "r")).toEqual(["restart"]);
  expect(controlsOf("KeyU", "R")).toEqual(["restart"]);
});

test("letting go of a key lets go of what it pressed", () => {
  const input = nothingHeld();
  setKey(input, { code: "KeyW", key: "w" }, true);
  setKey(input, { code: "KeyU", key: "r" }, true);
  setKey(input, { code: "KeyW", key: "w" }, false);
  setKey(input, { code: "KeyU", key: "r" }, false);
  expect(input).toEqual(nothingHeld());
});
