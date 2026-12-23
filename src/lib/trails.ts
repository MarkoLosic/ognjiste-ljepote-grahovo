export type Point = [number, number, number | null];
export type Track = Point[][];

// Stored tracks can arrive from the database or a previously saved offline copy.
export function validTrack(track: unknown): track is Track {
  if (!Array.isArray(track) || !track.length) return false;
  let count = 0;
  let distinct = false;
  for (const segment of track) {
    if (!Array.isArray(segment) || segment.length < 2) return false;
    count += segment.length;
    if (count > 25000) return false;
    for (const point of segment) {
      if (!Array.isArray(point) || point.length !== 3) return false;
      const [lat, lon, elevation] = point;
      if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) return false;
      if (elevation !== null && (!Number.isFinite(elevation) || elevation < -500 || elevation > 9000)) return false;
      if (lat !== segment[0][0] || lon !== segment[0][1]) distinct = true;
    }
  }
  return distinct;
}

export function parseGPX(xml: string): Track {
  if (xml.length > 4_000_000 || /<!DOCTYPE|<!ENTITY/i.test(xml))
    throw Error("Nedozvoljen ili prevelik GPX zapis.");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.documentElement.localName !== "gpx" || doc.querySelector("parsererror"))
    throw Error("Datoteka nije ispravan GPX.");
  const children = (node: Element, name: string) =>
    Array.from(node.children).filter((child) => child.localName === name);
  const tracks = children(doc.documentElement, "trk").flatMap((track) => children(track, "trkseg"));
  const segments = tracks.length ? tracks : children(doc.documentElement, "rte");
  let count = 0;
  const number = (value: string | undefined | null, min: number, max: number) => {
    if (!value?.trim() || !Number.isFinite(Number(value)) || Number(value) < min || Number(value) > max)
      throw Error("Provjerite koordinate i nadmorske visine u GPX datoteci.");
    return Number(value);
  };
  const result = segments
    .map((segment) =>
      children(segment, tracks.length ? "trkpt" : "rtept").map((pt): Point => {
        if (++count > 25000) throw Error("Trag može imati najviše 25.000 tačaka.");
        const elevation = children(pt, "ele")[0];
        return [
          number(pt.getAttribute("lat"), -90, 90),
          number(pt.getAttribute("lon"), -180, 180),
          elevation ? number(elevation.textContent, -500, 9000) : null,
        ];
      }),
    )
    .filter((segment) => segment.length > 1);
  if (!result.length || !profile(result).distance)
    throw Error("GPX mora sadržati trag sa najmanje dvije različite tačke.");
  return result;
}

export async function readGPX(file: File) {
  if (file.size > 4_000_000) throw Error("Odaberite GPX datoteku do 4 MB.");
  return parseGPX(await file.text());
}

// Never re-export author details, timestamps, waypoint notes or arbitrary XML.
export function exportGPX(track: Track) {
  const parts = track
    .map(
      (segment) =>
        "<trkseg>" +
        segment
          .map(
            ([lat, lon, ele]) =>
              '<trkpt lat="' +
              lat +
              '" lon="' +
              lon +
              '">' +
              (ele === null ? "" : "<ele>" + ele + "</ele>") +
              "</trkpt>",
          )
          .join("") +
        "</trkseg>",
    )
    .join("");
  return (
    '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Ognjište" xmlns="http://www.topografix.com/GPX/1/1"><trk>' +
    parts +
    "</trk></gpx>"
  );
}

const rad = Math.PI / 180;
function meters([a, b]: Point, [c, d]: Point) {
  const h =
    Math.sin(((c - a) * rad) / 2) ** 2 +
    Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(((d - b) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function profile(track: Track) {
  let distance = 0,
    ascent = 0,
    descent = 0,
    min = Infinity,
    max = -Infinity,
    complete = true;
  const series = track.map((segment) =>
    segment.map((point, i) => {
      const height = point[2],
        prev = segment[i - 1];
      if (height === null) complete = false;
      else {
        min = Math.min(min, height);
        max = Math.max(max, height);
      }
      if (prev) {
        distance += meters(prev, point);
        if (height !== null && prev[2] !== null) {
          ascent += Math.max(0, height - prev[2]);
          descent += Math.max(0, prev[2] - height);
        }
      }
      return { distance, height };
    }),
  );
  return { distance, elevation: complete ? { min, max, ascent, descent, series } : null };
}

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
