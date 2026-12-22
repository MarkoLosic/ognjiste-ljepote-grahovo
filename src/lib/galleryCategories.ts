import { OTHER_VILLAGE_NAMES } from "@/data/otherVillageNames";
import { normalizeName } from "@/lib/placeSearch";

export const categories = ["Planine", "Priroda", "Sela", "Grad", "Ostalo"] as const;
export type Category = typeof categories[number];

const villageNames = [...OTHER_VILLAGE_NAMES, "Resanovci", "Preodac", "Peći", "Obljaj", "Stožišta"]
  .map(name => normalizeName(name));

interface ImageMetadata {
  category?: string | null;
  title: string | null;
  alt_text: string | null;
  seo_title: string | null;
  description: string | null;
  seo_description: string | null;
}

export function photoCategory(image: ImageMetadata): Category {
  const manual = categories.find(category => image.category === category);
  if (manual) return manual;

  // Give edited captions priority over filenames such as "Troglav11.jpg".
  for (const value of [image.seo_title, image.alt_text, image.title, image.description, image.seo_description]) {
    if (!value) continue;
    const text = normalizeName(value).replace(/[^a-zа-я]+/g, " ").trim();
    if (/\b(jezer|satorskojezer|rijek|rjek|potok|vodopad|sum[aeiu]|zalazak|sunset|livad|pecin|izvor)/.test(text)) return "Priroda";
    if (/\b(planin|dinar|sator|troglav|staretin|uj?ilic|jadovnik|veliki bat|sinjal|cincar)/.test(text)) return "Planine";
    if (/\b(sel[ao]|zaselak)\b/.test(text) || text.includes("преодац")) return "Sela";
    if (villageNames.some(name => (" " + text + " ").includes(" " + name + " "))) return "Sela";
    if (/\b(grad|grada|centar|ulica|bosansko grahovo)\b/.test(text)) return "Grad";
  }
  return "Ostalo";
}
