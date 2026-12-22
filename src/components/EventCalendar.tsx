import { lazy, Suspense, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, isSameMonth } from "date-fns";
import { bs } from "date-fns/locale/bs";
import { Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { formatActivityDate } from "@/hooks/useActivities";
import { availability, calendarDate, isFull, sarajevoToday, type ClubEvent } from "@/lib/events";

const Calendar = lazy(() => import("@/components/ui/calendar").then(module => ({ default: module.Calendar })));

function RegistrationForm({ event }: { event: ClubEvent }) {
  const client = useQueryClient();
  const [state, setState] = useState<"idle" | "open" | "saving" | "sent" | "waitlisted">("idle");
  const [error, setError] = useState("");
  const closed = availability(event);
  const waiting = isFull(event);
  const action = waiting ? "Prijavi se na listu čekanja" : "Prijavi se";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state !== "open" || closed) return;
    const values = new FormData(e.currentTarget);
    const name = String(values.get("name")).trim();
    const email = String(values.get("email")).trim();
    if (name.length < 2) return setError("Unesite ime i prezime.");
    setState("saving");
    setError("");
    const { data, error } = await supabase.rpc("register_for_event", {
      p_event_id: event.id, p_name: name, p_email: email,
    });
    if (error || (data !== "received" && data !== "waitlisted")) {
      setError(error ? "Prijava nije poslana. Provjerite podatke i pokušajte ponovo."
        : data === "full" ? "Sva mjesta su popunjena." : "Prijave su zatvorene.");
      setState("open");
      if (!error) void client.invalidateQueries({ queryKey: ["events"] });
      return;
    }
    setState(data === "waitlisted" ? "waitlisted" : "sent");
    void client.invalidateQueries({ queryKey: ["events", "admin"] });
  }

  if (closed) return <p className="font-medium" role="status">{closed}</p>;
  if (state === "waitlisted") return (
    <p role="status" className="font-medium text-forest">
      Zahtjev za listu čekanja je zaprimljen. Ako se oslobodi mjesto, organizator odlučuje o prijavi.
      Za istu e-mail adresu važi prva prijava.
    </p>
  );
  if (state === "sent") return (
    <p role="status" className="font-medium text-forest">
      Prijava je zaprimljena. Učešće potvrđuje organizator. Za istu e-mail adresu važi prva prijava.
    </p>
  );
  if (state === "idle") return (
    <div className="space-y-3">
      {waiting && <p>Sva mjesta su popunjena. Možete se prijaviti na listu čekanja.</p>}
      <Button variant={waiting ? "outline" : "default"} className="h-11" onClick={() => setState("open")}
        aria-label={action + " za " + event.title}>{action}</Button>
    </div>
  );
  return (
    <form onSubmit={submit} className="max-w-xl space-y-4 border-t pt-4">
      {waiting && <p className="font-medium">Prijava na listu čekanja ne garantuje mjesto.</p>}
      <p className="text-sm">Organizator odobrava svaku prijavu. Ime i e-mail koristimo za organizaciju događaja, obavještenje o odluci i podsjetnik prije polaska. Spisak vide samo administratori društva.</p>
      <fieldset disabled={state === "saving"} className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">Ime i prezime
          <Input className="mt-1 bg-card" required name="name" autoComplete="name" minLength={2} maxLength={120} />
        </label>
        <label className="text-sm font-medium">E-mail
          <Input className="mt-1 bg-card" required name="email" autoComplete="email" type="email" maxLength={254} pattern=".+@.+[.].+" />
        </label>
      </fieldset>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={state === "saving"}>{state === "saving" ? "Slanje…" : waiting ? "Upiši me na listu čekanja" : "Pošalji prijavu"}</Button>
        <Button disabled={state === "saving"} type="button" variant="ghost" onClick={() => { setState("idle"); setError(""); }}>Odustani</Button>
      </div>
    </form>
  );
}

function Schedule({ events }: { events: ClubEvent[] }) {
  const today = sarajevoToday();
  const upcoming = events.find(event => event.status === "published" && Date.parse(event.starts_at) > Date.now());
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
          <Calendar mode="single" locale={bs} weekStartsOn={1} month={month} onMonthChange={changeMonth}
            today={today} selected={day} onSelect={setDay} showOutsideDays={false}
            labels={{ labelPrevious: () => "Prethodni mjesec", labelNext: () => "Sljedeći mjesec" }}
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
        {!visible.length && <p role="status" className="py-5 text-slate-700">Za ovaj period nema najavljenih događaja.</p>}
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
            {event.capacity !== null && !isFull(event) && !availability(event) && <p className="text-sm">Slobodna mjesta · {event.capacity - event.approved_count} od {event.capacity}</p>}
            <RegistrationForm event={event} />
          </article>
        ))}
      </div>
    </div>
  );
}

export function EventCalendar() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["events", "calendar"],
    retry: false,
    refetchInterval: 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from("events").select("*")
        .in("status", ["published", "cancelled"]).order("starts_at").abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  return (
    <section id="kalendar" aria-labelledby="event-title" className="scroll-mt-16 md:scroll-mt-20 bg-cream py-10 md:py-14">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="event-title" className="mb-3 font-serif text-3xl font-semibold md:text-4xl">Kalendar događaja</h2>
        {isPending ? <p role="status">Učitavanje kalendara…</p>
          : isError && !data ? <p role="alert">Kalendar trenutno nije dostupan. <button className="underline" onClick={() => void refetch()}>Pokušaj ponovo</button></p>
          : <Schedule events={data} />}
      </div>
    </section>
  );
}
