import heroImage from "@/assets/hero-mountains.jpg";
import dinaraImage from "@/assets/dinara-mountain.jpg";
import satorImage from "@/assets/sator-mountain.jpg";
import village1 from "@/assets/village-1.jpg";
import village2 from "@/assets/village-2.jpg";
import townCenter from "@/assets/town-center.jpg";

export const staticImages = [
  { id: "panorama", src: heroImage, alt: "Pogled na planine Bosanskog Grahova", category: "Priroda" },
  { id: "dinara", src: dinaraImage, alt: "Planina Dinara", category: "Planine" },
  { id: "sator", src: satorImage, alt: "Planina Šator", category: "Planine" },
  { id: "selo", src: village1, alt: "Tradicionalno selo grahovskog kraja", category: "Sela" },
  { id: "pejzaz", src: village2, alt: "Ruralni pejzaž Grahova", category: "Sela" },
  { id: "centar", src: townCenter, alt: "Centar Bosanskog Grahova", category: "Grad" },
] as const;
