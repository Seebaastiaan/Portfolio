/**
 * Every camera move in the room happens here: where the camera stands in each
 * view, how it travels between them, and how the visitor looks around.
 */
import type { RoomState, View } from "@/lib/room";
import type { PerspectiveCamera } from "three";
import { BEHIND, EYE, type Spot, STANDING_EYE, tvSpots } from "./layout";
import type { MouseSettings } from "./pointer";

const deg = (d: number) => (d * Math.PI) / 180;
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

interface Pose {
  x: number;
  y: number;
  z: number;
  /** Radians, positive to the right. */
  yaw: number;
  /** Radians, positive upwards. */
  pitch: number;
  /** Vertical field of view, radians. */
  fov: number;
  /** Lens shift: moves the picture across the screen without turning. −1 to 1. */
  shiftX: number;
  shiftY: number;
}

/** The part of the window an open panel leaves free, in pixels. */
export interface Frame {
  width: number;
  height: number;
  top: number;
  right: number;
  bottom: number;
}

const SECONDS: Record<View, number> = {
  lobby: 1.2,
  seated: 0.8,
  focus: 0.9,
  standing: 1.5,
  terminal: 1.1,
};
const SIT_DOWN = 1.8;

/**
 * Degrees the view turns for each step of the mouse, at sensitivity 1. The
 * figure many shooters share, so a number brought from one of them feels right.
 */
const DEGREES_PER_STEP = 0.022;

/** How quickly the view turns to what the keyboard chose. */
const LOOK_SPEED = 5;
/** Below this the view counts as still, and the room stops drawing. */
const STILL = 0.0004;

interface Direction {
  yaw: number;
  pitch: number;
}

/** Where someone stands or sits, where they first look, and how far they can. */
interface Place {
  x: number;
  y: number;
  ahead: Direction;
  pitch: [min: number, max: number];
  /** To each side; without it they can turn all the way round. */
  yaw?: number;
}
const CHAIR: Place = {
  x: 0,
  y: EYE,
  // Low enough for the desk and the bottom televisions to fit in one look.
  ahead: { yaw: 0, pitch: deg(-7.5) },
  pitch: [deg(-60), deg(40)],
  yaw: deg(100),
};
const FEET: Place & { z: number } = {
  x: 0.1,
  y: STANDING_EYE,
  z: -0.1,
  ahead: { yaw: BEHIND, pitch: deg(-14) },
  pitch: [deg(-60), deg(45)],
};

/** The same direction, by the shortest way round from another. */
const nearest = (yaw: number, to: number) =>
  yaw + Math.round((to - yaw) / (2 * Math.PI)) * 2 * Math.PI;

const ease = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

/** Wide enough to see all three bays, up to the point where it distorts. */
function seatFov(aspect: number) {
  return clamp(2 * Math.atan(Math.tan(deg(40)) / aspect), deg(46), deg(70));
}

/** On an upright phone the chair sits further back, so the side bays peek in. */
const seatBack = (aspect: number) => (aspect < 1 ? 0.5 : 0);

/** In front of something, close enough for it to fill the free area. */
function facing(spot: Spot, frame: Frame): Pose {
  const { width, height, top, right, bottom } = frame;
  const aspect = width / height;
  const freeW = width - right;
  const freeH = height - top - bottom;
  const fov = aspect < 1 ? seatFov(aspect) : deg(38);

  const pixels = Math.min(
    freeH * 0.84,
    (freeW * 0.88 * spot.height) / spot.width,
  );
  const distance = (spot.height * height) / (pixels * 2 * Math.tan(fov / 2));
  const { yaw, pitch = 0 } = { yaw: spot.yaw, pitch: spot.from ?? spot.pitch };

  return {
    x: spot.x - Math.sin(yaw) * Math.cos(pitch) * distance,
    y: spot.y - Math.sin(pitch) * distance,
    z: spot.z + Math.cos(yaw) * Math.cos(pitch) * distance,
    yaw,
    pitch,
    fov,
    shiftX: -right / width,
    shiftY: (bottom - top) / height,
  };
}

export class RoomCamera {
  private view: View = "lobby";
  private spot: Spot = tvSpots[0];
  private from: Pose | null = null;
  private now: Pose | null = null;
  private progress = 1;
  private seconds = 1;
  /** Where the visitor is looking right now, on the way to `turn`. */
  private look = CHAIR.ahead;
  private turn = CHAIR.ahead;
  private seatZ = 0;

