import { useLocation } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Navigation, Upload, Trash2, Bookmark } from "lucide-react";
import { download, exportGPX, profile, readGPX, validTrack, type Track } from "@/lib/trails";
import type { Entry } from "@/lib/club";
import { usePublishedTrails } from "@/hooks/useClub";
import { useLanguage } from "@/lib/language";
import { SmartImage } from "./ui/SmartImage";
import { Button } from "./ui/button";

function TrailMap({ track }: { track: Track }) {
  const element = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    let disposed = false;
    let dispose: () => void;
    Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")])
      .then(([L]) => {
        if (disposed) return;
        const map = L.map(element.current!, { scrollWheelZoom: false, maxZoom: 18 });
        const route = L.polyline(
          track.map((line) => line.map(([lat, lon]) => L.latLng(lat, lon))),
          { color: "#a33813", weight: 5 },
        ).addTo(map);
        const [lat, lon] = track[0][0];
        L.circleMarker([lat, lon], { color: "white", fillColor: "#164734", fillOpacity: 1, radius: 8 })
          .bindTooltip("Polazište")
          .addTo(map);
        map.fitBounds(route.getBounds(), { padding: [24, 24], maxZoom: 16 });
        const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        });
        tiles.on("tileerror", () => setFailed(true)).on("tileload", () => setFailed(false));
        if (navigator.onLine) tiles.addTo(map);
        else setFailed(true);
        const observer = new ResizeObserver(() => map.invalidateSize());
        observer.observe(element.current!);
        dispose = () => {
          observer.disconnect();
          map.remove();
        };
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
      dispose?.();
    };
  }, [track]);
  return (
    <div className="relative isolate">
      <div ref={element} role="region" aria-label="Mapa staze" className="h-[42svh] min-h-64 rounded-xl" />
      {failed && (
        <p role="status" className="mt-2 text-sm">
          Podloga mape trenutno nije dostupna. Preuzmite GPX trag za svoj uređaj.
        </p>
      )}
    </div>
  );
}

const storage = "ognjiste-saved-trails";
function savedTrails(): Entry[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storage) || "[]");
    return Array.isArray(saved)
      ? saved.filter(item => item?.kind === "trail" && validTrack(item.details?.track))
      : [];
  } catch {
    return [];
  }
}

