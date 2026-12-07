import { useEffect, useRef } from "react";
import { startGame } from "./game/loop";

// The shell only mounts the canvas and starts the game; the game itself lives in ./game.
export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => startGame(canvas.current!), []);
  return <canvas ref={canvas} />;
}
