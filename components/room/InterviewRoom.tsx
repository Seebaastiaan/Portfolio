"use client";

import { personalInfo, projects, socialLinks } from "@/lib/data";
import { atTheDoor, roomReducer } from "@/lib/room";
import Link from "next/link";
import {
  Component,
  type ComponentType,
  type ReactNode,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { SceneProps } from "./Scene";

const tvs = projects.slice(0, 5).map(({ id }) => id);

/** How long the room may take before the visitor is pointed to /work. */
const PATIENCE = 8000;

/**
 * `waiting` is before the download, `slow` is past our patience (it may still
 * arrive), and `failed` is a browser that cannot draw it.
 */
type Loading = "waiting" | "loading" | "ready" | "slow" | "failed";

/* ── What this browser wants and can do ──────────────────────────────── */

const still = "(prefers-reduced-motion: reduce)";
const prefersStill = () => window.matchMedia(still).matches;
const watchStill = (onChange: () => void) => {
  const query = window.matchMedia(still);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

const savesData = () =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    ?.saveData === true;
const never = () => () => {};

function hasWebGL() {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}

/** The first second belongs to the cover. */
const HEAD_START = 1000;

/**
 * Once the cover has loaded and the browser has nothing better to do. Asking
 * for WebGL any earlier can stall the page while a cold GPU process starts.
 */
function whenIdle(run: () => void) {
  const abort = new AbortController();
  const { signal } = abort;
  const go = () => {
    if (!signal.aborted) run();
  };
  const queue = () =>
    window.setTimeout(
      () => {
        if ("requestIdleCallback" in window)
          window.requestIdleCallback(go, { timeout: 2000 });
        else go();
      },
      Math.max(0, HEAD_START - performance.now()),
    );
  if (document.readyState === "complete") queue();
  else window.addEventListener("load", queue, { once: true, signal });
  return () => abort.abort();
}

class Guard extends Component<{ onError: () => void; children: ReactNode }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}

/* ── The room ────────────────────────────────────────────────────────── */

/**
 * The front page. The cover, the televisions' buttons and the panels are HTML;
 * the 3D scene is only a picture behind them that arrives later.
 */
export default function InterviewRoom() {
  const [state, dispatch] = useReducer(roomReducer, atTheDoor);
  const [loading, setLoading] = useState<Loading>("waiting");
  const [Scene, setScene] = useState<ComponentType<SceneProps> | null>(null);
  /** Someone pressed "Sit down" before the room was ready. */
  const [queued, setQueued] = useState(false);
  const [active, setActive] = useState<{ tv: string; keyboard: boolean } | null>(
    null,
  );
  const [lookedAround, setLookedAround] = useState(false);

  const cut = useSyncExternalStore(watchStill, prefersStill, () => false);
  const saver = useSyncExternalStore(never, savesData, () => false);
  /** The room is offered, but not pushed on anyone or downloaded for them. */
  const quiet = cut || saver;

  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sitButton = useRef<HTMLButtonElement>(null);
  const screens = useRef<(HTMLElement | null)[]>([]);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const started = useRef(false);

  const fail = useCallback(() => {
    setLoading("failed");
    setScene(null);
    setQueued(false);
    dispatch({ type: "leave" });
  }, []);

  const load = useCallback(() => {
    if (started.current) return;
    started.current = true;
    setLoading("loading");
    window.setTimeout(() => {
      setLoading((now) => (now === "loading" ? "slow" : now));
    }, PATIENCE);
    import("./Scene").then((module) => setScene(() => module.default), fail);
  }, [fail]);

  useEffect(
    () =>
      whenIdle(() => {
        if (!hasWebGL()) setLoading("failed");
        else if (!quiet) load();
      }),
    [quiet, load],
  );

  const sit = () => {
    if (loading === "ready") return dispatch({ type: "sit" });
    setQueued(true);
    load();
  };

  // Whoever was waiting sits down as soon as there is a room, unless it took
  // so long that they have been offered the other way in.
  const ready = useCallback(() => {
    setLoading((now) => (now === "failed" ? now : "ready"));
  }, []);
  const { view, tv } = state;
  if (queued && (loading === "ready" || loading === "slow")) {
    setQueued(false);
    if (loading === "ready") dispatch({ type: "sit" });
  }

  // Focus goes where the visitor goes.
  const cameFrom = useRef(view);
  useEffect(() => {
    if (cameFrom.current === view) return;
    cameFrom.current = view;
    if (view === "lobby") sitButton.current?.focus();
    if (view === "focus") heading.current?.focus({ preventScroll: true });
    if (view === "seated") {
      buttons.current[Math.max(0, tvs.indexOf(tv ?? ""))]?.focus({
        preventScroll: true,
      });
    }
  }, [view, tv]);

  useEffect(() => {
    if (view !== "focus") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dispatch({ type: "back" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);

  const open = view === "focus" ? projects.find(({ id }) => id === tv) : null;
  const clear = (id: string) =>
    setActive((now) => (now?.tv === id ? null : now));
  const onDrag = useCallback(() => setLookedAround(true), []);

  return (
    <div ref={stage} className="room" data-view={view}>
      {Scene && (
        <div className="room-picture" data-ready={loading === "ready"}>
          <Guard onError={fail}>
            <Scene
              state={state}
              tvs={tvs}
              active={active?.tv ?? null}
              lookAtActive={active?.keyboard ?? false}
              cut={cut}
              stage={stage}
              panel={panel}
              screens={screens}
              onReady={ready}
              onLost={fail}
              onDrag={onDrag}
            />
          </Guard>
        </div>
      )}

      {view === "lobby" ? (
        <main className="lobby">
          <div className="@container w-full max-w-[540px]">
            <p className="anno flex items-start gap-2.5">
              <span
                aria-hidden
                className="mt-[7px] h-1.5 w-1.5 flex-none bg-accent"
              />
              {personalInfo.status}
            </p>
            <h1 className="name mt-6">
              {personalInfo.name.split(" ").map((word) => (
                <span key={word} className="block">
                  {word}{" "}
                </span>
              ))}
            </h1>
            <p className="lead mt-5">{personalInfo.role}</p>

            <div className="anno mt-9 flex gap-3 max-sm:flex-col sm:flex-wrap">
              {loading !== "failed" && (
                <button
                  ref={sitButton}
                  type="button"
                  onClick={sit}
                  // Wide enough for "(loading)", so nothing moves when it goes.
                  className={`room-btn sm:min-w-[190px] ${quiet || loading === "slow" ? "" : "lead-in"}`}
                >
                  Sit down{loading === "loading" && " (loading)"}
                </button>
              )}
              <Link
                href="/work"
                className={`room-btn ${quiet || loading === "slow" || loading === "failed" ? "lead-in" : ""}`}
              >
                Just show me the work
              </Link>
              <a
                href={socialLinks.resume}
                target="_blank"
                rel="noopener noreferrer"
                className="room-btn"
              >
                Résumé <span aria-hidden>↗</span>
              </a>
            </div>
            <p role="status" className="mt-4 min-h-[1.55em] text-paper/75">
              {queued && "The room is on its way. You’ll sit down when it’s ready."}
              {loading === "slow" &&
                "The room is taking too long to load. Every project is on the work page too."}
              {loading === "failed" &&
                "This browser can’t draw the 3D room. Every project is on the work page."}
            </p>
          </div>
        </main>
      ) : (
        <>
          <header className="room-bar anno">
            <button type="button" onClick={() => dispatch({ type: "leave" })}>
              {personalInfo.name}
            </button>
            <nav aria-label="Shortcuts">
              <Link href="/work">
                <span className="max-sm:hidden">Just show me the work</span>
                <span className="sm:hidden">Work</span>
              </Link>
              <a
                href={socialLinks.resume}
                target="_blank"
                rel="noopener noreferrer"
              >
                Résumé <span aria-hidden>↗</span>
              </a>
            </nav>
          </header>

          <main>
            <h1 className="sr-only">
              The interview room: {tvs.length} projects by {personalInfo.name}
            </h1>
            <ul aria-label="Televisions, one project each">
              {projects.slice(0, tvs.length).map((project, i) => (
                <li
                  key={project.id}
                  ref={(element) => {
                    screens.current[i] = element;
                  }}
                  className="tv"
                  data-open={project.id === open?.id}
                  inert={view !== "seated"}
                >
                  <button
                    ref={(element) => {
                      buttons.current[i] = element;
                    }}
                    type="button"
                    onClick={() => dispatch({ type: "open", tv: project.id })}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "mouse")
                        setActive({ tv: project.id, keyboard: false });
                    }}
                    onPointerLeave={() => clear(project.id)}
                    onFocus={(e) => {
                      if (e.currentTarget.matches(":focus-visible"))
                        setActive({ tv: project.id, keyboard: true });
                    }}
                    onBlur={() => clear(project.id)}
                  >
                    <span className="tv-label anno">
                      {i + 1} <b>{project.title}</b>
                    </span>
                  </button>
                  <p className="tv-placeholder anno">
                    Placeholder: the {project.title} video goes here
                  </p>
                </li>
              ))}
            </ul>

            {view === "seated" && !lookedAround && (
              <p className="room-hint anno">
                <span className="for-mouse">Look around with the mouse. </span>
                <span className="for-touch">Drag to look around. </span>
                Every screen is a project.
              </p>
            )}

            {open && (
              <section
                ref={panel}
                aria-labelledby="panel-title"
                className="room-panel"
              >
                <button
                  type="button"
                  className="btn anno"
                  onClick={() => dispatch({ type: "back" })}
                >
                  <span aria-hidden>←</span> Back to the room
                </button>
                <h2
                  ref={heading}
                  id="panel-title"
                  tabIndex={-1}
                  className="title mt-6 w-fit"
                >
                  {open.title}
                </h2>
                <p className="mt-2 text-ink-soft">{open.tagline}</p>
                <Link
                  href={`/work/${open.id}`}
                  className="anno link mt-4 inline-block py-2"
                >
                  See the full project <span aria-hidden>→</span>
                </Link>
              </section>
            )}
          </main>
        </>
      )}
    </div>
  );
}
