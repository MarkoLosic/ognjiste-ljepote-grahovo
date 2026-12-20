// Generates responsive WebP variants, a small logo, favicons and the social
// sharing image. Run with `npm run images` after adding or replacing a photo
// in src/assets or public/uploads; the generated files are committed.
//
// Originals are never modified: SmartImage always keeps the original JPG as
// the <img> fallback, and the WebP files are only offered through <source>.
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const rootDir = process.cwd();
const assetsDir = path.join(rootDir, "src/assets");
const responsiveDir = path.join(assetsDir, "responsive");
const uploadsDir = path.join(rootDir, "public/uploads");
const publicDir = path.join(rootDir, "public");

// Widths offered in srcset below the full 1920px WebP.
const WIDTHS = [480, 960, 1440];
const WEBP_QUALITY = 74;
const FULL_WIDTH = 1920;

let savedBytes = 0;

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

async function isFresh(output, input) {
  if (!(await exists(output))) return false;
  const [outStat, inStat] = await Promise.all([stat(output), stat(input)]);
  return outStat.mtimeMs >= inStat.mtimeMs;
}

async function writeWebp(input, output, width) {
  if (await isFresh(output, input)) return;
  const info = await sharp(input)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY, effort: 6 })
    .toFile(output);
  console.log(`  ${path.relative(rootDir, output)} (${Math.round(info.size / 1024)} KB)`);
}

/** Re-encodes the full-size WebP, keeping the old file if it was smaller. */
async function rewriteFullWebp(input, output) {
  const buffer = await sharp(input)
    .rotate()
    .resize({ width: FULL_WIDTH, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY, effort: 6 })
    .toBuffer();
  const previous = (await exists(output)) ? (await stat(output)).size : Infinity;
  if (buffer.length >= previous) return;
  await sharp(buffer).toFile(output);
  if (Number.isFinite(previous)) savedBytes += previous - buffer.length;
  console.log(`  ${path.relative(rootDir, output)} ${Number.isFinite(previous) ? `${Math.round(previous / 1024)} → ` : ""}${Math.round(buffer.length / 1024)} KB`);
}

/**
 * Writes the variants and returns { [base]: { width, widths } }, where width is
 * the full-size WebP's real width and widths are the smaller variants made.
 */
async function processPhotos(sourceDir, outputDir) {
  await mkdir(outputDir, { recursive: true });
  const manifest = {};
  const files = (await readdir(sourceDir)).filter((file) => /\.jpe?g$/i.test(file)).sort();
  for (const file of files) {
    const input = path.join(sourceDir, file);
    const base = file.replace(/\.jpe?g$/i, "");
    const { width: sourceWidth } = await sharp(input).rotate().metadata();
    const fullWidth = Math.min(sourceWidth, FULL_WIDTH);
    await rewriteFullWebp(input, path.join(sourceDir, `${base}.webp`));
    const widths = [];
    for (const width of WIDTHS) {
      const output = path.join(outputDir, `${base}-${width}.webp`);
      // A variant only helps when it is clearly smaller than the full image.
      if (width >= fullWidth * 0.9) {
        await rm(output, { force: true });
        continue;
      }
      await writeWebp(input, output, width);
      widths.push(width);
    }
    manifest[base] = { width: fullWidth, widths };
  }
  return manifest;
}

async function processLogo() {
  const input = path.join(assetsDir, "logo.png");
  // Navbar shows the logo at up to 64px tall, the footer at 80px: 2x of 80.
  await sharp(input).resize({ height: 160 }).png({ compressionLevel: 9, palette: true }).toFile(path.join(assetsDir, "logo-small.png"));
  await sharp(input)
    .resize(48, 48, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(publicDir, "favicon.png"));
  await sharp(input)
    .resize(180, 180, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .flatten({ background: "#ffffff" })
    .png({ compressionLevel: 9 })
    .toFile(path.join(publicDir, "apple-touch-icon.png"));
  console.log("  logo-small.png, favicon.png, apple-touch-icon.png");
}

async function processSocialImage() {
  // 1200x630 is the size Facebook, WhatsApp, X and LinkedIn expect.
  const info = await sharp(path.join(uploadsDir, "town-center.jpg"))
    .rotate()
    .resize(1200, 630, { fit: "cover", position: "attention" })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(path.join(publicDir, "og-image.jpg"));
  console.log(`  public/og-image.jpg (${Math.round(info.size / 1024)} KB)`);
}

console.log("Bundled photos:");
const bundledManifest = await processPhotos(assetsDir, responsiveDir);
await writeFile(path.join(responsiveDir, "manifest.json"), `${JSON.stringify(bundledManifest, null, 2)}\n`);
console.log("Public uploads:");
const uploadsManifest = await processPhotos(uploadsDir, uploadsDir);
await writeFile(path.join(responsiveDir, "uploads-manifest.json"), `${JSON.stringify(uploadsManifest, null, 2)}\n`);
console.log("Logo and icons:");
await processLogo();
console.log("Social sharing image:");
await processSocialImage();
console.log(`Done. Full-size WebP files are ${Math.round(savedBytes / 1024)} KB smaller in total.`);
