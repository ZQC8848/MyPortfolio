/**
 * Every tunable knob for the particle background lives here.
 * Tweak values in this file only — components read, never define, them.
 */

/**
 * Pre-baked point banks available as morph targets (served from /public).
 * Each .bin is a raw Float32Array of xyz triplets sampled offline from the
 * source OBJ in assets-src/models/ — run `npm run bake` after changing a
 * model there. Paths must be absolute — relative paths break on nested
 * routes like /project/:slug.
 */
export const MODELS = {
  visionPro: "/points/vision_pro.bin",
  david: "/points/David.bin",
  fightOn: "/points/FightOn.bin",
  rocket: "/points/rocket.bin",
} as const;

export type ShapeName = keyof typeof MODELS | "explode";

/** One stop along the scroll-driven morph. */
export interface ShapeKeyframe {
  shape: ShapeName;
  /**
   * CSS selector of the section this shape syncs to (e.g. "#work"). The
   * actual progress is measured from the element's real position and
   * re-measured on resize, so it stays correct on any viewport. On pages
   * missing any anchored element (e.g. /project/:slug), the background
   * falls back to a static "explode" scatter instead of the morph timeline.
   * Keyframes without an anchor are spaced automatically: first at the page
   * top, last at the bottom, middles evenly between their neighbours.
   */
  anchor?: string;
  /**
   * Where the anchored element's top edge sits (as a fraction of viewport
   * height, 0 = top) at the moment the shape is fully formed. Default 0.1 —
   * "section heading just arrived at the top of the screen".
   */
  anchorViewport?: number;
  /**
   * How long the fully-formed shape lingers before morphing on, as a
   * fraction of total page scroll (0.1 = stays converged for 10% of the
   * scroll). Anchored shapes hold from their anchor point onward; the
   * first/last keyframes hold at the page top/bottom. Default 0.
   */
  hold?: number;
  /**
   * Rotation offset: axis (auto-normalized) + angle in radians. Applied in
   * screen space on top of the idle spin, so e.g. a Z-axis tilt stays a
   * constant on-screen lean while the shape keeps spinning underneath.
   */
  rotateAxis?: readonly [number, number, number];
  rotateAngle?: number;
  /** Overrides `rotateAngle` below MOBILE_BREAKPOINT (particle nest only). */
  rotateAngleMobile?: number;
  /**
   * World-space position offset (+x right, +y up). Applied at the object
   * level, so the idle spin never swings it around.
   */
  offset?: readonly [number, number, number];
  /** Overrides `offset` below MOBILE_BREAKPOINT. */
  offsetMobile?: readonly [number, number, number];
  /**
   * Size multiplier on top of PARTICLES.modelSize (1 = unchanged). Like
   * `offset`, it's interpolated per-frame at the object level, so resizing
   * across the breakpoint takes effect instantly.
   */
  scale?: number;
  /** Overrides `scale` below MOBILE_BREAKPOINT. */
  scaleMobile?: number;
  /**
   * Centre of the idle swing for THIS shape (radians of Y rotation) — i.e.
   * the orientation the model rests at. Interpolated between neighbouring
   * keyframes per frame, so each model can face its own direction. Omit to
   * inherit PARTICLES.initialRotationY.
   */
  initialRotationY?: number;
  /**
   * Idle-swing amplitude for THIS shape (radians to EACH side of its
   * centre). Also interpolated between neighbours. 0 = this model holds
   * still. Omit to inherit PARTICLES.swingAmplitude.
   */
  swingAmplitude?: number;
}

/**
 * Shapes the cloud morphs through, top of page → bottom.
 * Offsets are baked per keyframe, so the same model can appear twice with
 * different orientation/position/size. Each shape can also set its own idle
 * swing via `initialRotationY` (resting angle) and `swingAmplitude` (how far
 * it rocks); omit either to inherit the PARTICLES defaults.
 */
