// Local development server: serves public/ and routes /api/* to the same handler Vercel uses.
// Run with `npm run dev` (reads .env.local). Not used in production.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { handle } from "./server/app.js";

const root = join(import.meta.dirname, "public");
const port = Number(process.env.PORT || 3000);
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json", ".woff2": "font/woff2", ".txt": "text/plain" };
const vercel = JSON.parse(await readFile(join(import.meta.dirname, "vercel.json"), "utf8"));
const securityHeaders = vercel.headers.find((h) => h.source === "/(.*)").headers;

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith("/api/")) return handle(req, res);
  for (const { key, value } of securityHeaders) res.setHeader(key, value.replace("https://*.supabase.co", `https://*.supabase.co ${process.env.SUPABASE_URL}`));
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  if (path.endsWith("/")) path += "index.html";
  let file = join(root, path);
  try {
    if (!(await stat(file)).isFile()) throw new Error();
  } catch {
    try { await stat(file + ".html"); file += ".html"; } catch { file = join(root, "404.html"); res.statusCode = 404; }
  }
  try {
    const body = await readFile(file);
    res.setHeader("Content-Type", types[extname(file)] || "application/octet-stream");
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end("Not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`Gig Hub dev server on http://127.0.0.1:${port}`));
