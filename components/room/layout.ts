/**
 * The room's measurements, in metres. The seat is the origin, the televisions
 * are ahead along −z, and angles are radians to the right of straight ahead.
 * The positions come from the Blender scene; see art/room.
 */
const deg = (d: number) => (d * Math.PI) / 180;

/** Eye height of someone sitting down, and of someone standing up. */
export const EYE = 1.25;
export const STANDING_EYE = 1.68;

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
export const NOTES = "notes";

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
  [NOTES]: {
    x: 0.33,
    y: 0.74,
    z: -0.88,
    width: 0.23,
    height: 0.31,
    yaw: deg(11),
    pitch: deg(-90),
    from: deg(-58),
  },
};

/** Turned to face the chair, whatever the shape of the thing itself. */
const towards = (yaw: number, pitch: number) => ({
  yaw: deg(yaw),
  pitch: deg(pitch),
});

/** Things nobody mentions. Some of them move when touched. */
export const hidden: Record<string, Spot> = {
  lamp: { x: 0.16, y: 1.06, z: -1.07, width: 0.2, height: 0.2, ...towards(8.5, -10) },
  ball: { x: 0.165, y: 0.773, z: -1.105, width: 0.098, height: 0.097, ...towards(8.5, -23) },
  disk: { x: -0.285, y: 0.739, z: -0.799, width: 0.16, height: 0.133, ...towards(-19.6, -31) },
  crate: { x: 0.677, y: 0.81, z: -1.096, width: 0.411, height: 0.259, ...towards(31.7, -18) },
  mask: { x: 0.021, y: 1.769, z: -2.428, width: 0.196, height: 0.26, ...towards(0.5, 12) },
  egg: { x: 1.108, y: 1.872, z: -2.056, width: 0.118, height: 0.169, ...towards(28.3, 15) },
};

/** Where something is, by project id or object name. */
export function spotOf(target: string | null, tvs: string[]): Spot | undefined {
  if (target === null) return undefined;
  return objects[target] ?? hidden[target] ?? tvSpots[tvs.indexOf(target)];
}
