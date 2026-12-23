import { toast } from "sonner";
import { useClub } from "@/hooks/useClub";
import { clubEnabled, localPreview } from "@/lib/club";
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { EventFields } from "@/integrations/supabase/types";
import type { ClubEvent } from "@/lib/events";

export function EventEditor({ item, close }: { item?: ClubEvent; close: () => void }) {
  const client = useQueryClient();
  const trails = useClub().filter(item=>item.kind==="trail");
  const [status, setStatus] = useState<EventFields["status"]>(item?.status ?? "draft");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const values = new FormData(e.currentTarget);
    const field = (key: string) => String(values.get(key) ?? "").trim();
    const event: EventFields = {
      ...(clubEnabled && {trail_id:field("trail") || null}),
      title: field("title"), location: field("location"), description: field("description"),
      starts_local: field("start"), status, registration_open: values.has("open"),
      capacity: field("capacity") ? Number(field("capacity")) : null,
    };
    if (!event.title || !event.location) return setError("Unesite naziv i mjesto okupljanja.");
    setError("");
    setSaving(true);
    const table = supabase.from("events");
    const write = item ? table.update(event).eq("id", item.id) : table.insert(event);
    const { error } = await write.select("id").single();
    if (error) {
      setSaving(false);
      setError(error.message.includes("events_capacity_limit") ? "Broj mjesta je manji od broja odobrenih prijava."
        : error.message.includes("events_valid_time") ? "Odaberite postojeće vrijeme nakon promjene sata."
        : "Događaj nije sačuvan. Provjerite podatke i pokušajte ponovo.");
      return;
    }
    if (!localPreview && clubEnabled && import.meta.env.VITE_VAPID_PUBLIC_KEY && item && status!=="draft" &&
      (item.starts_local.slice(0,16)!==event.starts_local || item.location!==event.location || item.status!==status)) {
      const result = await supabase.functions.invoke("notify-event-change",{body:{eventId:item.id}});
      if (result.error || result.data?.state!=="sent") toast.warning("Izmjene su sačuvane. Slanje obavještenja svim pretplatnicima nije potvrđeno.");
    }
    await client.invalidateQueries({ queryKey: ["events"] });
    close();
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) close(); }}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto bg-card">
        <DialogTitle className="font-serif text-2xl">{item ? "Uredi događaj" : "Novi događaj"}</DialogTitle>
        <DialogDescription>Objavljeni događaji prikazuju se u kalendaru na stranici „Aktivnosti“.</DialogDescription>
        <form onSubmit={save}>
          <fieldset disabled={saving} className="grid min-w-0 gap-4 text-sm font-medium sm:grid-cols-2 [&_input]:mt-1">
            <label className="sm:col-span-2">Naziv događaja
              <Input name="title" required maxLength={160} defaultValue={item?.title} />
            </label>
            <label className="min-w-0">Početak po vremenu u BiH
              <Input className="min-w-0" type="datetime-local" name="start" required defaultValue={item?.starts_local.slice(0, 16)} />
            </label>
            <label>Broj mjesta
              <Input type="number" name="capacity" placeholder="Bez ograničenja" min={Math.max(1, item?.approved_count ?? 0)} max={10000} defaultValue={item?.capacity ?? ""} />
            </label>
            <label className="sm:col-span-2">Mjesto okupljanja
              <Input name="location" required maxLength={240} defaultValue={item?.location} />
            </label>
            <label className="sm:col-span-2">Opis i upute za učesnike
              <Textarea className="mt-1 text-base sm:text-sm" name="description" maxLength={5000} defaultValue={item?.description} />
            </label>
            {clubEnabled && <label className="sm:col-span-2">Planinarska staza
              <select className="mt-1 h-11 w-full border bg-background px-2" name="trail" defaultValue={item?.trail_id ?? ""}>
                <option value="">Bez povezane staze</option>
                {item?.trail_id && !trails.some(t=>t.id===item.trail_id) && <option value={item.trail_id}>Zadrži postojeću stazu</option>}
                {trails.map(t=><option value={t.id} key={t.id}>{t.title}</option>)}
              </select></label>}
            <label>Status događaja
              <select className="mt-1 h-10 w-full border bg-background px-2" value={status} onChange={e => setStatus(e.target.value as EventFields["status"])}>
                <option value="draft">Nacrt</option>
                <option value="published">Objavljeno</option>
                {item && <option value="cancelled">Otkazano</option>}
              </select>
            </label>
            <label className="flex items-center gap-2 self-end py-2">
              <input name="open" type="checkbox" defaultChecked={item?.registration_open ?? true} className="size-5 accent-forest" />
              Primaj prijave
            </label>
            <p className="font-normal text-slate-700 sm:col-span-2">
              {status === "cancelled" ? "Događaj ostaje u kalendaru kao otkazan. Prijave se zatvaraju." :
                "Svaku prijavu odobrava administrator. Kad se mjesta popune, prijave prelaze na listu čekanja. Isključite „Primaj prijave“ da zatvorite i listu."}
            </p>
          </fieldset>
          {error && <p className="mt-3 text-red-800" role="alert">{error}</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" disabled={saving} onClick={close}>Odustani</Button>
            <Button disabled={saving}>{saving ? "Čuvanje…" : status === "draft" ? "Sačuvaj nacrt" :
              status === "published" && item?.status !== "published" ? "Objavi događaj" : "Sačuvaj izmjene"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
