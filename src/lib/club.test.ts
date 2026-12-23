import { expect, it } from "vitest";
import { parseGPX, exportGPX, profile } from "./trails";
import { calendarFile, googleCalendar } from "./calendarExport";
import { cyrillic } from "./language";
import { safeLink } from "./club";
import { allowedPushURL } from "../../supabase/functions/notify-event-change/providers";

const file =
  '<gpx xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>Test Osoba</name></metadata><trk>' +
  '<trkseg><trkpt lat="44" lon="16"><ele>50</ele></trkpt><trkpt lat="44.001" lon="16"><ele>70</ele></trkpt></trkseg>' +
  '<trkseg><trkpt lat="45" lon="16"><ele>100</ele></trkpt><trkpt lat="45.001" lon="16"><ele>65</ele></trkpt></trkseg></trk></gpx>';

it("measures only within GPX segments and removes personal metadata on export", () => {
  const track = parseGPX(file);
  const stats = profile(track);
  expect(stats.distance).toBeCloseTo(222.39, 1);
  expect(stats.elevation).toMatchObject({ ascent: 20, descent: 35, min: 50, max: 100 });
  expect(exportGPX(track)).not.toContain("Test Osoba");
  expect(parseGPX(exportGPX(track))).toEqual(track);
});
it("handles GPX routes with missing elevations without inventing heights", () => {
  const route = parseGPX('<gpx><rte><rtept lat="44" lon="16"/><rtept lat="45" lon="16"/></rte></gpx>');
  expect(profile(route).elevation).toBeNull();
});
it.each([
  "",
  "<gpx></gpx>",
  file.replace('lat="44"', 'lat=""'),
  file.replace('lat="44"', 'lat="99"'),
  "<!DOCTYPE gpx>" + file,
  file.replace('lon="16"', 'lon="NaN"'),
])("rejects malformed, empty or invalid GPX", (value) => {
  expect(() => parseGPX(value)).toThrow();
});
it("uses UTC and escapes text and folds UTF-8 lines when exporting a calendar", () => {
  const event = {
    id: "one",
    title: "Šator, izlet; BiH",
    location: "Grahovo",
    starts_at: "2099-04-17T00:30:00+02:00",
    starts_local: "2099-04-17T00:30",
    description: "č".repeat(99) + "\nEND:VEVENT",
    capacity: 4,
    approved_count: 0,
    registration_open: true,
    status: "published" as const,
  };
  const ics = calendarFile(event);
  expect(ics).toContain("DTSTART:20990416T223000Z");
  expect(ics).toContain("SUMMARY:Šator\\, izlet\\; BiH");
  expect(ics.split("\r\n").filter((l) => l === "END:VEVENT")).toHaveLength(1);
  expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  expect(new URL(googleCalendar(event)).searchParams.get("text")).toBe(event.title);
});
it("transliterates local digraphs without touching addresses or GPX", () => {
  expect(cyrillic("Ognjište Ljepota Dž GPX info@example.org")).toBe("Огњиште Љепота Џ GPX info@example.org");
});
it("accepts web links and known push providers only where appropriate", () => {
  expect(safeLink("javascript:void(0)")).toBeUndefined();
  expect(safeLink("https://example.org")).toBe("https://example.org/");
  expect(allowedPushURL("https://fcm.googleapis.com/message")).toBe(true);
  expect(allowedPushURL("https://example.org/message")).toBe(false);
});
