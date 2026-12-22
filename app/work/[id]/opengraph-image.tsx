import { projects } from "@/lib/data";
import { ogSize, shareCard } from "@/lib/og";
import { notFound } from "next/navigation";

export const alt = "The project's name next to a capture of its interface.";
export const size = ogSize;
export const contentType = "image/png";

export function generateStaticParams() {
  return projects.map(({ id }) => ({ id }));
}

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = projects.find((p) => p.id === id);
  if (!project) notFound();

  const { media, title, tagline } = project;
  return shareCard({
    title,
    line: tagline,
    capture: media.type === "video" ? media.poster : media.src,
  });
}
