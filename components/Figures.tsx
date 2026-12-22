import { moreWork, projects, type Project } from "@/lib/data";
import Link from "next/link";
import FigureMedia from "./FigureMedia";
import LoopVideo from "./LoopVideo";
import Measure from "./Measure";
import { ProjectFacts, ProjectLinks } from "./ProjectFacts";
import Screenshot from "./Screenshot";
import { Zone } from "./Zone";

/** Width of the drawing column at each breakpoint. */
const MEDIA_SIZES =
  "(min-width: 1360px) 880px, (min-width: 1024px) calc(100vw - 480px), calc(100vw - 40px)";

/** Name first, then the drawing, then the notes; on desktop the drawing sits left. */
function Figure({ project, number }: { project: Project; number: number }) {
  const heading = `${project.id}-title`;

  return (
    <article
      id={project.id}
      aria-labelledby={heading}
      className="grid border-t border-line lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]"
    >
      <header className="px-5 pt-8 sm:px-8 lg:col-start-2 lg:border-l lg:border-line lg:pt-10">
        <p className="anno font-medium">Fig. {number}</p>
        <h3 id={heading} className="title mt-2 lg:mt-4">
          {project.title}
        </h3>
        <p className="mt-2 text-ink-soft">{project.tagline}</p>
      </header>

      <div className="min-w-0 px-5 py-6 sm:px-8 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:px-12 lg:py-10">
        <Measure mode="wh">
          <FigureMedia project={project} sizes={MEDIA_SIZES} />
        </Measure>
      </div>

      <div className="min-w-0 gap-x-12 px-5 pb-10 sm:px-8 md:max-lg:grid md:max-lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] lg:col-start-2 lg:border-l lg:border-line">
        <div>
          {project.award && (
            <p className="anno flex items-start gap-2.5 font-medium lg:mt-4">
              <span
                aria-hidden
                className="mt-[7px] h-1.5 w-1.5 flex-none bg-accent"
              />
              {project.award}
            </p>
          )}
          <p className="mt-4 max-w-[62ch] text-[15px] leading-[1.6]">
            {project.description}
          </p>
        </div>
        <div className="mt-6 md:max-lg:mt-0">
          <ProjectFacts project={project} />
          <ProjectLinks project={project} className="mt-3" />
          {project.caseStudy && (
            <Link
              href={`/work/${project.id}`}
              className="anno link inline-block py-2"
            >
              Read the case
              <span className="sr-only"> — {project.title}</span>{" "}
              <span aria-hidden>→</span>
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

/** One line of the compact list: a thumbnail, what it is, and where to find it. */
function Entry({ project }: { project: Project }) {
  const { media } = project;

  return (
    <li className="grid gap-x-8 gap-y-4 border-t border-line px-5 py-6 sm:grid-cols-[200px_minmax(0,1fr)] sm:px-8 lg:grid-cols-[240px_minmax(0,1fr)_260px] lg:px-12">
      <div className="h-fit border border-line max-sm:max-w-[240px]">
        {media.type === "image" ? (
          <Screenshot
            media={media}
            sizes="240px"
          />
        ) : (
          <LoopVideo media={media} />
        )}
      </div>
      <div>
        <h4 className="title text-[22px]">{project.title}</h4>
        <p className="mt-1 text-ink-soft">{project.tagline}</p>
        <p className="mt-3 max-w-[62ch] text-[15px] leading-[1.6]">
          {project.description}
        </p>
      </div>
      <div className="anno sm:max-lg:col-start-2">
        <p>
          {project.year} <span className="text-ink-soft">/</span> {project.role}
        </p>
        <p className="mt-2 text-ink-soft">{project.techStack.join(", ")}</p>
        <ProjectLinks project={project} className="mt-1" />
      </div>
    </li>
  );
}

export default function Figures() {
  return (
    <Zone id="figures" letter="B" label="Figures">
      <div className="anno flex flex-wrap items-center justify-between gap-x-8 gap-y-1 px-5 py-3 sm:px-8 lg:px-12">
        <h2 className="font-medium">Figures 1—{projects.length}</h2>
        <span className="text-ink-soft max-sm:hidden">
          Selected work, 2024—2026
        </span>
      </div>

      {projects.map((project, i) => (
        <Figure key={project.id} project={project} number={i + 1} />
      ))}

      <h3 className="anno border-t border-line px-5 pb-3 pt-10 font-medium sm:px-8 lg:px-12">
        More work
      </h3>
      <ul>
        {moreWork.map((project) => (
          <Entry key={project.id} project={project} />
        ))}
      </ul>
    </Zone>
  );
}
