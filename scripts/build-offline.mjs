import { readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const scripts = (await readdir("dist/assets")).filter(
  (name) =>
    !name.startsWith("AdminDashboard-") &&
    (/\.(js|css)$/.test(name) || name.startsWith("logo-small-") || /-480-[\w-]+\.webp$/.test(name)),
);
const files = [
  "/",
  "/favicon.png",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  ...scripts.map((file) => "/assets/" + file),
];
const worker = await readFile("scripts/service-worker.js", "utf8");
const hash = createHash("sha256")
  .update(JSON.stringify(files))
  .update(worker)
  .update(await readFile("dist/index.html"))
  .digest("hex")
  .slice(0, 16);
await writeFile(
  "dist/sw.js",
  "const CACHE='ognjiste-public-" + hash + "';\nconst FILES=" + JSON.stringify(files) + ";\n" + worker,
);
