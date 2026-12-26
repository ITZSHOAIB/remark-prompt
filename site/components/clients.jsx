"use client";

import "rehype-code-group/client";
import "remark-prompt/client";
import { useCopyButton } from "fumadocs-ui/utils/use-copy-button";
import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import { Chameleon as Drawing } from "../../demo/src/chameleon.js";
import { skins } from "../../demo/src/looks.js";

// Loads the scripts of both packages. They follow page changes by themselves.
export function Clients() {
  return null;
}

/** Loaded only by the page that has it. */
export const Playground = dynamic(() => import("./playground"));

export function CopyPage({ markdown }) {
  const text = async () => {
    const response = await fetch(markdown);
    if (!response.ok) throw new Error(`No page at ${markdown}`);
    return response.text();
  };
  // Safari only allows this when the copy starts before the page is fetched.
  const [copied, copy] = useCopyButton(() =>
    navigator.clipboard.write([new ClipboardItem({ "text/plain": text() })]),
  );
  return (
    <button type="button" onClick={copy} aria-live="polite">
      {copied ? "Copied" : "Copy page"}
    </button>
  );
}

/** The one from the landing page. It watches the pointer. */
export function Chameleon({ skin: own }) {
  const canvas = useRef(null);
  const drawn = useRef(null);
  useEffect(() => {
    const dark = matchMedia("(prefers-color-scheme: dark)");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const skin = () => own ?? skins[dark.matches ? "night" : "leaf"];
    drawn.current ??= new Drawing(canvas.current, skin(), calm);
    const drawing = drawn.current;
    drawing.change(skin());
    const look = ({ clientX, clientY }) => drawing.see(clientX, clientY);
    const change = () => drawing.change(skin());
    addEventListener("pointermove", look, { passive: true });
    dark.addEventListener("change", change);
    return () => {
      removeEventListener("pointermove", look);
      dark.removeEventListener("change", change);
    };
  }, [own]);
  // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a drawing, which can't be focused.
  return <canvas ref={canvas} className="chameleon" aria-hidden="true" />;
}
