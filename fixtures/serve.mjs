// Serves the three built hosts under their base paths, for the browser tests.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

const outputs = {
  docusaurus: "docusaurus/build",
  starlight: "starlight/dist",
  fumadocs: "fumadocs/out",
};
const types = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
};

createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const [, host, ...rest] = decodeURIComponent(pathname).split("/");
  const root = path.join(import.meta.dirname, outputs[host] ?? "none");
  const file = path.join(root, ...rest);
  const target = pathname.endsWith("/") ? path.join(file, "index.html") : file;
  try {
    if (!target.startsWith(root + path.sep)) throw new Error("outside root");
    const body = await readFile(target);
    const type = types[path.extname(target)] ?? "application/octet-stream";
    response.writeHead(200, { "content-type": type }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(Number(process.env.PORT), "127.0.0.1");
