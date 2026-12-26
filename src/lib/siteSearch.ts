import { kinds } from "@/lib/club";
import { detailedVillages } from "@/data/featuredVillages";
import { otherVillages } from "@/data/villages";
import { mountains } from "@/data/mountains";
import { staticImages } from "@/data/gallery";
import { LOCAL_FAQ } from "@/lib/seo";
import { normalizeName, placeSlug } from "@/lib/placeSearch";

export interface SearchEntry {
  title: string;
  href: string;
  kind: string;
  text?: string;
}

const pages = [
  ["Početna", "/", "Ognjište"],
  ["Grad i sela", "/grad-i-sela", "istorija naselja"],
  ["Bosansko Grahovo", "/grad-i-sela#grad", "centar istorija opština"],
  ["Mapa kraja", "/grad-i-sela#mapa", "karta lokacije"],
  ["Ostala sela", "/ostala-sela", "naselja"],
  ["Planine", "/planine", "staze planinarenje"],
  ["Vremenska prognoza", "/#vrijeme", "vrijeme temperatura vjetar padavine"],
  ["Turistički vodič", "/grad-i-sela#vodic", "omiljene lokacije izleti"],
  ["Podrška društvu", "/o-nama#podrska", "donacije partneri sponzori"],
  ["Galerija", "/galerija", "slike fotografije"],
  ["Aktivnosti", "/aktivnosti", "izleti akcije događaji"],
  ["O nama", "/o-nama", "planinarsko ekološko društvo naša priča Ognjište"],
  ["Kontakt", "/o-nama#kontakt", "poruka email telefon adresa"],
  ["Privatnost", "/privatnost", "podaci brisanje kolačići statistika"],
  ["Česta pitanja", "/#local-faq-title", LOCAL_FAQ.map(item => item.question + " " + item.answer).join(" ")],
];

const local: SearchEntry[] = [
  ...pages.map(([title, href, text]) => ({ title, href, text, kind: "Stranica" })),
  ...mountains.map(m => ({ title: m.name, href: "/planine#" + placeSlug(m.name), kind: "Planina", text: m.description })),
  { title: "Šatorsko jezero", href: "/planine#sator", kind: "Jezero" },
  ...detailedVillages.map(v => ({ title: v.name, href: "/grad-i-sela#" + placeSlug(v.name), kind: "Selo", text: v.description })),
  ...otherVillages.map(v => ({ title: v.name, href: "/ostala-sela#" + placeSlug(v.name), kind: "Selo", text: v.description + " " + v.details })),
  ...staticImages.map(img => ({ title: img.alt, href: "/galerija#foto-" + img.id, kind: "Fotografija", text: img.category })),
];

export function searchSite(query: string, extra: SearchEntry[] = []) {
  const term = normalizeName(query);
  const shortcuts = extra.some(item => item.kind === kinds.trail)
    ? [{ title: "Planinarske staze", href: "/planine#staze", text: "GPX tragovi uspon ruta", kind: "Stranica" }]
    : [];
  if (!term) return [...local.slice(0, pages.length), ...shortcuts];
  const words = term.split(/\s+/);
  return [...local, ...shortcuts, ...extra].flatMap(item => {
    const title = normalizeName(item.title);
    const text = title + " " + normalizeName(item.text ?? "");
    if (!words.every(word => text.includes(word))) return [];
    const rank = title === term ? 0 : title.startsWith(term) ? 1 : title.includes(term) ? 2 : 3;
    return [{ item, rank }];
  }).sort((a, b) => a.rank - b.rank).map(match => match.item);
}
