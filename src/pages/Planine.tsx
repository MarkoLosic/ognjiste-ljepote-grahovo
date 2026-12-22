import { ShareButton } from "@/components/ShareButton";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Compass, TrendingUp, Sun, Wind } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { useSEO } from "@/lib/seo";
import { BundledImage } from "@/components/ui/BundledImage";
import { mountains } from "@/data/mountains";
import { placeSlug } from "@/lib/placeSearch";

// Used by the prerender script for JSON-LD.
// eslint-disable-next-line react-refresh/only-export-components
export { mountains };

export default function Planine() {
  useSEO({
    title: "Planine Bosanskog Grahova — Dinara, Šator, Uilica",
    description:
      "Vodič kroz planine grahovskog kraja: Dinara, Šator, Uilica, Jadovnik i Staretina — visine, opisi, znamenitosti i savjeti za posjet.",
    path: "/planine",
    jsonLdId: "ld-planine",
    jsonLd: mountains.map((m) => ({
      "@context": "https://schema.org",
      "@type": "TouristAttraction",
      name: m.name,
      description: m.description.slice(0, 200),
    })),
  });
  return (
    <Layout>
      {/* Header */}
      <section className="section-padding bg-cream">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h1 className="font-serif text-4xl md:text-5xl font-bold text-foreground mb-6">
              Planine Bosanskog Grahova
            </h1>
            <p className="text-muted-foreground text-lg leading-relaxed">
              Dinara i Šator - veličanstvene planine koje okružuju Bosansko Grahovo i nude 
              nezaboravna iskustva za ljubitelje prirode i planinare.
            </p>
            <Link to="/#vrijeme" className="mt-5 inline-flex items-center gap-2 text-forest font-medium hover:underline">
              <Sun size={18} /> Pogledaj vremensku prognozu
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Mountains Sections */}
      {mountains.map((mountain, index) => (
        <section
          key={mountain.name}
          id={placeSlug(mountain.name)}
          className={`section-padding scroll-mt-20 ${index % 2 === 0 ? "bg-background" : "bg-cream"}`}
        >
          <div className="container mx-auto px-4">
            <div className={`grid md:grid-cols-2 gap-12 items-center ${mountain.reverse ? "md:flex-row-reverse" : ""}`}>
              <motion.div
                initial={{ opacity: 0, x: mountain.reverse ? 30 : -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className={mountain.reverse ? "md:order-2" : ""}
              >
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-primary font-medium text-sm uppercase tracking-wider">
                    {mountain.altitude}
                  </span>
                  <ShareButton path={"/planine#" + placeSlug(mountain.name)} title={mountain.name} />
                </div>
                <h2 className="font-serif text-3xl md:text-4xl font-semibold text-foreground mb-6">
                  {mountain.name}
                </h2>
                <p className="text-muted-foreground leading-relaxed mb-6">
                  {mountain.description}
                </p>
                <div className="grid grid-cols-2 gap-4">
                  {mountain.highlights.map((highlight) => (
                    <div key={highlight} className="flex items-center gap-2 text-sm text-foreground">
                      <div className="w-2 h-2 rounded-full bg-primary" />
                      {highlight}
                    </div>
                  ))}
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, x: mountain.reverse ? -30 : 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className={mountain.reverse ? "md:order-1" : ""}
              >
                <div className="relative">
                  <BundledImage
                    sizes="(min-width: 768px) 50vw, 100vw"
                    src={mountain.image}
                    alt={`Planina ${mountain.name}`}
                    loading="lazy"
                    decoding="async"
                    className="rounded-lg shadow-lg w-full h-[400px] md:h-[500px] object-cover"
                  />
                  <div className={`absolute -bottom-4 ${mountain.reverse ? "-right-4" : "-left-4"} w-32 h-32 bg-accent/20 rounded-lg -z-10`} />
                </div>
              </motion.div>
            </div>
          </div>
        </section>
      ))}

      {/* Info Cards */}
      <section className="section-padding bg-primary text-primary-foreground">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-12"
          >
            <h2 className="font-serif text-3xl md:text-4xl font-semibold mb-4">
              Praktične informacije
            </h2>
            <p className="text-primary-foreground/80 max-w-2xl mx-auto">
              Sve što trebate znati prije odlaska na planine.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Compass, title: "Staze", desc: "Označene planinarske staze različitih težina" },
              { icon: TrendingUp, title: "Težina", desc: "Od laganog šetanja do zahtjevnog uspona" },
              { icon: Sun, title: "Sezona", desc: "Proljeće do jeseni idealno za posjet" },
              { icon: Wind, title: "Klima", desc: "Svježi planinski zrak i čista priroda" },
            ].map((item, index) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="bg-primary-foreground/10 rounded-lg p-6 text-center"
              >
                <item.icon className="h-10 w-10 mx-auto mb-4 text-primary-foreground/90" />
                <h3 className="font-serif text-lg font-semibold mb-2">{item.title}</h3>
                <p className="text-primary-foreground/70 text-sm">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </Layout>
  );
}
