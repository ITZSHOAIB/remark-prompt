// Serves demo-dist/ for the browser tests, the way Cloudflare Pages does: an
// unknown page gets the closest 404.html above it.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

const root = path.join(import.meta.dirname, "../demo-dist");
const types = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};

const notFound = async (file) => {
  for (let folder = path.dirname(file); folder.startsWith(root); ) {
    const page = await readFile(path.join(folder, "404.html")).catch(() => {});
    if (page) return page;
    folder = path.dirname(folder);
  }
};

createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const file = path.join(
    root,
    decodeURIComponent(pathname),
    pathname.endsWith("/") ? "index.html" : "",
  );
  try {
    if (!file.startsWith(root + path.sep)) throw new Error("outside root");
    const body = await readFile(file);
    const type = types[path.extname(file)] ?? "application/octet-stream";
    response.writeHead(200, { "content-type": type }).end(body);
  } catch {
    response
      .writeHead(404, { "content-type": types[".html"] })
      .end(await notFound(file));
  }
}).listen(Number(process.env.PORT), "127.0.0.1");
