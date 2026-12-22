import type { Project } from "@/lib/data";

/** Year, role and stack, as the table beside a figure. */
export function ProjectFacts({ project }: { project: Project }) {
  return (
    <dl className="anno border-t border-line">
      {project.year && (
        <div className="flex justify-between gap-6 border-b border-line py-2.5">
          <dt className="text-ink-soft">Year</dt>
          <dd>{project.year}</dd>
        </div>
      )}
      <div className="flex justify-between gap-6 border-b border-line py-2.5">
        <dt className="text-ink-soft">Role</dt>
        <dd className="text-right">{project.role}</dd>
      </div>
      <div className="flex justify-between gap-6 border-b border-line py-2.5">
        <dt className="text-ink-soft">Materials</dt>
        <dd className="text-right">
          {project.techStack.map((tech) => (
            <span key={tech} className="block">
              {tech}
            </span>
          ))}
        </dd>
      </div>
    </dl>
  );
}

/** The project's outside links: the live site and the source. */
export function ProjectLinks({
  project,
  className = "",
}: {
  project: Project;
  className?: string;
}) {
  const links = [
    { href: project.liveUrl, label: project.liveLabel ?? "Open live" },
    { href: project.githubUrl, label: "Source" },
  ];

  return (
    <div className={`anno flex flex-wrap gap-x-6 ${className}`}>
      {links.map(
        ({ href, label }) =>
          href && (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="link py-2"
            >
              {label}
              <span className="sr-only"> — {project.title}</span>{" "}
              <span aria-hidden>↗</span>
            </a>
          ),
      )}
    </div>
  );
}
