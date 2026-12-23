import { useSyncExternalStore } from "react";

export const languages = { bs: "Latinica", sr: "Ћирилица", en: "English", de: "Deutsch" };
export type Language = keyof typeof languages;
const alphabet = Object.fromEntries(
  Array.from("abcčćdđefghijklmnoprsštuvzž").map((letter, i) => [letter, "абцчћдђефгхијклмнопрсштувзж"[i]]),
);
Object.assign(alphabet, { nj: "њ", lj: "љ", dž: "џ" });
export function cyrillic(value: string) {
  return value.replace(/https?:\/\/\S+|\S+@\S+|GPX|GPS|QR|[A-Z]{2,}\d+|nj|lj|dž|[a-zčćđšž]/gi, (part) => {
    const mapped = alphabet[part.toLowerCase()];
    return mapped ? (part[0] === part[0].toUpperCase() ? mapped.toUpperCase() : mapped) : part;
  });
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
