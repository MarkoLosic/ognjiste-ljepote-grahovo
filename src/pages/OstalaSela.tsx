import { ShareButton } from "@/components/ShareButton";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { useSEO } from "@/lib/seo";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { BundledImage } from "@/components/ui/BundledImage";
import { otherVillages, type Village } from "@/data/villages";
import { useVillageImages } from "@/hooks/useVillageImages";
import { matchesName, placeSlug } from "@/lib/placeSearch";
import { Input } from "@/components/ui/input";

export default function OstalaSela() {
  useSEO({
    title: "Ostala sela opštine Bosansko Grahovo",
    description:
      "Pregled svih 32 naselja opštine Bosansko Grahovo — kratki istorijski opisi i prirodne karakteristike grahovskih sela.",
    path: "/ostala-sela",
  });
  const villageTrigger = useRef<HTMLButtonElement>(null);
  const { hash } = useLocation();
  const navigate = useNavigate();
  const selected = otherVillages.find(village => "#" + placeSlug(village.name) === hash);
  const imageMap = useVillageImages();
  const [query, setQuery] = useState("");
  const filteredVillages = otherVillages.filter(village => matchesName(village.name, query));
  const resolveImage = (v: Village) => imageMap[v.name] ?? v.image;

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
            <Link
              to="/grad-i-sela"
              className="inline-flex items-center gap-2 text-primary hover:text-primary/80 mb-6 text-sm font-medium"
            >
              <ArrowLeft className="w-4 h-4" /> Nazad na Grad i sela
            </Link>
            <h1 className="font-serif text-4xl md:text-5xl font-bold text-foreground mb-6">
              Ostala sela opštine Bosansko Grahovo
            </h1>
            <p className="text-muted-foreground text-lg leading-relaxed">
              Opština Bosansko Grahovo broji 32 naseljena mjesta. Pored sela
              prikazanih na stranici "Grad i sela", evo ostalih naselja koja
              čine bogatu zajednicu grahovskog kraja. Kliknite na karticu za
              detaljniji prikaz.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Villages Grid */}
      <section className="section-padding">
        <div className="container mx-auto px-4">
          <div className="mx-auto mb-8 max-w-lg">
            <Input type="search" aria-label="Pretraži sela" placeholder="Pretraži sela po nazivu"
              value={query} onChange={(event) => setQuery(event.target.value)} className="h-12 bg-card text-base" />
            {!filteredVillages.length && <p role="status" className="mt-4 text-center">Nema sela s tim nazivom. Pokušajte s kraćim upitom.</p>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            {filteredVillages.map((village, index) => (
              <motion.button
                key={village.name}
                type="button"
                onClick={(event) => {
                  villageTrigger.current = event.currentTarget;
                  navigate("/ostala-sela#" + placeSlug(village.name), { replace: true });
                }}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: (index % 6) * 0.05 }}
                className="card-nature group text-left flex flex-col overflow-hidden cursor-pointer hover:shadow-xl transition-shadow focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              >
                <div className="relative h-48 overflow-hidden">
                  <BundledImage
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    src={resolveImage(village)}
                    alt={`Selo ${village.name}`}
                    loading="lazy"
                    width={1024}
                    height={768}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <h2 className="font-serif text-xl font-semibold text-foreground mb-2">
                    {village.name}
                  </h2>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {village.description}
                  </p>
                  <span className="mt-4 text-primary text-sm font-medium">
                    Detaljnije →
                  </span>
                </div>
              </motion.button>
            ))}
          </div>

          <p className="text-center text-muted-foreground text-sm mt-12 max-w-2xl mx-auto italic">
            Napomena: Lista obuhvata naselja u sastavu opštine Bosansko Grahovo.
            Imena i opisi mogu biti dopunjeni dodatnim podacima.
          </p>
        </div>
      </section>

      {/* Detail Modal */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && navigate("/ostala-sela", { replace: true })}>
        <DialogContent
          className="max-w-2xl max-h-[90dvh] p-0 overflow-y-auto"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            villageTrigger.current?.focus({ preventScroll: true });
          }}
        >
          {selected && (
            <>
              <div className="relative h-64 sm:h-80 w-full overflow-hidden">
                <BundledImage
                  sizes="(min-width: 672px) 672px, 100vw"
                  src={resolveImage(selected)}
                  alt={`Selo ${selected.name}`}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-8">
                <DialogHeader>
                  <DialogTitle className="font-serif text-2xl sm:text-3xl text-foreground">
                    {selected.name}
                  </DialogTitle>
                  <DialogDescription className="text-muted-foreground text-base leading-relaxed pt-2 whitespace-pre-line">
                    {selected.details}
                  </DialogDescription>
                </DialogHeader>
                <ShareButton path={"/ostala-sela" + hash} title={selected.name} />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
