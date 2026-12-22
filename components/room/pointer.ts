/**
 * Holding the mouse the way a game does: no cursor, only movement. The browser
 * keeps the Esc key for itself, so the visitor can always get the cursor back.
 */
import { kept } from "@/lib/kept";

export const SENSITIVITY = { min: 0.5, max: 10, step: 0.1, usual: 3 };

export interface MouseSettings {
  sensitivity: number;
  /** Pushing the mouse away looks down, as in a plane. */
  inverted: boolean;
}

export const mouse = kept<MouseSettings>("room.mouse", (stored) => {
  const { sensitivity, inverted } = (stored ?? {}) as Partial<MouseSettings>;
  const valid =
    typeof sensitivity === "number" &&
    sensitivity >= SENSITIVITY.min &&
    sensitivity <= SENSITIVITY.max;
  return {
    sensitivity: valid ? sensitivity : SENSITIVITY.usual,
    inverted: inverted === true,
  };
});

export const canHold = () =>
  window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
  "requestPointerLock" in Element.prototype;

/** Browsers refuse to take the mouse again for about a second after Esc. */
const COOL_DOWN = 1300;

let wanted = false;
let released = false;

async function request(element: HTMLElement): Promise<boolean> {
  try {
    // Straight from the mouse, without the system's pointer acceleration.
    await element.requestPointerLock({ unadjustedMovement: true });
    return true;
  } catch (error) {
    if ((error as DOMException).name !== "NotSupportedError") return false;
  }
  try {
    await element.requestPointerLock();
    return true;
  } catch {
    return false;
  }
}

export async function hold(element: HTMLElement) {
  wanted = true;
  if (document.pointerLockElement === element) return;
  if (await request(element)) return;
  window.setTimeout(() => {
    if (wanted && !document.pointerLockElement) void request(element);
  }, COOL_DOWN);
}

export function release() {
  wanted = false;
  if (!document.pointerLockElement) return;
  released = true;
  document.exitPointerLock();
}

/** `byVisitor` is set when the mouse was freed with Esc or by leaving the tab. */
export function watchHold(
  element: HTMLElement,
  onChange: (held: boolean, byVisitor: boolean) => void,
) {
  let held = false;
  const change = () => {
    const now = document.pointerLockElement === element;
    if (now === held) return;
    held = now;
    onChange(now, !now && !released);
    released = false;
  };
  document.addEventListener("pointerlockchange", change);
  return () => document.removeEventListener("pointerlockchange", change);
}
