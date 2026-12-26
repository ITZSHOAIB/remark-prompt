import { readFileSync } from "node:fs";
import { Playground } from "./clients";

/** The text of each theme, by the path that people import. */
const themeCss = Object.fromEntries(
  ["card", "line", "minimal", "terminal"].map((name) => [
    `remark-prompt/themes/${name}.css`,
    readFileSync(`node_modules/remark-prompt/dist/themes/${name}.css`, "utf8"),
  ]),
);

/** The browser can't read the stylesheets, so they come from the build. */
export const PlaygroundPage = () => <Playground themeCss={themeCss} />;
