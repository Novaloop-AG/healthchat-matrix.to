// Zero-dependency static file server for the built matrix.to site.
// Binds 0.0.0.0:5000 (matches the matrix-matrixto ansible role's expected container port),
// reads only from ./build, and never writes to disk (compatible with --read-only rootfs).
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "build");
const types = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript",
  ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".json": "application/json", ".ico": "image/x-icon",
  ".woff": "font/woff", ".woff2": "font/woff2", ".txt": "text/plain",
};

function send(res, status, body, headers = {}) { res.writeHead(status, headers); res.end(body); }

http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  let filePath = path.normalize(path.join(root, urlPath));
  if (!filePath.startsWith(root)) return send(res, 403, "Forbidden");      // path traversal guard
  fs.stat(filePath, (err, stat) => {
    if (!err && stat.isDirectory()) filePath = path.join(filePath, "index.html");
    fs.readFile(filePath, (e, data) => {
      if (e) {                                                             // SPA / hash-routing fallback
        return fs.readFile(path.join(root, "index.html"), (e2, idx) =>
          e2 ? send(res, 404, "Not found") : send(res, 200, idx, { "Content-Type": types[".html"] }));
      }
      send(res, 200, data, { "Content-Type": types[path.extname(filePath)] || "application/octet-stream" });
    });
  });
}).listen(5000, "0.0.0.0", () => console.log("Listening on 0.0.0.0:5000"));