  /** Start travelling to a view. `cut` jumps there instead. */
  go(state: RoomState, spot: Spot | undefined, cut: boolean) {
    if (state.view === this.view && (!spot || spot === this.spot)) return;
    // Sitting down and standing up turn round, so they start by looking ahead.
    const fresh = this.view === "lobby" || this.isUp();
    this.seconds =
      this.view === "lobby" && state.view === "seated"
        ? SIT_DOWN
        : this.isUp() && state.view === "focus"
          ? SECONDS.standing
          : SECONDS[state.view];
    this.view = state.view;
    if (fresh || this.isUp()) this.look = this.turn = this.place().ahead;
    if (spot) {
      this.spot = spot;
      // Come back looking at whatever was open.
      if (!this.isUp()) {
        this.lookAt(spot);
        this.look = this.turn;
      }
    }
    this.from = this.now;
    this.progress = cut ? 1 : 0;
  }

  private isUp() {
    return this.view === "standing" || this.view === "terminal";
  }

  private place() {
    return this.isUp() ? FEET : CHAIR;
  }

  private face(yaw: number, pitch: number) {
    const { yaw: side = Infinity, pitch: limits } = this.place();
    this.turn = {
      yaw: clamp(yaw, -side, side),
      pitch: clamp(pitch, ...limits),
    };
  }

  /** Mouse movement while the room holds it: straight to the view, unsmoothed. */
  steer(dx: number, dy: number, { sensitivity, inverted }: MouseSettings) {
    const perStep = deg(DEGREES_PER_STEP * sensitivity);
    this.face(
      this.look.yaw + dx * perStep,
      this.look.pitch + dy * perStep * (inverted ? 1 : -1),
    );
    this.look = this.turn;
  }

  /** Dragging, in pixels: the room follows the finger or the cursor. */
  drag(dx: number, dy: number, width: number, height: number) {
    const perPixel = seatFov(width / height) / height;
    this.face(this.look.yaw - dx * perPixel, this.look.pitch + dy * perPixel);
    this.look = this.turn;
  }

  /** Turn towards something, for the keyboard. */
  lookAt(spot: Spot) {
    const { x, y } = this.place();
    const across = spot.x - x;
    const forward = (this.isUp() ? FEET.z : this.seatZ) - spot.z;
    this.face(
      nearest(Math.atan2(across, forward), this.look.yaw),
      Math.atan((spot.y - y) / Math.hypot(across, forward)),
    );
  }

  private goal(frame: Frame): Pose {
    const aspect = frame.width / frame.height;
    const fov = seatFov(aspect);
    const centred = { fov, shiftX: 0, shiftY: 0 };

    switch (this.view) {
      case "lobby":
        // Behind the chair. The lettering takes the left of a wide window and
        // the bottom of a tall one; the room moves out of its way.
        return {
          x: 0,
          y: 1.72,
          z: 2.6,
          yaw: 0,
          pitch: deg(-7),
          fov,
          shiftX: aspect > 1 ? 0.42 : 0,
          shiftY: aspect > 1 ? 0 : 0.42,
        };
      case "focus":
      case "terminal":
        return facing(this.spot, frame);
      case "seated":
        return {
          x: CHAIR.x,
          y: CHAIR.y,
          z: this.seatZ,
          ...this.look,
          ...centred,
        };
      case "standing":
        return {
          x: FEET.x,
          y: FEET.y,
          z: FEET.z,
          ...this.look,
          ...centred,
        };
    }
  }

  /** Move the camera one step. Returns whether it still has somewhere to go. */
  update(camera: PerspectiveCamera, frame: Frame, dt: number): boolean {
    this.seatZ = seatBack(frame.width / frame.height);
    const catchUp = 1 - Math.exp(-dt * LOOK_SPEED);
    const { look, turn } = this;
    const looking =
      Math.abs(turn.yaw - look.yaw) > STILL ||
      Math.abs(turn.pitch - look.pitch) > STILL;
    this.look = looking
      ? {
          yaw: look.yaw + (turn.yaw - look.yaw) * catchUp,
          pitch: look.pitch + (turn.pitch - look.pitch) * catchUp,
        }
      : turn;

    const goal = this.goal(frame);
    this.progress = Math.min(1, this.progress + dt / this.seconds);
    const from = this.from;
    if (from && this.progress < 1) {
      const k = ease(this.progress);
      from.yaw = nearest(from.yaw, goal.yaw);
      for (const key of Object.keys(goal) as (keyof Pose)[]) {
        goal[key] = from[key] + (goal[key] - from[key]) * k;
      }
    }
    this.now = goal;

    camera.position.set(goal.x, goal.y, goal.z);
    camera.rotation.set(goal.pitch, -goal.yaw, 0, "YXZ");
    camera.fov = (goal.fov * 180) / Math.PI;
    camera.aspect = frame.width / frame.height;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -goal.shiftX;
    camera.projectionMatrix.elements[9] = -goal.shiftY;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();

    const canLook = this.view === "seated" || this.view === "standing";
    return this.progress < 1 || (looking && canLook);
  }
}
