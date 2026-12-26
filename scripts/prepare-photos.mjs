// Makes small copies of uploaded photos for cards and lists, before each build.
// Only reads public data. Photos added later, or that fail here, use their original.
import { createHash } from "node:crypto";
import { access, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { loadEnv } from "vite";

const WIDTHS = [480, 720, 960, 1440];
const output = path.join(process.cwd(), "public/photos-small");
const manifestFolder = path.join(process.cwd(), "src/assets/generated");
const env = loadEnv("production", process.cwd(), "VITE_");
const url = env.VITE_SUPABASE_URL?.replace(/\/+$/, "");
const headers = { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "" };
const manifest = {};
const files = new Set();
await mkdir(output, { recursive: true });
await mkdir(manifestFolder, { recursive: true });

async function addresses(table) {
  const response = await fetch(`${url}/rest/v1/${table}?select=image_url`, { headers, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`${table}: ${response.status}`);
  return (await response.json()).map((row) => row.image_url);
}

async function shrink(address) {
  const id = createHash("sha256").update(address).digest("hex").slice(0, 20);
  const response = await fetch(address, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const original = Buffer.from(await response.arrayBuffer());
  const { width, height, format, orientation = 1 } = await sharp(original).metadata();
  if (format === "gif") return;
  const visibleWidth = orientation >= 5 ? height : width;
  const widths = WIDTHS.filter((size) => size < visibleWidth);
  if (!widths.length) return;
  for (const size of widths) {
    const file = path.join(output, `${id}-${size}.webp`);
    const exists = await access(file).then(() => true, () => false);
    if (!exists) await sharp(original).rotate().resize({ width: size }).webp({ quality: 74 }).toFile(file);
    files.add(path.basename(file));
  }
  manifest[address] = { id, widths };
}

if (url) {
  try {
    const all = await Promise.all(["gallery_images", "activities"].map(addresses));
    const queue = [...new Set(all.flat())].filter((address) => address?.startsWith(url + "/storage/v1/object/public/"));
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let address = queue.shift(); address; address = queue.shift()) {
        await shrink(address).catch((error) => console.warn("Photo keeps its original:", address, error.message));
      }
    }));
    // A photo deleted from the gallery must not stay on the site as a small copy.
    for (const file of await readdir(output)) if (!files.has(file)) await rm(path.join(output, file));
  } catch (error) {
    console.warn("Uploaded photos were unavailable, originals will be used:", error.message);
  }
}
await writeFile(path.join(manifestFolder, "uploads.json"), JSON.stringify(manifest));
console.log("Prepared small copies of", Object.keys(manifest).length, "uploaded photos");
