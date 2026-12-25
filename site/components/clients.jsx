"use client";

import "rehype-code-group/client";
import "remark-prompt/client";
import { useCopyButton } from "fumadocs-ui/utils/use-copy-button";
import { useEffect, useRef } from "react";
import { Chameleon as Drawing } from "../../demo/src/chameleon.js";
import { skins } from "../../demo/src/looks.js";

// Loads the scripts of both packages. They follow page changes by themselves.
export function Clients() {
  return null;
}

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
export function Chameleon() {
  const canvas = useRef(null);
  useEffect(() => {
    const dark = matchMedia("(prefers-color-scheme: dark)");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const skin = () => skins[dark.matches ? "night" : "leaf"];
    const drawing = new Drawing(canvas.current, skin(), calm);
    const look = ({ clientX, clientY }) => drawing.see(clientX, clientY);
    const change = () => drawing.change(skin());
    addEventListener("pointermove", look, { passive: true });
    dark.addEventListener("change", change);
    return () => {
      removeEventListener("pointermove", look);
      dark.removeEventListener("change", change);
    };
  }, []);
  // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a drawing, which can't be focused.
  return <canvas ref={canvas} className="chameleon" aria-hidden="true" />;
}
