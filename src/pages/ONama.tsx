import { Honeypot, isBot, isRateLimited, PrivacyLink } from "@/components/Honeypot";
import {localPreview} from "@/lib/club";
import { useLanguage } from "@/lib/language";
import { Support } from "@/components/ClubSections";
import { useState } from "react";
import { motion } from "framer-motion";
import { Send, CheckCircle } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useSEO } from "@/lib/seo";
import { pageMetadata } from "@/lib/pageMetadata";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import heroImage from "@/assets/hero-mountains.jpg";
import { BundledImage } from "@/components/ui/BundledImage";
export default function ONama() {
  const { t } = useLanguage();
  useSEO(pageMetadata("/o-nama"));
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: ""
  });
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const { toast } = useToast();
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || submitted) return;
    if (localPreview) {
      toast({title:"Lokalni pregled",description:"Kontakt poruke su isključene tokom lokalne provjere."});
      return;
    }
    const message = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      subject: formData.subject.trim(),
      message: formData.message.trim(),
    };
    if (Object.values(message).some(value => !value)) {
      toast({ title: "Popunite sva polja", description: "Polja ne mogu sadržavati samo razmake.", variant: "destructive" });
      return;
    }

    if (isBot(e.currentTarget as HTMLFormElement)) {
      toast({ title: "Poruka nije poslana", description: "Pišite nam na ognjistebosanskograhovo@gmail.com.", variant: "destructive" });
      return;
    }

    setSending(true);
    // Visitors can insert messages, but only admins may read them back.
    const messageId = crypto.randomUUID?.();
    try {
      const { error } = await supabase.from("contact_messages").insert({ id: messageId, ...message });
      if (error) throw error;
    } catch (error) {
      toast({ title: "Poruka nije poslana", description: isRateLimited(error)
        ? "Previše poruka u kratkom vremenu. Pokušajte ponovo za sat vremena ili nas pozovite."
        : "Pokušajte ponovo kasnije.", variant: "destructive" });
      return;
    } finally {
      setSending(false);
    }

    setSubmitted(true);
    setFormData({ name: "", email: "", subject: "", message: "" });
    try {
      if (!messageId) throw new Error("Missing notification ID");
      const { error } = await supabase.functions.invoke("notify-contact-message", { body: { messageId } });
      if (error) throw error;
    } catch {
      toast({ title: "Poruka je sačuvana", description: "Email obavijest nije poslana. Administrator može vidjeti poruku u panelu." });
    }
  };
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };
  return <Layout>
      {/* Header */}
      <section className="section-padding bg-cream">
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
              {t("O nama","About us","Über uns")}
            </h1>
            <p className="text-muted-foreground text-lg leading-relaxed">
              {t("Upoznajte priču o Bosanskom Grahovu i zašto je ovo mjesto tako posebno.","Discover the story of Bosansko Grahovo and what makes it special.","Erfahren Sie, was Bosansko Grahovo so besonders macht.")}
            </p>
          </motion.div>
        </div>
      </section>

      {/* About Section */}
      <section className="section-padding">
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
              <h2 className="font-serif text-3xl md:text-4xl font-semibold text-foreground mb-6">
                {t("Naša priča","Our story","Unsere Geschichte")}
              </h2>
              <div className="space-y-4 text-muted-foreground leading-relaxed">
                <p>Planinarsko Ekološko Društvo "Ognjište Bosansko Grahovo" nastalo je iz ljubavi prema ovom posebnom kraju i želje da se njegova ljepota podijeli sa svijetom. Naš cilj je očuvati tradiciju, promovisati prirodne ljepote i povezati ljude sa korijenima.</p>
                <p>
                  Bosansko Grahovo je mjesto gdje se vrijeme čini usporenijim, gdje se
                  još uvijek cijene tradicionalne vrijednosti i gdje priroda vlada
                  u svojoj punoj ljepoti. Od veličanstvenih planina Dinare i Šatora,
                  preko zelenih dolina, do autentičnih sela - svaki kutak ovog kraja
                  priča svoju priču.
                </p>
                <p>
                  Pozivamo vas da otkrijete čari ovog skrivenog dragulja, da osjetite
                  toplinu lokalnog gostoprimstva i da se povežete s prirodom na način
                  koji je sve rjeđi u modernom svijetu.
                </p>
              </div>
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
              <BundledImage src={heroImage} alt="Pogled na Bosansko Grahovo" sizes="(min-width: 768px) 50vw, 100vw" loading="lazy" decoding="async" className="rounded-lg shadow-lg w-full h-[400px] object-cover" />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Contact Form Section */}
      <Support />
      <section id="kontakt" className="section-padding scroll-mt-16 md:scroll-mt-20 bg-cream">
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
        }} className="max-w-2xl mx-auto">
            <div className="text-center mb-10">
              <h2 className="font-serif text-3xl md:text-4xl font-semibold text-foreground mb-4">
                {t("Kontaktirajte nas","Contact us","Kontakt")}
              </h2>
              <p className="text-muted-foreground">
                Imate pitanje ili želite podijeliti svoju priču? Javite nam se!
              </p>
            </div>

            <motion.form onSubmit={handleSubmit} className="relative bg-card rounded-xl p-6 md:p-8 shadow-lg space-y-6" initial={{
            opacity: 0,
            y: 20
          }} whileInView={{
            opacity: 1,
            y: 0
          }} viewport={{
            once: true
          }} transition={{
            duration: 0.6,
            delay: 0.1
          }}>
              {submitted ? <motion.div initial={{
              opacity: 0,
              scale: 0.95
            }} animate={{
              opacity: 1,
              scale: 1
            }} role="status" className="text-center py-8">
                  <CheckCircle className="h-16 w-16 text-primary mx-auto mb-4" />
                  <h3 className="font-serif text-2xl font-semibold text-foreground mb-2">
                    Hvala vam!
                  </h3>
                    <p className="text-muted-foreground">
                    Vaša poruka je sačuvana. Javit ćemo vam se uskoro.
                  </p>
                </motion.div> : <>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="name">{t("Ime i prezime","Full name","Vor- und Nachname")}</Label>
                      <Input id="name" disabled={sending} maxLength={120} name="name" placeholder="Vaše ime" value={formData.name} onChange={handleChange} required className="bg-background" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" disabled={sending} maxLength={255} name="email" type="email" placeholder="vas@email.com" value={formData.email} onChange={handleChange} required className="bg-background" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="subject">{t("Naslov","Subject","Betreff")}</Label>
                    <Input id="subject" disabled={sending} maxLength={200} name="subject" placeholder="O čemu se radi?" value={formData.subject} onChange={handleChange} required className="bg-background" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="message">{t("Poruka","Message","Nachricht")}</Label>
                    <Textarea id="message" disabled={sending} maxLength={5000} name="message" placeholder="Vaša poruka..." rows={5} value={formData.message} onChange={handleChange} required className="bg-background resize-none" />
                  </div>
                  <Honeypot />
                  <p className="text-sm text-muted-foreground">
                    {t("Podatke koristimo samo da vam odgovorimo.","We use your details only to reply to you.","Wir verwenden Ihre Angaben nur, um Ihnen zu antworten.")}{" "}
                    <PrivacyLink>{t("Privatnost","Privacy","Datenschutz")}</PrivacyLink>
                  </p>
                  <Button type="submit" disabled={sending} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 gap-2">
                    {sending ? "Slanje..." : <><Send className="h-4 w-4" /> {t("Pošalji","Send","Senden")}</>}
                  </Button>
                </>}
            </motion.form>
          </motion.div>
        </div>
      </section>
    </Layout>;
}
