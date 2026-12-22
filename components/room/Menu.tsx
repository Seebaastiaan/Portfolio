"use client";

import { socialLinks } from "@/lib/data";
import { found, secrets } from "@/lib/secrets";
import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { mouse, SENSITIVITY } from "./pointer";

/** The pause menu: what Esc opens, as in a game. */
export default function Menu({
  standing,
  audible,
  onResume,
  onStand,
  onSound,
  onLeave,
}: {
  standing: boolean;
  audible: boolean;
  onResume: (e: React.MouseEvent) => void;
  onStand: () => void;
  onSound: () => void;
  onLeave: () => void;
}) {
  const { sensitivity, inverted } = useSyncExternalStore(mouse.subscribe, mouse.get);
  const count = useSyncExternalStore(found.subscribe, found.get).length;
  const resume = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    resume.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="room-menu">
      <section role="dialog" aria-labelledby="menu-title">
        <h2 id="menu-title" className="title">
          Paused
        </h2>
        <div className="anno mt-5 grid gap-2">
          <button ref={resume} type="button" onClick={onResume} className="room-btn lead-in">
            Resume
          </button>
          <button type="button" onClick={onStand} className="room-btn">
            {standing ? "Sit back down" : "Stand up"}
          </button>
          <Link href="/work" className="room-btn">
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
          <button type="button" onClick={onLeave} className="room-btn">
            Leave the room
          </button>
        </div>

        <div className="mt-6 grid gap-1">
          <label htmlFor="sensitivity" className="flex justify-between">
            Mouse sensitivity
            <output htmlFor="sensitivity" className="tabular-nums">
              {sensitivity.toFixed(1)}
            </output>
          </label>
          <input
            id="sensitivity"
            type="range"
            min={SENSITIVITY.min}
            max={SENSITIVITY.max}
            step={SENSITIVITY.step}
            value={sensitivity}
            onChange={(e) =>
              mouse.set({ inverted, sensitivity: Number(e.target.value) })
            }
          />
          <label className="room-check">
            <input
              type="checkbox"
              checked={inverted}
              onChange={(e) =>
                mouse.set({ sensitivity, inverted: e.target.checked })
              }
            />
            Invert up and down
          </label>
          <label className="room-check">
            <input type="checkbox" checked={audible} onChange={onSound} />
            Sound
          </label>
        </div>

        <p className="mt-5 text-paper/75">
          Secrets found: {count} of {secrets.length}
        </p>
      </section>
    </div>
  );
}
