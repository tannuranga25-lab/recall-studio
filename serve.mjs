import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { extname } from "node:path";

import { access, handleApi } from "./server/api.mjs";

const root = new URL("./dist/", import.meta.url);
const files = new Map();
async function index(directory, prefix = "") {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (entry.isDirectory()) await index(new URL(path + "/", root), path + "/");
    else if (entry.isFile()) files.set("/" + path, new URL(path, root));
  }
}
await index(root);
files.set("/", files.get("/index.html"));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
};
const app = createServer(async (req, res) => {
  if (!access(req, res)) return;
  if (req.url.startsWith("/api/")) {
    await handleApi(req, res);
    return;
  }
  const path = req.url.split("?")[0];
  const file = files.get(path);
  if (!["GET", "HEAD"].includes(req.method) || !file) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, {
      "Content-Type":
        types[extname(file.pathname)] || "application/octet-stream",
      "Cache-Control": path.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    });
    res.end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.writeHead(500).end("Could not read the application file.");
  }
});
let port = Number(process.env.PORT || 5173);
app.on("error", (error) => {
  if (error.code === "EADDRINUSE" && !process.env.PORT && port < 5183)
    app.listen(++port, "127.0.0.1");
  else {
    console.error(error.message);
    process.exitCode = 1;
  }
});
app.on("listening", () =>
  console.log(
    "Recall Studio is ready at http://localhost:" + app.address().port,
  ),
);
app.listen(port, "127.0.0.1");
