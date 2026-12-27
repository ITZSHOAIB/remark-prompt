// Serves demo-dist/ for the browser tests, the way Cloudflare Pages does: an
// unknown page gets the closest 404.html above it, and the addresses in
// _routes.json go through _worker.js.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import routes from "../demo-dist/_routes.json" with { type: "json" };
import worker from "../demo-dist/_worker.js";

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

const matches = (pathname) => (route) =>
  route.endsWith("*")
    ? pathname.startsWith(route.slice(0, -1))
    : pathname === route;

const fetchFile = async (request) => {
  const { pathname } = new URL(request.url ?? request);
  const file = path.join(
    root,
    decodeURIComponent(pathname),
    pathname.endsWith("/") ? "index.html" : "",
  );
  try {
    if (!file.startsWith(root + path.sep)) throw new Error("outside root");
    const body = await readFile(file);
    const type = types[path.extname(file)] ?? "application/octet-stream";
    return new Response(body, { headers: { "content-type": type } });
  } catch {
    return new Response(await notFound(file), {
      status: 404,
      headers: { "content-type": types[".html"] },
    });
  }
};

createServer(async ({ url, method, headers }, response) => {
  const request = new Request(new URL(url ?? "/", "http://localhost"), {
    method,
    headers: { accept: headers.accept ?? "*/*" },
  });
  const isRoute = matches(new URL(request.url).pathname);
  const answer =
    routes.include.some(isRoute) && !routes.exclude.some(isRoute)
      ? await worker.fetch(request, { ASSETS: { fetch: fetchFile } })
      : await fetchFile(request);
  response
    .writeHead(answer.status, Object.fromEntries(answer.headers))
    .end(Buffer.from(await answer.arrayBuffer()));
}).listen(Number(process.env.PORT), "127.0.0.1");
