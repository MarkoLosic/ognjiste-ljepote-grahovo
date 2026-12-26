import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { decisionLabels, isFull, reminderStatus, type ClubEvent, type Registration } from "@/lib/events";
import { normalizeName } from "@/lib/placeSearch";
import { AttendanceSheet } from "./AttendanceSheet";

type Filter = "all" | Registration["status"] | "unconfirmed";

function unconfirmed(person: Registration) {
  return Boolean(person.decision_id && !person.notification_sent_at);
}

async function notify(decisionId: string) {
  const uncertain = "Slanje e-maila nije potvrđeno. Provjerite status i pokušajte ponovo.";
  try {
    const { data, error } = await supabase.functions.invoke("notify-event-decision", { body: { decisionId } });
    if (error) return uncertain;
    switch (data?.state) {
      case "sent": return "E-mail je poslan.";
      case "busy": return "Slanje e-maila je u toku.";
      case "unconfigured": return "Slanje e-maila nije podešeno. Obavijestite učesnika ručno ili pokušajte nakon podešavanja.";
      case "refused": return "Servis nije prihvatio e-mail. Provjerite postavke i pokušajte ponovo.";
      case "stale": return "Događaj ili odluka više nisu aktuelni. Poruka nije poslana.";
      case "check_provider": return "Provjerite prethodno slanje u servisu Resend prije ručnog kontakta.";
      default: return uncertain;
    }
  } catch {
    return uncertain;
  }
}

