// Local Supabase Storage substitute. Files live in memory alongside the preview database.
import { Buffer } from "node:buffer";

const gallery = new Map();
const maxSize = 10 * 1024 * 1024;
const types = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

export async function serveGalleryFile(req, res) {
  const path = req.url.split("?")[0].slice("/storage/v1/object/".length);
  if (req.method === "GET") {
    const image = path.startsWith("public/gallery/") && gallery.get(path.slice("public/gallery/".length));
    if (!image) {
      res.statusCode = 404;
      return res.end();
    }
    res.setHeader("Content-Type", image.type);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    return res.end(image.bytes);
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxSize + 65536) throw Error("Datoteka je prevelika.");
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks);
  if (req.method === "DELETE" && path === "gallery") {
    const { prefixes } = JSON.parse(body.toString());
    for (const name of prefixes) gallery.delete(name);
    return res.end("[]");
  }
  if (req.method !== "POST" || !/^gallery\/images\/[\w-]+\.(jpe?g|png|webp|gif)$/i.test(path))
    throw Error("Neispravna putanja slike.");

  const form = await new Response(body, { headers: { "Content-Type": req.headers["content-type"] } }).formData();
  const file = form.get("");
  if (!file || !types.has(file.type) || !file.size || file.size > maxSize) throw Error("Neispravna slika.");
  const name = path.slice("gallery/".length);
  if (gallery.has(name)) throw Error("Slika već postoji.");
  gallery.set(name, { type: file.type, bytes: Buffer.from(await file.arrayBuffer()) });
  return res.end(JSON.stringify({ Key: path }));
}