export function TrailExplorer() {
  const { t } = useLanguage();
  const published = usePublishedTrails();
  const [offline, setOffline] = useState(false);
  const [saved, setSaved] = useState<Entry[]>([]);
  const [personal, setPersonal] = useState<Entry>();
  const { search, hash } = useLocation();
  const [selected, setSelected] = useState(() => new URLSearchParams(search).get("staza") || "");
  const [error, setError] = useState("");
  useEffect(() => {
    setSaved(savedTrails());
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  useEffect(() => {
    setSelected(new URLSearchParams(search).get("staza") || "");
  }, [search]);
  // Private imports never unlock the public section. When connected, the server
  // list takes precedence over saved routes that an admin has withdrawn.
  const available = published.length > 0 || (offline && saved.some(entry => entry.publish_at));
  useEffect(() => {
    if (available && hash === "#staze") document.getElementById("staze")?.scrollIntoView();
  }, [available, hash]);
  const items = [
    ...published,
    ...saved.filter(s => (!s.publish_at || offline) && !published.some(p => p.id === s.id)),
    ...(personal && !saved.some((s) => s.id === personal.id) ? [personal] : []),
  ];
  const item = selected ? items.find((entry) => entry.id === selected) : items[0];
  const track = item?.details.track;
  const stats = useMemo(() => track && profile(track), [track]);
  const elevation = stats?.elevation;
  const stored = saved.some((entry) => entry.id === item?.id);
  if (!available) return null;

  function toggle() {
    try {
      const next = stored ? saved.filter((entry) => entry.id !== item.id) : [...saved, item];
      localStorage.setItem(storage, JSON.stringify(next));
      setSaved(next);
      if (stored && !published.some((p) => p.id === item.id) && personal?.id !== item.id) setSelected("");
      setError("");
    } catch {
      setError("Nema prostora za čuvanje. Preuzmite GPX datoteku.");
    }
  }
  async function open(file: File) {
    try {
      const track = await readGPX(file);
      const id = "local-" + crypto.randomUUID();
      setPersonal({
        id,
        kind: "trail",
        title: file.name,
        body: "Lični trag sa uređaja.",
        details: { track },
        publish_at: null,
        position: 0,
      });
      setSelected(id);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <section id="staze" className="container mx-auto scroll-mt-24 px-4 py-10 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-serif text-3xl font-semibold md:text-4xl">
          {t("Planinarske staze", "Hiking trails", "Wanderwege")}
        </h2>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-forest px-4 py-3 font-medium text-forest focus-within:ring-2">
          <Upload size={17} />
          {t("Otvori GPX", "Open GPX", "GPX öffnen")}
          <input
            className="sr-only"
            type="file"
            accept=".gpx"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void open(file);
            }}
          />
        </label>
      </div>
      {error && (
        <p className="mt-3 text-destructive" role="alert">
          {error}
        </p>
      )}
      {selected && !item && (
        <button className="py-3 underline" onClick={() => setSelected("")}>
          Tražena staza nije dostupna. Prikaži ostale staze
        </button>
      )}
      {!item && (
        <p className="mt-3 max-w-prose">
          {t(
            "Otvorite svoj GPX trag za pregled dužine, uspona i visinskog profila. Datoteka ostaje na vašem uređaju.",
            "Open a GPX track to view distance, ascent and elevation. The file stays on your device.",
            "Öffnen Sie einen GPX-Track für Strecke, Aufstieg und Höhenprofil. Die Datei bleibt auf Ihrem Gerät.",
          )}
        </p>
      )}
      {track && (
        <div className="mt-6 grid items-start gap-7 lg:grid-cols-[1fr_2fr]">
          <div className="min-w-0 space-y-4 break-words">
            {items.length > 1 && (
              <select
                aria-label="Odaberi stazu"
                className="h-11 w-full rounded-md border bg-card px-2"
                value={item.id}
                onChange={(e) => setSelected(e.target.value)}
              >
                {items.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title}
                  </option>
                ))}
              </select>
            )}
            <h3 className="font-serif text-2xl font-semibold">{item.title}</h3>
            {item.details.image && (
              <div className="photo-mark relative">
                <SmartImage
                  src={item.details.image}
                  alt={item.title}
                  className="max-h-52 w-full rounded-lg object-cover"
                />
              </div>
            )}
            <p className="whitespace-pre-line">{t(item.body, item.details.en, item.details.de)}</p>
            {stored && item.publish_at && !published.some((p) => p.id === item.id) && (
              <p className="font-medium">Sačuvana kopija na uređaju. Provjerite aktuelnost podataka.</p>
            )}
            <dl className="grid grid-cols-2 gap-y-3 border-y py-4 text-sm [&_dd]:text-lg [&_dd]:font-semibold">
              <div>
                <dt>{t("Dužina", "Distance", "Strecke")}</dt>
                <dd>{(stats.distance / 1000).toFixed(2)} km</dd>
              </div>
              {item.details.minutes && (
                <div>
                  <dt>{t("Trajanje", "Duration", "Dauer")}</dt>
                  <dd>{item.details.minutes} min</dd>
                </div>
              )}
              {elevation && (
                <>
                  <div>
                    <dt>{t("Uspon", "Ascent", "Aufstieg")}</dt>
                    <dd>{Math.round(elevation.ascent)} m</dd>
                  </div>
                  <div>
                    <dt>{t("Spust", "Descent", "Abstieg")}</dt>
                    <dd>{Math.round(elevation.descent)} m</dd>
                  </div>
                </>
              )}
              {item.details.difficulty && (
                <div>
                  <dt>{t("Težina", "Difficulty", "Schwierigkeit")}</dt>
                  <dd>{item.details.difficulty}</dd>
                </div>
              )}
            </dl>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => download("staza.gpx", exportGPX(track), "application/gpx+xml")}>
                <Download />
                GPX
              </Button>
              <Button variant="outline" onClick={toggle}>
                {stored ? <Trash2 /> : <Bookmark />}
                {stored
                  ? t("Ukloni kopiju", "Remove copy", "Kopie löschen")
                  : t("Sačuvaj offline", "Save offline", "Offline speichern")}
              </Button>
            </div>
            <a
              className="inline-flex items-center gap-2 font-medium text-forest underline"
              target="_blank"
              rel="noopener noreferrer"
              href={"https://www.google.com/maps/dir/?api=1&destination=" + track[0][0].slice(0, 2).join(",")}
            >
              <Navigation size={17} />
              {t("Navigacija do polazišta", "Directions to start", "Zum Startpunkt")}
            </a>
            <p className="text-sm text-muted-foreground">
              {t(
                "GPS trag i visine su informativni. Provjerite stanje staze kod organizatora prije polaska.",
                "Track and elevation are approximate. Check conditions with the organizer before setting out.",
                "Strecke und Höhen sind Richtwerte. Informieren Sie sich vor dem Aufbruch beim Veranstalter.",
              )}
            </p>
          </div>
          <div className="min-w-0 space-y-4">
            <TrailMap track={track} />
            {elevation ? (
              <figure>
                <figcaption className="flex flex-wrap justify-between text-sm">
                  <strong>{t("Visinski profil", "Elevation", "Höhenprofil")}</strong>
                  <span>
                    {Math.round(elevation.min)} – {Math.round(elevation.max)} m
                  </span>
                </figcaption>
                <svg
                  viewBox="0 0 600 110"
                  className="mt-2 h-32 w-full border-b border-forest/40 text-forest"
                  preserveAspectRatio="none"
                  aria-hidden
                >
                  {elevation.series.map((line, i) => (
                    <polyline
                      key={i}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                      points={line
                        .map(
                          (p) =>
                            (600 * p.distance) / stats.distance +
                            "," +
                            (105 -
                              (100 * (p.height - elevation.min)) / Math.max(1, elevation.max - elevation.min)),
                        )
                        .join(" ")}
                    />
                  ))}
                </svg>
                <div className="flex justify-between text-xs">
                  <span>0 km</span>
                  <span>{(stats.distance / 1000).toFixed(2)} km</span>
                </div>
              </figure>
            ) : (
              <p>Trag nema potpune podatke o visini.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
