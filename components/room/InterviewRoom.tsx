"use client";

import { personalInfo, projects, socialLinks } from "@/lib/data";
import { atTheDoor, roomReducer } from "@/lib/room";
import Link from "next/link";
import {
  Component,
  type ReactNode,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { FOLDER, RECORDER, TERMINAL } from "./layout";
import type { Channel } from "./Scene";
import type { RoomSound } from "./sound";

const channels: Channel[] = projects.flatMap(({ id, clip }) =>
  clip ? [{ id, clip: clip.src, poster: clip.poster }] : [],
);
const tvs = channels.map(({ id }) => id);

/** What is on the desk, after the televisions in the order of the keyboard. */
const things = [
  { id: FOLDER, label: "Résumé and contact" },
  { id: RECORDER, label: "Three questions on tape" },
];

/** Everything past the cover, downloaded in one go. */
const unpack = () =>
  Promise.all([
    import("./Scene"),
    import("./panels"),
    import("./Terminal"),
  ]).then(([scene, panels, terminal]) => ({
    Scene: scene.default,
    Terminal: terminal.default,
    ...panels,
  }));
type Kit = Awaited<ReturnType<typeof unpack>>;

/** How long the space bar is held to stand up, or to sit back down. */
const HOLD = 550;
/** How long the first hint stays, when the second one comes, and its stay. */
const HINTS = { first: 7000, second: 25_000, stay: 12_000 };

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

const projectUrl = /^\/work\/([^/]+)$/;

/**
 * The front page. The cover, the buttons over things and the panels are HTML;
 * the 3D scene is only a picture behind them that arrives later.
 */
export default function InterviewRoom() {
  const [state, dispatch] = useReducer(roomReducer, atTheDoor);
  const [loading, setLoading] = useState<Loading>("waiting");
  const [kit, setKit] = useState<Kit | null>(null);
  /** Someone pressed "Sit down" before the room was ready. */
  const [queued, setQueued] = useState(false);
  const [active, setActive] = useState<{
    target: string;
    keyboard: boolean;
  } | null>(null);
  /** `look` explains the mouse; `stand` says there is more; then a button stays. */
  const [hint, setHint] = useState<"look" | "stand" | "button" | null>("look");
  /** What the visitor asked of the open clip, if they asked for anything. */
  const [asked, setAsked] = useState<boolean | null>(null);
  const [rolling, setRolling] = useState(false);

  const cut = useSyncExternalStore(watchStill, prefersStill, () => false);
  const saver = useSyncExternalStore(never, savesData, () => false);
  /** The room is offered, but not pushed on anyone or downloaded for them. */
  const quiet = cut || saver;
  const playing = asked ?? !quiet;

  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sitButton = useRef<HTMLButtonElement>(null);
  /** The boxes the scene keeps over things, and the buttons inside them. */
  const covers = useRef(new Map<string, HTMLElement>());
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const started = useRef(false);

  const { view, target } = state;

  const fail = useCallback(() => {
    setLoading("failed");
    setKit(null);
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
    unpack().then((all) => setKit(() => all), fail);
  }, [fail]);

  useEffect(
    () =>
      whenIdle(() => {
        if (!hasWebGL()) setLoading("failed");
        else if (!quiet) load();
      }),
    [quiet, load],
  );

  /* ── Sound: off until asked for ──────────────────────────────────── */

  const sound = useRef<RoomSound | null>(null);
  const wanted = useRef(false);
  const [audible, setAudible] = useState(false);
  const toggleSound = async () => {
    wanted.current = !audible;
    setAudible(!audible);
    if (audible) {
      sound.current?.close();
      sound.current = null;
      return;
    }
    const { RoomSound } = await import("./sound");
    // It may have been turned off again while it was downloading.
    if (wanted.current) sound.current ??= new RoomSound();
  };
  useEffect(
    () => () => {
      wanted.current = false;
      sound.current?.close();
    },
    [],
  );
  const roll = useCallback((now: boolean) => {
    setRolling((before) => {
      if (before !== now) sound.current?.tape(now);
      return now;
    });
  }, []);

  /* ── Moving around ───────────────────────────────────────────────── */

  const sit = useCallback(() => {
    sound.current?.sit();
    dispatch({ type: "sit" });
  }, []);
  const askToSit = () => {
    if (loading === "ready") return sit();
    setQueued(true);
    load();
  };

  // Whoever was waiting sits down as soon as there is a room, unless it took
  // so long that they have been offered the other way in.
  const ready = useCallback(() => {
    setLoading((now) => (now === "failed" ? now : "ready"));
  }, []);
  if (queued && (loading === "ready" || loading === "slow")) {
    setQueued(false);
    if (loading === "ready") dispatch({ type: "sit" });
  }

  // An open project has its page's address, so it can be shared or gone back
  // from. The page is only fetched if someone reloads or follows the link.
  const open = useCallback((id: string) => {
    sound.current?.move();
    setAsked(null);
    dispatch({ type: "open", target: id });
    if (tvs.includes(id)) window.history.pushState(null, "", `/work/${id}`);
  }, []);
  const showsProject = view === "focus" && tvs.includes(target ?? "");
  const back = useCallback(() => {
    sound.current?.move();
    // The browser's own back button ends in the same place.
    if (showsProject) window.history.back();
    else dispatch({ type: "back" });
  }, [showsProject]);
  const leave = () => {
    if (showsProject) window.history.replaceState(null, "", "/");
    dispatch({ type: "leave" });
  };

  useEffect(() => {
    const onPop = () => {
      const id = projectUrl.exec(window.location.pathname)?.[1];
      if (id && tvs.includes(id)) dispatch({ type: "open", target: id });
      else dispatch({ type: "back" });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const project = showsProject
    ? projects.find(({ id }) => id === target)
    : undefined;
  useEffect(() => {
    if (!project) return;
    const before = document.title;
    document.title = `${project.title} — ${personalInfo.name}`;
    return () => {
      document.title = before;
    };
  }, [project]);

  // The keyboard focus goes where the visitor goes.
  const cameFrom = useRef(view);
  useEffect(() => {
    if (cameFrom.current === view) return;
    cameFrom.current = view;
    const go = (element?: HTMLElement | null) =>
      element?.focus({ preventScroll: true });
    if (view === "lobby") go(sitButton.current);
    if (view === "focus") go(heading.current);
    if (view === "standing") go(buttons.current.get(TERMINAL));
    if (view === "seated") go(buttons.current.get(target ?? tvs[0]));
  }, [view, target]);

  useEffect(() => {
    if (view === "lobby" || view === "seated") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, back]);

  // Holding the space bar stands up, and sits back down. A short press still
  // does what it does on any button.
  const stand = useCallback(() => {
    sound.current?.move();
    dispatch({ type: "stand" });
  }, []);
  useEffect(() => {
    if (view !== "seated" && view !== "standing") return;
    const change = view === "seated" ? stand : back;
    let timer = 0;
    let held = false;
    const onDown = (e: KeyboardEvent) => {
      if (e.key !== " " || e.repeat) return;
      held = false;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        held = true;
        change();
      }, HOLD);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key !== " ") return;
      window.clearTimeout(timer);
      if (held) e.preventDefault();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp, true);
    };
  }, [view, stand, back]);

  const inside = view !== "lobby";
  useEffect(() => {
    if (!inside) return;
    const { first, second, stay } = HINTS;
    const timers = [
      window.setTimeout(() => setHint(null), first),
      window.setTimeout(() => setHint("stand"), second),
      window.setTimeout(() => setHint("button"), second + stay),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [inside]);

  const onDrag = useCallback(
    () => setHint((now) => (now === "look" ? null : now)),
    [],
  );
  const onPower = useCallback((i: number) => sound.current?.power(i), []);

  /** The box over something, and the button inside it. */
  const over = (id: string) => ({
    ref: (element: HTMLElement | null) => {
      if (element) covers.current.set(id, element);
      else covers.current.delete(id);
    },
  });
  const press = (id: string) => ({
    ref: (element: HTMLButtonElement | null) => {
      if (element) buttons.current.set(id, element);
      else buttons.current.delete(id);
    },
    type: "button" as const,
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") setActive({ target: id, keyboard: false });
    },
    onPointerLeave: () => clear(id),
    onFocus: (e: React.FocusEvent) => {
      if (e.currentTarget.matches(":focus-visible"))
        setActive({ target: id, keyboard: true });
    },
    onBlur: () => clear(id),
  });
  const clear = (id: string) =>
    setActive((now) => (now?.target === id ? null : now));

  return (
    <div ref={stage} className="room" data-view={view}>
      {kit && (
        <div className="room-picture" data-ready={loading === "ready"}>
          <Guard onError={fail}>
            <kit.Scene
              state={state}
              channels={channels}
              active={active?.target ?? null}
              lookAtActive={active?.keyboard ?? false}
              cut={cut}
              playing={playing}
              tape={rolling}
              stage={stage}
              panel={panel}
              covers={covers}
              onReady={ready}
              onLost={fail}
              onDrag={onDrag}
              onPower={onPower}
            />
          </Guard>
        </div>
      )}

      {!inside || !kit ? (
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
                  onClick={askToSit}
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
            <button type="button" onClick={leave}>
              {personalInfo.name}
            </button>
            <nav aria-label="Shortcuts">
              <button
                type="button"
                aria-pressed={audible}
                onClick={toggleSound}
                className="room-sound"
              >
                <svg aria-hidden width="17" height="16" viewBox="0 0 17 16">
                  <path d="M1 5.5h3L8 2v12l-4-3.5H1z" fill="currentColor" />
                  <path
                    d={audible ? "M10.5 5a4 4 0 0 1 0 6M13 2.7a7.5 7.5 0 0 1 0 10.6" : "M11 5.5l5 5M16 5.5l-5 5"}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                </svg>
                <span className="max-sm:sr-only">Sound</span>
              </button>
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
              {projects
                .filter(({ id }) => tvs.includes(id))
                .map(({ id, title }, i) => (
                  <li
                    key={id}
                    {...over(id)}
                    className="spot tv"
                    inert={view !== "seated"}
                  >
                    <button
                      {...press(id)}
                      aria-label={`${i + 1} ${title}`}
                      onClick={() => open(id)}
                    >
                      <span className="spot-label anno">
                        {i + 1} {title}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
            <ul aria-label="On the desk">
              {things.map(({ id, label }) => (
                <li
                  key={id}
                  {...over(id)}
                  className="spot thing"
                  inert={view !== "seated"}
                >
                  <button
                    {...press(id)}
                    aria-label={label}
                    onClick={() => open(id)}
                  >
                    <span className="spot-label anno">{label}</span>
                  </button>
                </li>
              ))}
            </ul>

            {(view === "standing" || view === "terminal") && (
              <div {...over(TERMINAL)} className="spot">
                {view === "standing" ? (
                  <button
                    {...press(TERMINAL)}
                    aria-label="Use the computer"
                    onClick={() => {
                      sound.current?.click();
                      dispatch({ type: "type", target: TERMINAL });
                    }}
                  >
                    <span className="spot-label anno">Use the computer</span>
                  </button>
                ) : (
                  <kit.Terminal
                    onOpen={open}
                    onExit={back}
                    onKey={() => sound.current?.key()}
                  />
                )}
              </div>
            )}

            {(view === "standing" || view === "terminal") && (
              <button type="button" onClick={back} className="room-btn room-foot anno">
                {view === "standing" ? "Sit back down" : "Step away"}
              </button>
            )}

            {view === "seated" && hint && (
              <div
                role="status"
                className={`room-foot room-hint anno ${hint === "button" ? "aside" : ""}`}
              >
                {hint !== "look" ? (
                  <>
                    {hint === "stand" && (
                      <span>
                        Your legs may be asleep.{" "}
                        <span className="for-mouse">Hold the space bar, or</span>
                      </span>
                    )}
                    <button type="button" onClick={stand}>
                      Stand up
                    </button>
                  </>
                ) : (
                  <p>
                    <span className="for-mouse">Look around with the mouse. </span>
                    <span className="for-touch">Drag to look around. </span>
                    Every screen is a project.
                  </p>
                )}
              </div>
            )}

            {view === "focus" && (
              <section
                ref={panel}
                aria-labelledby="panel-title"
                className="room-panel"
                key={target}
              >
                <button type="button" className="btn anno mb-6" onClick={back}>
                  <span aria-hidden>←</span> Back to the room
                </button>
                {project && (
                  <kit.ProjectPanel
                    project={project}
                    heading={heading}
                    playing={playing}
                    onPlay={setAsked}
                  />
                )}
                {target === FOLDER && <kit.FolderPanel heading={heading} />}
                {target === RECORDER && (
                  <kit.RecorderPanel heading={heading} onRoll={roll} />
                )}
              </section>
            )}
          </main>
        </>
      )}
    </div>
  );
}
