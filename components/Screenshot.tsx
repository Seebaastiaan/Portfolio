import type { ImageMedia } from "@/lib/data";
import { getImageProps } from "next/image";

interface ScreenshotProps {
  media: ImageMedia;
  /** The `sizes` of the slot it fills, so the browser fetches no more than it needs. */
  sizes: string;
  /** Above the fold: load at once, ahead of everything else. */
  priority?: boolean;
  className?: string;
}

/** A capture of the interface; phones get their own capture when there is one. */
export default function Screenshot({
  media,
  sizes,
  priority = false,
  className = "",
}: ScreenshotProps) {
  const shared = {
    alt: media.alt,
    sizes,
    loading: priority ? ("eager" as const) : ("lazy" as const),
    fetchPriority: priority ? ("high" as const) : undefined,
  };
  const { props: desktop } = getImageProps({
    ...shared,
    src: media.src,
    width: media.width,
    height: media.height,
  });
  const { alt, ...img } = desktop;
  const mobile =
    media.mobile && getImageProps({ ...shared, ...media.mobile }).props;

  return (
    <picture>
      {mobile && (
        <source
          media="(max-width: 639px)"
          srcSet={mobile.srcSet}
          sizes={sizes}
          width={mobile.width}
          height={mobile.height}
        />
      )}
      <img {...img} alt={alt} className={`block h-auto w-full ${className}`} />
    </picture>
  );
}