export function EventRegistrations({ event, close }: { event: ClubEvent; close: () => void }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["events", "admin", "registrations", event.id],
    gcTime: 0,
    refetchInterval: 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const entries: Registration[] = [];
      for (;;) {
        const { data, error } = await supabase.from("event_registrations").select("*")
          .eq("event_id", event.id).order("created_at").order("id")
          .range(entries.length, entries.length + 499).abortSignal(signal);
        if (error) throw error;
        entries.push(...data);
        if (data.length < 500) break;
      }
      return entries.sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
    },
  });
  const full = isFull(event);
  const pending = data?.filter(person => person.status === "pending") ?? [];
  const approved = useMemo(() => data?.filter(person => person.status === "approved") ?? [], [data]);
  const showQueue = full || pending.some(person => person.joined_waitlist);
  const mayApprove = event.status === "published" && Date.parse(event.starts_at) > Date.now() && !full;
  const query = normalizeName(search);
  // Keep positions in the original, pending-first list when filtering the queue.
  const visible = (data ?? []).map((person, index) => ({ person, index })).filter(({ person }) => {
    const matchesStatus = filter === "all" || person.status === filter || (filter === "unconfirmed" && unconfirmed(person));
    if (!matchesStatus) return false;
    return !query || normalizeName(person.name).includes(query) || normalizeName(person.email).includes(query);
  });
  const canPrint = !busy && !isError && approved.length > 0 && approved.length === event.approved_count;

  async function decide(person: Registration, status: "approved" | "rejected" | "remove") {
    if (busy) return;
    if (status === "remove" && !confirm("Trajno obrisati prijavu za " + person.name + "?")) return;
    if (person.status === "approved" && status === "rejected" && !confirm("Povući odobrenje za " + person.name + "?")) return;
    setBusy(true);
    setMessage("");
    const table = supabase.from("event_registrations");
    const action = status === "remove" ? table.delete() : table.update({ status });
    const { data: saved, error } = await action.eq("id", person.id).eq("event_id", event.id)
      .eq("status", person.status).select("id, decision_id").single();
    if (error) {
      setMessage(error.message.includes("event_unavailable") ? "Događaj više ne prima učesnike."
        : error.message.includes("notification_in_progress") ? "Prethodna odluka se još šalje. Pokušajte ponovo za trenutak."
        : "Promjena nije sačuvana. Provjerite trenutni status prijave i pokušajte ponovo.");
    } else if (status === "remove") {
      setMessage("Prijava je obrisana.");
    } else {
      const result = person.name + " · " + decisionLabels[status] + ". ";
      setMessage(result + "Slanje e-maila…");
      const delivery = saved?.decision_id ? await notify(saved.decision_id) : "E-mail nije poslan.";
      setMessage(result + delivery);
    }
    await client.invalidateQueries({ queryKey: ["events"] });
    setBusy(false);
  }

  async function retry(person: Registration) {
    if (busy || !person.decision_id || person.notification_sent_at) return;
    setBusy(true);
    setMessage("Slanje e-maila…");
    setMessage(person.name + " · " + await notify(person.decision_id));
    await refetch();
    setBusy(false);
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl grid-cols-1 overflow-y-auto bg-card p-4 sm:p-6">
        <DialogTitle className="break-words pr-6 font-serif text-2xl">Prijave za {event.title}</DialogTitle>
        <DialogDescription>
          Odobreno {event.approved_count}{event.capacity ? " od " + event.capacity : ""}. Nakon odluke sistem pokušava poslati e-mail učesniku. Provjerite status slanja uz prijavu.
        </DialogDescription>
        {!mayApprove && <p className="text-sm">{full ? "Sva mjesta su popunjena." : "Odobravanje je dostupno samo za predstojeće objavljene događaje."}</p>}
        {showQueue && pending.length > 0 && (
          <p className="text-sm font-medium">
            Lista čekanja ({pending.length}) · Prijave su poredane po vremenu prijema.
            {mayApprove && " Oslobođeno mjesto potvrdite odabirom „Odobri“."}
          </p>
        )}
        {data && !isError && data.length > 0 && (
          <div className="space-y-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Pretraži prijave
                <Input className="mt-1" type="search" autoComplete="off" placeholder="Ime ili e-mail"
                  value={search} onChange={e => setSearch(e.target.value)} />
              </label>
              <label className="text-sm font-medium">Status prijave
                <select className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-base md:text-sm"
                  value={filter} onChange={e => setFilter(e.target.value as Filter)}>
                  <option value="all">Sve prijave ({data.length})</option>
                  <option value="pending">{showQueue ? "Lista čekanja" : "Čekaju odluku"} ({pending.length})</option>
                  <option value="approved">Odobrene ({approved.length})</option>
                  <option value="rejected">Odbijene i povučene ({data.length - pending.length - approved.length})</option>
                  <option value="unconfirmed">Nepotvrđeno slanje ({data.filter(unconfirmed).length})</option>
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span role="status">Prikazano {visible.length} od {data.length}</span>
                {(search || filter !== "all") && (
                  <button className="min-h-10 underline" onClick={() => { setSearch(""); setFilter("all"); }}>Poništi filtere</button>
                )}
              </div>
              {approved.length > 0 && (
                <Button variant="outline" disabled={!canPrint} onClick={() => window.print()}>
                  <Printer />Štampaj sve odobrene ({approved.length})
                </Button>
              )}
            </div>
            {approved.length !== event.approved_count && (
              <p className="text-sm" role="status">Broj odobrenih se promijenio. Sačekajte osvježavanje spiska prije štampe.</p>
            )}
          </div>
        )}
        <AttendanceSheet event={event} approved={canPrint ? approved : []} />
        {message && <p role="status" className="break-words font-medium">{message}</p>}
        {isPending ? <p role="status">Učitavanje prijava…</p>
          : isError ? <p role="alert">Prijave nisu učitane. <button className="underline" onClick={() => void refetch()}>Pokušaj ponovo</button></p>
          : !data.length ? <p>Još nema prijava.</p>
          : !visible.length ? <p>Nema prijava koje odgovaraju pretrazi i odabranom statusu.</p>
          : <ul className="divide-y">
            {visible.map(({ person, index }) => (
              <li key={person.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0 break-words">
                  <p translate="no" className="font-semibold">{person.name}</p>
                  <a className="text-sm text-forest underline" href={"mailto:" + encodeURIComponent(person.email).replace("%40", "@") + "?subject=" + encodeURIComponent(event.title)}>{person.email}</a>
                  <p className="mt-1 text-sm">{person.status === "pending" && showQueue
                    ? index === 0 && mayApprove ? "Prvi na redu za slobodno mjesto" : "Lista čekanja · " + (index + 1) + ". mjesto"
                    : person.approval_withdrawn ? "Odobrenje povučeno" : decisionLabels[person.status]}</p>
                  {person.status === "approved" && <p className="text-sm text-slate-700">{reminderStatus(event, person)}</p>}
                  {person.decision_id && (
                    <p className="mt-1 text-sm text-slate-700">
                      {person.notification_sent_at ? "E-mail poslan" : "Slanje e-maila nije potvrđeno"}
                    </p>
                  )}
                </div>
                <div className="flex min-w-0 flex-wrap gap-2">
                  {unconfirmed(person) && Date.parse(event.starts_at) > Date.now()
                    && (person.status !== "approved" || event.status === "published") &&
                    <Button variant="outline" disabled={busy} onClick={() => void retry(person)}>Ponovi slanje</Button>}
                  {person.status !== "approved" && <Button disabled={busy || !mayApprove} onClick={() => void decide(person, "approved")}>Odobri</Button>}
                  {person.status !== "rejected" && <Button variant="outline" disabled={busy} onClick={() => void decide(person, "rejected")}>
                    {person.status === "approved" ? "Povuci odobrenje" : "Odbij"}
                  </Button>}
                  <Button variant="ghost" className="text-red-800" disabled={busy} onClick={() => void decide(person, "remove")}>Obriši</Button>
                </div>
              </li>
            ))}
          </ul>}
      </DialogContent>
    </Dialog>
  );
}
