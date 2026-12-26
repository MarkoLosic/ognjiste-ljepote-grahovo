// Replaces oversized gallery photos with smaller copies.
//
//   npm run gallery:shrink                 Save originals and prepare smaller copies. Changes nothing online.
//   npm run gallery:shrink -- --apply      Upload the prepared copies and use them in the gallery.
//   npm run gallery:shrink -- --restore    Use the originals again.
//
// Originals are never deleted from Supabase. The last two commands ask for an admin sign-in.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { loadEnv } from "vite";

// The same limits as src/lib/prepareImageUpload.ts.
const MAX_DIMENSION = 1920;
const SKIP_BELOW_BYTES = 400 * 1024;
const QUALITY = 82;

const root = process.cwd();
const folder = path.join(root, "gallery-backup");
const manifestPath = path.join(folder, "manifest.json");
const env = loadEnv("production", root, "VITE_");
const url = env.VITE_SUPABASE_URL?.replace(/\/+$/, "");
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) fail("Nedostaju VITE_SUPABASE_URL i VITE_SUPABASE_PUBLISHABLE_KEY u .env.");
const publicPrefix = url + "/storage/v1/object/public/gallery/";
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const bucket = supabase.storage.from("gallery");

function fail(message) {
  console.error("\n" + message);
  process.exit(1);
}
const kb = (bytes) => Math.round(bytes / 1024) + " KB";
const mb = (bytes) => (bytes / 1048576).toFixed(1) + " MB";
const hash = (data) => createHash("sha256").update(data).digest("hex");
const name = (photo) => photo.title || photo.id;

async function readManifest() {
  let text;
  try {
    text = await readFile(manifestPath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  const manifest = JSON.parse(text);
  if (manifest.project !== url) fail("Folder gallery-backup pripada drugom Supabase projektu. Prvo ga premjestite.");
  return manifest;
}
// Written to a temporary file first, so an interruption cannot damage the record needed for restoring.
async function saveManifest(manifest) {
  await writeFile(manifestPath + ".tmp", JSON.stringify(manifest, null, 2));
  await rename(manifestPath + ".tmp", manifestPath);
}

async function prepare() {
  const { data, error } = await supabase.from("gallery_images").select("id, title, image_url").order("created_at");
  if (error) fail("Galerija nije dostupna: " + error.message);
  await mkdir(path.join(folder, "originals"), { recursive: true });
  await mkdir(path.join(folder, "smaller"), { recursive: true });
  const manifest = (await readManifest()) ?? { project: url, photos: [] };
  const known = new Map(manifest.photos.map((photo) => [photo.id, photo]));
  let failed = 0;

  async function one(row) {
    const previous = known.get(row.id);
    if (previous?.newUrl === row.image_url) return console.log("već zamijenjena    " + name(row));
    if (!row.image_url.startsWith(publicPrefix)) return console.log("nije u galeriji     " + name(row));
    const response = await fetch(row.image_url, { signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const original = Buffer.from(await response.arrayBuffer());
    const { width, height, format } = await sharp(original).metadata();
    const originalFile = "originals/" + row.id + "." + format;
    await writeFile(path.join(folder, originalFile), original);
    if (hash(await readFile(path.join(folder, originalFile))) !== hash(original)) throw new Error("kopija nije ispravna");

    const fits = Math.max(width, height) <= MAX_DIMENSION && original.length <= SKIP_BELOW_BYTES;
    // rotate() applies the camera orientation. Location and other camera data are not copied.
    const smaller = format === "gif" || fits ? null : await sharp(original).rotate()
      .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
      .webp({ quality: QUALITY }).toBuffer({ resolveWithObject: true });
    const photo = { id: row.id, title: row.title, originalUrl: row.image_url, originalFile, originalBytes: original.length };
    known.set(row.id, photo);
    if (!smaller || smaller.data.length >= original.length) return console.log("ostaje ista         " + name(row) + "  " + kb(original.length));
    photo.smallerFile = "smaller/" + row.id + ".webp";
    photo.smallerBytes = smaller.data.length;
    photo.smallerHash = hash(smaller.data);
    await writeFile(path.join(folder, photo.smallerFile), smaller.data);
    console.log([kb(original.length).padStart(8), "→", kb(smaller.data.length).padStart(7), "",
      width + "×" + height, "→", smaller.info.width + "×" + smaller.info.height, "", name(row)].join(" "));
  }

  const queue = [...data];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let row = queue.shift(); row; row = queue.shift()) {
      try {
        await one(row);
      } catch (error) {
        failed += 1;
        console.error("GREŠKA              " + name(row) + " — " + error.message);
      }
    }
  }));
  manifest.photos = [...known.values()];
  await saveManifest(manifest);

  const ready = manifest.photos.filter((photo) => photo.smallerFile && !photo.newUrl);
  const sum = (field) => ready.reduce((total, photo) => total + photo[field], 0);
  console.log(`\nSpremno za zamjenu: ${ready.length}. Ukupno ${mb(sum("originalBytes"))} → ${mb(sum("smallerBytes"))}.`);
  console.log("Na sajtu ništa nije promijenjeno. Uporedite slike u gallery-backup/originals i gallery-backup/smaller.");
  if (failed) fail(`Neuspjelo: ${failed}. Pokrenite ponovo prije primjene.`);
}

