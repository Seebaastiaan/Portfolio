/**
 * Where the visitor is. The camera, the panels and the keyboard all follow
 * this one value.
 */
export type View = "lobby" | "seated" | "focus" | "standing" | "terminal";

export interface RoomState {
  view: View;
  /**
   * What is open: a project id, or an object on the desk. Kept on the way
   * back, so the keyboard focus can return to it.
   */
  target: string | null;
}

export type RoomEvent =
  | { type: "sit" }
  | { type: "open"; target: string }
  | { type: "stand" }
  | { type: "type"; target: string }
  | { type: "back" }
  | { type: "leave" };

export const atTheDoor: RoomState = { view: "lobby", target: null };

export function roomReducer(state: RoomState, event: RoomEvent): RoomState {
  const { view, target } = state;
  switch (event.type) {
    case "sit":
      return view === "lobby" ? { view: "seated", target: null } : state;
    // The browser's own buttons and the terminal can open a project from
    // anywhere, not only from the chair.
    case "open":
      return { view: "focus", target: event.target };
    case "stand":
      return view === "seated" ? { view: "standing", target: null } : state;
    case "type":
      return view === "standing"
        ? { view: "terminal", target: event.target }
        : state;
    case "back":
      if (view === "focus") return { view: "seated", target };
      if (view === "terminal") return { view: "standing", target };
      if (view === "standing") return { view: "seated", target: null };
      return state;
    case "leave":
      return atTheDoor;
  }
}
