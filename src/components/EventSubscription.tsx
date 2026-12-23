import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "./ui/button";

export function EventSubscription({ eventId }: { eventId: string }) {
  const key = "ognjiste-follow-" + eventId;
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!("PushManager" in window && "Notification" in window && navigator.serviceWorker)) return null;
  async function toggle() {
    setBusy(true);
    setError("");
    try {
      if (token) {
        const { error } = await supabase.rpc("unfollow_event", { p_token: token });
        if (error) throw error;
        localStorage.removeItem(key);
        setToken(null);
        return;
      }
      if ((await Notification.requestPermission()) !== "granted") throw Error();
      const worker = await navigator.serviceWorker.getRegistration();
      if (!worker?.active) throw Error();
      const subscription =
        (await worker.pushManager.getSubscription()) ??
        (await worker.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: import.meta.env.VITE_VAPID_PUBLIC_KEY,
        }));
      const { endpoint, keys } = subscription.toJSON();
      const { data, error } = await supabase.rpc("follow_event", {
        p_event: eventId,
        p_endpoint: endpoint,
        p_key: keys.p256dh,
        p_auth: keys.auth,
      });
      if (!data || error) throw Error();
      try {
        localStorage.setItem(key, data);
      } catch {
        await supabase.rpc("unfollow_event", { p_token: data });
        throw Error();
      }
      setToken(data);
    } catch {
      setError("Postavke nisu sačuvane. Provjerite dozvolu za obavještenja i vezu s internetom.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <Button
        variant="outline"
        className="h-auto min-h-11 whitespace-normal"
        disabled={busy}
        onClick={() => void toggle()}
      >
        {token ? "Isključi obavještenja za događaj" : "Obavijesti me o izmjenama na ovom uređaju"}
      </Button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
