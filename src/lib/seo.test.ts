import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { activityMetadata, pageMetadata } from "./pageMetadata";
import { SITE_BASE_URL, useSEO, type SEOOptions } from "./seo";

it("keeps one page graph and clears article and indexing metadata across navigation", () => {
  const article = activityMetadata({
    id: "test", title: "Izlet", description: "Posjeta jezeru", image_url: "https://example.org/izlet.jpg",
    created_at: "2026-01-01T10:00:00Z",
  });
  const { rerender, unmount } = renderHook((opts: SEOOptions) => useSEO(opts), { initialProps: article });
  const meta = (key: string) => document.head.querySelector<HTMLMetaElement>(key)?.content;
  const graph = () => document.head.querySelectorAll('script[type="application/ld+json"]');
  expect(meta('[property="article:published_time"]')).toBe(article.published);
  expect(meta('[property="og:image"]')).toBe(article.image);
  expect(graph()).toHaveLength(1);

  rerender(pageMetadata("/planine"));
  expect(meta('[property="article:published_time"]')).toBeUndefined();
  expect(meta('[property="og:image"]')).toBe(SITE_BASE_URL + "/og-image.jpg");
  expect(graph()).toHaveLength(1);
  expect(graph()[0].textContent).toContain("Šatorsko jezero");
  expect(graph()[0].textContent).not.toContain("Posjeta jezeru");

  rerender({ path: "/login", title: "Admin prijava", description: "Prijava", noIndex: true });
  expect(meta('[name="robots"]')).toBe("noindex");
  expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  expect(graph()).toHaveLength(0);

  rerender(pageMetadata("/"));
  expect(meta('[name="robots"]')).not.toContain("noindex");
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(SITE_BASE_URL + "/");
  expect(graph()).toHaveLength(1);
  unmount();
  expect(graph()).toHaveLength(0);
});
