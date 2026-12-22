import { ShareButton } from "@/components/ShareButton";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, Loader2 } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatActivityDate, type ActivityRecord } from "@/hooks/useActivities";
import { SITE_BASE_URL, useSEO } from "@/lib/seo";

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
  const { data: activity, isPending, isError, refetch } = useQuery({
    queryKey: ["activity", activityId],
    initialData: initialActivity?.id === activityId ? initialActivity : undefined,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("activities")
        .select("id, title, description, image_url, created_at")
        .eq("id", activityId)
        .abortSignal(signal)
        .maybeSingle();
      // An invalid UUID in a shared link is a missing activity.
      if (error?.code === "22P02") return null;
      if (error) throw error;
      return data;
    },
  });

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
        {isPending ? (
          <div className="flex min-h-[40vh] items-center justify-center" aria-label="Učitavanje aktivnosti">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : isError && !activity ? (
          <div role="alert" className="py-16 text-center">
            <h1 className="mb-4 font-serif text-3xl font-bold">Nije moguće učitati aktivnost</h1>
            <Button onClick={() => void refetch()}>Pokušaj ponovo</Button>
          </div>
        ) : activity ? (
          <>
            <h1 className="mb-5 font-serif text-4xl font-bold leading-tight text-foreground md:text-5xl">{activity.title}</h1>
            <div className="mb-8 flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <time className="mr-auto" dateTime={activity.created_at}>{formatActivityDate(activity.created_at)}</time>
              <ShareButton path={"/aktivnosti/" + activity.id} title={activity.title} />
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
