import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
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
  .replace(/\/$/, "");

const pages = [
  {
    path: "/",
    title: "Ognjište Bosansko Grahovo — priroda i baština",
    description: "Otkrijte prirodne ljepote Bosanskog Grahova, Šatorsko jezero, planine Dinaru i Šator i bogatu kulturnu baštinu kraja.",
    module: "/src/pages/Home.tsx",
    jsonLd: "home",
  },
  {
    path: "/grad-i-sela",
    title: "Grad i sela Bosanskog Grahova — istorija i ljepote",
    description: "Istražite Bosansko Grahovo i okolna sela: Resanovci, Preodac, Peći, Obljaj, Stožišta, Uništa, Crni Lug i Korita — istorija, priroda i tradicija.",
    module: "/src/pages/GradISela.tsx",
  },
  {
    path: "/ostala-sela",
    title: "Ostala sela opštine Bosansko Grahovo",
    description: "Pregled svih 32 naselja opštine Bosansko Grahovo — kratki istorijski opisi i prirodne karakteristike grahovskih sela.",
    module: "/src/pages/OstalaSela.tsx",
  },
  {
    path: "/planine",
    title: "Planine Bosanskog Grahova — Dinara, Šator, Uilica",
    description: "Vodič kroz planine grahovskog kraja: Dinara, Šator, Uilica, Jadovnik i Staretina — visine, opisi, znamenitosti i savjeti za posjet.",
    module: "/src/pages/Planine.tsx",
    jsonLd: "mountains",
  },
  {
    path: "/galerija",
    title: "Galerija — fotografije Bosanskog Grahova",
    description: "Galerija fotografija prirode, planina, sela i znamenitosti opštine Bosansko Grahovo iz objektiva članova i posjetilaca.",
    module: "/src/pages/Galerija.tsx",
  },
  {
    path: "/aktivnosti",
    title: "Aktivnosti — Ognjište Bosansko Grahovo",
    description: "Pratite aktivnosti, događaje i akcije Planinarsko Ekološkog Društva Ognjište Bosansko Grahovo u zajednici.",
    module: "/src/pages/Aktivnosti.tsx",
    jsonLd: "activities",
  },
  {
    path: "/o-nama",
    title: "O nama — Ognjište Bosansko Grahovo",
    description: "Upoznajte Planinarsko Ekološko Društvo Ognjište Bosansko Grahovo — naša priča, misija i kontakt.",
    module: "/src/pages/ONama.tsx",
    jsonLd: "organization",
  },
];

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function setMeta(html, selector, tag) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matcher = new RegExp(`<meta\\s+${escaped}[^>]*>`, "i");
  return matcher.test(html) ? html.replace(matcher, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
}

