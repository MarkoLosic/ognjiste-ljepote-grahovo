import { ImgHTMLAttributes, useState } from "react";

interface SmartImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  /** Optional verified WebP source. When omitted, use the original image. */
  webpSrc?: string;
  /**
   * Optional `srcset` of resized WebP variants (e.g. "a-480.webp 480w, ...").
   * Only used together with `webpSrc`; the original stays the <img> fallback.
   */
  webpSrcSet?: string;
  /** Layout width hint for `webpSrcSet`, e.g. "(min-width: 1024px) 33vw, 100vw". */
  sizes?: string;
  /** Set true for above-the-fold images (disables lazy loading). */
  eager?: boolean;
}

/**
 * Image component with native lazy loading, async decoding, and optional
 * WebP source via <picture> for better performance.
 *
 * Note: WebP fallback only kicks in when a `webpSrc` is provided, since
 * Vite-bundled assets do not auto-generate WebP variants.
 */
export function SmartImage({
  src,
  alt,
  webpSrc,
  webpSrcSet,
  sizes,
  eager = false,
  className,
  onError,
  ...rest
}: SmartImageProps) {
  const [failedWebp, setFailedWebp] = useState<string | null>(null);
  const webp = webpSrc && webpSrc !== failedWebp ? webpSrc : null;
  const loading = eager ? "eager" : "lazy";
  const fetchPriority = eager ? "high" : "auto";

  const imgEl = (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      // @ts-expect-error - fetchpriority is valid HTML, types lag behind
      fetchpriority={fetchPriority}
      className={className}
      {...rest}
      onError={(event) => {
        if (webp && webp !== src) {
          setFailedWebp(webp);
          return;
        }
        onError?.(event);
      }}
    />
  );

  if (!webp || webp === src) return imgEl;

  return (
    <picture>
      <source srcSet={webpSrcSet || webp} sizes={webpSrcSet ? sizes : undefined} type="image/webp" />
      {imgEl}
    </picture>
  );
}

export default SmartImage;
