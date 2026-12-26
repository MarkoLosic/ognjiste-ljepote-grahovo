// Exercise the generated HTML without running any client-side JavaScript or network calls.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM, VirtualConsole } from "jsdom";

// jsdom cannot parse current CSS. Its messages about the inlined styles are not problems of the page.
const virtualConsole = new VirtualConsole();

const read = name => readFile("dist/" + name, "utf8");
const sitemap = new JSDOM(await read("sitemap.xml"), { contentType: "text/xml" });
const urls = Array.from(sitemap.window.document.querySelectorAll("url > loc"), loc => new URL(loc.textContent));
assert.ok(urls.length >= 8);
const base = urls[0].origin;
const paths = new Set(urls.map(url => url.pathname));
assert.equal(paths.size, urls.length);
const imageUrls = Array.from(sitemap.window.document.getElementsByTagNameNS("*", "image"),
  node => new URL(node.textContent)).filter(url => url.origin === base);
assert.ok(imageUrls.length > 20);
await Promise.all(imageUrls.map(url => read(url.pathname.slice(1))));
assert.ok((await read("robots.txt")).includes("Sitemap: " + base + "/sitemap.xml"));
for (const [, href] of (await read("llms.txt")).matchAll(/\]\((https?:[^)]+)\)/g)) {
  const url = new URL(href);
  assert.equal(url.origin, base);
  if (url.pathname === "/llms-full.txt") assert.match(await read("llms-full.txt"), /Šatorsko jezero[^]*Bastasi/);
  else assert.ok(paths.has(url.pathname), href);
}

const titles = new Set();
for (const url of urls) {
  const path = url.pathname;
  assert.equal(url.origin, base);
  const dom = new JSDOM(await read(path.slice(1) + (path === "/" ? "" : "/") + "index.html"), { virtualConsole });
  const page = dom.window.document;
  const one = selector => {
    const nodes = page.querySelectorAll(selector);
    assert.equal(nodes.length, 1, path + " " + selector);
    return nodes[0];
  };
  assert.ok(one("main h1").textContent.trim());
  assert.ok(one("title").textContent.trim());
  if (!path.startsWith("/aktivnosti/")) {
    assert.ok(!titles.has(page.title), page.title);
    titles.add(page.title);
  }
  assert.equal(one('link[rel="canonical"]').href, url.href);
  assert.equal(one('meta[property="og:url"]').content, url.href);
  assert.equal(one('meta[property="og:title"]').content, page.title);
  assert.equal(one('meta[name="twitter:title"]').content, page.title);
  assert.ok(one('meta[name="description"]').content);
  assert.doesNotMatch(one('meta[name="robots"]').content, /noindex/);
  const graph = JSON.parse(one('script[type="application/ld+json"]').textContent)["@graph"];
  const web = graph.find(node => node["@id"] === url.href + "#webpage");
  assert.equal(web.url, url.href);
  assert.equal(web.description, one('meta[name="description"]').content);
  assert.ok(graph.some(node => node["@id"] === web.publisher["@id"]));
  // Text must be readable before any script runs.
  assert.equal(page.querySelectorAll('main [style*="opacity:0"]').length, 0, path + " hides content");
  assert.equal(page.querySelectorAll('link[rel="stylesheet"]').length, 0, path);
  // The page's own script is announced up front, and every announced file exists.
  const files = Array.from(page.querySelectorAll('link[rel="modulepreload"]'), link => link.getAttribute("href"));
  assert.ok(files.length > 1 && new Set(files).size === files.length, path);
  await Promise.all(files.map(file => read(file.slice(1))));
  if (path !== "/") assert.ok(graph.some(node => node["@type"] === "BreadcrumbList"));
  for (const item of web.mainEntity ?? []) {
    const link = new URL(item.url);
    assert.ok(paths.has(link.pathname), link.href);
    if (link.hash) assert.ok(page.getElementById(link.hash.slice(1)), link.href);
  }
  for (const question of graph.find(node => node["@type"] === "FAQPage")?.mainEntity ?? []) {
    assert.ok(page.body.textContent.includes(question.acceptedAnswer.text));
  }
  if (path.startsWith("/aktivnosti/")) {
    assert.equal(web.mainEntity[0]["@type"], "Article");
    assert.equal(web.mainEntity[0].headline, one("main h1").textContent);
    assert.equal(web.mainEntity[0].image, one('meta[property="og:image"]').content);
  }
  dom.window.close();
}

for (const path of ["login/index.html", "admin/index.html", "404.html"]) {
  const dom = new JSDOM(await read(path), { virtualConsole });
  const page = dom.window.document;
  assert.equal(page.querySelector('meta[name="robots"]').content, "noindex");
  assert.equal(page.querySelector('link[rel="canonical"], script[type="application/ld+json"]'), null);
  dom.window.close();
}
console.log("Verified metadata, links and structured data for", urls.length, "public pages and three noindex pages.");
