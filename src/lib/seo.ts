import { useEffect } from "react";

const SITE_URL = (import.meta.env.VITE_SITE_URL || "https://www.ognjistebosanskograhovo.com").trim().replace(/\/+$/, "");
const DEFAULT_IMAGE =
  `${SITE_URL}/og-image.jpg`;

export type SEOOptions = {
  noIndex?: boolean;
  published?: string;
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
};

function setMeta(selector: string, attr: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    const [key, val] = selector.slice(5, -1).replace(/"/g, "").split("=");
    el.setAttribute(key, val);
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

function setCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

export function useSEO(opts: SEOOptions) {
  const jsonLd = opts.jsonLd ? JSON.stringify(opts.jsonLd) : undefined;
  useEffect(() => {
    const url = SITE_URL + opts.path;
    const image = opts.image ?? DEFAULT_IMAGE;
    const type = opts.type ?? "website";

    document.title = opts.title;
    setMeta('meta[name="description"]', "content", opts.description);
    setMeta('meta[name="robots"]', "content", opts.noIndex ? "noindex" : "index, follow, max-image-preview:large");
    if (opts.noIndex) document.head.querySelector('link[rel="canonical"]')?.remove();
    else setCanonical(url);

    if (opts.published) setMeta('meta[property="article:published_time"]', "content", opts.published);
    else document.head.querySelector('meta[property="article:published_time"]')?.remove();

    setMeta('meta[property="og:title"]', "content", opts.title);
    setMeta('meta[property="og:description"]', "content", opts.description);
    setMeta('meta[property="og:type"]', "content", type);
    setMeta('meta[property="og:url"]', "content", url);
    setMeta('meta[property="og:image"]', "content", image);

    setMeta('meta[name="twitter:card"]', "content", "summary_large_image");
    setMeta('meta[name="twitter:title"]', "content", opts.title);
    setMeta('meta[name="twitter:description"]', "content", opts.description);
    setMeta('meta[name="twitter:image"]', "content", image);

    const scriptId = "ld-page";
    const existing = document.head.querySelector(`script#${scriptId}`);
    if (existing) existing.remove();
    if (jsonLd) {
      const s = document.createElement("script");
      s.type = "application/ld+json";
      s.id = scriptId;
      s.textContent = jsonLd ?? "";
      document.head.appendChild(s);
    }

    return () => {
      document.head.querySelector(`script#${scriptId}`)?.remove();
    };
  }, [opts.title, opts.description, opts.path, opts.image, opts.type, opts.published, opts.noIndex, jsonLd]);
}

export const SITE_BASE_URL = SITE_URL;

export const ORGANIZATION_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: 'Planinarsko Ekološko Društvo "Ognjište Bosansko Grahovo"',
  alternateName: "Ognjište Bosansko Grahovo",
  description: "Planinarsko i ekološko društvo iz Bosanskog Grahova koje okuplja ljubitelje planinarenja i prirode i promoviše prirodnu i kulturnu baštinu grahovskog kraja.",
  url: SITE_URL,
  email: "ognjistebosanskograhovo@gmail.com",
  telephone: "+38765321321",
  image: `${SITE_URL}/og-image.jpg`,
  logo: `${SITE_URL}/icon-512.png`,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Maršala Tita bb",
    addressLocality: "Bosansko Grahovo",
    addressRegion: "Kanton 10",
    addressCountry: "BA",
  },
  areaServed: { "@type": "AdministrativeArea", name: "Opština Bosansko Grahovo" },
  sameAs: [
    "https://www.facebook.com/Ognjiste.Bosansko.Grahovo/",
    "https://www.instagram.com/ognjiste.bosansko.grahovo/",
  ],
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "Informacije i upiti",
    email: "ognjistebosanskograhovo@gmail.com",
    telephone: "+38765321321",
    availableLanguage: ["Bosnian", "Croatian", "Serbian"],
  },
};

export const WEBSITE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: "Ognjište Bosansko Grahovo",
  url: `${SITE_URL}/`,
  inLanguage: "bs-BA",
  publisher: { "@id": `${SITE_URL}/#organization` },
};

export const LOCAL_FAQ = [
  {
    question: "Gdje se nalazi Bosansko Grahovo?",
    answer: "Bosansko Grahovo se nalazi u zapadnom dijelu Bosne i Hercegovine, u Kantonu 10.",
  },
  {
    question: "Koje planine i prirodne lokacije možete posjetiti u okolini?",
    answer: "Grahovski kraj obuhvata planine Dinaru, Šator, Uilicu, Jadovnik i Staretinu. Šatorsko jezero nalazi se na planini Šator.",
  },
  {
    question: "Gdje je Šatorsko jezero i koliko je veliko?",
    answer: "Šatorsko jezero je planinsko jezero na planini Šator, na 1488 m nadmorske visine. Dugačko je 280 m, široko 150 m i duboko oko 8 m. Zaleđeno je od decembra do aprila.",
  },
  {
    question: "Koliko je Bosansko Grahovo udaljeno od Knina, Drvara i Livna?",
    answer: "Magistralnim putem do Knina i do Drvara ima po 35 km, a do Livna 76 km.",
  },
  {
    question: "Ima li mina na planinama oko Bosanskog Grahova?",
    answer: "Da. Staretina je minirana u posljednjem ratu i nije u potpunosti razminirana. Prije odlaska na bilo koju planinu provjerite aktuelno stanje kod nadležnih službi i ne silazite s poznatih puteva.",
  },
  {
    question: "Čime se bavi Planinarsko Ekološko Društvo Ognjište?",
    answer: "Društvo okuplja ljubitelje planinarenja i prirode i promoviše prirodnu i kulturnu baštinu Bosanskog Grahova.",
  },
  {
    question: "Gdje mogu vidjeti najavljene izlete i kako se prijavljujem?",
    answer: "Kalendar je na stranici „Aktivnosti“. Kad su prijave otvorene, uz događaj se prikazuje obrazac za ime i e-mail. Učešće potvrđuje organizator.",
  },
  {
    question: "Kako mogu kontaktirati društvo Ognjište Bosansko Grahovo?",
    answer: "Pišite na ognjistebosanskograhovo@gmail.com ili pozovite +387 65 321 321. Kontakt obrazac nalazi se na stranici „O nama“.",
  },
];

export const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": SITE_URL + "/#local-faq-title",
  isPartOf: { "@id": SITE_URL + "/#webpage" },
  mainEntity: LOCAL_FAQ.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};
