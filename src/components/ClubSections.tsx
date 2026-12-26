import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, Navigation } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useLanguage } from "@/lib/language";
import { useClub } from "@/hooks/useClub";
import { type Entry, safeLink } from "@/lib/club";
import { places } from "@/data/places";
import { BundledImage } from "./ui/BundledImage";
import { SmartImage } from "./ui/SmartImage";

function Description({ item }: { item: Entry }) {
  const { t } = useLanguage();
  const { image, url, en, de } = item.details;
  return (
    <article className="min-w-0 space-y-3 break-words py-6">
      {safeLink(image) && (
        // Partner entries usually show the partner's own logo.
        <div className={"relative w-fit " + (item.kind === "partner" ? "" : "photo-mark")}>
          <SmartImage src={image} alt={item.title} className="max-h-64 rounded-lg object-contain" />
        </div>
      )}
      <h3 className="font-serif text-2xl font-semibold">{t(item.title)}</h3>
      <p className="max-w-prose whitespace-pre-line">{t(item.body, en, de)}</p>
      {item.kind === "project" && (
        <div className="max-w-lg">
          <p className="mb-1 font-medium">
            {item.details.raised} KM / {item.details.goal} KM
          </p>
          <progress
            className="w-full accent-forest"
            aria-label={item.title}
            max={item.details.goal}
            value={item.details.raised}
          />
        </div>
      )}
      {safeLink(url) && (
        <a
          href={safeLink(url)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-forest underline"
        >
          {item.kind === "project"
            ? t("Podrži projekat", "Support the project", "Projekt unterstützen")
            : t("Više informacija", "Learn more", "Mehr erfahren")}
        </a>
      )}
    </article>
  );
}

export function PageContent() {
  const { pathname } = useLocation();
  const entries = useClub().filter((e) => e.kind === "page" && e.details.page === pathname);
  if (!entries.length) return null;
  return (
    <section className="container mx-auto max-w-4xl divide-y px-4 py-8">
      {entries.map((e) => (
        <Description key={e.id} item={e} />
      ))}
    </section>
  );
}

export function Support() {
  const { t } = useLanguage();
  const items = useClub();
  const groups = [
    ["project", t("Akcije i donacije", "Fundraising", "Spendenaktionen")],
    ["partner", t("Partneri i sponzori", "Partners and sponsors", "Partner und Sponsoren")],
    ["report", t("Izvještaji", "Reports", "Berichte")],
  ];
  return (
    <section id="podrska" className="container mx-auto max-w-5xl scroll-mt-24 px-4 pb-16">
      <h2 className="mb-4 font-serif text-3xl font-semibold md:text-4xl">
        {t("Podržite Ognjište", "Support Ognjište", "Ognjište unterstützen")}
      </h2>
      <a className="inline-block font-medium text-forest underline underline-offset-4" href="#kontakt">
        {t(
          "Javite nam se za donacije, volontiranje i saradnju",
          "Contact us about donations, volunteering and partnerships",
          "Kontakt für Spenden, Freiwilligenarbeit und Kooperationen",
        )}
      </a>
      {groups.map(([key, title]) => {
        const group = items.filter((item) => item.kind === key);
        return group.length ? (
          <div key={key} className="mt-8">
            <h3 className="border-b pb-2 text-lg font-semibold">{title}</h3>
            <div className="grid gap-x-8 sm:grid-cols-2">
              {group.map((item) => (
                <Description key={item.id} item={item} />
              ))}
            </div>
          </div>
        ) : null;
      })}
    </section>
  );
}

const favoriteKey = "ognjiste-favorites";
export function Guide() {
  const { t } = useLanguage();
  const [category, setCategory] = useState("all");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [copies, setCopies] = useState<Entry[]>([]);
  const guides = useClub().filter((item) => item.kind === "guide");
  const [error, setError] = useState(false);
  useEffect(() => {
    try {
      setFavorites(JSON.parse(localStorage.getItem(favoriteKey) || "[]"));
      setCopies(JSON.parse(localStorage.getItem(favoriteKey + "-copies") || "[]"));
    } catch {
      setError(true);
    }
  }, []);
  const extra = [
    ...guides,
    ...(category === "favorites" ? copies.filter((saved) => !guides.some((g) => g.id === saved.id)) : []),
  ].map(({ id, title, body, details: d }) => ({
    id,
    name: title,
    description: t(body, d.en, d.de),
    group: d.category,
    destination: d.lat + "," + d.lon,
    image: safeLink(d.image),
    link: safeLink(d.url),
  }));
  const list = [
    ...extra,
    ...places.map((p) => ({
      id: p.name,
      name: p.name,
      description: t(p.description),
      group: p.kind,
      destination: p.coordinates.join(","),
      image: p.image,
      link: p.href,
    })),
  ];
  const [limit, setLimit] = useState(4);
  const results = list.filter(
    (p) => category === "all" || (category === "favorites" ? favorites.includes(p.id) : category === p.group),
  );
  const label: Record<string, string> = {
    Grad: t("Grad", "Town", "Stadt"),
    Selo: t("Sela", "Villages", "Dörfer"),
    Planina: t("Planine", "Mountains", "Berge"),
    Jezero: t("Jezera", "Lakes", "Seen"),
  };
  function toggle(id: string) {
    const next = favorites.includes(id) ? favorites.filter((v) => v !== id) : [...favorites, id];
    try {
      const retained = [...guides, ...copies.filter((saved) => !guides.some((g) => g.id === saved.id))].filter(
        (item) => next.includes(item.id),
      );
      localStorage.setItem(favoriteKey + "-copies", JSON.stringify(retained));
      localStorage.setItem(favoriteKey, JSON.stringify(next));
      setCopies(retained);
      setFavorites(next);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <section id="vodic" className="container mx-auto scroll-mt-20 px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-serif text-3xl font-semibold md:text-4xl">
          {t("Turistički vodič", "Visitor guide", "Reiseführer")}
        </h2>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setLimit(4);
          }}
          className="h-11 max-w-full rounded-md border bg-card px-3"
          aria-label="Kategorija vodiča"
        >
          <option value="all">
            {t("Sve lokacije", "All places", "Alle Orte")} ({list.length})
          </option>
          <option value="favorites">
            {t("Omiljene lokacije", "Favorites", "Favoriten")} ({favorites.length})
          </option>
          {[...new Set(list.map((p) => p.group))].map((group) => (
            <option key={group} value={group}>
              {label[group] ?? t(group)}
            </option>
          ))}
        </select>
      </div>
      {category === "favorites" && extra.some((item) => !guides.some((g) => g.id === item.id)) && (
        <p role="status">
          {t(
            "Prikazane su i ranije sačuvane kopije. Provjerite aktuelnost podataka.",
            "Includes saved copies. Check for updates.",
            "Enthält gespeicherte Kopien. Bitte Aktualität prüfen.",
          )}
        </p>
      )}
      {error && <p role="alert">Omiljene lokacije nisu dostupne. Provjerite postavke preglednika.</p>}
      {!results.length && (
        <p className="pt-5">
          {t(
            "Sačuvajte omiljene lokacije oznakom pored naziva.",
            "Bookmark places with the icon beside the name.",
            "Speichern Sie Orte über das Symbol neben dem Namen.",
          )}
        </p>
      )}
      <div className="mt-5 grid gap-x-10 lg:grid-cols-2">
        {results.slice(0, limit).map((place) => {
          const saved = favorites.includes(place.id);
          const peak = ["Planina", "Jezero"].includes(place.group);
          return (
            <article key={place.id} className="flex min-w-0 flex-col gap-4 border-t py-6 sm:flex-row">
              {place.image && (
                <div className="photo-mark relative shrink-0 self-start max-sm:w-full">
                  <BundledImage
                    src={place.image}
                    alt={place.name}
                    className="h-44 w-full rounded-lg object-cover sm:h-36 sm:w-36"
                    sizes="(min-width:640px) 144px,100vw"
                  />
                </div>
              )}
              <div className="min-w-0 flex-1 break-words">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-serif text-2xl font-semibold">{t(place.name)}</h3>
                  <button
                    className="grid size-11 shrink-0 place-items-center text-forest"
                    onClick={() => toggle(place.id)}
                    aria-pressed={saved}
                    aria-label={t("Omiljeno", "Favorite", "Favorit") + " · " + place.name}
                  >
                    {saved ? <BookmarkCheck /> : <Bookmark />}
                  </button>
                </div>
                <p className="whitespace-pre-line text-sm leading-relaxed">{place.description}</p>
                <div className="mt-3 flex flex-wrap gap-5 text-sm font-medium text-forest">
                  <a
                    className="inline-flex items-center gap-2"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={
                      "https://www.google.com/maps/" +
                      (peak ? "search/?api=1&query=" : "dir/?api=1&destination=") +
                      place.destination
                    }
                  >
                    <Navigation size={16} />
                    {peak ? "Google Maps" : t("Navigacija", "Directions", "Route")}
                  </a>
                  {place.link && (
                    <a className="underline" href={place.link}>
                      {t("Detalji", "Details", "Details")}
                    </a>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {results.length > limit && (
        <button className="py-3 font-semibold text-forest underline" onClick={() => setLimit(limit + 6)}>
          {t("Prikaži još", "Show more", "Mehr anzeigen")}
        </button>
      )}
    </section>
  );
}

function Media({ item }: { item: Entry }) {
  const { t } = useLanguage();
  const [value, setValue] = useState(50);
  const image = safeLink(item.details.image),
    url = safeLink(item.details.url);
  return (
    <figure className="space-y-3">
      <figcaption className="font-serif text-2xl font-semibold">{t(item.title)}</figcaption>
      {item.kind === "video" && url && (
        <video className="w-full rounded-xl" controls preload="metadata" src={url} aria-label={item.title} />
      )}
      {item.kind === "comparison" && image && url && (
        <>
          <div className="photo-mark relative aspect-video overflow-hidden rounded-xl">
            <SmartImage src={url} className="size-full object-cover" alt={t("Poslije", "After", "Nachher")} />
            <SmartImage
              src={image}
              className="absolute inset-0 size-full object-cover"
              alt={t("Prije", "Before", "Vorher")}
              style={{ clipPath: "inset(0 " + (100 - value) + "% 0 0)" }}
            />
            <span className="absolute inset-y-0 w-0.5 bg-white" style={{ left: value + "%" }} />
          </div>
          <label className="flex items-center gap-3">
            {t("Prije", "Before", "Vorher")}
            <input
              type="range"
              aria-label="Uporedi fotografije"
              className="min-w-0 flex-1 accent-forest"
              value={value}
              onChange={(e) => setValue(+e.target.value)}
            />
            {t("Poslije", "After", "Nachher")}
          </label>
        </>
      )}
      {item.kind === "panorama" && image && (
        <>
          <div className="photo-mark relative h-72 overflow-hidden rounded-xl" role="img" aria-label={item.title}>
            {[0, 1].map((n) => (
              <SmartImage
                key={n}
                src={image}
                alt=""
                className="absolute h-full w-[300%] max-w-none"
                style={{ left: n * 300 - value * 3 + "%" }}
              />
            ))}
          </div>
          <label className="flex items-center gap-4">
            {Math.round(value * 3.6)}°
            <input
              className="min-w-0 flex-1 accent-forest"
              aria-label="Okreni panoramu"
              type="range"
              value={value}
              onChange={(e) => setValue(+e.target.value)}
            />
          </label>
        </>
      )}
      <p>{t(item.body, item.details.en, item.details.de)}</p>
    </figure>
  );
}
export function MediaGallery() {
  const media = useClub().filter((e) => ["video", "comparison", "panorama"].includes(e.kind));
  if (!media.length) return null;
  return (
    <section className="container mx-auto max-w-4xl space-y-10 px-4 py-10">
      {media.map((item) => (
        <Media item={item} key={item.id} />
      ))}
    </section>
  );
}
