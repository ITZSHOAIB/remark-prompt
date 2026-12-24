import { Chameleon } from "./chameleon.js";
import { skins } from "./looks.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = document.querySelector("canvas");
const chameleon = new Chameleon(canvas, skins.hidden, calm);
addEventListener(
  "pointermove",
  ({ clientX, clientY }) => chameleon.see(clientX, clientY),
  { passive: true },
);
// Caught.
canvas.parentElement.addEventListener("click", () =>
  chameleon.change(skins.leaf),
);
