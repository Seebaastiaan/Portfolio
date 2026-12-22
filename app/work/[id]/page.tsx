import FigureMedia from "@/components/FigureMedia";
import { ProjectFacts, ProjectLinks } from "@/components/ProjectFacts";
import SheetHeader from "@/components/SheetHeader";
import { personalInfo, projects, socialLinks, type CaseStudy } from "@/lib/data";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

interface WorkPageProps {
  params: Promise<{ id: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map(({ id }) => ({ id }));
}

export async function generateMetadata({
  params,
}: WorkPageProps): Promise<Metadata> {
  const { id } = await params;
  const project = projects.find((p) => p.id === id);
  if (!project) return {};

  const title = `${project.title} — ${personalInfo.name}`;
  const { description } = project;
  return {
    title,
    description,
    alternates: { canonical: `/work/${id}` },
    openGraph: { title, description, type: "article", url: `/work/${id}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

const parts: { key: keyof CaseStudy; title: string }[] = [
  { key: "problem", title: "The problem" },
  { key: "contribution", title: "What I did" },
  { key: "decision", title: "A design decision" },
  { key: "change", title: "What I would change today" },
];

export default async function WorkPage({ params }: WorkPageProps) {
  const { id } = await params;
  const index = projects.findIndex((p) => p.id === id);
  if (index < 0) notFound();

  const project = projects[index];
  const next = projects[(index + 1) % projects.length];
  const answered = parts.filter(({ key }) => project.caseStudy?.[key]);

  return (
    <div className="sheet min-h-screen">
      <SheetHeader position={`Fig. ${index + 1} of ${projects.length}`} />
      <main>
        <header className="px-5 pb-8 pt-10 sm:px-8 lg:px-12 lg:pt-14">
          <p className="anno font-medium">Fig. {index + 1}</p>
          <h1 className="wide mt-3 text-[clamp(38px,6vw,76px)] font-light leading-none tracking-[-0.03em]">
            {project.title}
          </h1>
          <p className="lead mt-4 text-ink-soft">{project.tagline}</p>
          {project.award && (
            <p className="anno mt-4 font-medium">{project.award}</p>
          )}
        </header>

        <div className="px-5 pb-12 sm:px-8 lg:px-12">
          <FigureMedia
            project={project}
            sizes="(min-width: 1360px) 1264px, calc(100vw - 40px)"
            priority
          />
        </div>

        <div className="grid gap-x-12 gap-y-10 border-t border-line px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-12 lg:py-14">
          <div>
            <p className="max-w-[60ch] text-[18px] leading-[1.6]">
              {project.description}
            </p>
            {answered.map(({ key, title }) => (
              <section key={key} className="mt-10">
                <h2 className="title">{title}</h2>
                <p className="mt-3 max-w-[60ch] whitespace-pre-line text-[17px] leading-[1.6]">
                  {project.caseStudy?.[key]}
                </p>
              </section>
            ))}
          </div>
          <div>
            <ProjectFacts project={project} />
            <ProjectLinks project={project} className="mt-3" />
          </div>
        </div>

        <nav
          aria-label="More projects"
          className="anno flex flex-wrap justify-between gap-x-8 gap-y-2 border-t border-line px-5 py-5 sm:px-8 lg:px-12"
        >
          <Link href="/work#figures" className="link py-2">
            <span aria-hidden>←</span> All work
          </Link>
          <a href={socialLinks.email} className="link py-2">
            Email me
          </a>
          <Link href={`/work/${next.id}`} className="link py-2">
            Next: {next.title} <span aria-hidden>→</span>
          </Link>
        </nav>
      </main>
    </div>
  );
}
