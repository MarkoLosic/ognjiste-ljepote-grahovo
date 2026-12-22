import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { decisionLabels, isFull, reminderStatus, type ClubEvent, type Registration } from "@/lib/events";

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
  const showQueue = full || pending.some(person => person.joined_waitlist);
  const mayApprove = event.status === "published" && Date.parse(event.starts_at) > Date.now() && !full;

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
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto bg-card">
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
        {message && <p role="status" className="break-words font-medium">{message}</p>}
        {isPending ? <p role="status">Učitavanje prijava…</p>
          : isError ? <p role="alert">Prijave nisu učitane. <button className="underline" onClick={() => void refetch()}>Pokušaj ponovo</button></p>
          : !data.length ? <p>Još nema prijava.</p>
          : <ul className="divide-y">
            {data.map((person, index) => (
              <li key={person.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{person.name}</p>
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
                <div className="flex flex-wrap gap-2">
                  {person.decision_id && !person.notification_sent_at && Date.parse(event.starts_at) > Date.now()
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
