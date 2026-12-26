import { useLanguage } from "@/lib/language";
import { EventCalendar } from "@/components/EventCalendar";
import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { Calendar, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { BundledImage } from "@/components/ui/BundledImage";
import { Button } from "@/components/ui/button";
import { useSEO } from "@/lib/seo";
import { pageMetadata } from "@/lib/pageMetadata";
import { formatActivityDate, ITEMS_PER_PAGE, useActivities, type ActivitySnapshot } from "@/hooks/useActivities";

export default function Aktivnosti({ initialData }: { initialData?: ActivitySnapshot }) {
  const [currentPage, setCurrentPage] = useState(1);
  const { data, isPending, isError, refetch } = useActivities(currentPage, initialData);
  const activities = data?.activities ?? [];
  const totalCount = data?.count ?? 0;
  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  const { t } = useLanguage();
  useSEO(pageMetadata("/aktivnosti", activities));

  const goToPage = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderPageNumbers = () => {
    const pages: (number | string)[] = [];
    
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);
      
      if (currentPage > 3) {
        pages.push("...");
      }
      
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      
      for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) {
          pages.push(i);
        }
      }
      
      if (currentPage < totalPages - 2) {
        pages.push("...");
      }
      
      if (!pages.includes(totalPages)) {
        pages.push(totalPages);
      }
    }
    
    return pages;
  };

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative py-12 md:py-16 bg-gradient-to-b from-muted/50 to-background">
        <div className="container mx-auto px-4 text-center">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-4xl md:text-5xl lg:text-6xl font-serif font-bold text-foreground mb-6"
          >
            {t("Aktivnosti u Bosanskom Grahovu","Activities in Bosansko Grahovo","Aktivitäten in Bosansko Grahovo")}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto"
          >
            {t("Pratite naše aktivnosti i događaje u zajednici","Follow our outings and community events","Unsere Ausflüge und Veranstaltungen")}
          </motion.p>
        </div>
      </section>

      <EventCalendar />

      {/* Activities Section */}
      <section className="py-16 md:py-24">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="mb-6 font-serif text-3xl font-semibold md:text-4xl">{t("Objave društva","Club news","Vereinsnachrichten")}</h2>
          {isError && (
            <div role="alert" className="mb-8 space-y-4 text-center">
              <p>Nije moguće učitati aktivnosti. Provjerite internet vezu.</p>
              <Button variant="outline" onClick={() => void refetch()}>Pokušaj ponovo</Button>
              {currentPage > 1 && <Button onClick={() => goToPage(1)}>Prva stranica</Button>}
            </div>
          )}
          {isPending ? (
            <div className="flex justify-center items-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : isError && !activities.length ? null : activities.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-2"
            >
              <p className="text-muted-foreground text-lg">
                {t("Društvo još nema objava.","No club news yet.","Noch keine Vereinsnachrichten.")}
              </p>
            </motion.div>
          ) : (
            <>
              <div className="space-y-16">
                {activities.map((activity, index) => (
                  <motion.article
                    key={activity.id}
                    initial={{ opacity: 0, y: 40 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6, delay: index * 0.1 }}
                    className="bg-card rounded-2xl overflow-hidden shadow-lg border border-border/50 hover:shadow-xl transition-shadow duration-300"
                  >
                    {/* Image Section */}
                    <div className="photo-mark relative aspect-[16/9] md:aspect-[21/9] overflow-hidden">
                      <BundledImage
                        sizes="(min-width: 1152px) 1104px, 100vw"
                        src={activity.image_url}
                        alt={activity.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
                    </div>

                    {/* Stylish Divider */}
                    <div className="relative px-6 md:px-8">
                      <div className="flex items-center gap-4 -mt-px">
                        <div className="flex-1 h-px bg-gradient-to-r from-transparent via-primary/50 to-primary" />
                        <div className="w-3 h-3 rotate-45 bg-primary/20 border border-primary/50" />
                        <div className="flex-1 h-px bg-gradient-to-l from-transparent via-primary/50 to-primary" />
                      </div>
                    </div>

                    {/* Text Content Section */}
                    <div className="p-6 md:p-8 pt-6">
                      {/* Date Badge */}
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                        <Calendar className="h-4 w-4" />
                        <time dateTime={activity.created_at}>
                          {formatActivityDate(activity.created_at)}
                        </time>
                      </div>

                      {/* Title */}
                      <h2 className="text-2xl md:text-3xl font-serif font-bold text-foreground mb-4">
                        <Link className="hover:text-primary transition-colors" to={`/aktivnosti/${activity.id}`}>
                          {activity.title}
                        </Link>
                      </h2>

                      {/* Description */}
                      {activity.description && (
                        <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                          {activity.description}
                        </p>
                      )}
                    </div>
                  </motion.article>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                  className="flex items-center justify-center gap-2 mt-16"
                >
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    aria-label="Prethodna stranica"
                    className="h-10 w-10"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  
                  <div className="hidden sm:flex items-center gap-1">
                    {renderPageNumbers().map((page, index) => (
                      typeof page === "number" ? (
                        <Button
                          key={index}
                          variant={currentPage === page ? "default" : "outline"}
                          size="icon"
                          aria-current={currentPage === page ? "page" : undefined}
                          onClick={() => goToPage(page)}
                          className="h-10 w-10"
                        >
                          {page}
                        </Button>
                      ) : (
                        <span key={index} className="px-2 text-muted-foreground">
                          {page}
                        </span>
                      )
                    ))}
                  </div>
                  
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    aria-label="Sljedeća stranica"
                    className="h-10 w-10"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </motion.div>
              )}

              {/* Page info */}
              {totalPages > 1 && (
                <p className="text-center text-sm text-muted-foreground mt-4">
                  Stranica {currentPage} od {totalPages} ({totalCount} aktivnosti)
                </p>
              )}
            </>
          )}
        </div>
      </section>
    </Layout>
  );
}
