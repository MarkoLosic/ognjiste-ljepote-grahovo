import { useLanguage } from "@/lib/language";
import { Guide } from "@/components/ClubSections";
import { ShareButton } from "@/components/ShareButton";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { useSEO } from "@/lib/seo";
import { pageMetadata } from "@/lib/pageMetadata";
import { BundledImage } from "@/components/ui/BundledImage";
import { detailedVillages, simpleVillages } from "@/data/featuredVillages";
import { useVillageImages } from "@/hooks/useVillageImages";
import { PlaceExplorer } from "@/components/map/PlaceExplorer";
import { placeSlug } from "@/lib/placeSearch";

export default function GradISela() {
  const { t } = useLanguage();
  const images = useVillageImages();
  useSEO(pageMetadata("/grad-i-sela"));
  return <Layout>
      {/* Header */}
      <section className="pt-10 pb-8 md:pt-14 md:pb-10 bg-cream">
        <div className="container mx-auto px-4">
          <motion.div initial={{
          opacity: 0,
          y: 20
        }} animate={{
          opacity: 1,
          y: 0
        }} transition={{
          duration: 0.6
        }} className="text-center max-w-3xl mx-auto">
            <h1 className="font-serif text-4xl md:text-5xl font-bold text-foreground mb-6">
              {t("Grad i sela Bosanskog Grahova","Bosansko Grahovo and its villages","Bosansko Grahovo und seine Dörfer")}
            </h1>
            <p className="text-muted-foreground text-lg leading-relaxed">
              {t("Istražite bogatu istoriju i autentičnu atmosferu Bosanskog Grahova i okolnih sela koja čuvaju tradiciju naših predaka.","Explore the history and traditions of Bosansko Grahovo and the surrounding villages.","Erkunden Sie die Geschichte und Traditionen von Bosansko Grahovo und den umliegenden Dörfern.")}
            </p>
          </motion.div>
        </div>
      </section>

      <PlaceExplorer images={images} />
      <Guide />

      {/* Town Center Section */}
      <section id="grad" className="section-padding scroll-mt-20">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div initial={{
            opacity: 0,
            x: -30
          }} whileInView={{
            opacity: 1,
            x: 0
          }} viewport={{
            once: true
          }} transition={{
            duration: 0.6
          }}>
              <span className="text-primary font-medium text-sm uppercase tracking-wider">
                Centar
              </span>
              <h2 className="font-serif text-3xl md:text-4xl font-semibold text-foreground mt-2 mb-6">
                Bosansko Grahovo
              </h2>
              <p className="text-muted-foreground leading-relaxed mb-4 text-base font-light text-left">
                Opština Bosansko Grahovo se nalazi na jugozapadnom dijelu BiH i obuhvata površinu od 780 kvadratnih kilometara, graniči sa opštinama Drvar, Glamoč, Livno, Kulen Vakuf u Bosni i Hercegovini i opštinama Srb, Knin i Kijevo u Republici Hrvatskoj, a od obale Jadranskog mora udaljena je 80km (Šibenik). Planine Dinara, Uilica, Jadovnik, Šator i Staretina sa padinama i poljima između njih čine grahovsku teritoriju sa nadmorskom visinom između 400m (selo Mračaj) i 1851 (Veliki bat na Dinari). Grahovska polja (Resenovačko, Pašića, Crnoluško i Ždralovac) na nadmorskoj visini od 708 – 873 m čine kotlinu koja se proteže od sjeverozapada ka jugoistoku u dužini od 45 km i širini od 10km. Na jugu je Ždralovac i Livanjsko polje do Livna, a na sjeveru iz resenovačkog polja pruža se prevoj prema Drvaru (Ploče 985 m nadmorske visine) i uvala ka Srbu. Prevoj preko Stožišta između Dinare i Uilice (Derala 965 m nadmorske visine) je prolaz na zapad prema Kninu, a Tičevska visoravan (1098 m nadmorske visine) je prolaz na istok ka Glamoču. Prva velika cesta kroz grahovski kraj gradi se 47. i 48. godine nove ere, a na podlozi ove ceste Austrougarske vlasti 1892. godine grade makadamsku cestu Strmica - Bosansko Grahovo – Drvar, koja se 1975. godine preuređenjem pretvara u magistralni put. Magistralni putevi povezuju Bosansko Grahovo sa Kninom (35 km), Drvarom (35 km) i Livnom (76 km). Područjem opštine Bosansko Grahovo prolazi željeznička pruga (Donji Tiškovac) Bosanski Novi – Knin u dužini od 1700 m sa željezničkom stanicom u Bosanskom Drenovcu. Grahovska naselja (32 naseljena mjesta) nalaze se na obodima polja povezana su asfaltnim putevima sa sjedištem opštine, a postavljena su tako da na najbolji način koriste prirodne pogodnosti. Naselja su na sunčanim i od vjetra i nepogoda zaštićenim planinskim padinama i uvalama, na granici plodnog zemljišta sa pašnjacima i šumom, odakle se na najbolji način eksploatišu prirodna bogatstva. Po svom geografskom položaju opština Bosansko Grahovo iako blizu Jadranskog mora ima kontinentalnu klimu sa dugim i jakim zimama i kratkim i toplim ljetima sa velikim brojem sunčanih dana u godini.
              </p>
            </motion.div>
            <motion.div initial={{
            opacity: 0,
            x: 30
          }} whileInView={{
            opacity: 1,
            x: 0
          }} viewport={{
            once: true
          }} transition={{
            duration: 0.6,
            delay: 0.1
          }} className="photo-mark relative">
              <BundledImage alt="Centar Bosanskog Grahova" sizes="(min-width: 768px) 50vw, 100vw" loading="lazy" decoding="async" className="rounded-lg shadow-lg w-full h-[400px] object-cover" src="/uploads/town-center.jpg" webpSrc="/uploads/town-center.webp" />
              <div className="absolute -bottom-4 -left-4 w-24 h-24 bg-primary rounded-lg -z-10" />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Detailed Villages Sections */}
      <section className="section-padding">
        <div className="container mx-auto px-4">
          <motion.div initial={{
          opacity: 0,
          y: 20
        }} whileInView={{
          opacity: 1,
          y: 0
        }} viewport={{
          once: true
        }} transition={{
          duration: 0.6
        }} className="text-center mb-16">
            <h2 className="font-serif text-3xl md:text-4xl font-semibold text-foreground mb-4">
              Okolna sela
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Upoznajte tradicionalna sela koja čuvaju duh prošlosti i nude autentično iskustvo života u planinama.
            </p>
          </motion.div>

          <div className="space-y-24">
            {detailedVillages.map((village) => <motion.div id={placeSlug(village.name)} key={village.name} initial={{
            opacity: 0
          }} whileInView={{
            opacity: 1
          }} viewport={{
            once: true,
            margin: "-100px"
          }} transition={{
            duration: 0.7
          }} className={`scroll-mt-24 grid md:grid-cols-2 gap-12 items-center ${village.reverse ? "md:grid-flow-dense" : ""}`}>
                <div className={village.reverse ? "md:col-start-2" : ""}>
                  <div className="flex items-center gap-4">
                    <span className="text-primary font-medium text-sm uppercase tracking-wider">Selo</span>
                    <ShareButton path={"/grad-i-sela#" + placeSlug(village.name)} title={village.name} />
                  </div>
                  <h3 className="font-serif text-2xl md:text-3xl font-semibold text-foreground mt-2 mb-6">
                    {village.name}
                  </h3>
                  <div className="text-muted-foreground leading-relaxed text-base font-light whitespace-pre-line">
                    {village.description}
                  </div>
                </div>
                <motion.div initial={{
              opacity: 0,
              x: village.reverse ? -30 : 30
            }} whileInView={{
              opacity: 1,
              x: 0
            }} viewport={{
              once: true
            }} transition={{
              duration: 0.6,
              delay: 0.2
            }} className={`photo-mark relative ${village.reverse ? "md:col-start-1 md:row-start-1" : ""}`}>
                  <BundledImage src={images[village.name] ?? village.image} alt={`Selo ${village.name}`} sizes="(min-width: 768px) 50vw, 100vw" loading="lazy" decoding="async" className="rounded-lg shadow-lg w-full h-[350px] md:h-[400px] object-cover" />
                  <div className={`absolute -bottom-4 ${village.reverse ? "-right-4" : "-left-4"} w-20 h-20 bg-accent/30 rounded-lg -z-10`} />
                </motion.div>
              </motion.div>)}
          </div>
        </div>
      </section>

      {/* Simple Villages Grid */}
      <section className="section-padding bg-cream">
        <div className="container mx-auto px-4">
          <motion.div initial={{
          opacity: 0,
          y: 20
        }} whileInView={{
          opacity: 1,
          y: 0
        }} viewport={{
          once: true
        }} transition={{
          duration: 0.6
        }} className="text-center mb-12">
            <h2 className="font-serif text-3xl md:text-4xl font-semibold text-foreground mb-4">
              Ostala sela
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Još nekoliko sela koja čine bogatu zajednicu grahovskog kraja.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {simpleVillages.map((village, index) => <motion.div className="scroll-mt-24" id={placeSlug(village.name)} key={village.name} initial={{
            opacity: 0,
            y: 20
          }} whileInView={{
            opacity: 1,
            y: 0
          }} viewport={{
            once: true
          }} transition={{
            duration: 0.6,
            delay: index * 0.1
          }}>
                <Link to={"/ostala-sela#" + placeSlug(village.name)} className="card-nature group block h-full hover:shadow-xl transition-shadow">
                  <div className="photo-mark relative h-48 overflow-hidden">
                    <BundledImage src={images[village.name] ?? village.image} alt={`Selo ${village.name}`} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                  </div>
                  <div className="p-5">
                    <h3 className="font-serif text-xl font-semibold text-foreground mb-2">
                      {village.name}
                    </h3>
                    <p className="text-muted-foreground text-sm leading-relaxed mb-3">
                      {village.description}
                    </p>
                    <span className="inline-flex items-center text-primary text-sm font-medium group-hover:gap-2 gap-1 transition-all">
                      Detaljnije <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </Link>
              </motion.div>)}
          </div>

          <motion.div initial={{
            opacity: 0,
            y: 20
          }} whileInView={{
            opacity: 1,
            y: 0
          }} viewport={{
            once: true
          }} transition={{
            duration: 0.6
          }} className="text-center mt-12">
            <Link to="/ostala-sela" className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors font-medium">
              Otkrijte sva ostala sela <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>

        </div>
      </section>
    </Layout>;
}
