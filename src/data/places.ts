import { detailedVillages, simpleVillages } from "./featuredVillages";
import { otherVillages } from "./villages";
import { mountains } from "./mountains";
import { placeSlug } from "@/lib/placeSearch";

export type Place = {
  name: string;
  kind: "Grad" | "Selo" | "Planina" | "Jezero";
  coordinates: [number, number];
  description: string;
  image?: string;
  href?: string;
};

// GeoNames BA extract (CC BY 4.0). Village locations are representative points.
// Omit ambiguous matches and features that only identify a landform.
const villages: Record<string, [number, number]> = {
  "Bastasi": [44.07635, 16.65614],
  "Crnac": [44.17806, 16.53694],
  "Crni Lug": [44.07583, 16.58167],
  "Donje Peulje": [44.13353, 16.51581],
  "Donji Kazanci": [43.99194, 16.61639],
  "Donji Tiškovac": [44.22272, 16.21701],
  "Gornje Peulje": [44.11939, 16.53367],
  "Gornji Kazanci": [44.02389, 16.60028],
  "Grkovci": [44.0913, 16.56337],
  "Isjek": [44.24017, 16.35753],
  "Jaruga": [44.07131, 16.59681],
  "Kesići": [44.19278, 16.37889],
  "Korita": [44.15343, 16.44179],
  "Luka": [44.15972, 16.40806],
  "Maleševci": [44.21606, 16.42036],
  "Malo Tičevo": [44.22996, 16.48381],
  "Marinkovci": [44.18145, 16.45477],
  "Mračaj": [44.16819, 16.30144], // Veliki Mračaj
  "Nuglašica": [44.10575, 16.59747],
  "Obljaj": [44.17833, 16.38861], // Veliki Obljaj
  "Peći": [44.23904, 16.31122],
  "Pečenci": [44.18724, 16.34414],
  "Preodac": [44.2118, 16.57945],
  "Pržine": [44.04197, 16.59074],
  "Radlovići": [44.22438, 16.38651],
  "Resanovci": [44.29548, 16.30307],
  "Stožišta": [44.20707, 16.29642],
  "Ugarci": [44.165, 16.37028],
  "Uništa": [44.04167, 16.45139],
  "Varoš": [44.22778, 16.25306],
  "Veliko Tičevo": [44.21518, 16.52632],
  "Vidovići": [44.2025, 16.35417],
  "Zaseok": [44.19531, 16.25608],
  "Zebe": [44.2644, 16.33351],
};

const ranges: Record<string, [number, number]> = {
  Dinara: [44.04917, 16.49028], // Veliki Bat
  Jadovnik: [44.28928, 16.37148],
  Staretina: [44.08849, 16.67725],
  Šator: [44.15639, 16.58944], // Veliki Šator
  Uilica: [44.27889, 16.24807],
};

const mountainSummaries: Record<string, string> = {
  Dinara: "Iz Grahova se na Dinari ističu vrhovi Veliki Bat i Sinjal. Oznaka prikazuje Veliki Bat.",
  Šator: "Ispod vrha Veliki Šator nalazi se Šatorsko jezero. Sa sjeverne strane planine leži selo Preodac.",
  Uilica: "Uilica, poznata i kao Ujilica, pruža se od prevoja Derala prema Ličkoj Kaldrmi.",
  Jadovnik: "Iznad Grahova se vide stjenoviti vrhovi Jadovnika. Prema Drvaru se spuštaju šumovite padine.",
  Staretina: "Staretina razdvaja Livanjsko i Glamočko polje. Pročitajte upozorenje o minskim poljima u opisu planine.",
};

export const places: Place[] = [
  {
    name: "Bosansko Grahovo", kind: "Grad", coordinates: [44.17944, 16.36389],
    description: "Između Dinare i Jadovnika, Bosansko Grahovo povezuje sela na obodima grahovskih polja.",
    image: "/uploads/town-center.jpg", href: "/grad-i-sela#grad",
  },
  {
    name: "Šatorsko jezero", kind: "Jezero", coordinates: [44.16528, 16.60083],
    description: "Iz planinskog jezera na Šatoru izvire Mlinski potok koji se spaja sa Šatorskim potokom.",
    image: mountains.find(m => m.name === "Šator")?.image, href: "/planine#sator",
  },
  ...mountains.map(mountain => ({
    name: mountain.name, kind: "Planina" as const, coordinates: ranges[mountain.name],
    description: mountainSummaries[mountain.name],
    image: mountain.image, href: "/planine#" + placeSlug(mountain.name),
  })),
  ...Object.entries(villages).map(([name, coordinates]) => {
    const featured = detailedVillages.find(v => v.name === name) ?? simpleVillages.find(v => v.name === name);
    const village = otherVillages.find(v => v.name === name);
    return {
      name, kind: "Selo" as const, coordinates,
      description: village?.description ?? featured.description.split(". ")[0].replace(/\.$/, "") + ".",
      image: featured?.image,
      href: (village ? "/ostala-sela#" : "/grad-i-sela#") + placeSlug(name),
    };
  }),
];
