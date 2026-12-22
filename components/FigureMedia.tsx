"use client";

import type { Project } from "@/lib/data";
import { useState } from "react";
import LoopVideo from "./LoopVideo";
import ModelViewport from "./ModelViewport";
import Screenshot from "./Screenshot";

type View = "interface" | "model";

/**
 * The drawing inside a figure frame: the real interface first, and the
 * project's 3D model as a second view. three.js is only fetched once someone
 * asks for the model; if WebGL fails, the figure goes back to the interface.
 */
export default function FigureMedia({
  project,
  sizes,
  priority,
}: {
  project: Pick<Project, "title" | "media" | "model">;
  sizes: string;
  priority?: boolean;
}) {
  const [view, setView] = useState<View>("interface");
  const [failed, setFailed] = useState(false);
  const { title, media, model } = project;

  const show = (next: View) => {
    setFailed(false);
    setView(next);
  };

  return (
    <div>
      <div className="frame">
        <i className="mark tl" />
        <i className="mark tr" />
        <i className="mark bl" />
        <i className="mark br" />
        {model && view === "model" ? (
          <div className="aspect-[4/5] w-full sm:aspect-[16/10]">
            <ModelViewport
              model={model}
              label={`${title} — 3D model.`}
              onFail={() => {
                setView("interface");
                setFailed(true);
              }}
            />
          </div>
        ) : media.type === "video" ? (
          <LoopVideo media={media} />
        ) : (
          <Screenshot media={media} sizes={sizes} priority={priority} />
        )}
      </div>

      {model && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div role="group" aria-label={`${title} view`} className="anno flex">
            {(["interface", "model"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => show(option)}
                className="toggle"
              >
                {option}
              </button>
            ))}
          </div>
          <p role="status" className="anno text-ink-soft">
            {failed && "3D is unavailable in this browser"}
          </p>
        </div>
      )}
    </div>
  );
}
