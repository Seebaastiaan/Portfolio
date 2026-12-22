/**
 * The room's measurements, in metres. The seat is the origin, the shelves are
 * ahead along −z, and angles are radians to the right of straight ahead.
 */
const deg = (d: number) => (d * Math.PI) / 180;

/** Eye height of someone sitting down. */
export const EYE = 1.18;

export interface TvSlot {
  /** Direction from the seat. */
  angle: number;
  /** Distance from the seat. */
  reach: number;
  /** Height of the middle of the screen. */
  y: number;
  /** Screen size, 16:10 like the captures it will show. */
  width: number;
  height: number;
}

const SIDE = deg(27);
const REACH = 2.35;
const small = { reach: REACH, width: 0.66, height: 0.4125 };

/**
 * Three bays of shelving: the first project alone in the middle, the others
 * stacked in pairs. On a phone each bay fills the screen.
 */
export const tvSlots: TvSlot[] = [
  { angle: 0, reach: REACH, y: 1.21, width: 0.96, height: 0.6 },
  { angle: -SIDE, y: 1.54, ...small },
  { angle: -SIDE, y: 0.96, ...small },
  { angle: SIDE, y: 1.54, ...small },
  { angle: SIDE, y: 0.96, ...small },
];

export const LOOK_YAW = deg(35);
export const LOOK_PITCH = deg(15);
