"use client";

import { personalInfo, projects, socialLinks } from "@/lib/data";
import type { RoomEvent, RoomState } from "@/lib/room";
import { find } from "@/lib/secrets";
import Link from "next/link";
import {
  type Dispatch,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { FOLDER, hidden, NOTES, RECORDER, TERMINAL } from "./layout";
import Menu from "./Menu";
import { FolderPanel, NotesPanel, ProjectPanel, RecorderPanel } from "./panels";
import { canHold, hold, release, watchHold } from "./pointer";
import Scene, { type Channel } from "./Scene";
import type { RoomSound } from "./sound";
import Terminal from "./Terminal";

const channels: Channel[] = projects.flatMap(({ id, clip }) =>
  clip ? [{ id, clip: clip.src, poster: clip.poster }] : [],
);
const tvs = channels.map(({ id }) => id);

/** What is on the desk, after the televisions in the order of the keyboard. */
const things = [
  { id: FOLDER, label: "Résumé and contact" },
  { id: RECORDER, label: "Three questions on tape" },
];

/** What nobody mentions. Only a screen reader and the crosshair give it away. */
const eggs = {
  lamp: "The lamp",
  ball: "A baseball",
  disk: "An open hard disk",
  crate: "A crate of fruit",
  mask: "A wrestler’s mask",
  egg: "A painted egg",
} satisfies Record<keyof typeof hidden, string>;

/** How long the space bar is held to stand up, or to sit back down. */
const HOLD = 550;
/** How long the first hint stays, when the second one comes, and its stay. */
const HINTS = { first: 9000, second: 25_000, stay: 12_000 };
/** How long a found secret, and the test card, stay up. */
const SECRET = 7000;
const CARD = 6000;
/** An Esc this soon after the mouse came free is the one that freed it. */
const SAME_KEY = 200;

const CODE =
  "ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a";

const projectUrl = /^\/work\/([^/]+)$/;

/** The room itself, once it has been downloaded, and everything done in it. */
export default function Inside({
  state,
  dispatch,
  stage,
  byMouse,
  cut,
  quiet,
  onReady,
  onLost,
}: {
  state: RoomState;
  dispatch: Dispatch<RoomEvent>;
  /** The element that covers the room, and holds the mouse. */
  stage: RefObject<HTMLElement | null>;
  /** Whether the visitor came in with a mouse, which the room then takes. */
  byMouse: RefObject<boolean>;
  /** Jump between views instead of travelling. */
  cut: boolean;
  /** Nothing plays until it is asked for. */
  quiet: boolean;
  onReady: () => void;
  onLost: () => void;
}) {
  const { view, target } = state;
  const [active, setActive] = useState<{
    target: string;
    keyboard: boolean;
  } | null>(null);
  /** The room has the mouse: no cursor, a crosshair instead. */
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  /** `look` explains the mouse; `stand` says there is more; then a button stays. */
  const [hint, setHint] = useState<"look" | "stand" | "button" | null>("look");
  const [secret, setSecret] = useState("");
  const [lamp, setLamp] = useState(true);
  const [card, setCard] = useState(false);
  const [nudge, setNudge] = useState<{ id: string; count: number } | null>(null);
  /** What the visitor asked of the open clip, if they asked for anything. */
  const [asked, setAsked] = useState<boolean | null>(null);
  const [rolling, setRolling] = useState(false);
  const playing = asked ?? !quiet;

  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  /** The boxes the scene keeps over things, and the buttons inside them. */
  const covers = useRef(new Map<string, HTMLElement>());
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const aimed = useRef<string | null>(null);

  const inside = view !== "lobby";
  const onFeet = view === "standing" || view === "terminal";
  /** In a view where one can look around, menu or not. */
  const upright = view === "seated" || view === "standing";
  const looking = upright && !paused;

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
  const onPower = useCallback((i: number) => sound.current?.power(i), []);

  /* ── The mouse ───────────────────────────────────────────────────── */

  const freedAt = useRef(0);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    return watchHold(element, (now, byVisitor) => {
      setHeld(now);
      if (now) byMouse.current = true;
      else if (byVisitor) {
        freedAt.current = performance.now();
        setPaused(true);
      }
    });
  }, [stage, byMouse]);

  // The room lets go of the mouse for anything that needs a cursor, and takes
  // it back afterwards from whoever was using it that way.
  useEffect(() => {
    if (!looking) release();
    else if (byMouse.current && stage.current && canHold()) void hold(stage.current);
  }, [looking, stage, byMouse]);

  const onAim = useCallback((id: string | null) => {
    aimed.current = id;
    setActive(id ? { target: id, keyboard: false } : null);
  }, []);

  // While it is held every click lands on the room, wherever it was aimed.
  useEffect(() => {
    const element = stage.current;
    if (!element || !looking) return;
    const press = () => buttons.current.get(aimed.current ?? "")?.click();
    const onClick = (e: MouseEvent) => {
      if (document.pointerLockElement) {
        if (e.target === element) press();
        return;
      }
      const touch = (e as PointerEvent).pointerType === "touch";
      const free = !(e.target as Element).closest("button, a, header");
      if (free && !touch && canHold()) void hold(element);
    };
    const onKey = (e: KeyboardEvent) => {
      if (document.pointerLockElement && e.key.toLowerCase() === "e" && !e.repeat) press();
    };
    element.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      element.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [stage, looking]);

  /* ── Moving around ───────────────────────────────────────────────── */

  // An open project has its page's address, so it can be shared or gone back
  // from. The page is only fetched if someone reloads or follows the link.
  const open = useCallback(
    (id: string) => {
      sound.current?.move();
      setAsked(null);
      dispatch({ type: "open", target: id });
      if (tvs.includes(id)) window.history.pushState(null, "", `/work/${id}`);
    },
    [dispatch],
  );
  const showsProject = view === "focus" && tvs.includes(target ?? "");
  const back = useCallback(() => {
    sound.current?.move();
    // The browser's own back button ends in the same place.
    if (showsProject) window.history.back();
    else dispatch({ type: "back" });
  }, [showsProject, dispatch]);
  const stand = useCallback(() => {
    sound.current?.move();
    dispatch({ type: "stand" });
  }, [dispatch]);
  const leave = () => {
    if (showsProject) window.history.replaceState(null, "", "/");
    setPaused(false);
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
  }, [dispatch]);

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
    if (cameFrom.current === "lobby") sound.current?.sit();
    cameFrom.current = view;
    const go = (element?: HTMLElement | null) =>
      element?.focus({ preventScroll: true });
    if (view === "focus") go(heading.current);
    if (view === "standing") go(buttons.current.get(TERMINAL));
    if (view === "seated") go(buttons.current.get(target ?? tvs[0]));
  }, [view, target]);

  // The browser keeps the Esc that frees the mouse; this is for all the others.
  useEffect(() => {
    if (!inside) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.pointerLockElement) return;
      if (performance.now() - freedAt.current < SAME_KEY) return;
      if (paused) setPaused(false);
      else if (view === "seated") setPaused(true);
      else back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inside, view, paused, back]);

  // Holding the space bar stands up, and sits back down. A short press still
  // does what it does on any button.
  useEffect(() => {
    if (!looking) return;
    const change = view === "seated" ? stand : back;
    let timer = 0;
    let done = false;
    const onDown = (e: KeyboardEvent) => {
      if (e.key !== " " || e.repeat) return;
      done = false;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        done = true;
        change();
      }, HOLD);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key !== " ") return;
      window.clearTimeout(timer);
      if (done) e.preventDefault();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp, true);
    };
  }, [view, looking, stand, back]);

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

  /* ── What nobody mentions ────────────────────────────────────────── */

  const reveal = useCallback((id: string) => setSecret(find(id)), []);
  useEffect(() => {
    if (!secret) return;
    const timer = window.setTimeout(() => setSecret(""), SECRET);
    return () => window.clearTimeout(timer);
  }, [secret]);

  const touch = (id: string) => {
    if (id === "lamp") {
      sound.current?.click();
      setLamp(!lamp);
      // Switching it back on is not a discovery.
      return lamp ? reveal(id) : setSecret("");
    }
    if (id === "mask") sound.current?.bell();
    else if (id === "ball") sound.current?.hop();
    else if (id === "disk") sound.current?.spin();
    else sound.current?.click();
    setNudge((last) => ({ id, count: (last?.count ?? 0) + 1 }));
    reveal(id);
  };

  useEffect(() => {
    if (!looking) return;
    const code = CODE.split(" ");
    let typed: string[] = [];
    const onKey = ({ key }: KeyboardEvent) => {
      typed = [...typed, key.length === 1 ? key.toLowerCase() : key].slice(-code.length);
      if (typed.join(" ") !== CODE) return;
      setCard(true);
      reveal("code");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [looking, reveal]);
  useEffect(() => {
    if (!card) return;
    const timer = window.setTimeout(() => setCard(false), CARD);
    return () => window.clearTimeout(timer);
  }, [card]);

  /* ── The buttons over things ─────────────────────────────────────── */

  /** The box over something, and the button inside it. */
  const over = (id: string) => ({
    ref: (element: HTMLElement | null) => {
      if (element) covers.current.set(id, element);
      else covers.current.delete(id);
    },
    "data-aimed": held && active?.target === id ? "" : undefined,
  });
  const press = (id: string) => ({
    ref: (element: HTMLButtonElement | null) => {
      if (element) buttons.current.set(id, element);
      else buttons.current.delete(id);
    },
    type: "button" as const,
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse" && !held) setActive({ target: id, keyboard: false });
    },
    onPointerLeave: () => clear(id),
    onFocus: (e: React.FocusEvent) => {
      if (e.currentTarget.matches(":focus-visible"))
        setActive({ target: id, keyboard: true });
    },
    onBlur: () => clear(id),
  });
  const clear = (id: string) =>
    setActive((now) => {
      if (now?.target !== id) return now;
      return aimed.current ? { target: aimed.current, keyboard: false } : null;
    });

  return (
    <>
      <div className="room-picture">
        <Scene
          state={state}
          channels={channels}
          active={active?.target ?? null}
          lookAtActive={active?.keyboard ?? false}
          cut={cut}
          playing={playing}
          tape={rolling}
          looking={looking}
          lamp={lamp}
          card={card}
          nudge={nudge}
          stage={stage}
          panel={panel}
          covers={covers}
          onReady={onReady}
          onLost={onLost}
          onAim={onAim}
          onPower={onPower}
        />
      </div>

      {inside && (
        <>
          <header className="room-bar anno">
            <button type="button" onClick={leave}>
              {personalInfo.name}
            </button>
            <nav aria-label="Shortcuts">
              {upright && (
                <button
                  type="button"
                  aria-pressed={paused}
                  onClick={() => setPaused(!paused)}
                  className="for-mouse"
                >
                  Menu <kbd>Esc</kbd>
                </button>
              )}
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

          <main data-held={held || undefined}>
            <h1 className="sr-only">
              The interview room: {tvs.length} projects by {personalInfo.name}
            </h1>
            <ul aria-label="Televisions, one project each">
              {projects
                .filter(({ id }) => tvs.includes(id))
                .map(({ id, title }, i) => (
                  <li key={id} {...over(id)} className="spot tv" inert={!looking}>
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
                <li key={id} {...over(id)} className="spot thing" inert={!looking}>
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
            <ul aria-label="Around the room">
              <li {...over(NOTES)} className="spot egg" inert={!looking}>
                <button
                  {...press(NOTES)}
                  aria-label="A clipboard with notes"
                  onClick={() => {
                    open(NOTES);
                    reveal(NOTES);
                  }}
                />
              </li>
              {Object.entries(eggs).map(([id, label]) => (
                <li key={id} {...over(id)} className="spot egg" inert={!looking}>
                  <button
                    {...press(id)}
                    aria-label={label}
                    onClick={() => touch(id)}
                  />
                </li>
              ))}
            </ul>

            {onFeet && (
              <div {...over(TERMINAL)} className="spot" inert={paused}>
                {view === "standing" ? (
                  <button
                    {...press(TERMINAL)}
                    aria-label="Use the computer"
                    onClick={() => {
                      sound.current?.click();
                      dispatch({ type: "type", target: TERMINAL });
                      reveal("computer");
                    }}
                  >
                    <span className="spot-label anno">Use the computer</span>
                  </button>
                ) : (
                  <Terminal
                    onOpen={open}
                    onExit={back}
                    onKey={() => sound.current?.key()}
                  />
                )}
              </div>
            )}

            {held && looking && (
              <span
                aria-hidden
                className="room-aim"
                data-on={active && !active.keyboard ? "" : undefined}
              />
            )}

            {view === "terminal" && (
              <button type="button" onClick={back} className="room-btn room-foot anno">
                Step away
              </button>
            )}

            <div role="status" className="room-foot room-secret">
              {secret && !paused && <p>{secret}</p>}
            </div>

            {looking && !secret && (hint || !held || view === "standing") && (
              <div
                className={`room-foot room-hint anno ${view === "seated" && held && hint === "button" ? "aside" : ""}`}
              >
                {!held && <p className="for-mouse">Click the room to look around.</p>}
                {view === "standing" || hint === "stand" || hint === "button" ? (
                  <>
                    {view === "seated" && hint === "stand" && (
                      <span>Your legs may be asleep.</span>
                    )}
                    {held ? (
                      <span>
                        Hold <kbd>Space</kbd> to{" "}
                        {view === "seated" ? "stand up" : "sit back down"}
                      </span>
                    ) : (
                      <button type="button" onClick={view === "seated" ? stand : back}>
                        {view === "seated" ? "Stand up" : "Sit back down"}
                      </button>
                    )}
                  </>
                ) : (
                  hint && (
                    <p>
                      {held && "Move the mouse to look, click to open. "}
                      <span className="for-touch">Drag to look around. </span>
                      Every screen is a project.
                    </p>
                  )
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
                  <ProjectPanel
                    project={project}
                    heading={heading}
                    playing={playing}
                    onPlay={setAsked}
                  />
                )}
                {target === FOLDER && <FolderPanel heading={heading} />}
                {target === RECORDER && (
                  <RecorderPanel heading={heading} onRoll={roll} />
                )}
                {target === NOTES && <NotesPanel heading={heading} />}
              </section>
            )}

            {upright && paused && (
              <Menu
                standing={view === "standing"}
                audible={audible}
                onResume={(e) => {
                  // Whoever clicked it with a mouse gets the crosshair back.
                  if (e.detail > 0) byMouse.current = true;
                  setPaused(false);
                }}
                onStand={() => {
                  setPaused(false);
                  if (view === "seated") stand();
                  else back();
                }}
                onSound={toggleSound}
                onLeave={leave}
              />
            )}
          </main>
        </>
      )}
    </>
  );
}
