import { awards, personalInfo, socialLinks } from "@/lib/data";
import CoverFigure from "./CoverFigure";
import Measure from "./Measure";
import { Zone } from "./Zone";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as React.CSSProperties;

export default function Hero() {
  const [first, last] = personalInfo.name.split(" ");

  return (
    <Zone id="top" letter="A" label="Cover">
      <div className="grid lg:grid-cols-2">
        <div className="min-w-0 px-5 pb-8 pt-6 sm:px-8 lg:px-12 lg:py-8">
          <div className="@container">
            <p className="anno land mb-1 font-medium sm:hidden">
              {personalInfo.role}
            </p>
            <p className="anno land flex items-start gap-2.5">
              <span
                aria-hidden
                className="mt-[7px] h-1.5 w-1.5 flex-none bg-accent"
              />
              {personalInfo.status}
            </p>

            <Measure fit className="mt-6">
              <h1 className="name land" style={delay(120)}>
                {first}
                <br />
                {last}
              </h1>
            </Measure>

            <div className="land mt-6" style={delay(350)}>
              <p className="lead">{personalInfo.headline}</p>
              <p className="mt-2 max-w-[52ch] text-ink-soft">
                {personalInfo.subheadline}
              </p>
              <ul className="anno mt-4 grid gap-1 font-medium">
                {awards.map((award) => (
                  <li key={award}>{award}</li>
                ))}
              </ul>
              <div className="anno mt-5 flex flex-wrap gap-3">
                <a href="#figures" className="btn">
                  View work <span aria-hidden>↓</span>
                </a>
                <a
                  href={socialLinks.resume}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                >
                  Résumé <span aria-hidden>↗</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        <aside
          aria-label="Featured interface"
          className="min-w-0 border-t border-line px-5 py-8 sm:px-8 lg:border-l lg:border-t-0"
        >
          <CoverFigure />
          <dl className="anno mt-8 grid grid-cols-2 gap-6 border-t border-line pt-4 max-sm:hidden">
            <div>
              <dt className="text-ink-soft">Role</dt>
              <dd className="mt-1">{personalInfo.role}</dd>
            </div>
            <div>
              <dt className="text-ink-soft">Based</dt>
              <dd className="mt-1">{personalInfo.location}</dd>
              <dd className="text-ink-soft">{personalInfo.availability}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </Zone>
  );
}
