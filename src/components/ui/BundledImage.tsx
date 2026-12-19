import { ImgHTMLAttributes } from "react";
import { SmartImage } from "@/components/ui/SmartImage";

const originalAssets = import.meta.glob("/src/assets/*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;
const webpAssets = import.meta.glob("/src/assets/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const webpByOriginal = new Map(
  Object.entries(originalAssets).flatMap(([path, originalUrl]) => {
    const webpUrl = webpAssets[path.replace(/\.jpg$/, ".webp")];
    return webpUrl ? [[originalUrl, webpUrl] as const] : [];
  }),
);

type BundledImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  src: string;
  alt: string;
  eager?: boolean;
  webpSrc?: string;
};

export function BundledImage({ src, webpSrc, ...props }: BundledImageProps) {
  return <SmartImage src={src} webpSrc={webpSrc ?? webpByOriginal.get(src)} {...props} />;
}
