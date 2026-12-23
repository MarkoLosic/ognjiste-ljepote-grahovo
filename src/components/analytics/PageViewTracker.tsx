import { localPreview } from "@/lib/club";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

const SESSION_KEY = "ognjiste-analytics-session";

function getSessionId() {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    // Blocked storage or an unavailable UUID API should never break navigation.
    return null;
  }
}

export function PageViewTracker() {
  const location = useLocation();

  useEffect(() => {
    if (localPreview || !navigator.onLine || location.pathname.startsWith("/admin") || location.pathname === "/login") return;
    const sessionId = getSessionId();
    if (!sessionId) return;
    let referrerOrigin: string | null = null;
    try {
      referrerOrigin = document.referrer ? new URL(document.referrer).origin : null;
    } catch {
      referrerOrigin = null;
    }
    void supabase.from("page_views").insert({
      session_id: sessionId,
      path: location.pathname.slice(0, 300),
      referrer_origin: referrerOrigin,
    }).then(({ error }) => {
      if (error) console.error("Could not record page view", error.message);
    });
  }, [location.pathname, location.search]);

  return null;
}
