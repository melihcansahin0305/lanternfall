import type { Input } from "./sim";

// Keys by `KeyboardEvent.code`, the physical key, so WASD sits in the same place on any layout.
const BINDINGS = new Map<string, keyof Input>([
  ["ArrowUp", "up"],
  ["KeyW", "up"],
  ["ArrowDown", "down"],
  ["KeyS", "down"],
  ["ArrowLeft", "left"],
  ["KeyA", "left"],
  ["ArrowRight", "right"],
  ["KeyD", "right"],
  ["KeyR", "restart"],
]);

export function controlFor(code: string): keyof Input | undefined {
  return BINDINGS.get(code);
}

// Keeps `input` up to date with the keys held down. The listeners are on the window, so the
// game hears the keyboard without the player clicking the page first.
export function listenToKeyboard(): { input: Input; stop: () => void } {
  const input: Input = { up: false, down: false, left: false, right: false, restart: false };
  const onKey = (event: KeyboardEvent) => {
    const control = controlFor(event.code);
    if (control) input[control] = event.type === "keydown";
  };
  // A key held while the window loses focus never sends its keyup; let go of everything.
  const releaseAll = () => {
    for (const control of BINDINGS.values()) input[control] = false;
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  window.addEventListener("blur", releaseAll);
  return {
    input,
    stop: () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", releaseAll);
    },
  };
}
