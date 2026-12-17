import * as THREE from "three";

/**
 * A baked node graph (scripts/bake-nest.mjs): the slots a model is made of,
 * the edges between them, and the order slots switch on as scroll advances.
 */
export interface NestModel {
  /** Number of slots. */
  count: number;
  /** Slot positions, xyz triplets, unit-sized and centered. */
  positions: Float32Array;
  /** Per-slot activation threshold in [0, 1): active while order < activation. */
  order: Float32Array;
  /** Slot index pairs, two per edge. */
  edges: Uint16Array;
  edgeCount: number;
  /**
   * Per-slot visibility: bit k is set if the slot can be seen when the
   * camera's azimuth around the model is the k-th of VIEW_SAMPLES evenly
   * spaced angles from az0 to az1 (radians; atan2(-x, z) of the direction
   * to the camera in the model's space). az0 === az1 means "always visible".
   */
  visible: Uint16Array;
  az0: number;
  az1: number;
}

/** Viewing angles baked per slot (VIEW_SAMPLES in scripts/bake-nest.mjs). */
export const VIEW_SAMPLES = 16;

const HEADER_BYTES = 24;
const VERSION = 2;

/**
 * Parse a .nest buffer. Throws on anything that is not one — a missing file
 * comes back from the SPA fallback as index.html with HTTP 200, and the magic
 * bytes are what catches it.
 */
export function parseNest(buffer: ArrayBuffer, url = ""): NestModel {
  const fail = (why: string): never => {
    throw new Error(
      `NestLoader: "${url}" is not a nest file (${why}) — missing file served as HTML ` +
        `by an SPA fallback? Check NEST_MODELS and re-run \`npm run bake:nest\`.`
    );
  };
  if (buffer.byteLength < HEADER_BYTES) fail(`${buffer.byteLength} bytes`);
  const head = new DataView(buffer, 0, HEADER_BYTES);
  const magic = String.fromCharCode(
    head.getUint8(0),
    head.getUint8(1),
    head.getUint8(2),
    head.getUint8(3)
  );
  if (magic !== "NEST") fail("bad magic");
  if (head.getUint32(4, true) !== VERSION) fail("unsupported version, re-bake");
  const count = head.getUint32(8, true);
  const edgeCount = head.getUint32(12, true);
  if (buffer.byteLength !== HEADER_BYTES + count * 18 + edgeCount * 4) {
    fail("length does not match header");
  }
  return {
    count,
    edgeCount,
    positions: new Float32Array(buffer, HEADER_BYTES, count * 3),
    order: new Float32Array(buffer, HEADER_BYTES + count * 12, count),
    visible: new Uint16Array(buffer, HEADER_BYTES + count * 16, count),
    edges: new Uint16Array(buffer, HEADER_BYTES + count * 18, edgeCount * 2),
    az0: head.getFloat32(16, true),
    az1: head.getFloat32(20, true),
  };
}

/** useLoader-compatible loader for .nest files. */
export class NestLoader extends THREE.Loader<NestModel> {
  load(
    url: string,
    onLoad: (model: NestModel) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (err: unknown) => void
  ): void {
    const loader = new THREE.FileLoader(this.manager);
    loader.setResponseType("arraybuffer");
    loader.setPath(this.path);
    loader.load(
      url,
      (buffer) => {
        try {
          onLoad(parseNest(buffer as ArrayBuffer, url));
        } catch (err) {
          onError?.(err);
        }
      },
      onProgress,
      onError
    );
  }
}
