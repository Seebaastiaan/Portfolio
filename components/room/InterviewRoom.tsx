"use client";

import { personalInfo, socialLinks } from "@/lib/data";
import { atTheDoor, roomReducer } from "@/lib/room";
import Link from "next/link";
import {
  Component,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

/** Everything past the cover, downloaded in one go. */
const unpack = () => import("./Inside").then((room) => room.default);
type Inside = Awaited<ReturnType<typeof unpack>>;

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
 * The front page: the cover, which is HTML and there at once, and the room
 * behind it, which arrives later and may never have to.
 */
export default function InterviewRoom() {
  const [state, dispatch] = useReducer(roomReducer, atTheDoor);
  const [loading, setLoading] = useState<Loading>("waiting");
  const [Room, setRoom] = useState<Inside | null>(null);
  /** Someone pressed "Sit down" before the room was ready. */
  const [queued, setQueued] = useState(false);

  const cut = useSyncExternalStore(watchStill, prefersStill, () => false);
  const saver = useSyncExternalStore(never, savesData, () => false);
  /** The room is offered, but not pushed on anyone or downloaded for them. */
  const quiet = cut || saver;

  const stage = useRef<HTMLDivElement>(null);
  const sitButton = useRef<HTMLButtonElement>(null);
  const started = useRef(false);
  const byMouse = useRef(false);

  const fail = useCallback(() => {
    setLoading("failed");
    setRoom(null);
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
    unpack().then((inside) => setRoom(() => inside), fail);
  }, [fail]);

  useEffect(
    () =>
      whenIdle(() => {
        if (!hasWebGL()) setLoading("failed");
        else if (!quiet) load();
      }),
    [quiet, load],
  );

  const askToSit = (e: MouseEvent) => {
    // A click made with the keyboard counts none, and a finger holds no cursor.
    const { pointerType } = e.nativeEvent as PointerEvent;
    byMouse.current = e.detail > 0 && pointerType !== "touch";
    if (loading === "ready") return dispatch({ type: "sit" });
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

  // Leaving the room goes back to the button that led there.
  const inside = state.view !== "lobby";
  const wasInside = useRef(false);
  useEffect(() => {
    if (wasInside.current && !inside) {
      sitButton.current?.focus({ preventScroll: true });
    }
    wasInside.current = inside;
  }, [inside]);

  return (
    <div
      ref={stage}
      className="room"
      data-view={state.view}
      data-ready={loading === "ready"}
    >
      {Room && (
        <Guard onError={fail}>
          <Room
            state={state}
            dispatch={dispatch}
            stage={stage}
            byMouse={byMouse}
            cut={cut}
            quiet={quiet}
            onReady={ready}
            onLost={fail}
          />
        </Guard>
      )}

      {!inside && (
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
      )}
    </div>
  );
}
