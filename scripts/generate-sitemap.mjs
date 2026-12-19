import { writeFile, readFile } from "node:fs/promises";

const siteUrl = (process.env.VITE_SITE_URL || "https://www.ognjistebosanskograhovo.com").trim().replace(/\/$/, "");
const sitemapPath = new URL("../public/sitemap.xml", import.meta.url);
const robotsPath = new URL("../public/robots.txt", import.meta.url);

const routes = [
  ["", "weekly", "1.0"],
  ["/grad-i-sela", "monthly", "0.8"],
  ["/ostala-sela", "monthly", "0.7"],
  ["/planine", "monthly", "0.8"],
  ["/galerija", "weekly", "0.7"],
  ["/aktivnosti", "weekly", "0.8"],
  ["/o-nama", "monthly", "0.6"],
];

const entries = routes.map(([path, frequency, priority]) =>
  `  <url><loc>${siteUrl}${path}</loc><changefreq>${frequency}</changefreq><priority>${priority}</priority></url>`,
).join("\n");
await writeFile(sitemapPath, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`);

const robots = await readFile(robotsPath, "utf8");
const withoutSitemap = robots.replace(/^Sitemap:.*\n?/m, "").trimEnd();
await writeFile(robotsPath, `${withoutSitemap}\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
