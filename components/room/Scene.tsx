"use client";

import type { RoomState } from "@/lib/room";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useRef, useState } from "react";
import {
  Color,
  type MeshBasicMaterial,
  type PerspectiveCamera,
  Vector3,
} from "three";
import { RoomCamera } from "./camera";
import { tvSlots, type TvSlot } from "./layout";

export interface SceneProps {
  state: RoomState;
  /** Project ids, in the order of the television slots. */
  tvs: string[];
  /** The television under the pointer or the keyboard focus. */
  active: string | null;
  /** Set when that came from the keyboard, so the view turns to it. */
  lookAtActive: boolean;
  /** Jump between views instead of travelling. */
  cut: boolean;
  /** Receives the pointer: the element that covers the room. */
  stage: RefObject<HTMLElement | null>;
  panel: RefObject<HTMLElement | null>;
  /** One element per television, kept exactly over its screen. */
  screens: RefObject<(HTMLElement | null)[]>;
  onReady: () => void;
  onLost: () => void;
  onDrag: () => void;
}

const HEADER = 52;
/** Pixels a finger may wander and still count as a tap. */
const TAP = 8;

const SCREEN_OFF = new Color("#0b0c10");
const SCREEN_ON = new Color("#767d93");
const SCREEN_ACTIVE = new Color("#c9ccd6");

type V3 = [number, number, number];

function Box({ size, at, tone = "#4a4d57" }: { size: V3; at: V3; tone?: string }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshLambertMaterial color={tone} />
    </mesh>
  );
}

function Television({
  slot,
  glass,
}: {
  slot: TvSlot;
  glass: (material: MeshBasicMaterial | null) => void;
}) {
  const { angle, reach, y, width, height } = slot;
  const knobs = 0.13;
  const rim = 0.05;

  return (
    <group
      position={[Math.sin(angle) * reach, y, -Math.cos(angle) * reach]}
      rotation-y={-angle}
    >
      <Box
        size={[width + rim * 2 + knobs, height + rim * 2, 0.42]}
        at={[knobs / 2, 0, -0.22]}
        tone="#5b5f6b"
      />
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial ref={glass} color={SCREEN_OFF} />
      </mesh>
    </group>
  );
}

/** One bay of shelving, turned to face the seat like the televisions on it. */
function Bay({ slots }: { slots: TvSlot[] }) {
  const { angle, reach } = slots[0];
  const width = Math.max(...slots.map((s) => s.width)) + 0.36;

  return (
    <group
      position={[Math.sin(angle) * reach, 0, -Math.cos(angle) * reach]}
      rotation-y={-angle}
    >
      {slots.map((s) => (
        <Box
          key={s.y}
          size={[width, 0.03, 0.5]}
          at={[0.065, s.y - s.height / 2 - 0.065, -0.24]}
        />
      ))}
      <Box size={[width, 0.03, 0.5]} at={[0.065, 1.86, -0.24]} />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          size={[0.03, 1.86, 0.5]}
          at={[0.065 + (side * width) / 2, 0.93, -0.24]}
        />
      ))}
    </group>
  );
}

function Furniture() {
  const legs = [-1, 1].flatMap((x) => [-1, 1].map((z) => [x, z] as const));

  return (
    <>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[16, 16]} />
        <meshLambertMaterial color="#2b2d34" />
      </mesh>
      <mesh position={[0, 3, -3.1]}>
        <planeGeometry args={[16, 6]} />
        <meshLambertMaterial color="#30323a" />
      </mesh>

      {/* Table */}
      <Box size={[1.5, 0.04, 0.7]} at={[0, 0.72, -0.9]} tone="#6a6e7a" />
      {legs.map(([x, z]) => (
        <Box
          key={`${x}${z}`}
          size={[0.05, 0.7, 0.05]}
          at={[x * 0.7, 0.35, -0.9 + z * 0.3]}
        />
      ))}

      {/* The interviewer's chair */}
      <Box size={[0.46, 0.05, 0.44]} at={[0, 0.45, 0.1]} tone="#6a6e7a" />
      <Box size={[0.46, 0.42, 0.04]} at={[0, 0.76, 0.32]} tone="#6a6e7a" />
      {legs.map(([x, z]) => (
        <Box
          key={`${x}${z}`}
          size={[0.04, 0.45, 0.04]}
          at={[x * 0.2, 0.225, 0.1 + z * 0.19]}
        />
      ))}
    </>
  );
}

