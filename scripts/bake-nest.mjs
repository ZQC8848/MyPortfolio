/**
 * Offline node-graph baker for the particle nest (docs/particle-nest/).
 *
 * For each entry in MODELS it writes public/nest/<name>.nest: evenly spaced
 * nodes, the edges between them, and a per-node activation order (bottom →
 * top, jittered) that scroll progress thresholds. A model is one or more
 * .obj parts from assets-src/models/; extra parts are placed in the first
 * part's coordinate space (that is how the headset gets onto David's head).
 *
 * This is "route B" of the development doc — the graph is built from points:
 *   1. candidates: every vertex of a point-cloud OBJ, or a dense uniform
 *      surface sample of a mesh OBJ
 *   2. farthest-point sampling picks the nodes (even spacing; a part's
 *      `density` packs its nodes closer than the rest)
 *   3. each node links to its K nearest nodes; over-long links are dropped
 *
 * Output layout (little-endian, 4-byte aligned):
 *   "NEST" | u32 version | u32 N | u32 M | f32 xyz[N] | f32 order[N] | u16 ab[M]
 * Positions are unit-sized and centered, exactly like the old point banks,
 * so PARTICLES.modelSize keeps meaning the same thing.
 *
 * Run with: npm run bake:nest
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";

const SRC_DIR = "assets-src/models";
const OUT_DIR = "public/nest";

/**
 * What to bake. Each part is normalized on its own (largest dimension 1,
 * centered) and then, if it has a `place`, scaled, rotated (degrees, applied
 * X then Y then Z) and moved. The first part defines the model's space and
 * the result is NOT re-normalized — so adding a part never resizes or shifts
 * the first one.
 *
 * `density` > 1 spaces a part's nodes that many times closer than the
 * others, for small parts that would otherwise get too few nodes to read.
 */
const MODELS = [
  {
    name: "DavidVR",
    nodes: 3000,
    parts: [
      { file: "David.obj" },
      {
        // vision_pro.obj: +X is the front of the headset, +Y is up.
        file: "vision_pro.obj",
        place: { scale: 0.72, rotate: [0, -82, 0], position: [-0.03, 0.235, 0.07] },
        density: 1.5,
      },
    ],
  },
  // Turned so the visor faces +Z (toward the camera), like the other models.
  {
    name: "vision_pro",
    nodes: 2500,
    parts: [{ file: "vision_pro.obj", place: { scale: 1, rotate: [0, -90, 0], position: [0, 0, 0] } }],
  },
  { name: "rocket", nodes: 2500, parts: [{ file: "rocket.obj" }] },
];

/** Links per node before de-duplication. */
const K = 4;
/** Links longer than this × the median link length are dropped. */
const MAX_EDGE_RATIO = 2.2;
/** Random spread added to the height-based activation order. */
const ORDER_JITTER = 0.08;
/** Surface samples taken from a mesh before farthest-point sampling. */
const MESH_CANDIDATES = 60000;

/** Deterministic RNG so re-baking an unchanged model gives the same file. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeGeometry(geometry) {
  geometry.computeBoundingBox();
  const size = new THREE.Vector3();
  geometry.boundingBox.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z);
  if (maxDim > 0) geometry.scale(1 / maxDim, 1 / maxDim, 1 / maxDim);
  geometry.center();
}

/** Candidate points as a flat xyz Float32Array, unit-sized and centered. */
function loadPart(file, rand) {
  const obj = new OBJLoader().parse(readFileSync(path.join(SRC_DIR, file), "utf8"));
  let mesh = null;
  let cloud = null;
  obj.traverse((c) => {
    if (c.isMesh && !mesh) mesh = c;
    else if ((c.isPoints || c.isLineSegments) && !cloud) cloud = c.geometry;
  });
  if (mesh) {
    normalizeGeometry(mesh.geometry);
    const sampler = new MeshSurfaceSampler(mesh).setRandomGenerator(rand).build();
    const out = new Float32Array(MESH_CANDIDATES * 3);
    const tmp = new THREE.Vector3();
    for (let i = 0; i < MESH_CANDIDATES; i++) {
      sampler.sample(tmp);
      out[i * 3] = tmp.x;
      out[i * 3 + 1] = tmp.y;
      out[i * 3 + 2] = tmp.z;
    }
    return { points: out, kind: "mesh" };
  }
  if (cloud) {
    normalizeGeometry(cloud);
    return { points: new Float32Array(cloud.attributes.position.array), kind: "point cloud" };
  }
  throw new Error(`${file}: no usable geometry (mesh, points, or lines)`);
}

/** Scale, rotate (degrees; X, then Y, then Z) and move a part's points in place. */
function placePoints(points, place) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...place.position),
    new THREE.Quaternion().setFromEuler(
      new THREE.Euler(...place.rotate.map((d) => (d * Math.PI) / 180), "ZYX")
    ),
    new THREE.Vector3(place.scale, place.scale, place.scale)
  );
  const v = new THREE.Vector3();
  for (let i = 0; i < points.length; i += 3) {
    v.set(points[i], points[i + 1], points[i + 2]).applyMatrix4(m);
    points[i] = v.x;
    points[i + 1] = v.y;
    points[i + 2] = v.z;
  }
}

