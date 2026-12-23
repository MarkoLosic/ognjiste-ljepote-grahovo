import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatActivityDate } from "@/hooks/useActivities";
import { supabase } from "@/integrations/supabase/client";
import { eventLabels, isFull, missingEvents, type ClubEvent } from "@/lib/events";
import { EventEditor } from "./EventEditor";
import { EventRegistrations } from "./EventRegistrations";

export function EventManager() {
  const client = useQueryClient();
  const [editor, setEditor] = useState<ClubEvent | "new" | null>(null);
  const [reviewId, setReviewId] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const events = useQuery({
    queryKey: ["events", "admin", "list"],
    gcTime: 0,
    retry: false,
    refetchInterval: 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from("events")
        .select("*, pending:event_registrations(count)").eq("pending.status", "pending")
        .order("starts_at", { ascending: false }).abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const review = events.data?.find(item => item.id === reviewId);

  async function remove(item: ClubEvent) {
    if (!confirm("Trajno obrisati događaj „" + item.title + "“ i sve njegove prijave?")) return;
    setDeleting(true);
    setError("");
    const { error } = await supabase.from("events").delete().eq("id", item.id).select("id").single();
    if (error) setError("Događaj nije obrisan. Pokušajte ponovo.");
    await client.invalidateQueries({ queryKey: ["events"] });
    setDeleting(false);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="flex items-center gap-2"><CalendarDays size={21} />Događaji</CardTitle>
        <Button onClick={() => setEditor("new")} disabled={!events.data}><Plus />Novi događaj</Button>
      </CardHeader>
      <CardContent>
        {!!events.data?.length && <p className="mb-3 border-b pb-3 text-sm">
          Događaji · {events.data.length} · Objavljeno {events.data.filter(e=>e.status==="published").length}
          {" · Čeka odluku "}{events.data.reduce((sum,e)=>sum+(e.pending[0]?.count ?? 0),0)}
          {" · Odobrene prijave "}{events.data.reduce((sum,e)=>sum+e.approved_count,0)}
        </p>}
        {events.isPending && <p role="status">Učitavanje događaja…</p>}
        {events.isError && <p role="alert">
          {missingEvents(events.error) ? "Potrebno je primijeniti migraciju za događaje." : "Događaji trenutno nisu dostupni."}{" "}
          <button className="underline" onClick={() => void events.refetch()}>Pokušaj ponovo</button>
        </p>}
        {error && <p role="alert">{error}</p>}
        {events.data?.length === 0 && <p>Dodajte prvi događaj za kalendar na stranici „Aktivnosti“.</p>}
        <div className="divide-y">
          {events.data?.map(item => (
            <article key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div className="min-w-0 space-y-1 break-words">
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="text-sm">{formatActivityDate(item.starts_at)} u {item.starts_local.slice(11, 16)} · {item.location}</p>
                <p className="text-sm text-slate-700">
                  {eventLabels[item.status]} · Odobreno {item.approved_count}{item.capacity && " od " + item.capacity}
                  {!item.registration_open && " · Prijave zatvorene"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setReviewId(item.id)}>{isFull(item) ? "Lista čekanja" : "Prijave"} ({item.pending[0]?.count ?? 0})</Button>
                <Button variant="outline" onClick={() => setEditor(item)}>Uredi</Button>
                <Button variant="ghost" size="icon" aria-label={"Obriši događaj " + item.title} disabled={deleting} onClick={() => void remove(item)}><Trash2 /></Button>
              </div>
            </article>
          ))}
        </div>
        {editor && <EventEditor item={editor === "new" ? undefined : editor} close={() => setEditor(null)} />}
        {review && <EventRegistrations event={review} close={() => setReviewId(undefined)} />}
      </CardContent>
    </Card>
  );
}
