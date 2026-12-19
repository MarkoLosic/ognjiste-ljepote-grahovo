import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface AnalyticsDay {
  date: string;
  pageviews: number;
  visitors: number;
}

export interface AnalyticsSummary {
  pageviews: number;
  visitors: number;
  topPages: { path: string; views: number }[];
  days: AnalyticsDay[];
}

export function useAnalytics() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 29);
      fromDate.setHours(0, 0, 0, 0);
      const { data: rows, error: queryError } = await supabase
        .from("page_views")
        .select("path, session_id, viewed_at")
        .gte("viewed_at", fromDate.toISOString())
        .order("viewed_at", { ascending: true })
        .limit(10000);
      if (!active) return;
      if (queryError) {
        setError("Nije moguće učitati statistiku posjeta.");
        setLoading(false);
        return;
      }

      const daily = new Map<string, { sessions: Set<string>; pageviews: number }>();
      const paths = new Map<string, number>();
      for (const row of rows ?? []) {
        const date = new Date(row.viewed_at).toISOString().slice(0, 10);
        const bucket = daily.get(date) ?? { sessions: new Set<string>(), pageviews: 0 };
        bucket.sessions.add(row.session_id);
        bucket.pageviews += 1;
        daily.set(date, bucket);
        paths.set(row.path, (paths.get(row.path) ?? 0) + 1);
      }
      const days = Array.from({ length: 30 }, (_, index) => {
        const date = new Date(fromDate);
        date.setDate(date.getDate() + index);
        const key = date.toISOString().slice(0, 10);
        const bucket = daily.get(key);
        return { date: key, pageviews: bucket?.pageviews ?? 0, visitors: bucket?.sessions.size ?? 0 };
      });
      setData({
        pageviews: (rows ?? []).length,
        visitors: new Set((rows ?? []).map((row) => row.session_id)).size,
        topPages: [...paths].map(([path, views]) => ({ path, views })).sort((a, b) => b.views - a.views).slice(0, 8),
        days,
      });
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, []);

  return { data, loading, error };
}
