import heroImage from "@/assets/hero-mountains.jpg";
import dinaraImage from "@/assets/dinara-mountain.jpg";
import satorImage from "@/assets/sator-mountain.jpg";

export const staticImages = [
  { id: "panorama", src: heroImage, alt: "Pogled na planine Bosanskog Grahova", category: "Priroda" },
  { id: "dinara", src: dinaraImage, alt: "Planina Dinara", category: "Planine" },
  { id: "sator", src: satorImage, alt: "Planina Šator", category: "Planine" },
  { id: "centar", src: "/uploads/town-center.jpg", alt: "Centar Bosanskog Grahova", category: "Grad" },
] as const;
