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
import { type Atlas, loadPicture, loadRoom, type RoomAssets } from "./assets";
import { RoomCamera } from "./camera";
import { type Spot, spotOf, TERMINAL } from "./layout";
import {
  bakedMaterial,
  cityMaterial,
  createGlow,
  screenMaterial,
  terminalMaterial,
} from "./materials";

/** What a television shows: a still, and a clip once it is open. */
export interface Channel {
  id: string;
  poster: string;
  clip: string;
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
  /** Receives the pointer: the element that covers the room. */
  stage: RefObject<HTMLElement | null>;
  panel: RefObject<HTMLElement | null>;
  /** The elements kept exactly over things in the room, by target. */
  covers: RefObject<Map<string, HTMLElement>>;
  onReady: () => void;
  onLost: () => void;
  onDrag: () => void;
  /** A television has just come on. */
  onPower: (index: number) => void;
}

const HEADER = 52;
/** The strip at the bottom that holds a single button. */
const FOOT = 76;
/** Pixels a finger may wander and still count as a tap. */
const TAP = 8;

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

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const corner = new Vector3();

/** Keep a DOM element over something, wherever the camera has put it. */
function cover(
  element: HTMLElement,
  spot: Spot,
  camera: PerspectiveCamera,
  width: number,
  height: number,
) {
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
      if (corner.z > 1) return; // behind the camera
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
  stage,
  panel,
  covers,
  onReady,
  onDrag,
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
  const { glow, baked, city, laptop, screens } = useMemo(() => {
    const glow = createGlow();
    const { light } = assets;
    const bake = (name: Atlas) =>
      bakedMaterial(light[name].base, light[name].glow, glow);
    return {
      glow,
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

  useEffect(() => invalidate(), [tape, invalidate]);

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

  // Only the open television plays, and its frames are what redraws the room.
  const open = view === "focus" ? tvs.indexOf(target ?? "") : -1;
  const video = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (open < 0) return;
    const { picture } = screens[open].uniforms;
    const stills = posters.current;
    const element = document.createElement("video");
    element.muted = true;
    element.loop = true;
    element.playsInline = true;
    element.src = channels[open].clip;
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

  // A mouse looks by moving; a finger looks by dragging.
  useEffect(() => {
    const element = stage.current;
    if (!element || (view !== "seated" && view !== "standing")) return;

    let finger: { id: number; x: number; y: number; far: boolean } | null = null;
    let dragged = false;

    const onDown = (e: PointerEvent) => {
      dragged = false;
      if (e.pointerType === "mouse" || finger) return;
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false };
    };
    const onMove = (e: PointerEvent) => {
      const { clientWidth: w, clientHeight: h } = element;
      if (e.pointerType === "mouse") {
        const over = e.target instanceof Element ? e.target : null;
        rig.lookWithMouse(
          (e.clientX / w) * 2 - 1,
          (e.clientY / h) * 2 - 1,
          over?.closest("button, a") != null,
        );
        invalidate();
        return;
      }
      if (!finger || e.pointerId !== finger.id) return;
      const dx = e.clientX - finger.x;
      const dy = e.clientY - finger.y;
      if (!finger.far && Math.hypot(dx, dy) < TAP) return;
      if (!finger.far) onDrag();
      dragged = true;
      finger = { ...finger, x: e.clientX, y: e.clientY, far: true };
      rig.drag(dx, dy, w, h);
      invalidate();
    };
    const onEnd = (e: PointerEvent) => {
      if (e.pointerId === finger?.id) finger = null;
    };
    const onLeave = () => rig.release();
    // Letting go over a television is not choosing it.
    const onClick = (e: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    };

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", onEnd);
    element.addEventListener("pointercancel", onEnd);
    element.addEventListener("pointerleave", onLeave);
    element.addEventListener("click", onClick, true);
    return () => {
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onEnd);
      element.removeEventListener("pointercancel", onEnd);
      element.removeEventListener("pointerleave", onLeave);
      element.removeEventListener("click", onClick, true);
    };
  }, [rig, stage, view, invalidate, onDrag]);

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

    covers.current.forEach((element, id) => {
      const spot = spotOf(id, tvs);
      if (spot) cover(element, spot, lens, width, height);
    });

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
      const wanted = i === open || tvs[i] === active ? 1 : 0;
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
