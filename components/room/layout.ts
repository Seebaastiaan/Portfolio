/**
 * The room's measurements, in metres. The seat is the origin, the televisions
 * are ahead along −z, and angles are radians to the right of straight ahead.
 * The positions come from the Blender scene; see art/room.
 */
const deg = (d: number) => (d * Math.PI) / 180;

/** Eye height of someone sitting down, and of someone standing up. */
export const EYE = 1.25;
export const STANDING_EYE = 1.68;

export const LOOK_YAW = deg(35);
export const LOOK_PITCH = deg(15);

/** Straight behind the chair and to the left: where the terminal is. */
export const BEHIND = deg(-138);

/**
 * Something the visitor can open: a rectangle in the room, which a button is
 * kept over, and the direction the camera looks at it from.
 */
export interface Spot {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  /** Which way the rectangle is read. */
  yaw: number;
  /** 0 stands upright like a screen, −90° lies on the desk. */
  pitch: number;
  /** The camera's own pitch, when it does not look at it straight on. */
  from?: number;
}

const screen = { pitch: 0 };
const large = { ...screen, width: 0.577, height: 0.44 };
const small = { ...screen, width: 0.443, height: 0.327 };

/** The televisions, in the order of the projects. */
export const tvSpots: Spot[] = [
  { ...large, x: 0, y: 1.337, z: -2.1, yaw: 0 },
  { ...small, x: -0.921, y: 1.567, z: -1.887, yaw: deg(-27.5) },
  { ...small, x: -0.921, y: 0.997, z: -1.887, yaw: deg(-24) },
  { ...small, x: 0.921, y: 1.567, z: -1.887, yaw: deg(28.5) },
  { ...small, x: 0.921, y: 0.997, z: -1.887, yaw: deg(25) },
];

export const FOLDER = "folder";
export const RECORDER = "recorder";
export const TERMINAL = "terminal";

const objects: Record<string, Spot> = {
  [FOLDER]: {
    x: -0.02,
    y: 0.735,
    z: -0.93,
    width: 0.25,
    height: 0.34,
    yaw: deg(-4),
    pitch: deg(-90),
    from: deg(-58),
  },
  [RECORDER]: {
    x: -0.61,
    y: 0.81,
    z: -1.02,
    width: 0.45,
    height: 0.33,
    yaw: deg(-24),
    pitch: deg(-77),
    from: deg(-46),
  },
  [TERMINAL]: {
    x: -1.527,
    y: 0.926,
    z: 1.677,
    width: 0.329,
    height: 0.265,
    yaw: deg(-135),
    pitch: 0,
  },
};

/** Where something is, by project id or object name. */
export function spotOf(target: string | null, tvs: string[]): Spot | undefined {
  if (target === null) return undefined;
  return objects[target] ?? tvSpots[tvs.indexOf(target)];
}
