import type { ActivityRecord } from "@/hooks/useActivities";
import type { GalleryImage } from "@/lib/galleryImages";
import { places } from "@/data/places";
import { detailedVillages, simpleVillages } from "@/data/featuredVillages";
import { otherVillages } from "@/data/villages";
import { placeSlug } from "./placeSearch";
import { FAQ_SCHEMA, ORGANIZATION_SCHEMA, WEBSITE_SCHEMA, SITE_BASE_URL as base, type SEOOptions } from "./seo";

const pages = {
  "/": {
    title: "Ognjište Bosansko Grahovo — planine, sela i priroda",
    description: "Upoznajte Bosansko Grahovo uz društvo Ognjište. Istražite Dinaru, Šatorsko jezero i grahovska sela, pogledajte mapu kraja i kalendar društva.",
    type: "WebPage",
  },
  "/grad-i-sela": {
    title: "Bosansko Grahovo i okolna sela — mapa i istorija kraja",
    description: "Istražite Bosansko Grahovo i okolna sela na mapi. Upoznajte istoriju grada i sela kao što su Resanovci, Preodac, Peći i Obljaj.",
    type: "CollectionPage",
  },
  "/ostala-sela": {
    title: "Ostala sela opštine Bosansko Grahovo — Ognjište",
    description: "Pretražite sela grahovskog kraja po nazivu i pročitajte kratke opise njihovog položaja, prirode i istorije.",
    type: "CollectionPage",
  },
  "/planine": {
    title: "Planine Bosanskog Grahova — Dinara, Šator i Šatorsko jezero",
    description: "Istražite Dinaru, Šator, Uilicu, Jadovnik i Staretinu. Upoznajte vrhove grahovskog kraja i pročitajte gdje se nalazi Šatorsko jezero.",
    type: "CollectionPage",
  },
  "/galerija": {
    title: "Fotografije Bosanskog Grahova — galerija Ognjišta",
    description: "Pogledajte fotografije grada, sela, planina i prirodnih znamenitosti Bosanskog Grahova u galeriji društva Ognjište.",
    type: "ImageGallery",
  },
  "/aktivnosti": {
    title: "Aktivnosti i kalendar događaja — Ognjište Bosansko Grahovo",
    description: "Pogledajte kalendar događaja i objave društva Ognjište Bosansko Grahovo. Za izlete s otvorenim prijavama učešće potvrđuje organizator.",
    type: "CollectionPage",
  },
  "/o-nama": {
    title: "O društvu i kontakt — Ognjište Bosansko Grahovo",
    description: "Upoznajte Planinarsko Ekološko Društvo Ognjište Bosansko Grahovo. Pronađite adresu, telefon i e-mail ili pošaljite poruku društvu.",
    type: "AboutPage",
  },
  "/privatnost": {
    title: "Privatnost — Ognjište Bosansko Grahovo",
    description: "Koje podatke prikuplja sajt društva Ognjište Bosansko Grahovo, zašto ih koristi, ko ih vidi i kako možete zatražiti brisanje.",
    type: "WebPage",
  },
};

type Path = keyof typeof pages;
const publisher = { "@id": ORGANIZATION_SCHEMA["@id"] };
const country = { "@type": "Country", name: "Bosna i Hercegovina" };

function geo(name: string) {
  const place = places.find(item => item.name === name);
  if (!place) return {};
  const [latitude, longitude] = place.coordinates;
  return { geo: { "@type": "GeoCoordinates", latitude, longitude } };
}

const town = {
  "@type": "City", "@id": base + "/grad-i-sela#grad", name: "Bosansko Grahovo", ...geo("Bosansko Grahovo"),
  containedInPlace: { "@type": "AdministrativeArea", name: "Kanton 10", containedInPlace: country },
  sameAs: ["https://www.wikidata.org/wiki/Q894349", "https://bs.wikipedia.org/wiki/Bosansko_Grahovo"],
};

function locations(path: Path) {
  if (path === "/ostala-sela" || path === "/grad-i-sela") {
    const villages = path === "/ostala-sela" ? otherVillages : [...detailedVillages, ...simpleVillages];
    return villages.map(village => ({
      "@type": "Place", name: village.name, url: base + path + "#" + placeSlug(village.name),
      // The full text opens on click, so describe the place here as well.
      description: "details" in village ? village.details : village.description,
      ...geo(village.name), containedInPlace: { "@id": town["@id"] },
    }));
  }
  if (path !== "/planine") return [];
  return places.filter(place => place.href?.startsWith(path + "#")).map(place => ({
    "@type": place.kind === "Jezero" ? "LakeBodyOfWater" : "Mountain", name: place.name, url: base + place.href,
    description: place.description, ...geo(place.name),
  }));
}

function article(activity: ActivityRecord) {
  const url = base + "/aktivnosti/" + activity.id;
  return {
    "@type": "Article", "@id": url + "#article", url, mainEntityOfPage: { "@id": url + "#webpage" },
    headline: activity.title, datePublished: activity.created_at, image: activity.image_url,
    description: activity.description || undefined, author: publisher, publisher, inLanguage: "bs-BA",
  };
}

function photo(image: GalleryImage) {
  return {
    "@type": "ImageObject", contentUrl: image.image_url,
    name: image.seo_title || image.title || image.alt_text || undefined,
    description: image.seo_description || image.description || image.alt_text || undefined,
  };
}

function graph(path: string, title: string, description: string, type: string, entities: object[], images: GalleryImage[] = []) {
  const url = base + path;
  const crumbs = [{ name: "Početna", item: base + "/" }];
  if (path.startsWith("/aktivnosti/")) crumbs.push({ name: "Aktivnosti", item: base + "/aktivnosti" });
  if (path !== "/") crumbs.push({ name: title, item: url });
  const breadcrumb = {
    "@type": "BreadcrumbList", "@id": url + "#breadcrumb",
    itemListElement: crumbs.map((item, i) => ({ "@type": "ListItem", position: i + 1, ...item })),
  };
  const page = {
    "@type": type, "@id": url + "#webpage", url, name: title, description, inLanguage: "bs-BA",
    publisher, isPartOf: { "@id": WEBSITE_SCHEMA["@id"] },
    about: path === "/o-nama" || path === "/privatnost" ? publisher : town,
    breadcrumb: path === "/" ? undefined : { "@id": breadcrumb["@id"] },
    mainEntity: entities.length ? entities : undefined,
    image: images.length ? images.map(photo) : undefined,
  };
  return {
    "@context": "https://schema.org",
    "@graph": [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA, page, path === "/" ? FAQ_SCHEMA : breadcrumb],
  };
}

export function pageMetadata(path: Path, activities: ActivityRecord[] = [], images: GalleryImage[] = []): SEOOptions {
  const { title, description, type } = pages[path];
  const entities = path === "/aktivnosti" ? activities.map(article) : locations(path);
  return { path, title, description, jsonLd: graph(path, title, description, type, entities, images) };
}

export function activityMetadata(activity: ActivityRecord): SEOOptions {
  const path = "/aktivnosti/" + activity.id;
  const title = activity.title + " — Ognjište Bosansko Grahovo";
  const text = activity.description?.trim().replace(/\s+/g, " ") || pages["/aktivnosti"].description;
  const description = text.length > 160 ? text.slice(0, 157).replace(/\s+\S*$/, "") + "…" : text;
  return {
    path, title, description, image: activity.image_url, type: "article", published: activity.created_at,
    jsonLd: graph(path, title, description, "WebPage", [article(activity)]),
  };
}