/** Load every part of a model into one candidate cloud, with a density per point. */
function loadCandidates(model, rand) {
  const chunks = [];
  const kinds = [];
  model.parts.forEach((part) => {
    const { points, kind } = loadPart(part.file, rand);
    if (part.place) placePoints(points, part.place);
    chunks.push({ points, density: part.density ?? 1 });
    kinds.push(`${part.file} (${kind}, ${points.length / 3})`);
  });
  const total = chunks.reduce((sum, c) => sum + c.points.length, 0);
  const points = new Float32Array(total);
  const density = new Float32Array(total / 3);
  let offset = 0;
  for (const c of chunks) {
    points.set(c.points, offset);
    density.fill(c.density, offset / 3, (offset + c.points.length) / 3);
    offset += c.points.length;
  }
  return { points, density, summary: kinds.join(" + ") };
}

/**
 * Farthest-point sampling: each pick is the candidate farthest from all picks
 * so far. Distances to a candidate are scaled by its density, so denser
 * parts keep being "far" for longer and end up with closer-spaced nodes.
 */
function farthestPointSample(points, density, count) {
  const total = points.length / 3;
  const n = Math.min(count, total);
  const out = new Float32Array(n * 3);
  const dist = new Float32Array(total).fill(Infinity);
  let current = 0;
  for (let k = 0; k < n; k++) {
    const cx = points[current * 3];
    const cy = points[current * 3 + 1];
    const cz = points[current * 3 + 2];
    out[k * 3] = cx;
    out[k * 3 + 1] = cy;
    out[k * 3 + 2] = cz;
    let best = -1;
    let bestD = -1;
    for (let i = 0; i < total; i++) {
      const dx = points[i * 3] - cx;
      const dy = points[i * 3 + 1] - cy;
      const dz = points[i * 3 + 2] - cz;
      const w = density[i];
      const d = (dx * dx + dy * dy + dz * dz) * w * w;
      if (d < dist[i]) dist[i] = d;
      if (dist[i] > bestD) {
        bestD = dist[i];
        best = i;
      }
    }
    current = best;
  }
  return out;
}

/** K-nearest-neighbour links, de-duplicated, with over-long links removed. */
function buildEdges(nodes) {
  const n = nodes.length / 3;
  const seen = new Set();
  const edges = [];
  const nearestIdx = new Int32Array(K);
  const nearestD = new Float32Array(K);
  for (let i = 0; i < n; i++) {
    nearestD.fill(Infinity);
    nearestIdx.fill(-1);
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const dx = nodes[j * 3] - nodes[i * 3];
      const dy = nodes[j * 3 + 1] - nodes[i * 3 + 1];
      const dz = nodes[j * 3 + 2] - nodes[i * 3 + 2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d >= nearestD[K - 1]) continue;
      let p = K - 1;
      while (p > 0 && nearestD[p - 1] > d) {
        nearestD[p] = nearestD[p - 1];
        nearestIdx[p] = nearestIdx[p - 1];
        p--;
      }
      nearestD[p] = d;
      nearestIdx[p] = j;
    }
    for (let k = 0; k < K; k++) {
      const j = nearestIdx[k];
      if (j < 0) continue;
      const a = Math.min(i, j);
      const b = Math.max(i, j);
      const key = a * n + b;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ a, b, len: Math.sqrt(nearestD[k]) });
    }
  }
  const sorted = edges.map((e) => e.len).sort((x, y) => x - y);
  const median = sorted[sorted.length >> 1];
  const kept = edges.filter((e) => e.len <= median * MAX_EDGE_RATIO);
  return { kept, dropped: edges.length - kept.length, median };
}

function bake(model) {
  const rand = mulberry32(0x6e657374);
  const { points, density, summary } = loadCandidates(model, rand);
  const nodes = farthestPointSample(points, density, model.nodes);
  const n = nodes.length / 3;
  const { kept, dropped, median } = buildEdges(nodes);

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minY = Math.min(minY, nodes[i * 3 + 1]);
    maxY = Math.max(maxY, nodes[i * 3 + 1]);
  }
  const order = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const h = (nodes[i * 3 + 1] - minY) / (maxY - minY || 1);
    order[i] = Math.min(Math.max(h + (rand() - 0.5) * 2 * ORDER_JITTER, 0), 0.999);
  }

  const m = kept.length;
  const buf = Buffer.alloc(16 + n * 16 + m * 4);
  buf.write("NEST", 0, "ascii");
  buf.writeUInt32LE(1, 4);
  buf.writeUInt32LE(n, 8);
  buf.writeUInt32LE(m, 12);
  Buffer.from(nodes.buffer).copy(buf, 16);
  Buffer.from(order.buffer).copy(buf, 16 + n * 12);
  const edgeView = new Uint16Array(m * 2);
  kept.forEach((e, i) => {
    edgeView[i * 2] = e.a;
    edgeView[i * 2 + 1] = e.b;
  });
  Buffer.from(edgeView.buffer).copy(buf, 16 + n * 16);

  const out = path.join(OUT_DIR, `${model.name}.nest`);
  writeFileSync(out, buf);
  console.log(
    `${model.name}: ${summary} -> ${out}: ` +
      `${n} nodes, ${m} edges (${dropped} long ones dropped, median length ${median.toFixed(4)}), ` +
      `${Math.round(buf.length / 1024)}KB`
  );
}

mkdirSync(OUT_DIR, { recursive: true });
MODELS.forEach(bake);
