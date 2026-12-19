import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

const SESSION_KEY = "ognjiste-analytics-session";

function getSessionId() {
  let value = sessionStorage.getItem(SESSION_KEY);
  if (!value) {
    value = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, value);
  }
  return value;
}

export function PageViewTracker() {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname.startsWith("/admin") || location.pathname === "/login") return;
    let referrerOrigin: string | null = null;
    try {
      referrerOrigin = document.referrer ? new URL(document.referrer).origin : null;
    } catch {
      referrerOrigin = null;
    }
    void supabase.from("page_views").insert({
      session_id: getSessionId(),
      path: location.pathname.slice(0, 300),
      referrer_origin: referrerOrigin,
    }).then(({ error }) => {
      if (error) console.error("Could not record page view", error.message);
    });
  }, [location.key, location.pathname, location.search]);

  return null;
}
