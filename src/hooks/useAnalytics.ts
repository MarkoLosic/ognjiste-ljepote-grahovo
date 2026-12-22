import { format } from "date-fns";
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
      const now = new Date();
      const fromDate = new Date(now);
      fromDate.setDate(fromDate.getDate() - 29);
      fromDate.setHours(0, 0, 0, 0);
      const daily = new Map<string, { sessions: Set<string>; pageviews: number }>();
      const paths = new Map<string, number>();
      const sessions = new Set<string>();
      let pageviews = 0;
      let total = 0;

      // PostgREST may cap the number of rows returned in one request.
      do {
        const { data: rows, count, error: queryError } = await supabase
          .from("page_views")
          .select("path, session_id, viewed_at", pageviews === 0 ? { count: "exact" } : {})
          .gte("viewed_at", fromDate.toISOString())
          .lte("viewed_at", now.toISOString())
          .order("viewed_at")
          .order("id")
          .range(pageviews, pageviews + 999);
        if (!active) return;
        if (queryError || !rows || (!rows.length && pageviews < total)) {
          setError("Nije moguće učitati statistiku posjeta.");
          setLoading(false);
          return;
        }

        if (pageviews === 0) total = count ?? rows.length;
        pageviews += rows.length;
        for (const row of rows) {
          const date = format(new Date(row.viewed_at), "yyyy-MM-dd");
          const bucket = daily.get(date) ?? { sessions: new Set<string>(), pageviews: 0 };
          bucket.sessions.add(row.session_id);
          bucket.pageviews += 1;
          daily.set(date, bucket);
          sessions.add(row.session_id);
          paths.set(row.path, (paths.get(row.path) ?? 0) + 1);
        }
      } while (pageviews < total);

      const days = Array.from({ length: 30 }, (_, index) => {
        const date = new Date(fromDate);
        date.setDate(date.getDate() + index);
        const key = format(date, "yyyy-MM-dd");
        const bucket = daily.get(key);
        return { date: key, pageviews: bucket?.pageviews ?? 0, visitors: bucket?.sessions.size ?? 0 };
      });
      setData({
        pageviews,
        visitors: sessions.size,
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
