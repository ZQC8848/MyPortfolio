/** Points: the existing glow sprite, with seated particles brighter and larger. */
export const nestPointVertexShader = /* glsl */ `
  uniform float uSize;
  uniform vec2 uSizeRange;
  uniform float uPixelRatio;
  uniform float uGlow;
  uniform float uSeatSizeBoost;
  uniform float uMinSize;
  attribute float aRandom;
  attribute float aSeat;
  attribute float aShow;
  varying float vRandom;
  varying float vSeat;
  varying float vShow;
  varying float vSmall;

  void main() {
    vRandom = aRandom;
    vSeat = aSeat;
    vec4 mv = viewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = uSize * mix(uSizeRange.x, uSizeRange.y, aRandom)
      * (1.0 + aSeat * uSeatSizeBoost)
      * uPixelRatio * (1.0 / -mv.z) * (1.0 + uGlow);
    // A sprite only a pixel or two wide flickers as it drifts: its bright
    // centre lands on a pixel one frame and between pixels the next. Below
    // the minimum the point stops shrinking and dims instead. Dimming by the
    // ratio of the areas would keep the light it sends out exactly equal,
    // but leaves the points too faint to see; the ratio of the sizes keeps
    // them visible.
    float minSize = uMinSize * uPixelRatio;
    float shrink = min(size / minSize, 1.0);
    gl_PointSize = max(size, minSize);
    vShow = aShow * shrink;
    // 1 at the minimum size, 0 from twice that up (see the fragment shader).
    vSmall = 1.0 - smoothstep(minSize, 2.0 * minSize, size);
  }
`;

export const nestPointFragmentShader = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uBrightness;
  uniform float uFreeBrightness;
  uniform float uGlow;
  uniform float uCoreEdge;
  varying float vRandom;
  varying float vSeat;
  varying float vShow;
  varying float vSmall;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5 || vShow < 0.004) discard;
    // uCoreEdge is where the disc reaches full opacity: near 0 gives a soft
    // blob that fades from the centre out, near 0.5 a crisp dot.
    float core = smoothstep(0.5, uCoreEdge, d * (1.0 + uGlow));
    float halo = uGlow > 0.0 ? pow(1.0 - d * 2.0, 2.0) * 0.28 : 0.0;
    float alpha = core * 0.85 + halo;
    // The normal profile is a bright centre a few percent of the sprite
    // wide. On a small sprite that centre is under a pixel and still
    // flickers as the point moves, whatever the sprite's size. Small points
    // use a blob that fills the sprite instead (about 1 px of spread at the
    // minimum size), scaled to carry the same total light.
    if (vSmall > 0.0) alpha = mix(alpha, exp(-18.0 * d * d) * 0.6, vSmall);
    gl_FragColor = vec4(
      mix(uColorA, uColorB, vRandom) * uBrightness * mix(uFreeBrightness, 1.0, vSeat),
      alpha * vShow
    );
  }
`;

/** Lines: 1px segments, colour by height across the scene, alpha per endpoint. */
export const nestLineVertexShader = /* glsl */ `
  attribute float aAlpha;
  varying float vAlpha;
  varying float vMix;

  void main() {
    vAlpha = aAlpha;
    vMix = clamp(position.y * 0.035 + 0.5, 0.0, 1.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

export const nestLineFragmentShader = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uBrightness;
  varying float vAlpha;
  varying float vMix;

  void main() {
    gl_FragColor = vec4(mix(uColorA, uColorB, vMix) * uBrightness, vAlpha);
  }
`;