export const SHAPE_KEYFRAMES: readonly ShapeKeyframe[] = [
  // The swing (PARTICLES.initialRotationY ± swingAmplitude) is repeated in
  // scripts/bake-nest.mjs, like the headset's below.
  { shape: "david", scale: 0.9, scaleMobile: 1.5 },
  // David has scattered by the time the work cards arrive, and nothing
  // forms again until the contact section at the bottom of the page.
  { shape: "explode", anchor: "#work", anchorViewport: 0.55, hold: 0.45 },
  // offset, offsetMobile, the tilt and the swing are repeated in
  // scripts/bake-nest.mjs (the model's `view`), which bakes what the headset
  // hides of itself at these angles: change them there too and re-bake.
  {
    shape: "visionPro",
    hold: 0.08,
    offset: [8, 0, 0],
    scale: 0.7,
    // On a phone it sits above the heading, well above the camera's eye
    // line, so it is tipped further to show the same side as on desktop.
    // The middle of the screen, where David stands in the hero. The Contact
    // section's text is laid out around it (global.css, max-width 767px).
    offsetMobile: [0, 0, 0],
    // Same ratio to David's size as on desktop (0.7 : 0.9), so the lines of
    // the two models stay equally far apart on a phone too.
    scaleMobile: 1.17,
    rotateAngleMobile: 0.6,
    // Tipped toward the camera and held at a three-quarter angle: seen level
    // and side-on, the band loop collapses into the visor and the headset
    // reads as a blob.
    rotateAxis: [1, 0, 0],
    rotateAngle: 0.4,
    initialRotationY: 0.55,
    swingAmplitude: 0.14,
  },
];

export const PARTICLES = {
  /** Point count on desktop / small screens. */
  count: 15000,
  countMobile: 7000,
  /** Base point size (scaled by depth + pixel ratio in the vertex shader). */
  size: 50,
  /**
   * Multiplier on `size` below MOBILE_BREAKPOINT. Phones run far fewer,
   * more spread-out points, so bumping this keeps the cloud reading as a
   * solid shape instead of a thin sprinkle. 1 = same as desktop.
   * (50 × 4.2 = 210, the same mobile size as before.)
   */
  sizeMobileScale: 4.2,
  /**
   * Per-particle random size interval, as multipliers of `size`: each
   * particle gets a random factor in [min, max]. [1, 1] = uniform points;
   * widen the interval for a more organic, dusty look.
   */
  sizeRange: [1.2, 2.4],
  /** Models are normalized so their largest dimension equals this. */
  modelSize: 22,
  /** Random-scatter radius multiplier for the "explode" shape. */
  explodeSpread: 2.2,
  colorA: "#6ea8fe",
  colorB: "#c084fc",
  /**
   * Brightness multiplier applied to every point's colour before additive
   * blending (1 = the raw colours above). Desktop runs many small, dense
   * points that read dim against the dark ground; boosting them here makes
   * overlaps bloom without touching the palette. Values above 1 are fine —
   * additive blending simply saturates where points stack.
   */
  brightness: 2,
  /** Overrides `brightness` below MOBILE_BREAKPOINT (fewer, larger points). */
  brightnessMobile: 1,
  /**
   * Bloom-like glow: each point's sprite grows by this fraction and the
   * extra ring gets a soft falloff halo, which additive blending sums into
   * a glow where points cluster. No post-processing pass, so the canvas
   * stays transparent over the page. 0 = no glow (the mobile default).
   */
  glow: 0.8,
  glowMobile: 0,
  /** How quickly the morph chases the scroll position (higher = snappier). */
  damp: 4,
  /**
   * Idle motion: instead of spinning full circles, the cloud rocks back and
   * forth around its base orientation. The swing follows a sine curve, so
   * angular speed is eased — slowest at the two extremes, fastest through
   * the middle. Amplitude is radians to EACH side of initialRotationY.
   */
  swingAmplitude: 0.4,
  /** Seconds for one full back-and-forth swing cycle. */
  swingPeriod: 24,
  /**
   * The "explode" scatter ignores the swing and keeps a continuous spin
   * instead (radians/second). The two motions cross-fade during morphs,
   * and leftover spin unwinds invisibly (mod 2π) as a model re-forms.
   */
  explodeRotation: 0.06,
  /**
   * Base Y rotation (radians), the centre of the swing. A 3/4 view reads
   * much better than a head-on one for shapes like the headset, whose
   * front-on silhouette is a low-density blob.
   */
  initialRotationY: 0.2,
} as const;

/**
 * A second, sparser always-on explode scatter rendered behind the morphing
 * cloud on the home page — a cheap depth/starfield layer. It never morphs.
 */
