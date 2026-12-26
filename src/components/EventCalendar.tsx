import { useLanguage } from "@/lib/language";
import { EventTools } from "./EventTools";
import { clubEnabled } from "@/lib/club";
import { Honeypot, isBot, isRateLimited, PrivacyLink } from "./Honeypot";
import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, isSameMonth } from "date-fns";
import { de } from "date-fns/locale/de";
import { enGB } from "date-fns/locale/en-GB";
import { sr } from "date-fns/locale/sr";
import { bs } from "date-fns/locale/bs";
import { Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { formatActivityDate } from "@/hooks/useActivities";
import { availability, calendarDate, isFull, sarajevoToday, type ClubEvent } from "@/lib/events";

const Calendar = lazy(() => import("@/components/ui/calendar").then(module => ({ default: module.Calendar })));

type RegistrationProps = { event: ClubEvent; unavailable: boolean };

function RegistrationForm({ event, unavailable }: RegistrationProps) {
  const {t}=useLanguage();
  const client = useQueryClient();
  const [state, setState] = useState<"idle" | "open" | "saving" | "sent" | "waitlisted">("idle");
  const [error, setError] = useState("");
  const [receipt,setReceipt] = useState("");
  const closed = availability(event);
  const waiting = isFull(event);
  const action = waiting ? t("Prijavi se na listu čekanja","Join waiting list","Auf die Warteliste") : t("Prijavi se","Sign up","Anmelden");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state !== "open" || unavailable || availability(event)) return;
    if (isBot(e.currentTarget)) return setError("Prijava nije poslana. Javite se organizatoru.");
    const values = new FormData(e.currentTarget);
    const name = String(values.get("name")).trim();
    const email = String(values.get("email")).trim();
    if (name.length < 2) return setError("Unesite ime i prezime.");
    setState("saving");
    setError("");
    const args = {p_event_id: event.id, p_name:name, p_email:email};
    const result = clubEnabled ? await supabase.rpc("request_place",args) : await supabase.rpc("register_for_event",args);
    const {error} = result;
    const data = typeof result.data === "string" ? result.data : result.data?.state;
    if (!error && result.data && typeof result.data === "object") setReceipt(result.data.receipt ?? "");
    if (error || (data !== "received" && data !== "waitlisted")) {
      setError(isRateLimited(error) ? "Previše prijava u kratkom vremenu. Pokušajte ponovo za sat vremena."
        : error ? "Prijava nije poslana. Provjerite podatke i pokušajte ponovo."
        : data === "full" ? "Sva mjesta su popunjena." : "Prijave su zatvorene.");
      setState("open");
      if (!error) void client.invalidateQueries({ queryKey: ["events"] });
      return;
    }
    setState(data === "waitlisted" ? "waitlisted" : "sent");
    void client.invalidateQueries({ queryKey: ["events", "admin"] });
  }

  const ticket = receipt && <span className="mt-2 block break-all font-normal">
    {t("Sačuvajte privatni kod za otkazivanje prije napuštanja stranice. Važi samo kod prve prijave.","Save this private cancellation code before leaving. Only the original code works.","Speichern Sie den privaten Stornierungscode. Nur der erste Code ist gültig.")}
    <code className="mt-1 block select-all font-semibold">{receipt}</code>
  </span>;
  if (closed && (!receipt || event.status!=="published" || Date.parse(event.starts_at)<=Date.now())) return <p className="font-medium" role="status">{closed}</p>;
  if (state === "waitlisted") return (
    <p role="status" className="font-medium text-forest">
      Zahtjev za listu čekanja je zaprimljen. Ako se oslobodi mjesto, organizator odlučuje o prijavi.
      Za istu e-mail adresu važi prva prijava.{ticket}
    </p>
  );
  if (state === "sent") return (
    <p role="status" className="font-medium text-forest">
      {t("Prijava je zaprimljena. Učešće potvrđuje organizator. Za istu e-mail adresu važi prva prijava.","Request received. The organizer confirms participation. Only the first request per email counts.","Anmeldung eingegangen. Der Veranstalter bestätigt die Teilnahme. Nur die erste Anmeldung je E-Mail zählt.")}{ticket}
    </p>
  );
  if (unavailable) return null;
  if (state === "idle") return (
    <div className="space-y-3">
      {waiting && <p>Sva mjesta su popunjena. Možete se prijaviti na listu čekanja.</p>}
      <Button variant={waiting ? "outline" : "default"} className="h-11" onClick={() => setState("open")}
        aria-label={action + t(" za "," for "," für ") + event.title}>{action}</Button>
    </div>
  );
  return (
    <form onSubmit={submit} className="relative max-w-xl space-y-4 border-t pt-4">
      {waiting && <p className="font-medium">Prijava na listu čekanja ne garantuje mjesto.</p>}
      <p className="text-sm">{t("Organizator odobrava svaku prijavu. Ime i e-mail koristimo za organizaciju događaja, obavještenje o odluci i podsjetnik prije polaska. Spisak vide samo administratori društva.","The organizer approves each request. Only club administrators see names and emails for organizing the event, decisions and reminders.","Der Veranstalter bestätigt jede Anfrage. Nur die Vereinsverwaltung sieht Namen und E-Mail-Adressen für Organisation, Entscheidungen und Erinnerungen.")}{" "}<PrivacyLink>{t("Privatnost","Privacy","Datenschutz")}</PrivacyLink></p>
      <Honeypot />
      <fieldset disabled={state === "saving"} className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">{t("Ime i prezime","Full name","Vor- und Nachname")}
          <Input className="mt-1 bg-card" required name="name" autoComplete="name" minLength={2} maxLength={120} />
        </label>
        <label className="text-sm font-medium">E-mail
          <Input className="mt-1 bg-card" required name="email" autoComplete="email" type="email" maxLength={254} pattern=".+@.+[.].+" />
        </label>
      </fieldset>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={state === "saving"}>{state === "saving" ? "Slanje…" : waiting ? "Upiši me na listu čekanja" : t("Pošalji prijavu","Submit request","Anmeldung senden")}</Button>
        <Button disabled={state === "saving"} type="button" variant="ghost" onClick={() => { setState("idle"); setError(""); }}>{t("Odustani","Cancel","Abbrechen")}</Button>
      </div>
    </form>
  );
}

