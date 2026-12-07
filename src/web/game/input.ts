import type { Input } from "./sim";

// Movement goes by where a key is (`KeyboardEvent.code`), so WASD keeps its shape on any layout.
const MOVEMENT_BY_POSITION = new Map<string, keyof Input>([
  ["ArrowUp", "up"],
  ["KeyW", "up"],
  ["ArrowDown", "down"],
  ["KeyS", "down"],
  ["ArrowLeft", "left"],
  ["KeyA", "left"],
  ["ArrowRight", "right"],
  ["KeyD", "right"],
]);
// Restart goes by what a key says (`KeyboardEvent.key`), so the key labelled R does what the
// death screen says on any layout (Turkish F puts it where QWERTY has U).
const RESTART_LABEL = "r";

// Records one key going down or up. One key can both move and restart (Colemak's R sits where
// QWERTY has S); that is fine, since a run reads only movement and the death screen only R.
export function setKey(input: Input, key: Pick<KeyboardEvent, "code" | "key">, down: boolean): void {
  const move = MOVEMENT_BY_POSITION.get(key.code);
  if (move) input[move] = down;
  if (key.key.toLowerCase() === RESTART_LABEL) input.restart = down;
}

// Keeps `input` up to date with the keys held down. The listeners are on the window, so the
// game hears the keyboard without the player clicking the page first.
export function listenToKeyboard(): { input: Input; stop: () => void } {
  const input = noKeys();
  const onKey = (event: KeyboardEvent) => setKey(input, event, event.type === "keydown");
  // A key held while the window loses focus never sends its keyup; let go of everything.
  const releaseAll = () => Object.assign(input, noKeys());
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

function noKeys(): Input {
  return { up: false, down: false, left: false, right: false, restart: false };
}
