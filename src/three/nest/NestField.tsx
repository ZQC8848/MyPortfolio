import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import {
  NEST,
  NEST_MODELS,
  PARTICLES,
  SHAPE_KEYFRAMES,
  getParticleBrightness,
  getParticleGlow,
  isMobileViewport,
  hasMobileSettings,
  prefersReducedMotion,
  type ShapeName,
} from "../../config";
import { useScrollProgress } from "../../lib/ScrollContext";
import { keyframeQuaternion } from "../sampling";
import { resolveTimeline, type Timeline } from "../timeline";
import { NestLoader } from "./format";
import { NestSim, type NestParams, type NestRay } from "./sim";
import {
  nestLineFragmentShader,
  nestLineVertexShader,
  nestPointFragmentShader,
  nestPointVertexShader,
} from "./shaders";

const NEST_SHAPES = Object.keys(NEST_MODELS) as ShapeName[];
const NEST_PATHS = NEST_SHAPES.map((k) => NEST_MODELS[k]!);

const SWING_CENTERS = SHAPE_KEYFRAMES.map(
  (kf) => kf.initialRotationY ?? PARTICLES.initialRotationY
);
const SWING_AMPLITUDES = SHAPE_KEYFRAMES.map(
  (kf) => kf.swingAmplitude ?? PARTICLES.swingAmplitude
);
/** Keyframe tilts, with the phone overrides applied or not. */
const keyframeQuats = (mobile: boolean) =>
  SHAPE_KEYFRAMES.map((kf) =>
    keyframeQuaternion(
      mobile && kf.rotateAngleMobile !== undefined
        ? { ...kf, rotateAngle: kf.rotateAngleMobile }
        : kf
    )
  );

/** Largest frame step the simulation will take (tab switches, hitches). */
const MAX_DT = 1 / 30;

/** Frames between refreshes of the dev timing overlay. */
const HUD_WINDOW = 30;

interface Props {
  /** Changes on navigation, so anchors are re-measured for the new page. */
  routeKey: string;
  /** Camera→cursor ray; origin is parked far away when there is no pointer. */
  ray: { origin: THREE.Vector3; dir: THREE.Vector3 };
}

/**
 * Which model the current scroll segment shows, and what fraction of its
 * slots is switched on. A segment runs from keyframe k0 to k1 at progress t;
 * keyframes without a node graph ("explode") mean "everything free".
 */
function resolveTarget(k0: number, k1: number, t: number): { shape: ShapeName | null; on: number } {
  const s0 = SHAPE_KEYFRAMES[k0].shape;
  const s1 = SHAPE_KEYFRAMES[k1].shape;
  const has0 = s0 in NEST_MODELS;
  const has1 = s1 in NEST_MODELS;
  if (has0 && has1) {
    if (s0 === s1) return { shape: s0, on: 1 };
    return t < 0.5 ? { shape: s0, on: 1 - 2 * t } : { shape: s1, on: 2 * t - 1 };
  }
  if (has0) return { shape: s0, on: 1 - t };
  if (has1) return { shape: s1, on: t };
  return { shape: null, on: 0 };
}

