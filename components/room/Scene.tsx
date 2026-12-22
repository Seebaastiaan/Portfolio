"use client";

import type { RoomState } from "@/lib/room";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AgXToneMapping,
  Matrix4,
  type Mesh,
  type PerspectiveCamera,
  type Texture,
  Vector3,
  VideoTexture,
} from "three";
import {
  type Atlas,
  atlases,
  loadDark,
  loadPicture,
  loadRoom,
  type RoomAssets,
} from "./assets";
import { RoomCamera } from "./camera";
import { type Spot, spotOf, TERMINAL } from "./layout";
import {
  bakedMaterial,
  cityMaterial,
  createGlow,
  glowPaintMaterial,
  screenMaterial,
  terminalMaterial,
} from "./materials";
import { paintedMessage, testCard } from "./paint";
import { mouse } from "./pointer";

/** What a television shows: a still, and a clip, if there is one, once open. */
export interface Channel {
  id: string;
  poster: string;
  clip?: string;
}

export interface SceneProps {
  state: RoomState;
  /** In the order of the television slots. */
  channels: Channel[];
  /** What is under the pointer or the keyboard focus. */
  active: string | null;
  /** Set when that came from the keyboard, so the view turns to it. */
  lookAtActive: boolean;
  /** Jump between views instead of travelling. */
  cut: boolean;
  /** Whether the open television plays its clip. */
  playing: boolean;
  /** Whether the reels of the recorder turn. */
  tape: boolean;
  /** Whether moving the mouse or a finger looks around. */
  looking: boolean;
  /** Whether the lamp on the desk is on. */
  lamp: boolean;
  /** Every television shows the test card. */
  card: boolean;
  /** The last thing touched; `count` goes up each time. */
  nudge: { id: string; count: number } | null;
  /** Receives the pointer: the element that covers the room. */
  stage: RefObject<HTMLElement | null>;
  panel: RefObject<HTMLElement | null>;
  /** The elements kept exactly over things in the room, by target. */
  covers: RefObject<Map<string, HTMLElement>>;
  onReady: () => void;
  onLost: () => void;
  /** What is in the middle of the view while the room holds the mouse. */
  onAim: (target: string | null) => void;
  /** A television has just come on. */
  onPower: (index: number) => void;
}

const HEADER = 52;
/** The strip at the bottom that holds a single button. */
const FOOT = 76;
/** Pixels a finger or the cursor may wander and still count as a tap. */
const TAP = 8;
/** Pixels by which aiming may miss. */
const AIM = 8;

/** Seconds from sitting down until the first set comes on, and between sets. */
const FIRST_SET = 1.1;
const NEXT_SET = 0.32;
const WARM_UP = 0.9;

/** The colour each group of sets throws on the room: middle, left and right. */
const THROW = [
  new Vector3(0.62, 0.72, 0.78),
  new Vector3(0.78, 0.88, 1.05),
  new Vector3(0.98, 1.02, 1.12),
];
const GROUPS = [[0], [1, 2], [3, 4]];

const REEL_SPEED = 2.4;

/** How long something moves after being touched, in seconds. */
const NUDGE = 1.4;
/** The parts of the room that do, and the picture that lights them. */
const LOOSE = [
  { id: "ball", piece: "Ball", light: "desk" },
  { id: "mask", piece: "Mask", light: "wall" },
  { id: "egg", piece: "Egg", light: "wall" },
] as const;

