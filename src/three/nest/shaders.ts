/** Points: the existing glow sprite, with seated particles brighter and larger. */
export const nestPointVertexShader = /* glsl */ `
  uniform float uSize;
  uniform vec2 uSizeRange;
  uniform float uPixelRatio;
  uniform float uGlow;
  uniform float uSeatSizeBoost;
  attribute float aRandom;
  attribute float aSeat;
  varying float vRandom;
  varying float vSeat;

  void main() {
    vRandom = aRandom;
    vSeat = aSeat;
    vec4 mv = viewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * mix(uSizeRange.x, uSizeRange.y, aRandom)
      * (1.0 + aSeat * uSeatSizeBoost)
      * uPixelRatio * (1.0 / -mv.z) * (1.0 + uGlow);
  }
`;

export const nestPointFragmentShader = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uBrightness;
  uniform float uFreeBrightness;
  uniform float uGlow;
  varying float vRandom;
  varying float vSeat;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.05, d * (1.0 + uGlow));
    float halo = uGlow > 0.0 ? pow(1.0 - d * 2.0, 2.0) * 0.28 : 0.0;
    gl_FragColor = vec4(
      mix(uColorA, uColorB, vRandom) * uBrightness * mix(uFreeBrightness, 1.0, vSeat),
      core * 0.85 + halo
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
