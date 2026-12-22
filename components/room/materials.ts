/**
 * The light in the room was worked out in Blender and arrives as pictures: one
 * with the lamp and the window, one with the window alone, and one with what
 * each group of televisions adds. These shaders add them up, so the room
 * brightens as the sets turn on and darkens when the lamp goes off.
 */
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  ShaderMaterial,
  type Texture,
  Vector3,
} from "three";

const plainVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** From light to picture: tone curve, contrast, and grain against banding. */
const develop = /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  vec4 develop(vec3 light) {
    vec3 c = sRGBTransferOETF(vec4(toneMapping(light), 1.0)).rgb;
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.4);
    return vec4(c + (hash(gl_FragCoord.xy) - 0.5) * 0.022, 1.0);
  }
`;

export const TV_GROUPS = 3;

/** What the televisions add, shared by every baked surface. */
export type RoomGlow = { value: Vector3[] };

export const createGlow = (): RoomGlow => ({
  value: Array.from({ length: TV_GROUPS }, () => new Vector3()),
});

/** 1 with the lamp on, 0 with it off. */
export type Lamp = { value: number };

export function bakedMaterial(
  base: Texture,
  glow: Texture,
  dark: { value: Texture | null },
  tvs: RoomGlow,
  lamp: Lamp,
) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { base: { value: base }, glow: { value: glow }, dark, tvs, lamp },
    vertexShader: plainVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D base;
      uniform sampler2D glow;
      uniform sampler2D dark;
      uniform float lamp;
      uniform vec3 tvs[${TV_GROUPS}];
      varying vec2 vUv;
      ${develop}
      // Light is stored as L / (1 + L), so dark corners keep their detail.
      vec3 unpack(vec3 c) {
        c = pow(c, vec3(2.2));
        return c / max(1.0 - c, 0.004);
      }
      void main() {
        vec3 light = unpack(texture2D(base, vUv).rgb);
        if (lamp < 1.0) light = mix(unpack(texture2D(dark, vUv).rgb), light, lamp);
        // One grey picture per group, stacked from top to bottom.
        for (int i = 0; i < ${TV_GROUPS}; i++) {
          float y = (float(i) + clamp(vUv.y, 0.002, 0.998)) / ${TV_GROUPS}.0;
          light += unpack(texture2D(glow, vec2(vUv.x, y)).rrr) / 8.0 * tvs[i];
        }
        gl_FragColor = develop(light);
      }
    `,
  });
}

/** Paint that only shows once the lamp is off. */
export function glowPaintMaterial(map: Texture, lamp: Lamp) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { map: { value: map }, lamp },
    vertexShader: plainVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float lamp;
      varying vec2 vUv;
      void main() {
        float paint = texture2D(map, vUv).r * (1.0 - lamp);
        gl_FragColor = vec4(vec3(0.42, 0.95, 0.66) * paint * 0.8, paint);
      }
    `,
  });
}

/** The city beyond the window. */
export function cityMaterial(map: Texture) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { map: { value: map } },
    vertexShader: plainVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      varying vec2 vUv;
      ${develop}
      void main() {
        gl_FragColor = develop(texture2D(map, vUv).rgb * 1.5);
      }
    `,
  });
}

/** The laptop's screen: ink, and a cursor waiting. Its text is HTML. */
export function terminalMaterial() {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      ink: { value: new Color("#1b2b9b").convertLinearToSRGB() },
      paper: { value: new Color("#f3f3ee").convertLinearToSRGB() },
    },
    vertexShader: plainVertex,
    fragmentShader: /* glsl */ `
      uniform vec3 ink;
      uniform vec3 paper;
      varying vec2 vUv;
      void main() {
        vec2 at = vec2(vUv.x, 1.0 - vUv.y);
        vec2 from = step(vec2(0.06, 0.08), at);
        vec2 to = step(at, vec2(0.10, 0.155));
        float cursor = from.x * from.y * to.x * to.y;
        float edge = smoothstep(0.0, 0.06, min(min(at.x, 1.0 - at.x), min(at.y, 1.0 - at.y)));
        gl_FragColor = vec4(mix(ink * (0.8 + 0.2 * edge), paper, cursor), 1.0);
      }
    `,
  });
}

