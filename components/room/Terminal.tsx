"use client";

import { complete, greeting, type Line, run } from "@/lib/terminal";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

interface Entry {
  typed?: string;
  lines: Line[];
}

/** The screen of the laptop behind the chair. */
export default function Terminal({
  onOpen,
  onExit,
  onKey,
}: {
  onOpen: (project: string) => void;
  onExit: () => void;
  onKey: () => void;
}) {
  const [log, setLog] = useState<Entry[]>([{ lines: greeting }]);
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  /** Lines typed before, and how far back the arrows have gone. */
  const history = useRef<string[]>([]);
  const back = useRef(0);

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    // Braces matter: it returns a promise in new browsers, not a clean-up.
    end.current?.scrollIntoView({ block: "nearest" });
  }, [log]);

  const enter = () => {
    const { lines, action } = run(value);
    if (value.trim()) history.current.push(value.trim());
    back.current = 0;
    setValue("");
    if (action?.type === "clear") return setLog([]);
    setLog((now) => [...now, { typed: value, lines }]);
    if (action?.type === "visit") window.open(action.href, "_blank", "noopener");
    if (action?.type === "open") onOpen(action.id);
    if (action?.type === "exit") onExit();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    onKey();
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const { length } = history.current;
      const step = e.key === "ArrowUp" ? 1 : -1;
      back.current = Math.min(length, Math.max(0, back.current + step));
      setValue(history.current[length - back.current] ?? "");
    }
    // Tab only completes: with nothing to complete it moves on as usual.
    if (e.key === "Tab" && !e.shiftKey) {
      const { value: longer, options } = complete(value);
      if (options.length === 0 || (options.length === 1 && longer === value)) return;
      e.preventDefault();
      if (longer !== value.toLowerCase()) setValue(longer);
      else setLog((now) => [...now, { typed: value, lines: options }]);
    }
  };

  return (
    <section
      aria-label="Terminal"
      className="terminal"
      onClick={() => {
        // Clicking anywhere types, unless it was to select some text.
        if (!window.getSelection()?.toString()) input.current?.focus();
      }}
    >
      <div role="log" className="whitespace-pre-wrap">
        {log.map(({ typed, lines }, i) => (
          <div key={i}>
            {typed !== undefined && <p>&gt; {typed}</p>}
            {lines.map((line, j) => (
              <p key={j}>
                {typeof line === "string" ? (
                  line
                ) : (
                  <a href={line.href} target="_blank" rel="noopener noreferrer">
                    {line.text}
                  </a>
                )}
              </p>
            ))}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enter();
        }}
      >
        <span aria-hidden>&gt; </span>
        <input
          ref={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label="Command"
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="go"
          spellCheck={false}
        />
      </form>
      <div ref={end} />
    </section>
  );
}