/** How far up, and how far over to a side, `t` seconds after being touched. */
function wobble(id: string, t: number) {
  if (t >= NUDGE) return { up: 0, over: 0 };
  if (id !== "ball") {
    return { up: 0, over: 0.32 * Math.exp(-t * 2.6) * Math.sin(t * 17) };
  }
  // One proper bounce and a small one.
  const hop = (from: number, long: number, high: number) => {
    const k = (t - from) / long;
    return k > 0 && k < 1 ? 4 * high * k * (1 - k) : 0;
  };
  return { up: hop(0, 0.42, 0.16) + hop(0.42, 0.26, 0.045), over: 0 };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const corner = new Vector3();

/**
 * Keep a DOM element over something, wherever the camera has put it. Returns
 * how big it is when it is right in the middle of the window, or Infinity.
 */
function cover(
  element: HTMLElement,
  spot: Spot,
  camera: PerspectiveCamera,
  width: number,
  height: number,
): number {
  const { yaw, pitch } = spot;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const sx of [-0.5, 0.5]) {
    for (const sy of [-0.5, 0.5]) {
      const across = sx * spot.width;
      const along = sy * spot.height;
      corner
        .set(
          spot.x + Math.cos(yaw) * across - Math.sin(yaw) * Math.sin(pitch) * along,
          spot.y + Math.cos(pitch) * along,
          spot.z + Math.sin(yaw) * across + Math.cos(yaw) * Math.sin(pitch) * along,
        )
        .project(camera);
      if (corner.z > 1) {
        // Behind the camera: out of sight, but the keyboard can still reach it. It
        // loses its size too, or its last one could stretch back over the screen.
        element.style.transform = "translate(-9999px)";
        element.style.width = element.style.height = "0";
        return Infinity;
      }
      const x = ((corner.x + 1) / 2) * width;
      const y = ((1 - corner.y) / 2) * height;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  element.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
  element.style.width = `${(right - left).toFixed(1)}px`;
  element.style.height = `${(bottom - top).toFixed(1)}px`;

  const aimed =
    Math.abs((left + right - width) / 2) < (right - left) / 2 + AIM &&
    Math.abs((top + bottom - height) / 2) < (bottom - top) / 2 + AIM;
  return aimed ? (right - left) * (bottom - top) : Infinity;
}

/**
 * Lowers the resolution when the device cannot keep up. It only looks at
 * frames in a row, because the room stops drawing when nothing moves.
 */
function useSteadyPace(onSlow: (dpr: number) => void) {
  const pace = useRef({ frames: 0, seconds: 0 });

  return useCallback(
    (delta: number, dpr: number) => {
      const p = pace.current;
      p.frames += 1;
      p.seconds += delta;
      if (p.frames < 30) return;
      const fps = p.frames / p.seconds;
      pace.current = { frames: 0, seconds: 0 };
      if (fps < 45 && dpr > 0.6) onSlow(Math.max(0.6, dpr * 0.8));
    },
    [onSlow],
  );
}

function Room({
  assets,
  state,
  channels,
  active,
  lookAtActive,
  cut,
  playing,
  tape,
  looking,
  lamp,
  card,
  nudge,
  stage,
  panel,
  covers,
  onReady,
  onAim,
  onPower,
  onSlow,
}: Omit<SceneProps, "onLost"> & {
  assets: RoomAssets;
  onSlow: (dpr: number) => void;
}) {
  const { view, target } = state;
  const gl = useThree((three) => three.gl);
  const invalidate = useThree((three) => three.invalidate);
  const keepPace = useSteadyPace(onSlow);
  const [rig] = useState(() => new RoomCamera());

  const tvs = useMemo(() => channels.map(({ id }) => id), [channels]);
  const { glow, bulb, dark, baked, city, laptop, screens, message, bars } = useMemo(() => {
    const glow = createGlow();
    const bulb = { value: 1 };
    const { light } = assets;
    const dark: Record<Atlas, { value: Texture | null }> = {
      wall: { value: null },
      desk: { value: null },
      room: { value: null },
    };
    const bake = (name: Atlas) =>
      bakedMaterial(light[name].base, light[name].glow, dark[name], glow, bulb);
    return {
      glow,
      bulb,
      dark,
      message: glowPaintMaterial(paintedMessage(), bulb),
      bars: testCard(),
      baked: { wall: bake("wall"), desk: bake("desk"), room: bake("room") },
      city: cityMaterial(assets.city),
      laptop: terminalMaterial(),
      screens: channels.map((_, i) => screenMaterial(i + 1)),
    };
  }, [assets, channels]);

  /** Seconds since the visitor sat down; the televisions start one by one. */
  const seatedFor = useRef(0);
  const lit = useRef(0);
  const drawn = useRef(false);
  const resting = useRef(true);
  const aimed = useRef<string | null>(null);
  const reels = useRef<(Mesh | null)[]>([]);
  const turned = useRef(0);
  const posters = useRef<(Texture | null)[]>([]);

  useEffect(() => {
    rig.go(state, spotOf(state.target, tvs), cut);
    invalidate();
  }, [rig, state, tvs, cut, invalidate]);

  useEffect(() => {
    const spot = spotOf(active, tvs);
    if (spot && lookAtActive) rig.lookAt(spot);
    invalidate();
  }, [rig, active, lookAtActive, tvs, invalidate]);

  useEffect(() => invalidate(), [tape, looking, invalidate]);

  // The dark is only downloaded for whoever finds the switch.
  const asked = useRef(false);
  useEffect(() => {
    invalidate();
    if (lamp || asked.current) return;
    asked.current = true;
    loadDark(gl).then(
      (pictures) => {
        for (const name of atlases) dark[name].value = pictures[name];
        invalidate();
      },
      () => {
        asked.current = false;
      },
    );
  }, [lamp, dark, gl, invalidate]);

  /** Seconds since each loose thing was touched. */
  const touched = useRef(new Map<string, number>());
  const loose = useRef(new Map<string, Mesh>());
  useEffect(() => {
    if (!nudge || cut) return;
    touched.current.set(nudge.id, 0);
    invalidate();
  }, [nudge, cut, invalidate]);

  // The stills can come after the room: the televisions start switched off.
  useEffect(() => {
    let gone = false;
    channels.forEach(async ({ poster }, i) => {
      const texture = await loadPicture(poster, gl).catch(() => null);
      if (gone || !texture) return texture?.dispose();
      posters.current[i] = texture;
      screens[i].uniforms.picture.value ??= texture;
      invalidate();
    });
    return () => {
      gone = true;
    };
  }, [channels, screens, gl, invalidate]);

  useEffect(() => {
    if (!card) return;
    const stills = posters.current;
    for (const { uniforms } of screens) uniforms.picture.value = bars;
    invalidate();
    return () => {
      screens.forEach(({ uniforms }, i) => {
        uniforms.picture.value = stills[i] ?? null;
      });
      invalidate();
    };
  }, [card, bars, screens, invalidate]);

  // Only the open television plays, and its frames are what redraws the room.
  const open = view === "focus" ? tvs.indexOf(target ?? "") : -1;
  const video = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const clip = channels[open]?.clip;
    if (!clip) return;
    const { picture } = screens[open].uniforms;
    const stills = posters.current;
    const element = document.createElement("video");
    element.muted = true;
    element.loop = true;
    element.playsInline = true;
    element.src = clip;
    const texture = new VideoTexture(element);
    texture.flipY = false;
    let frame = 0;
    const onFrame = () => {
      picture.value = texture;
      invalidate();
      frame = element.requestVideoFrameCallback(onFrame);
    };
    frame = element.requestVideoFrameCallback(onFrame);
    video.current = element;

    return () => {
      video.current = null;
      element.cancelVideoFrameCallback(frame);
      element.pause();
      element.removeAttribute("src");
      element.load();
      picture.value = stills[open] ?? null;
      texture.dispose();
      invalidate();
    };
  }, [open, channels, screens, invalidate]);

  useEffect(() => {
    if (open < 0) return;
    // Refused by a browser that saves power: the still stays.
    if (playing) video.current?.play().catch(() => {});
    else video.current?.pause();
  }, [open, playing]);

  // Held, the mouse looks by moving, as in a game. Otherwise a finger or the
  // cursor drags the room.
  useEffect(() => {
    const element = stage.current;
    if (!element || !looking) return;

    let grab: { id: number; x: number; y: number; far: boolean } | null = null;
    let dragged = false;

    const onDown = (e: PointerEvent) => {
      dragged = false;
      if (document.pointerLockElement || grab || e.button !== 0) return;
      grab = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false };
    };
    const onMove = (e: PointerEvent) => {
      if (document.pointerLockElement === element) {
        if (!e.movementX && !e.movementY) return;
        // From here on the crosshair says what is chosen, not the keyboard.
        const { activeElement } = document;
        if (activeElement instanceof HTMLButtonElement) activeElement.blur();
        rig.steer(e.movementX, e.movementY, mouse.get());
        invalidate();
        return;
      }
      if (!grab || e.pointerId !== grab.id) return;
      if (!e.buttons) {
        grab = null; // let go outside the window
        return;
      }
      const dx = e.clientX - grab.x;
      const dy = e.clientY - grab.y;
      if (!grab.far && Math.hypot(dx, dy) < TAP) return;
      dragged = true;
      grab = { ...grab, x: e.clientX, y: e.clientY, far: true };
      rig.drag(dx, dy, element.clientWidth, element.clientHeight);
      invalidate();
    };
    const onEnd = (e: PointerEvent) => {
      if (e.pointerId === grab?.id) grab = null;
    };
    // Letting go over a television is not choosing it.
    const onClick = (e: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    };

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", onEnd);
    element.addEventListener("pointercancel", onEnd);
    element.addEventListener("click", onClick, true);
    return () => {
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onEnd);
      element.removeEventListener("pointercancel", onEnd);
      element.removeEventListener("click", onClick, true);
    };
  }, [rig, stage, looking, invalidate]);

  // The reels were modelled in place; turn them about their own middle.
  const spindles = useMemo(
    () =>
      ["ReelL", "ReelR"].map((name) => {
        const { geometry, matrix } = assets.pieces.get(name)!;
        geometry.computeBoundingBox();
        return {
          matrix,
          middle: geometry.boundingBox!.getCenter(new Vector3()).applyMatrix4(matrix),
          axis: new Vector3().setFromMatrixColumn(matrix, 1).normalize(),
        };
      }),
    [assets],
  );

  /** Loose things tip over the middle of their base. */
  const feet = useMemo(
    () =>
      Object.fromEntries(
        LOOSE.map(({ id, piece }) => {
          const { geometry, matrix } = assets.pieces.get(piece)!;
          geometry.computeBoundingBox();
          const box = geometry.boundingBox!.clone().applyMatrix4(matrix);
          const foot = box.getCenter(new Vector3()).setY(box.min.y);
          return [id, { matrix, foot }];
        }),
      ),
    [assets],
  );

  useFrame(({ camera, size, viewport }, delta) => {
    // After a rest the first delta covers the whole pause. While moving it is
    // real time, so a slow device drops frames instead of slowing down.
    const rested = resting.current;
    const dt = rested ? 1 / 60 : Math.min(delta, 1 / 4);
    const { width, height } = size;
    if (!width || !height) return;
    const lens = camera as PerspectiveCamera;
    const upright = width < height;

    const sheet = view === "focus" ? panel.current : null;
    const beside = sheet !== null && sheet.offsetWidth < width * 0.75;
    // Below the laptop there is a button, or a phone's keyboard.
    const below = view !== "terminal" ? 0 : upright ? height * 0.45 : FOOT;
    const moving = rig.update(
      lens,
      {
        width,
        height,
        top: HEADER,
        right: sheet && beside ? width - sheet.offsetLeft : 0,
        bottom: sheet && !beside ? height - sheet.offsetTop : below,
      },
      dt,
    );

    // Of everything under the crosshair, the smallest is what they mean.
    let aim: string | null = null;
    let smallest = Infinity;
    covers.current.forEach((element, id) => {
      const spot = spotOf(id, tvs);
      if (!spot) return;
      const size = cover(element, spot, lens, width, height);
      if (size < smallest && !element.inert) [aim, smallest] = [id, size];
    });
    if (document.pointerLockElement !== stage.current) aim = null;
    if (aim !== aimed.current) {
      aimed.current = aim;
      onAim(aim);
    }

    seatedFor.current = view === "lobby" ? 0 : seatedFor.current + dt;
    let busy = false;
    const power = screens.map(({ uniforms }, i) => {
      const wait = cut ? 0 : FIRST_SET + i * NEXT_SET;
      const on =
        view === "lobby" ? 0 : clamp01((seatedFor.current - wait) / WARM_UP);
      if (on > 0 && lit.current === i) {
        lit.current = i + 1;
        onPower(i);
      }
      uniforms.power.value = on;
      if (view !== "lobby" && on < 1) busy = true;

      // The static clears for the set being looked at.
      const wanted = card || i === open || tvs[i] === active ? 1 : 0;
      const close = i === open ? 1 : 0;
      const step = cut ? 1 : 1 - Math.exp(-dt * 7);
      for (const [key, goal] of [
        ["tuned", wanted],
        ["near", close],
      ] as const) {
        const uniform = uniforms[key];
        uniform.value += (goal - uniform.value) * step;
        if (Math.abs(goal - uniform.value) < 0.004) uniform.value = goal;
        else busy = true;
      }
      return on;
    });
    if (view === "lobby") lit.current = 0;

    // The lamp goes as soon as there is a dark to show, with a flicker.
    const off = !lamp && dark.room.value !== null;
    if (bulb.value !== (off ? 0 : 1)) {
      const to = off ? 0 : 1;
      bulb.value += (to - bulb.value) * (cut ? 1 : 1 - Math.exp(-dt * 11));
      if (Math.abs(to - bulb.value) < 0.01) bulb.value = to;
      else busy = true;
    }

    for (const [id, t] of touched.current) {
      const { piece } = LOOSE.find((thing) => thing.id === id) ?? {};
      const mesh = loose.current.get(id);
      if (!piece || !mesh) continue;
      const { matrix, foot } = feet[id];
      const { up, over } = wobble(id, t + dt);
      mesh.matrix
        .makeTranslation(foot.x, foot.y + up, foot.z)
        .multiply(new Matrix4().makeRotationZ(over))
        .multiply(new Matrix4().makeTranslation(-foot.x, -foot.y, -foot.z))
        .multiply(matrix);
      mesh.matrixWorldNeedsUpdate = true;
      if (t + dt < NUDGE) touched.current.set(id, t + dt);
      else touched.current.delete(id);
      busy = true;
    }

    const animating = moving || busy;
    GROUPS.forEach((members, g) => {
      const on = members.reduce((sum, i) => sum + power[i], 0) / members.length;
      const flicker = animating && !cut ? 0.94 + Math.random() * 0.12 : 1;
      glow.value[g].copy(THROW[g]).multiplyScalar(on * flicker);
    });
    if (animating && !cut) {
      for (const { uniforms } of screens) uniforms.time.value += dt;
    }

    if (tape && !cut) {
      turned.current -= dt * REEL_SPEED;
      busy = true;
    }
    spindles.forEach(({ matrix, middle, axis }, i) => {
      const reel = reels.current[i];
      if (!reel) return;
      reel.matrix
        .makeTranslation(middle)
        .multiply(new Matrix4().makeRotationAxis(axis, turned.current))
        .multiply(new Matrix4().makeTranslation(middle.clone().negate()))
        .multiply(matrix);
      reel.matrixWorldNeedsUpdate = true;
    });

    if (!rested) keepPace(delta, viewport.dpr);
    resting.current = !moving && !busy;
    if (!resting.current) invalidate();
    if (!drawn.current) {
      drawn.current = true;
      onReady();
    }
  });

  const piece = (name: string) => {
    const { geometry, matrix } = assets.pieces.get(name)!;
    return { geometry, matrix, matrixAutoUpdate: false };
  };

  return (
    <>
      <mesh {...piece("City")} material={city} />
      {(["room", "wall", "desk"] as const).map((name) => (
        <mesh key={name} {...piece(name)} material={baked[name]} />
      ))}
      {["ReelL", "ReelR"].map((name, i) => (
        <mesh
          key={name}
          ref={(mesh) => {
            reels.current[i] = mesh;
          }}
          {...piece(name)}
          material={baked.desk}
        />
      ))}
      {screens.map((material, i) => (
        <mesh key={tvs[i]} {...piece(`Screen${i + 1}`)} material={material} />
      ))}
      <mesh {...piece("ScreenT")} material={laptop} name={TERMINAL} />
      {LOOSE.map(({ id, piece: name, light }) => (
        <mesh
          key={id}
          ref={(mesh) => {
            if (mesh) loose.current.set(id, mesh);
          }}
          {...piece(name)}
          material={baked[light]}
        />
      ))}
      <mesh material={message} position={[-1.02, 2.12, -2.55]}>
        <planeGeometry args={[1.0, 0.34]} />
      </mesh>
    </>
  );
}

