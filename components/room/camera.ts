/**
 * Every camera move in the room happens here: where the camera stands in each
 * view, how it travels between them, and how the visitor looks around.
 */
import type { RoomState, View } from "@/lib/room";
import type { PerspectiveCamera } from "three";
import { EYE, LOOK_PITCH, LOOK_YAW, tvSlots, type TvSlot } from "./layout";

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
  standing: 1,
  terminal: 0.9,
};
const SIT_DOWN = 1.8;

/** How far the view leans with the mouse, anywhere in the window. */
const LEAN = { yaw: deg(4), pitch: deg(2.5) };
/** Past this point, 0 to 1 from the middle, the mouse pushes the view round. */
const EDGE = 0.72;
/** Turning speed with the mouse right at the edge, radians per second. */
const PUSH_SPEED = deg(45);

/** How quickly the view catches up with the pointer; higher is snappier. */
const LOOK_SPEED = 5;
/** Below this the view counts as still, and the room stops drawing. */
const STILL = 0.0004;

const ease = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

/** Wide enough to see all three bays, up to the point where it distorts. */
function seatFov(aspect: number) {
  return clamp(2 * Math.atan(Math.tan(deg(38)) / aspect), deg(44), deg(70));
}

/** How hard the pointer pushes against an edge, −1 to 1. */
const edgePush = (v: number) =>
  Math.sign(v) * clamp((Math.abs(v) - EDGE) / (1 - EDGE), 0, 1);

const clampYaw = (v: number) => clamp(v, -LOOK_YAW, LOOK_YAW);
const clampPitch = (v: number) => clamp(v, -LOOK_PITCH, LOOK_PITCH);

/** On an upright phone the chair sits further back, so the side bays peek in. */
const seatBack = (aspect: number) => (aspect < 1 ? 0.5 : 0);

/** Straight in front of a screen, close enough for it to fill the free area. */
function facing(slot: TvSlot, frame: Frame): Pose {
  const { width, height, top, right, bottom } = frame;
  const aspect = width / height;
  const freeW = width - right;
  const freeH = height - top - bottom;
  const fov = aspect < 1 ? seatFov(aspect) : deg(38);

  const pixels = Math.min(
    freeH * 0.84,
    (freeW * 0.88 * slot.height) / slot.width,
  );
  const distance =
    (slot.height * height) / (pixels * 2 * Math.tan(fov / 2));
  const reach = slot.reach - distance;

  return {
    x: Math.sin(slot.angle) * reach,
    y: slot.y,
    z: -Math.cos(slot.angle) * reach,
    yaw: slot.angle,
    pitch: 0,
    fov,
    shiftX: -right / width,
    shiftY: (bottom - top) / height,
  };
}

interface Direction {
  yaw: number;
  pitch: number;
}
const ahead = (): Direction => ({ yaw: 0, pitch: 0 });

export class RoomCamera {
  private view: View = "lobby";
  private slot: TvSlot = tvSlots[0];
  private from: Pose | null = null;
  private now: Pose | null = null;
  private progress = 1;
  private seconds = 1;
  /** Where the visitor is looking right now, on the way to `turn + lean`. */
  private look = ahead();
  /** The direction chosen with a finger, the keyboard or the window's edge. */
  private turn = ahead();
  private lean = ahead();
  private push = ahead();
  /** The mouse is over something it could click. */
  private held = false;
  private seatZ = 0;

  /** Start travelling to a view. `cut` jumps there instead. */
  go(state: RoomState, slot: TvSlot | undefined, cut: boolean) {
    if (state.view === this.view && (!slot || slot === this.slot)) return;
    this.push = ahead();
    if (this.view === "lobby") {
      this.look = ahead();
      this.turn = ahead();
      this.lean = ahead();
    }
    this.seconds =
      this.view === "lobby" && state.view === "seated"
        ? SIT_DOWN
        : SECONDS[state.view];
    this.view = state.view;
    if (slot) {
      this.slot = slot;
      // Come back looking at the television that was open.
      this.lookAt(slot);
      this.look = { ...this.turn };
    }
    this.from = this.now;
    this.progress = cut ? 1 : 0;
  }

  /**
   * Mouse position across the window, −1 to 1 on each axis. The view leans a
   * little with it and turns only near the edges. `aiming` stops it where it
   * is, so a screen never slips from under the pointer about to click it.
   */
  lookWithMouse(x: number, y: number, aiming: boolean) {
    if (aiming) {
      this.push = ahead();
      if (!this.held) {
        this.lean = {
          yaw: this.look.yaw - this.turn.yaw,
          pitch: this.look.pitch - this.turn.pitch,
        };
      }
    } else {
      this.push = { yaw: edgePush(x), pitch: -edgePush(y) };
      this.lean = { yaw: x * LEAN.yaw, pitch: -y * LEAN.pitch };
    }
    this.held = aiming;
  }

  /** The mouse left the room. */
  release() {
    this.push = ahead();
  }

  /** Finger movement in pixels. The room follows the finger. */
  drag(dx: number, dy: number, width: number, height: number) {
    const perPixel = seatFov(width / height) / height;
    this.turn = {
      yaw: clampYaw(this.turn.yaw - dx * perPixel),
      pitch: clampPitch(this.turn.pitch + dy * perPixel),
    };
  }

  lookAt(slot: TvSlot) {
    const across = Math.sin(slot.angle) * slot.reach;
    const forward = Math.cos(slot.angle) * slot.reach + this.seatZ;
    this.lean = ahead();
    this.push = ahead();
    this.turn = {
      yaw: clampYaw(Math.atan(across / forward)),
      pitch: clampPitch(
        Math.atan((slot.y - EYE) / Math.hypot(across, forward)),
      ),
    };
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
          z: 2.5,
          yaw: 0,
          pitch: deg(-6),
          fov,
          shiftX: aspect > 1 ? 0.42 : 0,
          shiftY: aspect > 1 ? 0 : 0.42,
        };
      case "focus":
        return facing(this.slot, frame);
      case "seated":
        return { x: 0, y: EYE, z: this.seatZ, ...this.look, ...centred };
      case "standing":
      case "terminal":
        return { x: 0, y: 1.65, z: 0.2, ...this.look, ...centred };
    }
  }

  /** Move the camera one step. Returns whether it still has somewhere to go. */
  update(camera: PerspectiveCamera, frame: Frame, dt: number): boolean {
    this.seatZ = seatBack(frame.width / frame.height);
    const catchUp = 1 - Math.exp(-dt * LOOK_SPEED);
    const { look, turn, lean, push } = this;
    turn.yaw = clampYaw(turn.yaw + push.yaw * PUSH_SPEED * dt);
    turn.pitch = clampPitch(turn.pitch + push.pitch * PUSH_SPEED * dt);
    const lookGoal = {
      yaw: clampYaw(turn.yaw + lean.yaw),
      pitch: clampPitch(turn.pitch + lean.pitch),
    };
    look.yaw += (lookGoal.yaw - look.yaw) * catchUp;
    look.pitch += (lookGoal.pitch - look.pitch) * catchUp;
    const looking =
      Math.abs(lookGoal.yaw - look.yaw) > STILL ||
      Math.abs(lookGoal.pitch - look.pitch) > STILL;
    if (!looking) this.look = lookGoal;

    const goal = this.goal(frame);
    this.progress = Math.min(1, this.progress + dt / this.seconds);
    const from = this.from;
    if (from && this.progress < 1) {
      const k = ease(this.progress);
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

    const canLook = this.view !== "lobby" && this.view !== "focus";
    return this.progress < 1 || (looking && canLook);
  }
}
