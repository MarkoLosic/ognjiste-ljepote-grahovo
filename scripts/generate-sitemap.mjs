import { writeFile, readFile } from "node:fs/promises";
import { loadEnv } from "vite";

const siteUrl = (process.env.VITE_SITE_URL || "https://www.ognjistebosanskograhovo.com").trim().replace(/\/$/, "");
const sitemapPath = new URL("../public/sitemap.xml", import.meta.url);
const robotsPath = new URL("../public/robots.txt", import.meta.url);
const env = { ...loadEnv("production", process.cwd(), "VITE_"), ...process.env };

const routes = [
  ["/", "weekly", "1.0"],
  ["/grad-i-sela", "monthly", "0.8"],
  ["/ostala-sela", "monthly", "0.7"],
  ["/planine", "monthly", "0.8"],
  ["/galerija", "weekly", "0.7"],
  ["/aktivnosti", "weekly", "0.8"],
  ["/o-nama", "monthly", "0.6"],
];

try {
  const supabaseUrl = env.VITE_SUPABASE_URL;
  const supabaseKey = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (supabaseUrl && supabaseKey) {
    const response = await fetch(`${supabaseUrl}/rest/v1/activities?select=id`, {
      headers: { apikey: supabaseKey },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
    const activities = await response.json();
    for (const activity of activities) {
      if (typeof activity.id === "string" && /^[a-z\d-]{1,80}$/i.test(activity.id)) {
        routes.push([`/aktivnosti/${activity.id}`, "monthly", "0.6"]);
      }
    }
  }
} catch (error) {
  console.warn("Activity URLs were not added to sitemap:", error.message);
}

const entries = routes.map(([path, frequency, priority]) =>
  `  <url><loc>${siteUrl}${path}</loc><changefreq>${frequency}</changefreq><priority>${priority}</priority></url>`,
).join("\n");
await writeFile(sitemapPath, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`);

const robots = await readFile(robotsPath, "utf8");
const withoutSitemap = robots.replace(/^Sitemap:.*\n?/m, "").trimEnd();
await writeFile(robotsPath, `${withoutSitemap}\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