export default function NestField({ routeKey, ray }: Props) {
  const scroll = useScrollProgress();
  const loaded = useLoader(NestLoader, NEST_PATHS);
  const reducedMotion = useMemo(() => prefersReducedMotion(), []);
  const timeline = useRef<Timeline | null>(null);
  const progress = useRef<number | null>(null);
  const swingTime = useRef(0);
  const introTime = useRef(0);
  const hud = useRef<HTMLDivElement | null>(null);
  const hudAcc = useRef({ frames: 0, sum: [0, 0, 0, 0, 0, 0], max: 0 });

  useEffect(() => {
    const update = () => {
      timeline.current = resolveTimeline();
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(document.body);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [routeKey]);

  // Dev-only timing overlay: where the simulation's milliseconds go.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const el = document.createElement("div");
    el.style.cssText =
      "position:fixed;left:8px;bottom:8px;z-index:9999;padding:6px 8px;" +
      "font:11px/1.4 ui-monospace,monospace;color:#9fe;background:rgba(0,0,0,.6);" +
      "white-space:pre;pointer-events:none;border-radius:4px";
    document.body.appendChild(el);
    hud.current = el;
    return () => {
      el.remove();
      hud.current = null;
    };
  }, []);

  const { sim, pointGeometry, lineGeometry, pointUniforms, lineUniforms, scratch } = useMemo(() => {
    const mobile = hasMobileSettings();
    const params: NestParams = {
      ...NEST,
      cursorRadius: 0, // set every frame from NEST.cursorRadiusPx
      maxLinksPerParticle: mobile ? NEST.maxLinksPerParticleMobile : NEST.maxLinksPerParticle,
      maxSegments: mobile ? NEST.maxSegmentsMobile : NEST.maxSegments,
      claimsPerFrame: mobile ? NEST.claimsPerFrameMobile : NEST.claimsPerFrame,
      driftSpeed: reducedMotion ? 0 : NEST.driftSpeed,
      releaseKick: reducedMotion ? 0 : NEST.releaseKick,
    };
    const count = mobile ? NEST.countMobile : NEST.count;
    const s = new NestSim(count, params);

    const randoms = new Float32Array(count);
    for (let i = 0; i < count; i++) randoms[i] = Math.random();

    const pGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(s.pos, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const seatAttr = new THREE.BufferAttribute(s.seat, 1);
    seatAttr.setUsage(THREE.DynamicDrawUsage);
    pGeo.setAttribute("position", posAttr);
    pGeo.setAttribute("aSeat", seatAttr);
    const showAttr = new THREE.BufferAttribute(s.show, 1);
    showAttr.setUsage(THREE.DynamicDrawUsage);
    pGeo.setAttribute("aShow", showAttr);
    pGeo.setAttribute("aRandom", new THREE.BufferAttribute(randoms, 1));

    const lGeo = new THREE.BufferGeometry();
    const linePos = new THREE.BufferAttribute(s.linePos, 3);
    linePos.setUsage(THREE.DynamicDrawUsage);
    const lineAlpha = new THREE.BufferAttribute(s.lineAlpha, 1);
    lineAlpha.setUsage(THREE.DynamicDrawUsage);
    lGeo.setAttribute("position", linePos);
    lGeo.setAttribute("aAlpha", lineAlpha);
    lGeo.setDrawRange(0, 0);

    const colorA = new THREE.Color(PARTICLES.colorA);
    const colorB = new THREE.Color(PARTICLES.colorB);
    return {
      sim: s,
      pointGeometry: pGeo,
      lineGeometry: lGeo,
      pointUniforms: {
        uSize: { value: PARTICLES.size * (mobile ? NEST.sizeMobileScale : 1) },
        uSizeRange: { value: new THREE.Vector2(...PARTICLES.sizeRange) },
        uPixelRatio: { value: 1 },
        uColorA: { value: colorA },
        uColorB: { value: colorB },
        uBrightness: { value: getParticleBrightness() },
        uFreeBrightness: { value: NEST.freeBrightness },
        uGlow: { value: getParticleGlow() },
        uCoreEdge: { value: mobile ? NEST.coreEdgeMobile : NEST.coreEdge },
        uSeatSizeBoost: { value: NEST.seatSizeBoost },
        uMinSize: { value: NEST.minPointSizePx },
      },
      lineUniforms: {
        uColorA: { value: colorA },
        uColorB: { value: colorB },
        uBrightness: { value: getParticleBrightness() },
      },
      scratch: {
        matrix: new THREE.Matrix4(),
        spin: new THREE.Matrix4(),
        position: new THREE.Vector3(),
        quaternion: new THREE.Quaternion(),
        scale: new THREE.Vector3(),
        ray: { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: -1 } as NestRay,
        quats: keyframeQuats(isMobileViewport()),
      },
    };
  }, [reducedMotion]);

  useEffect(
    () => () => {
      pointGeometry.dispose();
      lineGeometry.dispose();
    },
    [pointGeometry, lineGeometry]
  );

  useFrame((state, delta) => {
    const tl = timeline.current;
    if (!tl) return;
    const dt = Math.min(delta, MAX_DT);
    pointUniforms.uPixelRatio.value = state.viewport.dpr;

    // Chase the scroll position (start on it; follow instantly under reduced motion).
    progress.current =
      progress.current === null || reducedMotion
        ? scroll.current
        : THREE.MathUtils.damp(progress.current, scroll.current, PARTICLES.damp, delta);
    const f = THREE.MathUtils.clamp(progress.current, 0, 1);

    const { stops, offsets, scales } = tl;
    let seg = 0;
    for (let i = stops.length - 2; i >= 0; i--) {
      if (f >= stops[i].at) {
        seg = i;
        break;
      }
    }
    const a0 = stops[seg].at;
    const a1 = stops[seg + 1].at;
    const t = a1 > a0 ? THREE.MathUtils.clamp((f - a0) / (a1 - a0), 0, 1) : 1;
    const k0 = stops[seg].kf;
    const k1 = stops[seg + 1].kf;

    // Where the model stands. Between two models the placement is blended,
    // so one slides into the other's spot. Next to an "explode" keyframe
    // there is nothing to blend with: the model keeps its own placement the
    // whole time it forms or scatters. Blending there made it slide in from
    // the scatter's position (the page centre) while its particles were
    // still on their way, so they chased a moving target.
    const has0 = SHAPE_KEYFRAMES[k0].shape in NEST_MODELS;
    const has1 = SHAPE_KEYFRAMES[k1].shape in NEST_MODELS;
    const p0 = has0 || !has1 ? k0 : k1;
    const p1 = has1 || !has0 ? k1 : k0;
    const o0 = offsets[p0];
    const o1 = offsets[p1];
    scratch.position.set(
      o0[0] + (o1[0] - o0[0]) * t,
      o0[1] + (o1[1] - o0[1]) * t,
      o0[2] + (o1[2] - o0[2]) * t
    );
    scratch.quaternion.slerpQuaternions(scratch.quats[p0], scratch.quats[p1], t);
    scratch.scale.setScalar((scales[p0] + (scales[p1] - scales[p0]) * t) * PARTICLES.modelSize);
    if (!reducedMotion) swingTime.current += delta;
    const center = SWING_CENTERS[p0] + (SWING_CENTERS[p1] - SWING_CENTERS[p0]) * t;
    const amplitude = SWING_AMPLITUDES[p0] + (SWING_AMPLITUDES[p1] - SWING_AMPLITUDES[p0]) * t;
    const angle =
      center + Math.sin((swingTime.current * Math.PI * 2) / PARTICLES.swingPeriod) * amplitude;
    scratch.matrix
      .compose(scratch.position, scratch.quaternion, scratch.scale)
      .multiply(scratch.spin.makeRotationY(angle));

    const target = resolveTarget(k0, k1, t);
    sim.setModel(target.shape ? loaded[NEST_SHAPES.indexOf(target.shape)] : null);
    const cam = state.camera.position;
    sim.updateSlots(scratch.matrix.elements, cam.x, cam.y, cam.z);

    // The cursor's field is a fixed size on screen: turn its pixel radius
    // into world units at the depth of the scene's centre, where the models
    // sit (the camera always looks at the origin).
    const fov = ((state.camera as THREE.PerspectiveCamera).fov * Math.PI) / 180;
    const worldPerPixel = (2 * cam.length() * Math.tan(fov / 2)) / state.size.height;
    sim.setCursorRadius(Math.min(NEST.cursorRadiusPx * worldPerPixel, NEST.cursorRadiusMax));

    // The first model assembles over introDuration instead of appearing whole.
    let on = target.on;
    if (!reducedMotion && introTime.current < NEST.introDuration) {
      introTime.current += delta;
      on *= Math.min(introTime.current / NEST.introDuration, 1);
    }

    if (reducedMotion) {
      sim.settle(on);
    } else {
      let r: NestRay | null = null;
      if (ray.origin.x < 1e5) {
        r = scratch.ray;
        r.ox = ray.origin.x;
        r.oy = ray.origin.y;
        r.oz = ray.origin.z;
        r.dx = ray.dir.x;
        r.dy = ray.dir.y;
        r.dz = ray.dir.z;
      }
      sim.step(dt, on, r);
    }

    pointGeometry.attributes.position.needsUpdate = true;
    pointGeometry.attributes.aSeat.needsUpdate = true;
    pointGeometry.attributes.aShow.needsUpdate = true;
    const linePos = lineGeometry.attributes.position as THREE.BufferAttribute;
    const lineAlpha = lineGeometry.attributes.aAlpha as THREE.BufferAttribute;
    linePos.clearUpdateRanges();
    linePos.addUpdateRange(0, sim.segCount * 6);
    linePos.needsUpdate = true;
    lineAlpha.clearUpdateRanges();
    lineAlpha.addUpdateRange(0, sim.segCount * 2);
    lineAlpha.needsUpdate = true;
    lineGeometry.setDrawRange(0, sim.segCount * 2);

    if (hud.current) {
      const acc = hudAcc.current;
      const st = sim.stats;
      acc.sum[0] += st.integrate;
      acc.sum[1] += st.edges;
      acc.sum[2] += st.grid;
      acc.sum[3] += st.links;
      acc.sum[4] += st.claims;
      acc.sum[5] += st.total;
      acc.max = Math.max(acc.max, st.total);
      if (++acc.frames >= HUD_WINDOW) {
        const avg = (i: number) => (acc.sum[i] / acc.frames).toFixed(2);
        hud.current.textContent =
          `nest sim  avg ${avg(5)} ms  max ${acc.max.toFixed(2)} ms\n` +
          `integrate ${avg(0)}  edges ${avg(1)}  grid ${avg(2)}  links ${avg(3)}  claims ${avg(4)}\n` +
          `free ${st.free}  bound ${st.bound}  segments ${st.segments}  on ${on.toFixed(2)}`;
        acc.frames = 0;
        acc.sum.fill(0);
        acc.max = 0;
      }
    }
  });

  return (
    <>
      <lineSegments geometry={lineGeometry} frustumCulled={false}>
        <shaderMaterial
          uniforms={lineUniforms}
          vertexShader={nestLineVertexShader}
          fragmentShader={nestLineFragmentShader}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </lineSegments>
      <points geometry={pointGeometry} frustumCulled={false}>
        <shaderMaterial
          uniforms={pointUniforms}
          vertexShader={nestPointVertexShader}
          fragmentShader={nestPointFragmentShader}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
}