export interface ScreenUniforms {
  picture: { value: Texture | null };
  /** 0 is a television that is off, 1 one that has warmed up. */
  power: { value: number };
  /** 0 is all static, 1 a clean picture. */
  tuned: { value: number };
  /** 0 seen from the chair, 1 right in front of it: the tube almost goes away. */
  near: { value: number };
  time: { value: number };
}

export type ScreenMaterial = ShaderMaterial & { uniforms: ScreenUniforms };

export function screenMaterial(seed: number): ScreenMaterial {
  const uniforms: ScreenUniforms & { seed: { value: number } } = {
    picture: { value: null },
    power: { value: 0 },
    tuned: { value: 0 },
    near: { value: 0 },
    time: { value: 0 },
    seed: { value: seed },
  };
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: uniforms as never,
    vertexShader: plainVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D picture;
      uniform float power, tuned, near, time, seed;
      varying vec2 vUv;

      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }

      void main() {
        vec2 uv = vUv;
        float tick = floor(time * 24.0) + seed * 37.0;
        float snowy = 1.0 - tuned;

        // The beam opens from a line across the middle.
        float open = smoothstep(0.15, 0.7, power);
        float beam = abs(uv.y - 0.5) * 2.0;
        float lit = power > 0.0 ? 1.0 - smoothstep(open, open + 0.03, beam) : 0.0;

        // Badly tuned, the picture tears sideways here and there.
        float row = floor(uv.y * 60.0);
        float tear = step(0.93, hash(vec2(row, tick))) * (hash(vec2(tick, row)) - 0.5);
        uv.x += tear * 0.05 * snowy;

        // Not tone mapped: the interface keeps its own colours.
        vec3 image = texture2D(picture, clamp(uv, 0.0, 1.0)).rgb;
        float grey = dot(image, vec3(0.3, 0.6, 0.1));
        image = mix(image, vec3(grey) * vec3(0.86, 0.94, 1.06), snowy * 0.55);

        float snow = hash(floor(vec2(vUv.x * 300.0, vUv.y * 220.0)) + tick * 7.0);
        float band = smoothstep(0.25, 0.0, abs(fract(vUv.y + seed * 0.37 + time * 0.11) - 0.5));
        vec3 colour = mix(image * mix(1.0, 0.74, snowy), vec3(snow) * vec3(0.72, 0.80, 0.92), snowy * (0.26 + 0.22 * band));

        // Scan lines, only where there are enough pixels to draw them.
        float lines = 240.0;
        float room = 1.0 - smoothstep(0.25, 0.5, fwidth(vUv.y) * lines);
        colour *= 1.0 - room * mix(0.16, 0.035, near) * (0.5 + 0.5 * cos(vUv.y * lines * 6.2832));

        // The first flash as it warms up.
        colour += vec3(0.75, 0.85, 1.0) * (1.0 - smoothstep(0.35, 1.0, power)) * step(0.001, power);

        // The tube: rounded corners, darker towards the rim, a soft reflection.
        vec2 q = abs(vUv - 0.5) - 0.5 + 0.06;
        float corner = length(max(q, 0.0)) - 0.06;
        if (corner > 0.002) discard; // the case shows here
        float glass = 1.0 - smoothstep(-0.006, 0.002, corner);
        vec2 r = vUv - 0.5;
        colour *= 1.0 - mix(0.75, 0.22, near) * dot(r, r);
        vec3 off = vec3(0.030, 0.034, 0.045) + vec3(0.05, 0.055, 0.07) * smoothstep(0.55, 0.0, length((vUv - vec2(0.3, 0.86)) * vec2(1.0, 1.7)));
        colour = mix(off, colour * mix(0.94, 1.0, near) + off * 0.25 * (1.0 - near), lit);

        gl_FragColor = vec4(mix(vec3(0.012), colour, glass), 1.0);
      }
    `,
  }) as unknown as ScreenMaterial;
}
