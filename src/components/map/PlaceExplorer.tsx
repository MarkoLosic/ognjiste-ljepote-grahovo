import { useLanguage } from "@/lib/language";
import { useCallback, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Building2, ChevronRight, House, Mountain, Navigation, Search, Waves } from "lucide-react";
import { BundledImage } from "@/components/ui/BundledImage";
import { places, type Place } from "@/data/places";
import { matchesName, normalizeName } from "@/lib/placeSearch";
import { PlaceMap } from "./PlaceMap";

const categories = ["Sve", "Naselja", "Planine", "Jezera"] as const;
const icons = { Grad: Building2, Selo: House, Planina: Mountain, Jezero: Waves };
const colors = { Grad: "text-primary", Selo: "text-forest", Planina: "text-[#97411b]", Jezero: "text-[#126395]" };

export function PlaceExplorer({ images = {} }: { images?: Record<string, string> }) {
  const { t } = useLanguage();
  const categoryLabel = (key:string)=> t(key, { Sve:"All", Naselja:"Villages", Planine:"Mountains", Jezera:"Lakes" }[key],
    { Sve:"Alle", Naselja:"Orte", Planine:"Berge", Jezera:"Seen" }[key]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<typeof categories[number]>("Sve");
  const [selected, setSelected] = useState<Place | null>(null);
  const details = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const results = useMemo(() => places.filter(place => {
    const group = place.kind === "Planina" ? "Planine" : place.kind === "Jezero" ? "Jezera" : "Naselja";
    return (category === "Sve" || category === group) && matchesName(place.name, query);
  }), [query, category]);

  const select = useCallback((place: Place) => {
    setSelected(place);
    requestAnimationFrame(() => {
      details.current?.focus({ preventScroll: true });
      details.current?.scrollIntoView({ block: "nearest" });
    });
  }, []);

  const image = selected && (images[selected.name] || selected.image);
  const settlement = selected?.kind === "Selo" || selected?.kind === "Grad";
  const destination = selected?.coordinates.join(",");
  const mapsUrl = settlement
    ? "https://www.google.com/maps/dir/?api=1&destination=" + destination
    : "https://www.google.com/maps/search/?api=1&query=" + destination;

  return (
    <section id="mapa" aria-labelledby="map-title" className="scroll-mt-20 bg-cream pb-12 md:pb-16">
      <div className="container mx-auto px-4 md:px-6">
        <div className="grid overflow-hidden rounded-xl border border-border bg-card md:h-[580px] md:grid-cols-[320px_minmax(0,1fr)] lg:grid-cols-[370px_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)]">
          <div className="p-5 pb-0 md:p-6 md:pb-0">
            <h2 id="map-title" className="font-serif text-3xl font-semibold mb-4">{t("Mapa kraja","Regional map","Karte der Region")}</h2>
            <div className="relative">
              <Search size={18} className="absolute top-3.5 left-3 text-primary" />
              <input type="search" ref={search} value={query} aria-label="Pretraži lokacije" placeholder={t("Pronađi mjesto","Find a place","Ort suchen")}
                className="h-11 w-full rounded-md border bg-white pl-10 pr-3 text-base placeholder:text-slate-600 focus-visible:outline-forest"
                onChange={event => { setQuery(event.target.value); setSelected(null); }}
                onKeyDown={event => {
                  if (event.key !== "Enter" || !results.length) return;
                  const exact = results.find(place => normalizeName(place.name) === normalizeName(query));
                  select(exact ?? results[0]);
                }} />
            </div>
            <div role="group" aria-label="Vrsta lokacije" className="flex justify-between gap-1 mt-2 border-b">
              {categories.map(item => (
                <button key={item} type="button" aria-pressed={category === item}
                  className="border-b-2 border-transparent py-3 text-sm font-medium text-slate-600 hover:text-forest aria-pressed:border-forest aria-pressed:text-forest"
                  onClick={() => { setCategory(item); setSelected(null); }}>{categoryLabel(item)}</button>
              ))}
            </div>
          </div>

          <PlaceMap locations={results} selected={selected} onSelect={select} />

          {selected ? (
            <div ref={details} tabIndex={-1} className="overflow-y-auto overscroll-contain px-5 md:px-6 pb-6 focus:outline-none scroll-mt-20">
              <button type="button" className="inline-flex items-center gap-1 py-3 text-sm font-medium text-forest hover:underline"
                onClick={() => { setSelected(null); search.current?.focus(); }}>
                <ArrowLeft size={16} /> {t("Nazad na spisak","Back to list","Zurück zur Liste")}
              </button>
              {image && <div className="photo-mark relative">
                <BundledImage key={image} src={image} alt={selected.name} sizes="(min-width: 768px) 330px, 100vw" className="h-32 w-full rounded-md object-cover" />
              </div>}
              <h3 className="mt-3 font-serif text-2xl font-semibold">{t(selected.name)}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">{t(selected.description)}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-medium">
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-md bg-forest px-3 py-3 text-white hover:bg-primary">
                  <Navigation size={16} /> {settlement ? t("Navigacija","Directions","Route") : "Google Maps"}
                </a>
                {selected.href && <Link className="text-forest underline underline-offset-4" to={selected.href}>{t("Pročitaj više","Read more","Mehr lesen")}</Link>}
              </div>
            </div>
          ) : (
            <div className="min-h-0 px-5 md:px-6 flex flex-col">
              <p role="status" className="py-3 text-sm text-slate-600">{t("Broj lokacija","Locations","Orte")} · {results.length}</p>
              {results.length ? (
                <ul className="overflow-y-auto max-h-80 md:max-h-none pb-2">
                  {results.map(place => {
                    const Icon = icons[place.kind];
                    return (
                      <li key={place.name} className="border-b border-border/70 last:border-0">
                        <button type="button" onClick={() => select(place)}
                          className="w-full flex items-center text-left gap-3 py-3 px-1 hover:bg-forest/5 focus-visible:outline-offset-[-2px]">
                          <Icon size={19} className={colors[place.kind]} />
                          <span className="flex-1 text-[15px] font-medium">{t(place.name)}</span>
                          <ChevronRight size={16} className="text-slate-600" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="pb-6">
                  <p>Nema rezultata za ovu pretragu.</p>
                  <button type="button" className="mt-3 text-forest underline" onClick={() => { setQuery(""); setCategory("Sve"); }}>Prikaži sve lokacije</button>
                </div>
              )}
            </div>
          )}
        </div>
        <p className="mt-3 text-sm text-slate-600">
          Oznake prikazuju približan položaj mjesta. Za planine nisu označene staze ni polazišta.
          {" "}Koordinate prema <a className="underline" href="https://www.geonames.org/">GeoNames</a> (<a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
        </p>
      </div>
    </section>
  );
}