export const AMBIENT_PARTICLES = {
  count: 1200,
  countMobile: 600,
  /** Base point size (same depth/pixel-ratio scaling as the main cloud). */
  size: 120,
  /**
   * Multiplier on `size` below MOBILE_BREAKPOINT, like PARTICLES.sizeMobileScale
   * but for the background starfield. 1 = same as desktop.
   */
  sizeMobileScale: 3,
  /** Scatter radius multiplier of modelSize — wider than the main explode. */
  spread: 3.6,
  /** Slow counter-rotation, radians/second. */
  rotation: 0.02,
  /** Extra rotation driven by scrolling, radians over the full page scroll. */
  scrollRotation: 1.4,
  /** Tilt of the spin axis away from vertical, radians (0 = pure Y spin). */
  axisTilt: 0.45,
  /** How fast the tilted axis precesses around vertical, radians/second. */
  axisPrecession: 0.05,
} as const;

/**
 * Node graphs for the particle nest (docs/particle-nest/), keyed by the
 * shape names used in SHAPE_KEYFRAMES. Baked by `npm run bake:nest`.
 */
export const NEST_MODELS: Partial<Record<ShapeName, string>> = {
  david: "/nest/David.nest",
  visionPro: "/nest/vision_pro.nest",
};

/**
 * The particle nest: particles drift and link up like canvas-nest, and the
 * active model's slots grab the nearest free ones as scroll switches them on.
 * Distances are world units (a model is PARTICLES.modelSize across).
 */
export const NEST = {
  count: 10000,
  countMobile: 4000,
  /** Half extents of the box free particles drift and bounce in. */
  bounds: [30, 20, 22],
  /** Free particles closer than this are linked. */
  linkRadius: 2,
  /** Cap on links per free particle; only bites where particles bunch up. */
  maxLinksPerParticle: 6,
  maxLinksPerParticleMobile: 3,
  /** Cells with more free particles than this link over a shorter distance. */
  denseCellCount: 4,
  /** Candidates one particle examines per frame before giving up. */
  maxLinkChecks: 24,
  /** Capacity of the line buffer (model edges + free links + cursor links). */
  maxSegments: 30000,
  maxSegmentsMobile: 12000,
  /** Drift speed of free particles, units/second. */
  driftSpeed: 0.6,
  /** How fast a claimed particle closes on its slot (1/s). */
  seatRate: 5,
  /** Speed cap while travelling to a slot, units/second. */
  maxSeatSpeed: 40,
  /** Closer than this to its slot, a particle counts as seated. */
  arriveDistance: 0.3,
  /** Model edges fade out over this distance as a particle leaves its slot. */
  seatDistance: 1,
  /** A seated particle dragged farther than this is released. */
  releaseDistance: 1,
  /** Seconds a dragged-off particle cannot be claimed again. */
  claimCooldown: 0.5,
  /** Slots filled per frame at most, so a model assembles over a few frames. */
  claimsPerFrame: 120,
  claimsPerFrameMobile: 60,
  /** Grid shells a slot searches for a free particle before falling back. */
  claimSearchRings: 3,
  /** Burst speed given to particles released by scrolling, and its decay. */
  releaseKick: 16,
  kickDecay: 1.5,
  /**
   * Radius of the cursor's field around the camera→cursor ray, in CSS
   * pixels as it appears at the depth of the model. The simulation works in
   * world units, so NestField converts this every frame from the camera's
   * distance and the viewport's height: the field then looks the same size
   * in any window, instead of shrinking when the window is short or when
   * the camera backs off on a narrow one. Particles nearer the camera than
   * the model are still caught from further away on screen (perspective).
   */
  cursorRadiusPx: 140,
  /**
   * Upper limit on that radius in world units. On a very narrow window the
   * camera is far back, a model is small on screen, and 140 px would cover
   * most of it (and link the cursor to thousands of particles).
   */
  cursorRadiusMax: 7,
  /** Share of the distance to the ray closed per 1/60 s (canvas-nest: 0.03). */
  cursorPull: 0.03,
  /**
   * Line opacities: model edges, free-particle links, links to the cursor.
   * Edges and links match, so the background reads as the same material as
   * the model. A link still fades toward linkRadius (canvas-nest's rule), so
   * this is its opacity when the two particles touch.
   */
  edgeOpacity: 0.55,
  linkOpacity: 0.55,
  cursorOpacity: 0.35,
  /** Point brightness of free particles relative to seated ones (1 = same). */
  freeBrightness: 1,
  /** Extra point size of a seated particle (0.5 = 50% larger). */
  seatSizeBoost: 0.5,
  /**
   * Multiplier on PARTICLES.size below MOBILE_BREAKPOINT. Much smaller than
   * the old cloud's 4.2: that one needed big soft points to read as a solid
   * shape, here the lines carry the shape and big points just look like a
   * haze over it.
   */
  sizeMobileScale: 1.8,
  /**
   * Radius (0 to 0.5 of the sprite) inside which a point is fully opaque.
   * Small = a soft blob that fades from the centre out; large = a crisp
   * dot. Phones get the crisp one: no glow around the points.
   */
  coreEdge: 0.05,
  coreEdgeMobile: 0.34,
  /**
   * Smallest a point is drawn, in CSS pixels across (glow included). On a
   * narrow window the camera backs off and points shrink with everything
   * else; under this size they keep it and get dimmer instead, because
   * points of a pixel or two flicker as they move.
   */
  minPointSizePx: 3,
  /** Seconds the first model takes to assemble on page load. */
  introDuration: 2.5,
} as const;