function Furnished({
  onLost,
  ...props
}: SceneProps & { onSlow: (dpr: number) => void }) {
  const gl = useThree((three) => three.gl);
  const [assets, setAssets] = useState<RoomAssets | null>(null);

  useEffect(() => {
    let gone = false;
    loadRoom(gl).then(
      (loaded) => {
        if (!gone) setAssets(loaded);
      },
      () => {
        if (!gone) onLost();
      },
    );
    return () => {
      gone = true;
    };
  }, [gl, onLost]);

  return assets && <Room {...props} assets={assets} />;
}

/** The 3D half of the room. Everything here is downloaded after the cover. */
export default function Scene(props: SceneProps) {
  const { onLost } = props;
  // Kept here and not in the canvas, which goes back to its prop on every render.
  const [dpr, setDpr] = useState<number | [number, number]>([1, 1.75]);

  return (
    <Canvas
      aria-hidden
      frameloop="demand"
      dpr={dpr}
      camera={{ near: 0.05, far: 20 }}
      gl={{ toneMapping: AgXToneMapping, toneMappingExposure: 1.7 }}
      resize={{ scroll: false, debounce: 0 }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", onLost);
      }}
    >
      <color attach="background" args={["#0b0c12"]} />
      <Furnished {...props} onSlow={setDpr} />
    </Canvas>
  );
}