function RegistrationControls({ event, unavailable }: RegistrationProps) {
  const [revision,setRevision] = useState(0);
  return <>
    <RegistrationForm key={revision} event={event} unavailable={unavailable} />
    <EventTools event={event} onCancelled={()=>setRevision(current=>current+1)}/>
  </>;
}

function Schedule({ events, unavailable }: { events: ClubEvent[]; unavailable: boolean }) {
  const {t,language}=useLanguage();
  const today = sarajevoToday();
  const upcoming = events.find(event => event.status === "published" && Date.parse(event.starts_at) > Date.now());
  // A cached event can start while a visitor is filling in the form.
  const nextStart = upcoming && Date.parse(upcoming.starts_at);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!nextStart) return;
    const delay = Math.min(2_147_483_647, Math.max(0, nextStart - Date.now()));
    const timer = window.setTimeout(() => setTick(value => value + 1), delay);
    return () => window.clearTimeout(timer);
  }, [nextStart, tick]);

  const [month, setMonth] = useState(() => {
    const first = upcoming ?? events.find(event => Date.parse(event.starts_at) > Date.now());
    return first ? calendarDate(first.starts_local) : today;
  });
  const [day, setDay] = useState<Date>();
  const dates = new Set(events.map(event => event.starts_local.slice(0, 10)));
  const prefix = day ? format(day, "yyyy-MM-dd") : format(month, "yyyy-MM");
  const visible = events.filter(event => event.starts_local.startsWith(prefix));
  const changeMonth = (next: Date) => { setMonth(next); setDay(undefined); };
  return (
    <div className="mt-6 grid gap-6 md:grid-cols-[18rem_1fr] lg:gap-14">
      <div className="mx-auto w-full max-w-72">
        <Suspense fallback={<p role="status" className="min-h-72">Učitavanje datuma…</p>}>
          <Calendar mode="single" locale={{bs,en:enGB,de,sr}[language]} weekStartsOn={1} month={month} onMonthChange={changeMonth}
            today={today} selected={day} onSelect={setDay} showOutsideDays={false}
            labels={{ labelPrevious: () => t("Prethodni mjesec","Previous month","Vorheriger Monat"), labelNext: () => t("Sljedeći mjesec","Next month","Nächster Monat") }}
            disabled={date => !dates.has(format(date, "yyyy-MM-dd"))}
            className="w-full p-0" classNames={{
              months: "w-full", month: "w-full space-y-3",
              head_row: "grid grid-cols-7", row: "mt-1 grid grid-cols-7",
              caption_label: "font-semibold capitalize", nav_button: "h-9 w-9 inline-flex items-center justify-center hover:bg-muted/20",
              head_cell: "w-full text-sm text-slate-600", cell: "w-full text-center",
              day: "h-10 w-full text-sm font-semibold bg-forest/10 text-forest hover:bg-forest/20",
              day_today: "underline underline-offset-4", day_disabled: "!bg-transparent !text-slate-600 !font-normal",
              day_selected: "!bg-forest !text-white",
            }} />
        </Suspense>
        {day && <Button className="mt-2 w-full" variant="outline" onClick={() => setDay(undefined)}>Svi datumi u mjesecu</Button>}
        {upcoming && !isSameMonth(month, calendarDate(upcoming.starts_local)) && (
          <Button className="mt-2 w-full" variant="outline" onClick={() => changeMonth(calendarDate(upcoming.starts_local))}>Prvi naredni događaj</Button>
        )}
      </div>
      <div className="min-w-0 divide-y">
        {!visible.length && <p role="status" className="py-5 text-slate-700">{t("Za ovaj period nema najavljenih događaja.","No events announced for this period.","Für diesen Zeitraum sind keine Veranstaltungen angekündigt.")}</p>}
        {visible.map(event => (
          <article key={event.id} className="space-y-3 break-words py-6 first:pt-0">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-medium text-forest">
              <time className="inline-flex items-center gap-2" dateTime={event.starts_at}>
                <Clock size={16} /> {formatActivityDate(event.starts_at)} u {event.starts_local.slice(11, 16)}
              </time>
              <span className="inline-flex min-w-0 items-center gap-2"><MapPin className="shrink-0" size={16} /><span className="min-w-0">{event.location}</span></span>
            </div>
            <h3 className="font-serif text-2xl font-semibold md:text-3xl">{event.title}</h3>
            {event.description && <p className="max-w-prose whitespace-pre-line leading-relaxed">{event.description}</p>}
            {!unavailable && event.capacity !== null && !isFull(event) && !availability(event) && <p className="text-sm">Slobodna mjesta · {event.capacity - event.approved_count} od {event.capacity}</p>}
            <RegistrationControls event={event} unavailable={unavailable} />
          </article>
        ))}
      </div>
    </div>
  );
}

export function EventCalendar() {
  const {t}=useLanguage();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["events", "calendar"],
    retry: false,
    refetchInterval: 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from("events").select("*")
        .in("status", ["published", "cancelled"]).order("starts_at").abortSignal(signal);
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <section id="kalendar" aria-labelledby="event-title" className="scroll-mt-16 md:scroll-mt-20 bg-cream py-10 md:py-14">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="event-title" className="mb-3 font-serif text-3xl font-semibold md:text-4xl">{t("Kalendar događaja","Event calendar","Veranstaltungskalender")}</h2>
        {isPending && <p role="status">Učitavanje kalendara…</p>}
        {isError && (
          <p role="alert">
            Kalendar se ne može osvježiti. Prijave trenutno nisu dostupne.{" "}
            <button className="underline" onClick={() => void refetch()}>Pokušaj ponovo</button>
          </p>
        )}
        {!isPending && !isError && !data?.length && (
          <p role="status" className="text-muted-foreground">
            {t("Trenutno nema najavljenih događaja.", "No events are scheduled.", "Derzeit sind keine Veranstaltungen geplant.")}
          </p>
        )}
        {!!data?.length && <Schedule events={data} unavailable={isError} />}
      </div>
    </section>
  );
}