/**
 * Pointer interaction — only active on hover-capable fine pointers (i.e.
 * desktop mice, not touch) and disabled under prefers-reduced-motion.
 * Both effects are near-free: repulsion runs in the vertex shader, sway is
 * a couple of damped floats per frame.
 */
export const POINTER_FX = {
  /**
   * Radius of the repulsion field, in world units around the camera→cursor
   * ray. The field is a cylinder cast from the camera through the cursor:
   * whatever the cursor covers reacts at every depth (perspective-correct),
   * in both the main cloud and the ambient backdrop.
   */
  repelRadius: 10,
  /** How far (world units) particles get pushed at the cursor centre. */
  repelStrength: 0.5,
  /** Camera sway amplitude in world units: [horizontal, vertical]. */
  sway: [1.6, 1.0],
  /** How quickly the camera chases the pointer (damp lambda). */
  swayDamp: 2.5,
} as const;

/** True for devices with a mouse-like pointer (hover + precision). */
export function isHoverPointer(): boolean {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export const CAMERA = {
  fov: 45,
  height: 4,
  /** Default camera distance (landscape). */
  distance: 30,
  /**
   * Minimum world-units of horizontal width the camera must frame; on
   * narrow/portrait screens the camera pulls back so the model still fits.
   */
  fitWidth: 38,
} as const;

/** Breakpoint below which mobile particle settings apply. */
export const MOBILE_BREAKPOINT = 768;

export function isMobileViewport(): boolean {
  return window.innerWidth < MOBILE_BREAKPOINT;
}

/**
 * false: phones run the same particle settings as the desktop (count, point
 * size, glow, brightness, link and segment limits, pixel ratio). Decided on
 * 2026-12-16 after trying it on a phone; the *Mobile values those settings
 * had are kept below in case a slower phone needs them back (set to true).
 * Layout is not affected: where and how large the models are on a phone
 * (offsetMobile, scaleMobile, rotateAngleMobile) still
 * follows the viewport.
 */
export const MOBILE_SETTINGS_ENABLED = false;

/** Whether the lighter phone settings apply (see MOBILE_SETTINGS_ENABLED). */
export function hasMobileSettings(): boolean {
  return MOBILE_SETTINGS_ENABLED && isMobileViewport();
}

export function getParticleCount(): number {
  return hasMobileSettings() ? PARTICLES.countMobile : PARTICLES.count;
}

export function getParticleSize(): number {
  return hasMobileSettings()
    ? PARTICLES.size * PARTICLES.sizeMobileScale
    : PARTICLES.size;
}

export function getParticleBrightness(): number {
  return hasMobileSettings()
    ? PARTICLES.brightnessMobile
    : PARTICLES.brightness;
}

export function getParticleGlow(): number {
  return hasMobileSettings() ? PARTICLES.glowMobile : PARTICLES.glow;
}

export function getAmbientSize(): number {
  return hasMobileSettings()
    ? AMBIENT_PARTICLES.size * AMBIENT_PARTICLES.sizeMobileScale
    : AMBIENT_PARTICLES.size;
}

/** Cap device pixel ratio harder on mobile GPUs. */
export function getDprRange(): [number, number] {
  return [1, hasMobileSettings() ? 1.5 : 2];
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
