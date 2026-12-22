import Figures from "@/components/Figures";
import Hero from "@/components/Hero";
import Materials from "@/components/Materials";
import SheetHeader from "@/components/SheetHeader";
import TitleBlock from "@/components/TitleBlock";
import { personalInfo } from "@/lib/data";
import type { Metadata } from "next";

const title = `Work — ${personalInfo.name}`;
const description = `Interfaces designed and built by ${personalInfo.name}, ${personalInfo.role}. ${personalInfo.subheadline}`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/work" },
  openGraph: { title, description, type: "website", url: "/work" },
  twitter: { card: "summary_large_image", title, description },
};

export default function WorkIndex() {
  return (
    <div className="sheet min-h-screen">
      <SheetHeader />
      <main>
        <Hero />
        <Figures />
        <Materials />
        <TitleBlock />
      </main>
    </div>
  );
}