async function signIn() {
  let hidden = false;
  const output = new Writable({ write(chunk, _encoding, done) { if (!hidden) process.stdout.write(chunk); done(); } });
  const prompt = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  const lines = prompt[Symbol.asyncIterator]();
  process.stdout.write("Projekat: " + url + "\nAdmin e-mail: ");
  const email = (await lines.next()).value?.trim();
  process.stdout.write("Lozinka (ne prikazuje se): ");
  hidden = true;
  const password = (await lines.next()).value;
  prompt.close();
  console.log();
  if (!email || !password) fail("Prijava je prekinuta.");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) fail("Prijava nije uspjela: " + error.message);
  const { data: admin } = await supabase.rpc("is_current_user_admin");
  if (admin !== true) fail("Ovaj korisnik nije administrator.");
}

// Changes the address only if nobody has changed or deleted the photo in the meantime.
async function switchAddress(id, from, to) {
  const { data, error } = await supabase.from("gallery_images")
    .update({ image_url: to }).eq("id", id).eq("image_url", from).select("id");
  if (error) throw error;
  return data.length === 1;
}

async function currentAddress(id) {
  const { data, error } = await supabase.from("gallery_images").select("image_url").eq("id", id).maybeSingle();
  if (error) throw error;
  return data?.image_url;
}

async function change(restore) {
  const manifest = await readManifest();
  if (!manifest) fail("Prvo pokrenite pregled: npm run gallery:shrink");
  const photos = manifest.photos.filter((photo) => restore ? photo.newUrl : photo.smallerFile);
  if (!photos.length) fail("Nema slika za ovu radnju.");
  await signIn();
  let done = 0;
  let failed = 0;
  for (const photo of photos) {
    try {
      const current = await currentAddress(photo.id);
      const target = restore ? photo.originalUrl : photo.newUrl;
      if (target && current === target) {
        console.log("već urađeno  " + name(photo));
      } else if (restore) {
        if (!(await switchAddress(photo.id, photo.newUrl, photo.originalUrl))) throw new Error("slika je u međuvremenu promijenjena ili obrisana");
        done += 1;
        console.log("vraćena      " + name(photo));
      } else {
        if (current !== photo.originalUrl) throw new Error("slika je u međuvremenu promijenjena ili obrisana");
        const file = await readFile(path.join(folder, photo.smallerFile));
        if (hash(file) !== photo.smallerHash) throw new Error("pripremljena kopija je izmijenjena, ponovite pregled");
        const target = "images/" + randomUUID() + ".webp";
        // Recorded before anything changes online, so a restore is always possible.
        photo.newUrl = bucket.getPublicUrl(target).data.publicUrl;
        await saveManifest(manifest);
        const { error } = await bucket.upload(target, file, { contentType: "image/webp", cacheControl: "2592000", upsert: false });
        if (error) throw error;
        const check = await fetch(photo.newUrl, { signal: AbortSignal.timeout(60_000) });
        if (!check.ok || hash(Buffer.from(await check.arrayBuffer())) !== photo.smallerHash) throw new Error("nova slika se ne učitava ispravno");
        if (!(await switchAddress(photo.id, photo.originalUrl, photo.newUrl))) throw new Error("baza nije prihvatila izmjenu");
        done += 1;
        console.log("zamijenjena  " + name(photo));
      }
    } catch (error) {
      failed += 1;
      console.error("GREŠKA       " + name(photo) + " — " + error.message);
    }
  }
  await supabase.auth.signOut({ scope: "local" });
  console.log(`\n${restore ? "Vraćeno" : "Zamijenjeno"}: ${done}. Neuspjelo: ${failed}. Originali su i dalje na Supabaseu.`);
  if (failed) process.exitCode = 1;
}

const args = process.argv.slice(2);
if (!args.length) await prepare();
else if (args.length === 1 && args[0] === "--apply") await change(false);
else if (args.length === 1 && args[0] === "--restore") await change(true);
else fail("Nepoznata opcija. Koristite --apply ili --restore, ili pokrenite bez opcija za pregled.");
