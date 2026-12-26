import { ImgHTMLAttributes } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import { getBundledWebpSources, getUploadedWebpSources, uploadsSrcSet } from "@/lib/bundledImages";

type BundledImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  src: string;
  alt: string;
  eager?: boolean;
  webpSrc?: string;
  /** Layout width hint so the browser can pick the smallest suitable variant. */
  sizes?: string;
  /** Show an uploaded photo in full quality, for the enlarged view. */
  fullSize?: boolean;
};

export function BundledImage({ src, webpSrc, sizes = "100vw", fullSize = false, ...props }: BundledImageProps) {
  const bundled = getBundledWebpSources(src) ?? (fullSize ? undefined : getUploadedWebpSources(src));
  const resolvedWebp = webpSrc ?? bundled?.webpSrc;
  const webpSrcSet = webpSrc ? uploadsSrcSet(webpSrc) : bundled?.webpSrcSet;
  return <SmartImage src={src} webpSrc={resolvedWebp} webpSrcSet={webpSrcSet} sizes={sizes} {...props} />;
}
