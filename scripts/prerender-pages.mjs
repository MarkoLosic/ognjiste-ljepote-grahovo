import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateDiscovery } from "./generate-sitemap.mjs";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import react from "@vitejs/plugin-react-swc";
import { createServer, loadEnv } from "vite";
import { StaticRouter } from "react-router-dom/server.js";

const rootDir = process.cwd();
const outputDir = path.join(rootDir, "dist");
const env = { ...loadEnv("production", rootDir, "VITE_"), ...process.env };
const siteUrl = (env.VITE_SITE_URL || "https://www.ognjistebosanskograhovo.com")
  .trim()
  .replace(/\/+$/, "");

const pages = {
  "/": "Home",
  "/grad-i-sela": "GradISela",
  "/ostala-sela": "OstalaSela",
  "/planine": "Planine",
  "/galerija": "Galerija",
  "/aktivnosti": "Aktivnosti",
  "/o-nama": "ONama",
  "/privatnost": "Privatnost"
};

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function json(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

// Function replacements preserve literal dollar signs in user-authored titles and posts.
function head(template, metadata, snapshot) {
  const { title, description, path: route, image = siteUrl + "/og-image.jpg", type = "website", published, jsonLd } = metadata;
  const url = siteUrl + route;
  let html = template.replace(/<title>[^<]*<\/title>/i, () => "<title>" + escapeHtml(title) + "</title>");
  const tags = [];
  function meta(key, name, value) {
    const selector = key + '="' + name + '"';
    const tag = "<meta " + selector + ' content="' + escapeHtml(value) + '" />';
    const matcher = new RegExp("<meta\\s+" + selector + "[^>]*>", "i");
    if (matcher.test(html)) html = html.replace(matcher, () => tag);
    else tags.push(tag);
  }
  meta("name", "description", description);
  meta("name", "robots", "index, follow, max-image-preview:large");
  for (const [name, value] of Object.entries({ title, description, image })) {
    meta("property", "og:" + name, value);
    meta("name", "twitter:" + name, value);
  }
  meta("property", "og:type", type);
  meta("property", "og:url", url);
  if (published) meta("property", "article:published_time", published);
  html = html.replace(/<link\s+rel="canonical"[^>]*>/i, () => '<link rel="canonical" href="' + escapeHtml(url) + '" />');
  tags.push('<script id="ld-page" type="application/ld+json">' + json(jsonLd) + "</script>");
  if (snapshot) tags.push('<script id="prerender-data" type="application/json">' + json(snapshot) + "</script>");
  return html.replace("</head>", () => tags.join("\n    ") + "\n  </head>");
}

const vite = await createServer({
  configFile: false,
  mode: "production",
  appType: "custom",
  plugins: [react()],
  resolve: { alias: { "@": rootDir + "/src" } },
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
const baseHtml = await readFile(path.join(outputDir, "index.html"), "utf8");

// The SSR dev server renders imported assets as /src/assets/... URLs, which do
// not exist in production (Vercel would answer them with index.html). Map them
// to the hashed files of the client build so images load before hydration and
// the markup matches what the client renders.
const manifestPath = path.join(outputDir, ".vite", "manifest.json");
const buildManifest = JSON.parse(await readFile(manifestPath, "utf8"));
const assetUrls = new Map(
  Object.entries(buildManifest)
    .filter(([source]) => source.startsWith("src/assets/"))
    .map(([source, entry]) => [`/${source}`, `/${entry.file}`]),
);
// The styles are part of the page, so text and layout appear without another request.
async function inlineStyles(html) {
  let result = html;
  for (const [tag, href] of html.matchAll(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/g)) {
    const css = await readFile(path.join(outputDir, href), "utf8");
    if (/<\/style/i.test(css) || /url\(["']?(?!["']?(?:\/|data:|#))/.test(css)) throw new Error("Cannot inline " + href);
    result = result.replace(tag, () => "<style>" + css + "</style>");
  }
  return result;
}

// Each page is a separate file. Announce it in the HTML, so the browser downloads it
// together with the main script instead of after it.
function pageFiles(html, name) {
  const tags = [];
  const seen = new Set();
  function add(key) {
    if (seen.has(key)) return;
    seen.add(key);
    const entry = buildManifest[key];
    if (!entry) throw new Error("No build file for " + key);
    if (!html.includes('"/' + entry.file + '"')) tags.push('<link rel="modulepreload" crossorigin href="/' + entry.file + '">');
    for (const css of entry.css ?? []) {
      const tag = '<link rel="stylesheet" crossorigin href="/' + css + '">';
      if (!html.includes('"/' + css + '"') && !tags.includes(tag)) tags.push(tag);
    }
    entry.imports?.forEach(add);
  }
  // Rollup may merge a page with code it shares, and then lists it by name only.
  const source = "src/pages/" + name + ".tsx";
  add(buildManifest[source] ? source
    : Object.keys(buildManifest).find((key) => buildManifest[key].isDynamicEntry && buildManifest[key].name === name) ?? source);
  return html.replace("</head>", () => tags.join("\n    ") + "\n  </head>");
}
function withBuildAssetUrls(html) {
  const result = html.replace(/\/src\/assets\/[^\s"'),]+/g, (url) => assetUrls.get(url) ?? url);
  const missing = result.match(/\/src\/assets\/[^\s"'),]+/g);
  if (missing) throw new Error(`No build file for ${[...new Set(missing)].join(", ")}`);
  return result;
}

try {
  const [
    { AuthProvider },
    { TooltipProvider },
    { Toaster: ToastViewport },
    { Toaster: SonnerToaster },
    { PageViewTracker },
    { pageMetadata, activityMetadata },
    { FirstView },
  ] = await Promise.all([
    vite.ssrLoadModule("/src/contexts/AuthContext.tsx"),
    vite.ssrLoadModule("/src/components/ui/tooltip.tsx"),
    vite.ssrLoadModule("/src/components/ui/toaster.tsx"),
    vite.ssrLoadModule("/src/components/ui/sonner.tsx"),
    vite.ssrLoadModule("/src/components/analytics/PageViewTracker.tsx"),
    vite.ssrLoadModule("/src/lib/pageMetadata.ts"),
    vite.ssrLoadModule("/src/components/FirstView.tsx"),
  ]);

  // Check the migration once per build instead of making every gallery visitor
  // issue a failing request on installations that still use the old schema.
  let legacyGallery = false;
  let activitySnapshot = null;
  let allActivities = [];
  if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    try {
      const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/activities?select=id,title,description,image_url,created_at&order=created_at.desc,id.desc`, {
        headers: {
          apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
      allActivities = (await response.json()).filter(item =>
        typeof item?.id === "string" && /^[a-z\d-]{1,80}$/i.test(item.id) &&
        item.title && item.image_url && Number.isFinite(Date.parse(item.created_at)));
      activitySnapshot = { activities: allActivities.slice(0, 5), count: allActivities.length };
    } catch (error) {
      console.warn("Activities were unavailable during prerender:", error.message);
    }
  }

  if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    try {
      const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/gallery_images?select=category&limit=0`, {
        headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY },
        signal: AbortSignal.timeout(4000),
      });
      legacyGallery = response.status === 400 && (await response.json()).code === "42703";
      if (legacyGallery) console.log("Gallery uses automatic categories until the category migration is applied.");
    } catch {
      // If offline at build time the client can still detect support at runtime.
    }
  }

  // Without this, search engines that do not run scripts would only see the bundled photos.
  let gallerySnapshot = null;
  if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    try {
      const fields = "id,title,description,image_url,created_at,seo_title,seo_description,alt_text" +
        (legacyGallery ? "" : ",category") + (env.VITE_CLUB_CONTENT === "true" ? ",position,event_id" : "");
      const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/gallery_images?select=${fields}&order=created_at.desc`, {
        headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
      const { joinAccents } = await vite.ssrLoadModule("/src/lib/galleryImages.ts");
      gallerySnapshot = { gallery: (await response.json()).map(joinAccents) };
    } catch (error) {
      console.warn("Gallery photos were unavailable during prerender:", error.message);
    }
  }

  const routes = [];
  const pageImages = new Map();
  const template = legacyGallery
    ? baseHtml.replace("</head>", '<meta name="gallery-categories" content="automatic" /></head>')
    : baseHtml;

  async function render(name, props, metadata, snapshot) {
    const { default: Page } = await vite.ssrLoadModule("/src/pages/" + name + ".tsx");
    const route = metadata.path;
    const queryClient = new QueryClient();
    const content = React.createElement(StaticRouter, { location: route },
      React.createElement(PageViewTracker),
      React.createElement(FirstView, null, React.createElement(React.Suspense, null, React.createElement(Page, props))));
    const rendered = renderToString(
      React.createElement(QueryClientProvider, { client: queryClient },
        React.createElement(TooltipProvider, null,
          React.createElement(AuthProvider, null,
            React.createElement(ToastViewport), React.createElement(SonnerToaster), content))),
    );
    queryClient.clear();
    const html = head(pageFiles(template, name), metadata, snapshot).replace('<div id="root"></div>',
      () => '<div id="root" data-prerendered="' + route + '">' + rendered + "</div>");
    const destination = path.join(outputDir, route.slice(1), "index.html");
    await mkdir(path.dirname(destination), { recursive: true });
    // The page is readable without scripts, so photos and fonts may go first.
    const finished = (await inlineStyles(withBuildAssetUrls(html)))
      .replace(/<(?:link rel="modulepreload"|script type="module")(?= )/g, '$& fetchpriority="low"');
    await writeFile(destination, finished);
    routes.push(route);
    pageImages.set(route, [...finished.matchAll(/<img[^>]*? src="([^"]+)"/g)].map(match => match[1].replaceAll("&amp;", "&"))
      .filter(src => !src.includes("/logo-small-")));
  }

  for (const [route, name] of Object.entries(pages)) {
    if (route === "/galerija") {
      const images = gallerySnapshot?.gallery;
      await render(name, { initialImages: images }, pageMetadata(route, [], images), gallerySnapshot);
    } else {
      const snapshot = route === "/" || route === "/aktivnosti" ? activitySnapshot : null;
      await render(name, { initialData: snapshot ?? undefined }, pageMetadata(route, snapshot?.activities), snapshot);
    }
    console.log("Prerendered", route);
  }

  for (const activity of allActivities) {
    await render("Aktivnost", { prerenderedActivity: activity, activityId: activity.id }, activityMetadata(activity), activity);
  }
  console.log("Prerendered", allActivities.length, "activity pages");
  const [{ LOCAL_FAQ }, { mountains }, { detailedVillages }, { otherVillages }] = await Promise.all(
    ["lib/seo", "data/mountains", "data/featuredVillages", "data/villages"].map(file => vite.ssrLoadModule("/src/" + file + ".ts")));
  await generateDiscovery(outputDir, siteUrl, routes, pageImages, {
    faq: LOCAL_FAQ, mountains, villages: detailedVillages, otherVillages, activities: allActivities,
  });

  // Private pages and unknown paths must not inherit the homepage metadata or content.
  for (const [file, title] of [
    ["login/index.html", "Admin prijava"], ["admin/index.html", "Administracija"], ["404.html", "Stranica nije pronađena"],
  ]) {
    const shell = baseHtml.replace(/<title>[^<]*<\/title>/i, "<title>" + title + " — Ognjište Bosansko Grahovo</title>")
      .replace(/<link rel="canonical"[^>]*>|<meta (?:property="og:(?!site_name|locale)|name="(?:description|twitter:))[^>]*>/gi, "")
      .replace("</head>", '<meta name="robots" content="noindex" /></head>');
    const destination = path.join(outputDir, file);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, shell);
  }
} finally {
  await vite.close();
}

// The manifest is only needed here; do not deploy it.
await rm(path.join(outputDir, ".vite"), { recursive: true, force: true });
