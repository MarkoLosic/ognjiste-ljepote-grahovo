import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Droplets, Moon, Sun, Wind } from "lucide-react";
import { places, type Place } from "@/data/places";

const locations = places.filter(place => place.kind === "Grad" || place.kind === "Planina");
const weekdays = ["Ned", "Pon", "Uto", "Sri", "Čet", "Pet", "Sub"];
const days = 5;

type Series = (number | null)[];
type Forecast = {
  current: { time: string; temperature_2m: number; weather_code: number; is_day: number; wind_speed_10m: number };
  daily: {
    time: string[];
    temperature_2m_min: Series;
    temperature_2m_max: Series;
    weather_code: Series;
    precipitation_probability_max: Series;
  };
};

function readForecast(data: Forecast): Forecast {
  const { current, daily } = data ?? {};
  const list = (value: unknown, valid: (item: unknown) => boolean) =>
    Array.isArray(value) && value.length === days && value.every(valid);
  const numbers = [current?.temperature_2m, current?.weather_code, current?.is_day, current?.wind_speed_10m];
  const series = [daily?.temperature_2m_min, daily?.temperature_2m_max, daily?.weather_code, daily?.precipitation_probability_max];
  if (typeof current?.time !== "string" || !numbers.every(Number.isFinite) ||
    !list(daily?.time, item => typeof item === "string") ||
    !series.every(values => list(values, item => item === null || Number.isFinite(item))))
    throw new Error("Prognoza nije potpuna.");
  return data;
}

async function getForecast(place: Place, signal: AbortSignal) {
  const [latitude, longitude] = place.coordinates;
  const params = new URLSearchParams({
    latitude: String(latitude), longitude: String(longitude),
    current: "temperature_2m,weather_code,is_day,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "Europe/Sarajevo", forecast_days: String(days),
  });
  const response = await fetch("https://api.open-meteo.com/v1/forecast?" + params, { signal });
  if (!response.ok) throw new Error("Prognoza nije dostupna.");
  return readForecast(await response.json());
}

function condition(code: number | null, night = false) {
  if (code === null) return { Icon: Cloud, label: "Nema podataka" };
  if (code === 0) return { Icon: night ? Moon : Sun, label: "Vedro" };
  if (code <= 2) return { Icon: night ? CloudMoon : CloudSun, label: "Djelimično oblačno" };
  if (code === 3) return { Icon: Cloud, label: "Oblačno" };
  if (code <= 48) return { Icon: CloudFog, label: "Magla" };
  if (code >= 95) return { Icon: CloudLightning, label: "Grmljavina" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { Icon: CloudSnow, label: "Snijeg" };
  if ([56, 57, 66, 67].includes(code)) return { Icon: CloudRain, label: "Ledena kiša" };
  return { Icon: CloudRain, label: code >= 80 ? "Pljuskovi" : "Kiša" };
}

function temperature(value: number | null) {
  return value == null ? "–" : Math.round(value) + "°";
}

export function Weather() {
  const [location, setLocation] = useState(locations[0]);
  const { data, isError, refetch, isFetching } = useQuery({
    queryKey: ["forecast", location.name],
    queryFn: ({ signal }) => getForecast(location, signal),
    staleTime: 15 * 60_000,
    refetchInterval: 15 * 60_000,
    retry: 1,
  });
  const current = data?.current;
  const { Icon, label } = condition(current?.weather_code ?? null, !current?.is_day);

  return (
    <section id="vrijeme" aria-labelledby="weather-title" className="scroll-mt-16 md:scroll-mt-20 bg-primary text-primary-foreground">
      <div className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="weather-title" className="font-serif text-3xl font-semibold">Vremenska prognoza</h2>
          <select aria-label="Lokacija prognoze" value={location.name}
            className="h-11 rounded-md border-white/40 bg-primary px-3 font-medium text-white border focus-visible:outline-white"
            onChange={event => setLocation(locations.find(place => place.name === event.target.value)!)}>
            {locations.map(place => <option key={place.name}>{place.name}</option>)}
          </select>
        </div>
        {data ? (
          <div className="my-6 grid items-center gap-6 lg:grid-cols-[1fr_2fr]">
            <div className="flex items-center gap-4" aria-live="polite">
              <Icon className="size-10 shrink-0" strokeWidth={1.5} />
              <strong className="text-4xl font-medium tabular-nums">{temperature(current.temperature_2m)}C</strong>
              <div className="text-sm">
                <p>{label}</p>
                <p className="mt-1 flex items-center gap-1 text-white/85">
                  <Wind size={16} aria-label="Vjetar" /> {Math.round(current.wind_speed_10m)} km/h
                </p>
              </div>
            </div>
            <ol className="grid grid-cols-5 divide-x divide-white/20 text-center text-sm tabular-nums">
              {data.daily.time.map((date, i) => {
                const { Icon: DayIcon, label: description } = condition(data.daily.weather_code[i]);
                const chance = data.daily.precipitation_probability_max[i];
                return (
                  <li key={date} className="flex flex-col items-center gap-2">
                    <time dateTime={date}>{i === 0 ? "Danas" : weekdays[new Date(date).getUTCDay()]}</time>
                    <DayIcon role="img" aria-label={description} size={24} strokeWidth={1.5} />
                    <span className="flex flex-col gap-1 sm:flex-row sm:gap-2">
                      <strong>{temperature(data.daily.temperature_2m_max[i])}</strong>
                      <span className="text-white/75">{temperature(data.daily.temperature_2m_min[i])}</span>
                    </span>
                    <span className="flex items-center gap-0.5 text-xs text-white/85">
                      <Droplets aria-label="Vjerovatnoća padavina" size={13} /> {chance == null ? "–" : chance + "%"}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : !isError && <p role="status" className="py-8">Učitavanje prognoze…</p>}
        {isError && (
          <p role="alert" className="my-5">
            {data ? "Prognoza nije osvježena." : "Prognoza trenutno nije dostupna."}{" "}
            <button className="underline" disabled={isFetching} onClick={() => void refetch()}>Pokušaj ponovo</button>
          </p>
        )}
        <div className="flex flex-wrap justify-between gap-2 text-xs text-white/80">
          <span>{location.kind === "Planina" ? "Prognoza za područje planine. Uslovi na vrhu mogu se razlikovati." : "Temperature u °C i vjerovatnoća padavina"}</span>
          <span>{current && <time dateTime={current.time}>{current.time.slice(8, 10)}. {current.time.slice(5, 7)}. u {current.time.slice(11, 16)} · </time>}
            <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>
          </span>
        </div>
      </div>
    </section>
  );
}
