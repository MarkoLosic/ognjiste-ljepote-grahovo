import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ActivityRecord {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  created_at: string;
}

export const ITEMS_PER_PAGE = 5;

export interface ActivitySnapshot {
  activities: ActivityRecord[];
  count: number;
}

function readPrerenderedActivities(): ActivitySnapshot | null {
  if (typeof document === "undefined") return null;
  const data = document.getElementById("prerender-data")?.textContent;
  if (!data) return null;
  try {
    const snapshot = JSON.parse(data);
    return Array.isArray(snapshot?.activities) && typeof snapshot.count === "number" ? snapshot : null;
  } catch {
    return null;
  }
}

export function useActivities(currentPage: number, initialData?: ActivitySnapshot) {
  const [prerendered] = useState(() => initialData ?? readPrerenderedActivities());
  return useQuery({
    queryKey: ["activities", currentPage],
    initialData: currentPage === 1 ? prerendered ?? undefined : undefined,
    retry: false,
    queryFn: async ({ signal }) => {
      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const { data, count, error } = await supabase
        .from("activities")
        .select("id, title, description, image_url, created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, from + ITEMS_PER_PAGE - 1)
        .abortSignal(signal);

      if (error) throw error;
      return { activities: data ?? [], count: count ?? 0 };
    },
  });
}

// Browsers with partial Bosnian locale data may display "M11" for November.
// Use the same calendar day and month names on the server and the client.
const dateFormatter = new Intl.DateTimeFormat("en", {
  timeZone: "Europe/Sarajevo",
  year: "numeric", month: "numeric", day: "numeric",
});
const months = ["januar", "februar", "mart", "april", "maj", "juni", "juli", "august", "septembar", "oktobar", "novembar", "decembar"];

export function formatActivityDate(dateString: string) {
  const parts = dateFormatter.formatToParts(new Date(dateString));
  const day = parts.find(part => part.type === "day").value;
  const month = parts.find(part => part.type === "month").value;
  const year = parts.find(part => part.type === "year").value;
  return `${day}. ${months[Number(month) - 1]} ${year}.`;
}
