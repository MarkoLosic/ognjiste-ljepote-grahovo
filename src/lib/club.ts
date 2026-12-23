import type { Track } from "./trails";

export const localPreview = import.meta.env.DEV && import.meta.env.MODE === "lokalno";
export const clubEnabled = localPreview || import.meta.env.VITE_CLUB_CONTENT === "true";
export const kinds = {
  trail: "Planinarska staza",
  guide: "Turistički vodič",
  project: "Akcija prikupljanja sredstava",
  partner: "Partner ili sponzor",
  report: "Izvještaj",
  page: "Tekst na stranici",
  comparison: "Prije i poslije",
  video: "Video",
  panorama: "Panorama 360°",
};
export const sections = {
  "/": "Početna",
  "/planine": "Planine",
  "/grad-i-sela": "Grad i sela",
  "/ostala-sela": "Ostala sela",
  "/o-nama": "O nama",
  "/galerija": "Galerija",
  "/aktivnosti": "Aktivnosti",
};
export const guideTypes = [
  "Priroda",
  "Izvor",
  "Vidikovac",
  "Spomenik",
  "Smještaj",
  "Ugostiteljstvo",
  "Jednodnevni izlet",
];
export type Entry = {
  id: string;
  kind: keyof typeof kinds;
  title: string;
  body: string;
  publish_at: string | null;
  position: number;
  details: {
    track?: Track;
    difficulty?: string;
    minutes?: number;
    category?: string;
    lat?: number;
    lon?: number;
    image?: string;
    url?: string;
    goal?: number;
    raised?: number;
    page?: string;
    en?: string;
    de?: string;
  };
};
export function safeLink(input?: string) {
  if (!input) return undefined;
  try {
    const url = new URL(input);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}
