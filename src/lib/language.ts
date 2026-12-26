import { useSyncExternalStore } from "react";

export const languages = { bs: "Latinica", sr: "Ћирилица", en: "English", de: "Deutsch" };
export type Language = keyof typeof languages;
const alphabet = Object.fromEntries(
  Array.from("abcčćdđefghijklmnoprsštuvzž").map((letter, i) => [letter, "абцчћдђефгхијклмнопрсштувзж"[i]]),
);
Object.assign(alphabet, { nj: "њ", lj: "љ", dž: "џ" });
// Units, formats and brand names that Serbian also writes in Latin script.
const latinWords = new Set(
  ("c m km cm mm kg h mb gb gpx gps qr ics pdf csv jpg jpeg png webp email e-mail facebook instagram viber " +
    "google maps leaflet openstreetmap open-meteo open meteo supabase vercel iban swift").split(" "),
);
// Letters that belong to separate syllables, so they are not the single letters њ and џ.
const separateLetters = /(in)(j)(?=ekc|ekt)|(kon)(j)(?=ug|unk)|(nad|pod)(ž)/gi;
export function cyrillic(value: string) {
  return value.replace(
    /https?:\/\/\S+|\S+@\S+|(?:[\w-]+\.)+(?:com|org|net|ba|rs|hr)\b\S*|CC BY(?:-[A-Z]+)*|km\/h|e-mail(?!\p{L})|open-meteo|[\p{L}\d]+/giu,
    (word) => {
      if (
        /[@/.]/.test(word) ||
        /[qwxy]/i.test(word) ||
        /^[IVX]{2,}$/.test(word) ||
        /^[A-Z]{2,}\d+$/.test(word) ||
        latinWords.has(word.toLowerCase())
      )
        return word;
      return word
        .replace(separateLetters, (match) => match.slice(0, -1) + "\u200b" + match.slice(-1))
        .replace(/nj|lj|dž|[a-zčćđšž]/gi, (part) => {
          const mapped = alphabet[part.toLowerCase()];
          return part[0] === part[0].toUpperCase() ? mapped.toUpperCase() : mapped;
        })
        .replace(/\u200b/g, "");
    },
  );
}
const key = "ognjiste-language";
let session: Language | undefined;
function read(): Language {
  if (session) return session;
  try {
    const value = localStorage.getItem(key);
    if (Object.prototype.hasOwnProperty.call(languages, value)) return value as Language;
  } catch {
    /* default */
  }
  return "bs";
}
function listen(callback: () => void) {
  window.addEventListener(key, callback);
  return () => window.removeEventListener(key, callback);
}
export function setLanguage(value: Language) {
  session = value;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Only keep this tab’s preference. */
  }
  window.dispatchEvent(new Event(key));
}
export function useLanguage() {
  const language = useSyncExternalStore(listen, read, () => "bs" as Language);
  const t = (bs: string, en?: string, de?: string) =>
    language === "sr" ? cyrillic(bs) : language === "en" && en ? en : language === "de" && de ? de : bs;
  return { language, t };
}
export const navigation = [
  { href: "/", label: "Početna", en: "Home", de: "Start" },
  { href: "/grad-i-sela", label: "Grad i sela", en: "Town & villages", de: "Stadt und Dörfer" },
  { href: "/planine", label: "Planine", en: "Mountains", de: "Berge" },
  { href: "/galerija", label: "Galerija", en: "Gallery", de: "Galerie" },
  { href: "/aktivnosti", label: "Aktivnosti", en: "Activities", de: "Aktivitäten" },
  { href: "/o-nama", label: "O nama", en: "About us", de: "Über uns" },
];
