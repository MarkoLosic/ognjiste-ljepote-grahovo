import { usePublishedTrails } from "@/hooks/useClub";
import { RegionStats } from "@/components/RegionStats";
import { useLanguage } from "@/lib/language";
import { Weather } from "@/components/Weather";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { HeroButton } from "@/components/ui/HeroButton";
import { LOCAL_FAQ, useSEO } from "@/lib/seo";
import { pageMetadata } from "@/lib/pageMetadata";
import heroImage from "@/assets/hero-mountains.jpg";
import dinaraImage from "@/assets/dinara-new.jpg";
import preodacImage from "@/assets/preodac.jpg";
import koritaImage from "@/assets/korita.jpg";
import { BundledImage } from "@/components/ui/BundledImage";
import { LatestActivities } from "@/components/LatestActivities";
import type { ActivitySnapshot } from "@/hooks/useActivities";

export default function Home({ initialData }: { initialData?: ActivitySnapshot }) {
  const { t } = useLanguage();
  const hasTrails = usePublishedTrails().length > 0;
  useSEO(pageMetadata("/"));

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative min-h-[calc(100svh-4rem)] md:min-h-[calc(100svh-5rem)] py-24 flex items-center justify-center overflow-hidden">
        {/* Background Image */}
        <div className="photo-mark absolute inset-0">
          <BundledImage
            src={heroImage}
            alt="Planine Bosanskog Grahova - Dinara i Šator"
            eager
            decoding="async"
            width={1920}
            height={1080}
            className="w-full h-full object-cover"
          />
          <div 
            className="absolute inset-0"
            style={{ background: "var(--gradient-hero)" }}
          />
        </div>

        {/* Content */}
        <div className="relative z-10 container mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight max-w-5xl mx-auto text-center [text-wrap:balance]">
              Planinarsko Ekološko Društvo{" "}
              <span className="block mt-2">&quot;Ognjište Bosansko Grahovo&quot;</span>
            </h1>
          </motion.div>
          
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="text-xl md:text-2xl text-white/90 mb-10 max-w-2xl mx-auto font-light"
          >
            {t("Povratak prirodi i korijenima.","Back to nature and our roots.","Zurück zur Natur und unseren Wurzeln.")}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6 }}
            className="flex flex-wrap justify-center gap-4"
          >
            <HeroButton to="/galerija">
              {t("Istraži ljepote","Explore the gallery","Galerie entdecken")}
              <ArrowRight className="inline-block ml-2 h-5 w-5" />
            </HeroButton>
            <HeroButton to="/planine" variant="outline">
              {t("Upoznaj planine","Discover the mountains","Berge entdecken")}
            </HeroButton>
          </motion.div>
        </div>

        {/* Scroll Indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2"
        >
          <div className="w-6 h-10 border-2 border-primary-foreground/50 rounded-full flex items-start justify-center p-1">
            <motion.div
              animate={{ y: [0, 12, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="w-1.5 h-3 bg-primary-foreground/70 rounded-full"
            />
          </div>
        </motion.div>
      </section>

      <nav aria-label="Istraži kraj" className="container mx-auto flex flex-wrap justify-center gap-x-8 gap-y-2 px-4 py-5 text-sm font-semibold text-forest">
        {hasTrails && (
          <Link className="py-2 hover:underline" to="/planine#staze">{t("Planinarske staze","Hiking trails","Wanderwege")}</Link>
        )}
        <Link className="py-2 hover:underline" to="/grad-i-sela#vodic">{t("Turistički vodič","Visitor guide","Reiseführer")}</Link>
        <Link className="py-2 hover:underline" to="/o-nama#podrska">{t("Podržite Ognjište","Support Ognjište","Ognjište unterstützen")}</Link>
      </nav>
      <Weather />

      {/* Features Section */}
      <section className="section-padding bg-cream">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="font-serif text-3xl md:text-4xl font-semibold text-foreground mb-4">
              {t("Otkrijte naš kraj","Explore the region","Unsere Region entdecken")}
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              {t("Bosansko Grahovo je mjesto gdje se priroda, tradicija i gostoljubivost susreću u savršenom skladu.","Explore the landscapes, traditions and hospitality of Bosansko Grahovo.","Entdecken Sie die Natur, Traditionen und Gastfreundschaft von Bosansko Grahovo.")}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                image: dinaraImage,
                title: t("Planine","Mountains","Berge"),
                description: t("Dinara i Šator nude nezaboravno planinarenje i poglede koji oduzimaju dah.","Dinara and Šator offer memorable hikes and breathtaking views.","Dinara und Šator bieten unvergessliche Wanderungen und atemberaubende Ausblicke."),
                link: "/planine"
              },
              {
                image: preodacImage,
                title: t("Grad i sela","Town & villages","Stadt und Dörfer"),
                description: t("Upoznajte Bosansko Grahovo i okolna sela uz mapu i kratke opise.","Get to know Bosansko Grahovo and its villages with a map and short descriptions.","Lernen Sie Bosansko Grahovo und seine Dörfer mit Karte und kurzen Beschreibungen kennen."),
                link: "/grad-i-sela"
              },
              {
                image: koritaImage,
                title: t("Galerija","Gallery","Galerie"),
                description: t("Pogledajte ljepote našeg kraja kroz fotografije naših posjetitelja.","See the beauty of our region through our visitors’ photos.","Entdecken Sie die Schönheit unserer Region auf Fotos unserer Besucher."),
                link: "/galerija"
              }
            ].map((feature, index) => (
              <motion.div
                key={feature.link}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
              >
                <Link to={feature.link} className="block h-full card-nature overflow-hidden group">
                  <div className="photo-mark relative aspect-[16/10] overflow-hidden bg-muted/20">
                    <BundledImage
                      src={feature.image}
                      alt=""
                      sizes="(min-width: 768px) 33vw, calc(100vw - 2rem)"
                      className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
                    />
                  </div>
                  <div className="p-6">
                    <h3 className="mb-2 flex items-center justify-between gap-3 font-serif text-2xl font-semibold text-foreground group-hover:text-forest">
                      {feature.title}
                      <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0 text-forest transition-transform motion-safe:group-hover:translate-x-1" />
                    </h3>
                    <p className="leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <RegionStats/>
      <LatestActivities initialData={initialData} />

      <section className="section-padding bg-cream" aria-labelledby="local-faq-title">
        <div className="container mx-auto max-w-4xl px-4">
          <h2 id="local-faq-title" className="scroll-mt-24 mb-8 text-center font-serif text-3xl font-semibold text-foreground md:text-4xl">
            {t("Česta pitanja o Bosanskom Grahovu","Frequently asked questions","Häufige Fragen")}
          </h2>
          <div className="space-y-4">
            {LOCAL_FAQ.map(({ question, answer }) => (
              <details key={question} className="rounded-lg border border-border bg-background p-5">
                <summary className="cursor-pointer font-semibold text-foreground">{t(question)}</summary>
                <p className="mt-3 leading-relaxed text-muted-foreground">{t(answer)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="section-padding bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="font-serif text-3xl md:text-4xl font-semibold mb-6">
              {t("Imate pitanje?","Have a question?","Haben Sie Fragen?")}
            </h2>
            <p className="text-primary-foreground/80 mb-8 max-w-xl mx-auto">
              {t("Kontaktirajte nas i saznajte više o našem kraju i mogućnostima za posjet.","Contact us to learn more about our region and planning a visit.","Kontaktieren Sie uns und erfahren Sie mehr über unsere Region und Besuchsmöglichkeiten.")}
            </p>
            <HeroButton to="/o-nama#kontakt" variant="outline">
              {t("Kontaktirajte nas","Contact us","Kontakt")}
            </HeroButton>
          </motion.div>
        </div>
      </section>
    </Layout>
  );
}
