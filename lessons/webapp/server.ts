/**
 * Tiny Node HTTP server. Do not change this file unless tests require it.
 * Do not start it from the harness bash tool (it would hang the 60s timeout).
 * Verify with vitest on store.ts / api.ts instead.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleItems } from "./api";

const dir = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 8787);

const server = http.createServer((req, res) => {
  const url = req.url ?? "/";
  if (url.startsWith("/api/items")) {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c as Buffer));
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      const out = handleItems({
        method: req.method ?? "GET",
        url,
        body: body || undefined,
      });
      res.writeHead(out.status, { "content-type": "application/json" });
      res.end(JSON.stringify(out.json));
    });
    return;
  }
  const file = url === "/" ? "index.html" : url.replace(/^\//, "");
  const abs = path.join(dir, "public", file);
  fs.readFile(abs, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    const type = abs.endsWith(".html") ? "text/html" : "text/plain";
    res.writeHead(200, { "content-type": type });
    res.end(data);
  });
});

server.listen(port, () => {
  console.log(`webapp on http://127.0.0.1:${port}`);
});
