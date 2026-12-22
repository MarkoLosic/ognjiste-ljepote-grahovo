import { expect, it } from "vitest";
import { searchSite } from "./siteSearch";
import { places } from "@/data/places";

it("prioritizes exact names and handles diacritics in both input and stored text", () => {
  expect(searchSite(" SATOR ")[0].href).toBe("/planine#sator");
  expect(searchSite("Stožišta")[0].href).toBe("/grad-i-sela#stozista");
  expect(searchSite("donji tiskovac")[0].href).toBe("/ostala-sela#donji-tiskovac");
  expect(searchSite("planina sator")[0].href).toBe("/galerija#foto-sator");
});

it("links each mapped place to the same destination as the map", () => {
  for (const place of places) {
    expect(searchSite(place.name)[0].href).toBe(place.href);
  }
});

it("finds words across the title and description of a remote entry", () => {
  const activity = { title: "Izlet", kind: "Aktivnost", text: "Obilazak jezera", href: "/aktivnosti/123" };
  expect(searchSite("jezera  izlet", [activity])).toContainEqual(activity);
  expect(searchSite("abcdefg")).toEqual([]);
  expect(searchSite("  ").some(item => item.href === "/#vrijeme")).toBe(true);
});
