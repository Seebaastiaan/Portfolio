import InterviewRoom from "@/components/room/InterviewRoom";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export const viewport: Viewport = {
  themeColor: "#121319",
  colorScheme: "dark",
};

export default function Home() {
  return <InterviewRoom />;
}
