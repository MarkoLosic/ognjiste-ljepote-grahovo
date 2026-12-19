import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, Loader2 } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { SITE_BASE_URL, useSEO } from "@/lib/seo";

export interface ActivityRecord {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  created_at: string;
}

function getPrerenderedActivity(): ActivityRecord | null {
  if (typeof document === "undefined") return null;
  const data = document.getElementById("prerender-data")?.textContent;
  if (!data) return null;
  try {
    return JSON.parse(data) as ActivityRecord;
  } catch {
    return null;
  }
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("bs-BA", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Sarajevo",
  });
}

export default function Aktivnost({
  prerenderedActivity,
  activityId: prerenderedActivityId,
}: {
  prerenderedActivity?: ActivityRecord;
  activityId?: string;
}) {
  const { activityId: routeActivityId } = useParams();
  const activityId = prerenderedActivityId ?? routeActivityId ?? "";
  const initialActivity = prerenderedActivity ?? getPrerenderedActivity();
  const [activity, setActivity] = useState<ActivityRecord | null>(
    initialActivity?.id === activityId ? initialActivity : null,
  );
  const [loading, setLoading] = useState(!activity);

  useEffect(() => {
    let cancelled = false;
    if (initialActivity?.id !== activityId) {
      setActivity(null);
      setLoading(true);
    }
    void supabase
      .from("activities")
      .select("id, title, description, image_url, created_at")
      .eq("id", activityId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error("Error fetching activity:", error);
          if (initialActivity?.id !== activityId) setActivity(null);
        } else {
          setActivity(data ?? null);
        }
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activityId, initialActivity?.id]);

  useSEO({
    title: activity ? `${activity.title} — Ognjište Bosansko Grahovo` : "Aktivnost — Ognjište Bosansko Grahovo",
    description: activity?.description?.slice(0, 155) || "Aktivnosti Planinarsko Ekološkog Društva Ognjište Bosansko Grahovo.",
    path: `/aktivnosti/${activityId}`,
    image: activity?.image_url,
    type: "article",
    jsonLdId: "ld-activity",
    jsonLd: activity ? {
      "@context": "https://schema.org",
      "@type": "Article",
      mainEntityOfPage: `${SITE_BASE_URL}/aktivnosti/${activity.id}`,
      headline: activity.title,
      datePublished: activity.created_at,
      image: activity.image_url,
      description: activity.description ?? undefined,
      author: { "@type": "Organization", "@id": `${SITE_BASE_URL}/#organization` },
      publisher: { "@type": "Organization", "@id": `${SITE_BASE_URL}/#organization` },
    } : undefined,
  });

  return (
    <Layout>
      <article className="container mx-auto max-w-4xl px-4 py-12 md:py-20">
        <Button asChild variant="ghost" className="mb-8 -ml-3">
          <Link to="/aktivnosti"><ArrowLeft className="mr-2 h-4 w-4" />Sve aktivnosti</Link>
        </Button>
        {loading ? (
          <div className="flex min-h-[40vh] items-center justify-center" aria-label="Učitavanje aktivnosti">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : activity ? (
          <>
            <h1 className="mb-5 font-serif text-4xl font-bold leading-tight text-foreground md:text-5xl">{activity.title}</h1>
            <div className="mb-8 flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <time dateTime={activity.created_at}>{formatDate(activity.created_at)}</time>
            </div>
            <img src={activity.image_url} alt={activity.title} className="mb-8 aspect-[16/9] w-full rounded-xl object-cover" fetchPriority="high" />
            {activity.description && <div className="prose prose-lg max-w-none whitespace-pre-wrap text-foreground">{activity.description}</div>}
          </>
        ) : (
          <div className="py-16 text-center">
            <h1 className="mb-4 font-serif text-3xl font-bold">Aktivnost nije pronađena</h1>
            <p className="mb-6 text-muted-foreground">Ova objava možda više nije dostupna.</p>
            <Button asChild><Link to="/aktivnosti">Pogledaj sve aktivnosti</Link></Button>
          </div>
        )}
      </article>
    </Layout>
  );
}
