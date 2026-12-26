import type { ReactNode } from "react";
import { Layout } from "@/components/layout/Layout";
import { useLanguage } from "@/lib/language";
import { pageMetadata } from "@/lib/pageMetadata";
import { useSEO } from "@/lib/seo";

const EMAIL = "ognjistebosanskograhovo@gmail.com";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-serif text-2xl font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export default function Privatnost() {
  const { t } = useLanguage();
  useSEO(pageMetadata("/privatnost"));
  return (
    <Layout>
      <article className="section-padding">
        <div className="container mx-auto max-w-3xl space-y-10 px-4 leading-relaxed text-muted-foreground">
          <header className="space-y-4">
            <h1 className="font-serif text-4xl font-bold text-foreground md:text-5xl">
              {t("Privatnost", "Privacy", "Datenschutz")}
            </h1>
            <p className="text-lg">
              Ovdje piše koje podatke ovaj sajt prikuplja, zašto i ko ih vidi. Za podatke je odgovorno Planinarsko
              Ekološko Društvo „Ognjište Bosansko Grahovo“, Maršala Tita bb, Bosansko Grahovo.
            </p>
          </header>

          <Section title="Kontakt forma">
            <p>
              Čuvamo ime, e-mail, naslov i tekst poruke da bismo vam mogli odgovoriti. Poruke vide administratori
              društva, a obavještenje o novoj poruci stiže im i e-mailom.
            </p>
          </Section>

          <Section title="Prijave na događaje">
            <p>
              Čuvamo ime i e-mail radi organizacije događaja, obavještenja o odluci i podsjetnika prije polaska. Spisak
              prijavljenih vide samo administratori društva. Za događaj mogu odštampati spisak s imenima, bez e-mail
              adresa.
            </p>
          </Section>

          <Section title="Zaštita od neželjenih poruka">
            <p>
              Broj slanja s jedne internet adrese je ograničen. Umjesto same adrese čuvamo njen šifrovani otisak.
              Otisci stariji od jednog sata brišu se pri sljedećem slanju neke forme.
            </p>
          </Section>

          <Section title="Statistika posjeta">
            <p>
              Bilježimo otvorenu stranicu, vrijeme, sajt s kojeg ste došli i nasumičnu oznaku posjete. Oznaka nestaje
              kad zatvorite karticu. Uz ove podatke ne upisujemo ime, e-mail ni internet adresu i ne koristimo ih za
              oglašavanje.
            </p>
          </Section>

          <Section title="Podaci u vašem pregledniku">
            <p>
              Izabrani jezik, tamni prikaz, omiljene lokacije i sačuvane staze ostaju u vašem pregledniku. Možete ih
              obrisati u njegovim postavkama. Sajt ne koristi reklamne kolačiće.
            </p>
          </Section>

          <Section title="Servisi koje koristimo">
            <ul className="list-disc space-y-2 pl-5">
              <li>Vercel objavljuje sajt, a Supabase čuva bazu podataka i fotografije.</li>
              <li>Resend šalje e-mail obavještenja.</li>
              <li>Open-Meteo daje vremensku prognozu.</li>
              <li>OpenStreetMap daje podlogu za mape.</li>
            </ul>
            <p>
              Kad preglednik učitava sadržaj s ovih servisa, oni vide vašu internet adresu. Linkovi prema drugim
              sajtovima, kao što su Facebook, Instagram i Google, imaju vlastita pravila.
            </p>
          </Section>

          <Section title="Koliko dugo čuvamo podatke">
            <p>
              Poruke, prijave i statistika ostaju sačuvane dok ih društvo ne obriše. Brisanje svojih podataka možete
              zatražiti u svakom trenutku.
            </p>
          </Section>

          <Section title="Vaši zahtjevi">
            <p>
              Za uvid, ispravku ili brisanje podataka pišite na{" "}
              <a className="[overflow-wrap:anywhere] text-forest underline" href={"mailto:" + EMAIL}>{EMAIL}</a>.
            </p>
          </Section>
        </div>
      </article>
    </Layout>
  );
}
