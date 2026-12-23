import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Use the exact set of public pages written by prerendering, with no second database query.
export async function generateDiscovery(directory, siteUrl, routes) {
  const origin = new URL(siteUrl);
  if (!["http:", "https:"].includes(origin.protocol) || origin.origin !== siteUrl) {
    throw new Error("VITE_SITE_URL must be an HTTP(S) origin");
  }
  const entries = routes.map(route => "  <url><loc>" + siteUrl + route + "</loc></url>");
  await writeFile(path.join(directory, "sitemap.xml"), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries, "</urlset>", "",
  ].join("\n"));

  for (const file of ["robots.txt", "llms.txt"]) {
    const destination = path.join(directory, file);
    const content = await readFile(destination, "utf8");
    await writeFile(destination, content.replaceAll("https://www.ognjistebosanskograhovo.com", siteUrl));
  }
}
