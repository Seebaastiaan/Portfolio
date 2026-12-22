import { cover, personalInfo } from "@/lib/data";
import { ogSize, shareCard } from "@/lib/og";

export const alt = `${personalInfo.name}, ${personalInfo.role}, next to a capture of Stuff+ 2240.`;
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return shareCard({
    title: personalInfo.name,
    line: personalInfo.headline,
    capture: cover.media.src,
  });
}
