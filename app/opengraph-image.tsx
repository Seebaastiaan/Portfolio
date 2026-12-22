import { personalInfo } from "@/lib/data";
import { ogSize, roomCard } from "@/lib/og";

export const alt = `${personalInfo.name}, ${personalInfo.role}: a desk under a red lamp at night, facing five old televisions that show the projects.`;
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return roomCard();
}
