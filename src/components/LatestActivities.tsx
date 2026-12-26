import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { BundledImage } from "@/components/ui/BundledImage";
import { useLanguage } from "@/lib/language";
import { formatActivityDate, useActivities, type ActivitySnapshot } from "@/hooks/useActivities";

export function LatestActivities({ initialData }: { initialData?: ActivitySnapshot }) {
  const { t } = useLanguage();
  const { data, isPending, isError, refetch } = useActivities(1, initialData);
  const activities = data?.activities.slice(0, 3) ?? [];

  return (
    <section className="bg-background py-14 md:py-20" aria-labelledby="latest-title">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
          <h2 id="latest-title" className="font-serif text-3xl font-semibold md:text-4xl">{t("Najnovije aktivnosti","Latest activities","Neueste Aktivitäten")}</h2>
          <Link to="/aktivnosti" className="inline-flex items-center gap-2 py-2 font-medium text-forest hover:underline">
            {t("Sve aktivnosti","All activities","Alle Aktivitäten")} <ArrowRight size={18} />
          </Link>
        </div>
        {isPending ? (
          <p role="status">Učitavanje aktivnosti…</p>
        ) : isError && !activities.length ? (
          <p role="alert">
            Aktivnosti se trenutno ne mogu učitati.{" "}
            <button type="button" className="font-medium text-forest underline" onClick={() => void refetch()}>Pokušaj ponovo</button>
          </p>
        ) : !activities.length ? (
          <div className="text-slate-700">
            <p>{t("Još nema objavljenih aktivnosti.","No activities have been published yet.","Es wurden noch keine Aktivitäten veröffentlicht.")}</p>
            <p className="mt-2">
              {t("Do tada nas pratite na mrežama:","Until then, follow us on:","Folgen Sie uns bis dahin auf:")}{" "}
              <a className="font-medium text-forest underline" href="https://www.facebook.com/Ognjiste.Bosansko.Grahovo/" target="_blank" rel="noopener noreferrer">Facebook</a>{" · "}
              <a className="font-medium text-forest underline" href="https://www.instagram.com/ognjiste.bosansko.grahovo/" target="_blank" rel="noopener noreferrer">Instagram</a>
            </p>
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {activities.map(activity => (
              <article key={activity.id} className="min-w-0">
                <Link className="group block" to={`/aktivnosti/${activity.id}`}>
                  <div className="photo-mark relative aspect-[16/9] overflow-hidden rounded-lg bg-muted/20">
                    <BundledImage sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" src={activity.image_url} alt="" className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105" />
                  </div>
                  <time dateTime={activity.created_at} className="mt-4 block text-sm text-slate-600">{formatActivityDate(activity.created_at)}</time>
                  <h3 className="mt-1 break-words font-serif text-2xl font-semibold leading-tight group-hover:text-forest group-hover:underline">
                    {activity.title}
                  </h3>
                </Link>
                {activity.description && <p className="mt-2 line-clamp-3 break-words leading-relaxed text-slate-700">{activity.description}</p>}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
