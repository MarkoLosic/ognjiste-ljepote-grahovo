import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useClub } from "@/hooks/useClub";
import { calendarFile, googleCalendar } from "@/lib/calendarExport";
import { download } from "@/lib/trails";
import { clubEnabled, localPreview } from "@/lib/club";
import type { ClubEvent } from "@/lib/events";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/lib/language";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { EventSubscription } from "./EventSubscription";

type Props = { event: ClubEvent; onCancelled: () => void };
function CancelPlace({ event, onCancelled }: Props) {
  const { t } = useLanguage();
  const client = useQueryClient();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function cancel(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const code = String(new FormData(form).get("receipt")).trim();
    if (
      busy ||
      !confirm(
        t("Otkazati prijavu za ", "Cancel registration for ", "Anmeldung stornieren für ") + event.title + "?",
      )
    )
      return;
    setBusy(true);
    const { data, error } = await supabase.rpc("cancel_place", { p_receipt: code, p_event_id: event.id });
    setBusy(false);
    if (error || !data)
      return setMessage("Prijava nije otkazana. Provjerite kod prve prijave ili se javite organizatoru.");
    form.reset();
    onCancelled();
    setMessage(t("Prijava je otkazana.", "Registration cancelled.", "Anmeldung storniert."));
    void client.invalidateQueries({ queryKey: ["events"] });
  }
  return (
    <details className="text-sm">
      <summary className="cursor-pointer py-2 underline">
        {t("Otkaži svoju prijavu", "Cancel registration", "Anmeldung stornieren")}
      </summary>
      <form className="max-w-md space-y-3" onSubmit={cancel}>
        <label className="block">
          {t("Kod prve prijave", "Original code", "Erster Code")}
          <Input type="password" name="receipt" autoComplete="off" required maxLength={40} />
        </label>
        <Button disabled={busy} variant="outline">
          {t("Potvrdi otkazivanje", "Confirm cancellation", "Stornierung bestätigen")}
        </Button>
        {message && <p role="status">{message}</p>}
      </form>
    </details>
  );
}

export function EventTools({ event, onCancelled }: Props) {
  const { t } = useLanguage();
  const trail = useClub().find((e) => e.kind === "trail" && e.id === event.trail_id);
  const future = Date.parse(event.starts_at) > Date.now();
  const photos = useQuery({
    queryKey: ["event-photos", event.id],
    enabled: clubEnabled && !future && event.status === "published",
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("gallery_images")
        .select("id,image_url,alt_text")
        .eq("event_id", event.id)
        .order("position")
        .limit(12);
      if (error) throw error;
      return data;
    },
  });
  return (
    <>
      {trail && (
        <a className="block font-medium text-forest underline" href={"/planine?staza=" + trail.id + "#staze"}>
          Staza · {trail.title}
        </a>
      )}
      {photos.data?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {photos.data.map((image) => (
            <a key={image.id} href={"/galerija#foto-" + image.id}>
              <img
                className="size-24 rounded-md object-cover"
                loading="lazy"
                src={image.image_url}
                alt={image.alt_text || event.title}
              />
            </a>
          ))}
        </div>
      )}
      {future && event.status === "published" && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-x-5 text-sm font-medium text-forest underline underline-offset-4">
            <a className="py-2" href={googleCalendar(event)} target="_blank" rel="noopener noreferrer">
              Google Calendar
            </a>
            <button
              className="py-2"
              onClick={() => download("ognjiste.ics", calendarFile(event), "text/calendar;charset=utf-8")}
            >
              {t(
                "Apple i drugi kalendari (.ics)",
                "Apple and other calendars (.ics)",
                "Apple und andere Kalender (.ics)",
              )}
            </button>
          </div>
          {clubEnabled && <CancelPlace event={event} onCancelled={onCancelled} />}
          {!localPreview && clubEnabled && import.meta.env.VITE_VAPID_PUBLIC_KEY && (
            <EventSubscription eventId={event.id} />
          )}
        </div>
      )}
    </>
  );
}