function activitySchema(activity) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    mainEntityOfPage: `${siteUrl}/aktivnosti/${activity.id}`,
    headline: activity.title,
    datePublished: activity.created_at,
    image: activity.image_url,
    description: activity.description ?? undefined,
    author: { "@type": "Organization", "@id": `${siteUrl}/#organization` },
    publisher: { "@type": "Organization", "@id": `${siteUrl}/#organization` },
  };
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
    { ORGANIZATION_SCHEMA, WEBSITE_SCHEMA, FAQ_SCHEMA },
  ] = await Promise.all([
    vite.ssrLoadModule("/src/contexts/AuthContext.tsx"),
    vite.ssrLoadModule("/src/components/ui/tooltip.tsx"),
    vite.ssrLoadModule("/src/components/ui/toaster.tsx"),
    vite.ssrLoadModule("/src/components/ui/sonner.tsx"),
    vite.ssrLoadModule("/src/components/analytics/PageViewTracker.tsx"),
    vite.ssrLoadModule("/src/lib/seo.ts"),
  ]);

  // Check the migration once per build instead of making every gallery visitor
  // issue a failing request on installations that still use the old schema.
  let legacyGallery = false;
  let activitySnapshot = null;
  let activitySnapshotLoaded = false;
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
      const activities = await response.json();
      allActivities = activities;
      activitySnapshot = { activities: activities.slice(0, 5), count: activities.length };
      activitySnapshotLoaded = true;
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

  for (const page of pages) {
    const showActivities = activitySnapshotLoaded && (page.path === "/" || page.path === "/aktivnosti");
    const pageModule = await vite.ssrLoadModule(page.module);
    const { default: Page } = pageModule;
    const app = React.createElement(
      StaticRouter,
      { location: page.path },
      React.createElement(
        React.Fragment,
        null,
        React.createElement(PageViewTracker),
        React.createElement(Page, showActivities
          ? { initialData: activitySnapshot }
          : undefined),
      ),
    );
    const queryClient = new QueryClient();
    const rendered = renderToString(
      React.createElement(
        QueryClientProvider,
        { client: queryClient },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(
            AuthProvider,
            null,
            React.createElement(
              React.Fragment,
              null,
              React.createElement(ToastViewport),
              React.createElement(SonnerToaster),
              app,
            ),
          ),
        ),
      ),
    );
    const destination = page.path === "/"
      ? path.join(outputDir, "index.html")
      : path.join(outputDir, page.path.slice(1), "index.html");

    let html = legacyGallery
      ? baseHtml.replace("</head>", '<meta name="gallery-categories" content="automatic" /></head>')
      : baseHtml;
    html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(page.title)}</title>`);
    html = setMeta(html, 'name="description"', `<meta name="description" content="${escapeHtml(page.description)}" />`);
    html = setMeta(html, 'property="og:title"', `<meta property="og:title" content="${escapeHtml(page.title)}" />`);
    html = setMeta(html, 'property="og:description"', `<meta property="og:description" content="${escapeHtml(page.description)}" />`);
    html = setMeta(html, 'property="og:url"', `<meta property="og:url" content="${siteUrl}${page.path === "/" ? "/" : page.path}" />`);
    html = setMeta(html, 'name="twitter:title"', `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`);
    html = setMeta(html, 'name="twitter:description"', `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`);
    html = html.replace(/<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${siteUrl}${page.path === "/" ? "/" : page.path}" />`);
    let jsonLd;
    if (page.jsonLd === "home") {
      jsonLd = { "@context": "https://schema.org", "@graph": [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA, FAQ_SCHEMA] };
    } else if (page.jsonLd === "organization") {
      jsonLd = ORGANIZATION_SCHEMA;
    } else if (page.jsonLd === "mountains") {
      jsonLd = (pageModule.mountains ?? []).map((mountain) => ({
        "@context": "https://schema.org",
        "@type": "TouristAttraction",
        name: mountain.name,
        description: mountain.description.slice(0, 200),
      }));
    } else if (page.jsonLd === "activities" && activitySnapshotLoaded) {
      jsonLd = activitySnapshot.activities.map(activitySchema);
    }
    if (jsonLd) {
      const jsonLdId = page.jsonLd === "home" ? "ld-localbusiness-home" : page.jsonLd === "organization" ? "ld-onama" : page.jsonLd === "mountains" ? "ld-planine" : "ld-aktivnosti";
      const jsonLdScript = JSON.stringify(jsonLd).replaceAll("<", "\\u003c");
      html = html.replace("</head>", `    <script id="${jsonLdId}" type="application/ld+json">${jsonLdScript}</script>\n  </head>`);
    }
    if (showActivities) {
      const data = JSON.stringify(activitySnapshot).replaceAll("<", "\\u003c");
      html = html.replace("</head>", () => `    <script id="prerender-data" type="application/json">${data}</script>\n  </head>`);
    }
    html = html.replace('<div id="root"></div>', () => `<div id="root" data-prerendered="${page.path}">${rendered}</div>`);

    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, withBuildAssetUrls(html));
    console.log(`Prerendered ${page.path}`);
  }

  if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY && activitySnapshotLoaded) {
    try {
      const { default: ActivityPage } = await vite.ssrLoadModule("/src/pages/Aktivnost.tsx");
      for (const activity of allActivities) {
        if (!activity?.id || !activity?.title || !activity?.image_url || !activity?.created_at) continue;
        const route = `/aktivnosti/${activity.id}`;
        const app = React.createElement(
          StaticRouter,
          { location: route },
          React.createElement(
            React.Fragment,
            null,
            React.createElement(PageViewTracker),
            React.createElement(ActivityPage, {
              prerenderedActivity: activity,
              activityId: String(activity.id),
            }),
          ),
        );
        const rendered = renderToString(
          React.createElement(
            QueryClientProvider,
            { client: new QueryClient() },
            React.createElement(
              TooltipProvider,
              null,
              React.createElement(
                AuthProvider,
                null,
                React.createElement(
                  React.Fragment,
                  null,
                  React.createElement(ToastViewport),
                  React.createElement(SonnerToaster),
                  app,
                ),
              ),
            ),
          ),
        );
        const title = `${activity.title} — Ognjište Bosansko Grahovo`;
        const description = activity.description?.slice(0, 155) || "Aktivnosti Planinarsko Ekološkog Društva Ognjište Bosansko Grahovo.";
        let html = baseHtml;
        html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`);
        html = setMeta(html, 'name="description"', `<meta name="description" content="${escapeHtml(description)}" />`);
        html = setMeta(html, 'property="og:title"', `<meta property="og:title" content="${escapeHtml(title)}" />`);
        html = setMeta(html, 'property="og:description"', `<meta property="og:description" content="${escapeHtml(description)}" />`);
        html = setMeta(html, 'property="og:type"', '<meta property="og:type" content="article" />');
        html = setMeta(html, 'property="og:url"', `<meta property="og:url" content="${siteUrl}${route}" />`);
        html = setMeta(html, 'property="og:image"', `<meta property="og:image" content="${escapeHtml(activity.image_url)}" />`);
        html = setMeta(html, 'name="twitter:title"', `<meta name="twitter:title" content="${escapeHtml(title)}" />`);
        html = setMeta(html, 'name="twitter:description"', `<meta name="twitter:description" content="${escapeHtml(description)}" />`);
        html = setMeta(html, 'name="twitter:image"', `<meta name="twitter:image" content="${escapeHtml(activity.image_url)}" />`);
        html = html.replace(/<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${siteUrl}${route}" />`);
        html = setMeta(html, 'property="article:published_time"', `<meta property="article:published_time" content="${escapeHtml(activity.created_at)}" />`);
        const jsonLd = JSON.stringify(activitySchema(activity)).replaceAll("<", "\\u003c");
        const data = JSON.stringify(activity).replaceAll("<", "\\u003c");
        html = html.replace("</head>", `    <script id="ld-activity" type="application/ld+json">${jsonLd}</script>\n    <script id="prerender-data" type="application/json">${data}</script>\n  </head>`);
        html = html.replace('<div id="root"></div>', () => `<div id="root" data-prerendered="${route}">${rendered}</div>`);
        const destination = path.join(outputDir, "aktivnosti", String(activity.id), "index.html");
        await mkdir(path.dirname(destination), { recursive: true });
        await writeFile(destination, withBuildAssetUrls(html));
      }
      console.log(`Prerendered ${allActivities.length} activity pages`);
    } catch (error) {
      console.warn("Activity pages could not be prerendered:", error.message);
    }
  }
} finally {
  await vite.close();
}

// The manifest is only needed here; do not deploy it.
await rm(path.join(outputDir, ".vite"), { recursive: true, force: true });
