// Next writes the files that load a page ahead of a click in folders, as in
// `__next.$oc$slug/__PAGE__.txt`, but asks for `__next.$oc$slug.__PAGE__.txt`.
// Without a Next server, only a file with that name can answer.
import { copyFile, readdir } from "node:fs/promises";

const files = await readdir("out", { recursive: true });
for (const file of files.map((path) => path.replaceAll("\\", "/"))) {
  const at = file.search(/__next\.[^/]+\//);
  if (at < 0 || !file.endsWith(".txt")) continue;
  const name = file.slice(0, at) + file.slice(at).replaceAll("/", ".");
  await copyFile(`out/${file}`, `out/${name}`);
}
