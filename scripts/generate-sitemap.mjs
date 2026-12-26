import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const escapeXml = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

// The complete texts of the site in one plain file, for assistants that read llms.txt.
function fullText(siteUrl, { faq, mountains, villages, otherVillages, activities }) {
  const section = (title, path, items) => items.length
    ? ["## " + title, "Izvor: " + siteUrl + path, ...items.map(([name, text]) => "### " + name + "\n\n" + text)] : [];
  return [
    "# Ognjište Bosansko Grahovo — svi tekstovi",
    ...section("Česta pitanja", "/", faq.map(item => [item.question, item.answer])),
    ...section("Planine", "/planine", mountains.map(item => [item.name, item.description])),
    ...section("Okolna sela", "/grad-i-sela", villages.map(item => [item.name, item.description])),
    ...section("Ostala sela", "/ostala-sela", otherVillages.map(item => [item.name, item.details])),
    ...section("Objave društva", "/aktivnosti", activities.map(item =>
      [item.title, [item.created_at.slice(0, 10), item.description].filter(Boolean).join("\n\n")])),
  ].join("\n\n") + "\n";
}

// Use the exact set of public pages written by prerendering, with no second database query.
export async function generateDiscovery(directory, siteUrl, routes, images, content) {
  const origin = new URL(siteUrl);
  if (!["http:", "https:"].includes(origin.protocol) || origin.origin !== siteUrl) {
    throw new Error("VITE_SITE_URL must be an HTTP(S) origin");
  }
  const entries = routes.map(route => "  <url><loc>" + siteUrl + route + "</loc>" +
    [...new Set(images.get(route))].map(src =>
      "<image:image><image:loc>" + escapeXml(new URL(src, siteUrl).href) + "</image:loc></image:image>").join("") + "</url>");
  await writeFile(path.join(directory, "sitemap.xml"), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...entries, "</urlset>", "",
  ].join("\n"));

  await writeFile(path.join(directory, "llms-full.txt"), fullText(siteUrl, content));

  for (const file of ["robots.txt", "llms.txt"]) {
    const destination = path.join(directory, file);
    const content = await readFile(destination, "utf8");
    await writeFile(destination, content.replaceAll("https://www.ognjistebosanskograhovo.com", siteUrl));
  }
}
