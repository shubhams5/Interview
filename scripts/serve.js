const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 4173;
const ROOT_DIR = path.resolve(__dirname, "..");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function sendResponse(res, status, body, type) {
  res.writeHead(status, { "Content-Type": type || "text/plain; charset=utf-8" });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const rawPath = (req.url || "/").split("?")[0];
  const requestPath = rawPath === "/" ? "/index.html" : rawPath;
  const fullPath = path.join(ROOT_DIR, decodeURIComponent(requestPath));
  const normalizedPath = path.normalize(fullPath);

  if (!normalizedPath.startsWith(ROOT_DIR)) {
    sendResponse(res, 403, "Forbidden");
    return;
  }

  fs.readFile(normalizedPath, (err, data) => {
    if (err) {
      sendResponse(res, 404, "Not Found");
      return;
    }

    const extension = path.extname(normalizedPath).toLowerCase();
    const mimeType = MIME_TYPES[extension] || "application/octet-stream";
    sendResponse(res, 200, data, mimeType);
  });
});

server.listen(PORT, () => {
  console.log(`Interview Navigator running at http://localhost:${PORT}`);
});
