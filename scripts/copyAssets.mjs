// Writes dist/styles.css: src/styles.css, then a rule for each default icon, so
// that a page holds each image once however many prompts it has, then each theme
// again for the prompts that pick it themselves. Themes are also copied as they
// are, for whole sites.
import { cp, readdir, readFile, writeFile } from "node:fs/promises";

const icons = new URL("../src/icons/", import.meta.url);
const read = async (name) =>
  (await readFile(new URL(name, icons), "utf8"))
    .replaceAll("\r\n", "\n")
    .trim();

const rules = [];
for (const file of (await readdir(icons)).sort()) {
  if (!file.endsWith(".svg")) continue;
  const id = file.slice(0, -".svg".length);
  const button =
    id === "copy" || id === "menu"
      ? `.remark-prompt-${id}`
      : `:is(.remark-prompt-service[data-service="${id}"], [data-logo="${id}"])`;
  const image = (await read(file)).replace(/[%#<>"]/g, encodeURIComponent);
  rules.push(
    `${button} .remark-prompt-icon {\n  --_icon: url("data:image/svg+xml,${image}");\n}`,
  );
}

// First undo what the site's theme set, since a theme only sets what it needs.
const themeFolder = new URL("../src/themes/", import.meta.url);
const themes = await Promise.all(
  (await readdir(themeFolder)).sort().map(async (file) => {
    const css = await readFile(new URL(file, themeFolder), "utf8");
    const name = file.slice(0, -".css".length);
    return css
      .replaceAll("\r\n", "\n")
      .replace(
        ":where(:root)",
        `:where(.remark-prompt[data-prompt-theme="${name}"])`,
      )
      .trim();
  }),
);
const variables = new Set(
  themes.join("\n").match(/^ {2}--remark-prompt-[\w-]+(?=:)/gm),
);
themes.unshift(
  `/* Themes for one prompt. */\n:where(.remark-prompt[data-prompt-theme]) {\n${[...variables].map((name) => `${name}: initial;\n`).join("")}}`,
);

const styles = await readFile(
  new URL("../src/styles.css", import.meta.url),
  "utf8",
);
await writeFile(
  new URL("../dist/styles.css", import.meta.url),
  `${styles}\n/*!\n${await read("LICENSE")}\n*/\n${rules.join("\n")}\n${themes.join("\n")}\n`,
);
await cp(themeFolder, new URL("../dist/themes/", import.meta.url), {
  recursive: true,
});
