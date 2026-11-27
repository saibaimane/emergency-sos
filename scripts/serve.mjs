import { createServer } from "node:http";
import { createReadStream } from "node:fs";

const assets = new Map([
  ["index.html", "text/html; charset=utf-8"],
  ["styles.css", "text/css; charset=utf-8"],
  ["app.js", "text/javascript; charset=utf-8"],
  ["sw.js", "text/javascript; charset=utf-8"],
  ["manifest.webmanifest", "application/manifest+json"],
  ["icon-192.png", "image/png"],
  ["icon-512.png", "image/png"]
]);
const port = Number(process.env.PORT || 4173);

createServer((request, response) => {
  const [path] = request.url.split("?");
  const name = path === "/" ? "index.html" : path.slice(1);
  const type = assets.get(name);
  if (!type) {
    response.writeHead(404).end("Not found");
    return;
  }
  if (request.method === "HEAD") {
    response.writeHead(200, { "Content-Type": type }).end();
    return;
  }
  if (request.method !== "GET") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  const file = createReadStream(new URL(`../public/${name}`, import.meta.url));
  file.on("error", () => response.writeHead(500).end("Unable to read app asset"));
  file.on("open", () => {
    response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" });
    file.pipe(response);
  });
}).listen(port, "127.0.0.1", () => console.log(`Emergency SOS practice is running at http://localhost:${port}`));
