"use client";

import type { VideoMedia } from "@/lib/data";
import { useEffect, useRef } from "react";

/**
 * A short silent loop. It only plays while it is on screen, and holds on its
 * poster for anyone who prefers reduced motion.
 */
export default function LoopVideo({ media }: { media: VideoMedia }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;

    const update = () => {
      if (visible && !still.matches) video.play().catch(() => {});
      else video.pause();
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    watcher.observe(video);
    still.addEventListener("change", update);
    return () => {
      watcher.disconnect();
      still.removeEventListener("change", update);
    };
  }, []);

  return (
    <video
      ref={ref}
      src={media.src}
      poster={media.poster}
      width={media.width}
      height={media.height}
      aria-label={media.alt}
      className="block h-auto w-full"
      preload="none"
      muted
      loop
      playsInline
    />
  );
}
