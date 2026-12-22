"use client";

import { ProjectLinks } from "@/components/ProjectFacts";
import {
  awards,
  personalInfo,
  type Project,
  sheet,
  socialLinks,
  tape,
} from "@/lib/data";
import Link from "next/link";
import { type RefObject, useEffect, useRef, useState } from "react";

type Heading = RefObject<HTMLHeadingElement | null>;

/** What a television opens: the project in short, and where to go next. */
export function ProjectPanel({
  project,
  heading,
  playing,
  onPlay,
}: {
  project: Project;
  heading: Heading;
  playing: boolean;
  onPlay: (playing: boolean) => void;
}) {
  return (
    <>
      <h2 ref={heading} id="panel-title" tabIndex={-1} className="title w-fit">
        {project.title}
      </h2>
      <p className="mt-2 text-ink-soft">{project.tagline}</p>
      {project.award && (
        <p className="anno mt-3 font-medium">{project.award}</p>
      )}
      <p className="mt-4">{project.description}</p>
      <dl className="anno mt-5 border-t border-line">
        {[
          ["Role", project.role],
          ["Built with", project.techStack.join(", ")],
        ].map(([label, text]) => (
          <div key={label} className="border-b border-line py-2.5">
            <dt className="text-ink-soft">{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <Link href={`/work/${project.id}`} className="btn anno mt-5">
        Full project page <span aria-hidden>→</span>
      </Link>
      <ProjectLinks project={project} className="mt-2" />
      {project.clip?.src && (
        <>
          <p className="sr-only">On the screen: {project.clip.alt}</p>
          <button
            type="button"
            className="anno link py-2"
            onClick={() => onPlay(!playing)}
          >
            {playing ? "Pause the video" : "Play the video"}
          </button>
        </>
      )}
    </>
  );
}

/** The folder on the desk: the candidate, drawn like the rest of the work. */
export function FolderPanel({ heading }: { heading: Heading }) {
  const facts = [
    ["Role", personalInfo.role],
    ["Based in", personalInfo.location],
    ["Prizes", awards],
  ] as const;

  return (
    <>
      <div className="anno flex items-start justify-between gap-4">
        <span>{sheet.number}</span>
        <span className="stamp mr-1 font-medium">
          Available
          <br />
          for hire
        </span>
      </div>
      <h2
        ref={heading}
        id="panel-title"
        tabIndex={-1}
        className="wide mt-4 w-fit text-[34px] font-light leading-none tracking-[-0.03em]"
      >
        {personalInfo.name}
      </h2>
      <p className="mt-3 text-ink-soft">{personalInfo.status}</p>

      <div className="anno mt-6 flex flex-wrap gap-3">
        <a
          href={socialLinks.resume}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-lead"
        >
          Open the résumé <span aria-hidden>↗</span>
        </a>
        <a href={socialLinks.email} className="btn normal-case">
          {personalInfo.email}
        </a>
        <a
          href={socialLinks.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className="btn"
        >
          LinkedIn <span aria-hidden>↗</span>
        </a>
        <a
          href={socialLinks.github}
          target="_blank"
          rel="noopener noreferrer"
          className="btn"
        >
          GitHub <span aria-hidden>↗</span>
        </a>
      </div>

      <dl className="anno mt-7 border border-ink bg-paper [&>div+div]:border-t [&>div]:border-ink">
        {facts.map(([label, value]) => (
          <div key={label} className="px-3 py-2.5">
            <dt className="text-ink-soft">{label}</dt>
            {[value].flat().map((line) => (
              <dd key={line} className="mt-0.5">
                {line}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </>
  );
}

/** The clipboard: the interviewer's own form, with two boxes left to tick. */
export function NotesPanel({ heading }: { heading: Heading }) {
  const verdicts = ["Let’s talk", "Let’s talk today"];

  return (
    <>
      <p className="anno">Interview notes</p>
      <h2
        ref={heading}
        id="panel-title"
        tabIndex={-1}
        className="title mt-2 w-fit"
      >
        Your decision
      </h2>
      <dl className="anno mt-5 border-t border-line">
        {[
          ["Candidate", personalInfo.name],
          ["Interviewer", "You"],
          ["Looking for", personalInfo.status.replace(/^Open to /, "")],
        ].map(([label, text]) => (
          <div key={label} className="border-b border-line py-2.5">
            <dt className="text-ink-soft">{label}</dt>
            <dd className="first-letter:uppercase">{text}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5">Tick one. It opens an email to Sebastian.</p>
      <div className="mt-3 grid gap-2">
        {verdicts.map((verdict) => (
          <a
            key={verdict}
            href={`${socialLinks.email}?subject=${encodeURIComponent(verdict)}`}
            className="btn anno justify-start! gap-3"
          >
            <span aria-hidden className="h-4 w-4 flex-none border border-current" />
            {verdict}
          </a>
        ))}
      </div>
      <p className="mt-4 text-ink-soft">
        There is no third box. Someone forgot to print it.
      </p>
    </>
  );
}

/** How long the reels turn when there is nothing on the tape yet. */
const BLANK_TAPE = 2600;

/** The tape recorder: three questions, answered in Sebastian’s own voice. */
export function RecorderPanel({
  heading,
  onRoll,
}: {
  heading: Heading;
  onRoll: (rolling: boolean) => void;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const answer = chosen === null ? undefined : tape[chosen].answer;

  useEffect(() => {
    onRoll(rolling);
    return () => onRoll(false);
  }, [rolling, onRoll]);

  useEffect(() => {
    if (!rolling || answer) return;
    const id = window.setTimeout(() => setRolling(false), BLANK_TAPE);
    return () => window.clearTimeout(id);
  }, [rolling, answer, chosen]);

  useEffect(() => {
    if (answer) audio.current?.play().catch(() => setRolling(false));
  }, [answer]);

  const ask = (i: number) => {
    if (i === chosen && answer) {
      if (rolling) audio.current?.pause();
      else audio.current?.play();
      return;
    }
    setChosen(i);
    setSeconds(0);
    if (!tape[i].answer) setRolling(true);
  };

  const line = answer?.captions.findLast(({ at }) => at <= seconds)?.text;

  return (
    <>
      <h2 ref={heading} id="panel-title" tabIndex={-1} className="title w-fit">
        Three questions
      </h2>
      <p className="mt-2 text-ink-soft">
        You’re the one interviewing. Pick a question and the tape plays the
        answer.
      </p>
      <ol className="mt-5 border-t border-line">
        {tape.map(({ question }, i) => (
          <li key={question} className="border-b border-line">
            <button
              type="button"
              className="tape-question"
              aria-pressed={i === chosen}
              onClick={() => ask(i)}
            >
              <span className="anno" aria-hidden>
                {i === chosen && rolling ? "■" : "▶"}
              </span>
              {question}
            </button>
          </li>
        ))}
      </ol>
      <div role="status" className="mt-5 min-h-[5.5em]">
        {chosen !== null && !answer && (
          <>
            <p className="placeholder anno">
              Placeholder: Sebastian’s recorded answer goes here
            </p>
            <a
              href={`${socialLinks.email}?subject=${encodeURIComponent(tape[chosen].question)}`}
              className="anno link mt-2 inline-block py-2"
            >
              Ask by email
            </a>
          </>
        )}
        {answer && <p className="text-[18px]">{line}</p>}
      </div>
      {answer && (
        <audio
          key={answer.audio}
          ref={audio}
          src={answer.audio}
          onPlay={() => setRolling(true)}
          onPause={() => setRolling(false)}
          onEnded={() => setRolling(false)}
          onTimeUpdate={(e) => setSeconds(e.currentTarget.currentTime)}
        />
      )}
    </>
  );
}