const corner = new Vector3();

/** Keep a DOM element over a screen, wherever the camera has put it. */
function cover(
  element: HTMLElement,
  slot: TvSlot,
  camera: PerspectiveCamera,
  width: number,
  height: number,
) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const sx of [-0.5, 0.5]) {
    for (const sy of [-0.5, 0.5]) {
      const across = sx * slot.width;
      corner
        .set(
          Math.sin(slot.angle) * slot.reach + Math.cos(slot.angle) * across,
          slot.y + sy * slot.height,
          -Math.cos(slot.angle) * slot.reach + Math.sin(slot.angle) * across,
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

function Room({
  state,
  tvs,
  active,
  lookAtActive,
  cut,
  stage,
  panel,
  screens,
  onReady,
  onDrag,
}: SceneProps) {
  const invalidate = useThree((three) => three.invalidate);
  const [rig] = useState(() => new RoomCamera());
  const glass = useRef<(MeshBasicMaterial | null)[]>([]);
  /** Seconds since the visitor sat down; the televisions start one by one. */
  const seatedFor = useRef(0);
  const drawn = useRef(false);
  const resting = useRef(true);

  useEffect(() => {
    rig.go(state, tvSlots[tvs.indexOf(state.tv ?? "")], cut);
    invalidate();
  }, [rig, state, tvs, cut, invalidate]);

  useEffect(() => {
    const slot = tvSlots[tvs.indexOf(active ?? "")];
    if (slot && lookAtActive) rig.lookAt(slot);
    invalidate();
  }, [rig, active, lookAtActive, tvs, invalidate]);

  // A mouse looks by moving; a finger looks by dragging.
  const { view } = state;
  useEffect(() => {
    const element = stage.current;
    if (!element || view !== "seated") return;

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

  useFrame(({ camera, size }, delta) => {
    // After a rest the first delta covers the whole pause. While moving it is
    // real time, so a slow device drops frames instead of slowing down.
    const dt = resting.current ? 1 / 60 : Math.min(delta, 1 / 4);
    const { width, height } = size;
    if (!width || !height) return;

    const open = view === "focus" ? panel.current : null;
    const beside = open !== null && open.offsetWidth < width * 0.75;
    const moving = rig.update(
      camera as PerspectiveCamera,
      {
        width,
        height,
        top: HEADER,
        right: open && beside ? width - open.offsetLeft : 0,
        bottom: open && !beside ? height - open.offsetTop : 0,
      },
      dt,
    );

    seatedFor.current = view === "lobby" ? 0 : seatedFor.current + dt;
    let warming = false;
    tvs.forEach((id, i) => {
      const material = glass.current[i];
      const element = screens.current[i];
      if (element) {
        cover(element, tvSlots[i], camera as PerspectiveCamera, width, height);
      }
      if (!material) return;
      const wait = cut ? 0 : 1.1 + i * 0.25;
      const on = Math.min(1, Math.max(0, (seatedFor.current - wait) / 0.2));
      if (view !== "lobby" && on < 1) warming = true;
      material.color
        .copy(SCREEN_OFF)
        .lerp(id === active || id === state.tv ? SCREEN_ACTIVE : SCREEN_ON, on);
    });

    resting.current = !moving && !warming;
    if (!resting.current) invalidate();
    if (!drawn.current) {
      drawn.current = true;
      onReady();
    }
  });

  return (
    <>
      <hemisphereLight args={["#c8ccda", "#3a3a40", 1.1]} />
      <pointLight position={[-0.5, 1.5, -0.8]} intensity={5} color="#ffd9a8" />
      <Furniture />
      <Bay slots={[tvSlots[0]]} />
      <Bay slots={tvSlots.slice(1, 3)} />
      <Bay slots={tvSlots.slice(3, 5)} />
      {tvs.map((id, i) => (
        <Television
          key={id}
          slot={tvSlots[i]}
          glass={(material) => {
            glass.current[i] = material;
          }}
        />
      ))}
    </>
  );
}

/** The 3D half of the room. Everything here is downloaded after the cover. */
export default function Scene(props: SceneProps) {
  const { onLost } = props;

  return (
    <Canvas
      flat
      aria-hidden
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{ near: 0.05, far: 20 }}
      resize={{ scroll: false, debounce: 0 }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", onLost);
      }}
    >
      <color attach="background" args={["#121319"]} />
      <Room {...props} />
    </Canvas>
  );
}
