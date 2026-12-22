/**
 * Where the visitor is. The camera, the panel and the keyboard all follow
 * this one value.
 */
export type View = "lobby" | "seated" | "focus" | "standing" | "terminal";

export interface RoomState {
  view: View;
  /** The open television, by project id. Kept on the way back, so focus can return to it. */
  tv: string | null;
}

export type RoomEvent =
  | { type: "sit" }
  | { type: "open"; tv: string }
  | { type: "back" }
  | { type: "leave" };

export const atTheDoor: RoomState = { view: "lobby", tv: null };

export function roomReducer(state: RoomState, event: RoomEvent): RoomState {
  switch (event.type) {
    case "sit":
      return state.view === "lobby" ? { view: "seated", tv: null } : state;
    case "open":
      return state.view === "seated" ? { view: "focus", tv: event.tv } : state;
    case "back":
      return state.view === "focus" ? { ...state, view: "seated" } : state;
    case "leave":
      return atTheDoor;
  }
}
