/**
 * Offline node-graph baker for the particle nest (docs/particle-nest/).
 *
 * For each entry in MODELS it writes public/nest/<name>.nest: evenly spaced
 * nodes, the edges between them, a per-node activation order (bottom → top,
 * jittered) that scroll progress thresholds, and a per-node record of the
 * viewing angles the node can be seen from, so the page can hide the nodes
 * that the model itself is covering.
 *
 * The graph is built from points ("route B" of the development doc):
 *   1. candidates: every vertex of a point-cloud OBJ, or a dense uniform
 *      surface sample of a mesh OBJ
 *   2. visibility: each candidate is tested from VIEW_SAMPLES directions
 *      across the model's swing; ones never seen are dropped
 *   3. farthest-point sampling picks the nodes (even spacing; a part's
 *      `density` packs its nodes closer than the rest)
 *   4. each node links to its K nearest nodes; over-long links are dropped
 *
 * Output layout (little-endian):
 *   "NEST" | u32 version | u32 N | u32 M | f32 az0 | f32 az1 |
 *   f32 xyz[N] | f32 order[N] | u16 visible[N] | u16 ab[M]
 * Positions are unit-sized and centered, exactly like the old point banks,
 * so PARTICLES.modelSize keeps meaning the same thing. Bit k of visible[i]
 * says node i can be seen when the camera's azimuth around the model is the
 * k-th of VIEW_SAMPLES evenly spaced angles from az0 to az1 (radians).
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

/** Camera position (CAMERA.height and CAMERA.distance in src/config.ts). */
const CAMERA = [0, 4, 30];

/**
 * What to bake. Each part is normalized on its own (largest dimension 1,
 * centered) and then, if it has a `place`, scaled, rotated (degrees, applied
 * X then Y then Z) and moved. The first part defines the model's space and
 * the result is NOT re-normalized — so adding a part never resizes or shifts
 * the first one.
 *
 * `density` > 1 spaces a part's nodes that many times closer than the
 * others, for small parts that would otherwise get too few nodes to read.
 *
 * `view` repeats how the model's keyframe in SHAPE_KEYFRAMES (src/config.ts)
 * shows it, and must be kept in step with it: `offsets` are the keyframe's
 * `offset` and `offsetMobile`, `tilt` its rotateAxis/rotateAngle, `swing` its
 * initialRotationY and swingAmplitude (radians). Visibility is baked for
 * that range plus VIEW_MARGIN; outside it the page uses the nearest baked
 * angle, so nodes are hidden slightly wrongly rather than not at all.
 */
const MODELS = [
  {
    name: "David",
    nodes: 3000,
    parts: [{ file: "David.obj" }],
    view: { offsets: [[0, 0, 0]], swing: [0.2, 0.4] },
  },
  // vision_pro.obj: +X is the front of the headset, +Y is up. Turned so the
  // visor faces +Z (toward the camera), like David.
  // The node count is chosen so the lines are as far apart on the page as
  // David's: the headset is drawn smaller (keyframe scale 0.7 against 0.9),
  // so the same spacing on screen takes a wider spacing in the model. Aim
  // for a median edge length near David's × 0.9 / 0.7.
  {
    name: "vision_pro",
    nodes: 1500,
    parts: [{ file: "vision_pro.obj", place: { scale: 1, rotate: [0, -90, 0], position: [0, 0, 0] } }],
    view: {
      offsets: [
        [8, 0, 0],
        [0, 0, 0],
      ],
      tilt: { axis: [1, 0, 0], angle: 0.4 },
      swing: [0.55, 0.14],
    },
  },
];

/** Links per node before de-duplication. */
const K = 4;
/** Links longer than this × the median link length are dropped. */
const MAX_EDGE_RATIO = 2.2;
/** Random spread added to the height-based activation order. */
const ORDER_JITTER = 0.08;
/** Surface samples taken from a mesh before farthest-point sampling. */
const MESH_CANDIDATES = 60000;
/** Viewing angles baked per node; one bit each, so at most 16. */
const VIEW_SAMPLES = 16;
/** Extra angle baked on each side of the swing, in radians (camera sway). */
const VIEW_MARGIN = 0.14;
/**
 * A point is hidden when another point lies in front of it inside a cone:
 * closer to the camera by more than COVER_DEPTH + COVER_SLOPE × their
 * sideways distance, for sideways distances up to COVER_RADIUS. Lengths are
 * multiples of the candidates' mean spacing. The slope is what keeps a
 * surface seen at a slant from hiding itself (2.5 allows up to 68°).
 */
const COVER_RADIUS = 3;
const COVER_DEPTH = 0.6;
const COVER_SLOPE = 2.5;
/**
 * Node spacing of a point seen in every view relative to one seen in a
 * single view. Below 1, the parts that are on show most of the time get
 * more of the nodes than the edges that only turn into view briefly.
 */
const RARE_VIEW_DENSITY = 0.5;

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
 * The range of camera azimuth a model is seen from, and the camera's
 * elevation, both measured in the model's own space (before its swing).
 *
 * On the page a slot's world position is offset + tilt · swingY(θ) · p, so
 * the direction to the camera in model space is swingY(-θ) · tilt⁻¹ ·
 * (camera - offset): its elevation does not depend on θ and its azimuth is
 * θ plus a constant. Azimuth here is atan2(-x, z), matching sim.ts.
 */
function viewRange({ offsets, tilt, swing }) {
  const inverse = new THREE.Quaternion();
  if (tilt) inverse.setFromAxisAngle(new THREE.Vector3(...tilt.axis).normalize(), tilt.angle).invert();
  let lo = Infinity;
  let hi = -Infinity;
  let elevation = 0;
  offsets.forEach((offset, i) => {
    const c = new THREE.Vector3(...CAMERA).sub(new THREE.Vector3(...offset)).applyQuaternion(inverse);
    const base = Math.atan2(-c.x, c.z);
    lo = Math.min(lo, base + swing[0] - swing[1]);
    hi = Math.max(hi, base + swing[0] + swing[1]);
    if (i === 0) elevation = Math.asin(c.y / c.length());
  });
  return { az0: lo - VIEW_MARGIN, az1: hi + VIEW_MARGIN, elevation };
}

/**
 * For every point, a bit mask of the VIEW_SAMPLES views it is visible in.
 *
 * David is a point cloud, so there are no faces to ray-cast against. Each
 * view instead sorts the points into a grid facing the camera and compares
 * every point with the ones in its own and the surrounding cells (see
 * COVER_* above for the rule).
 */
function visibilityMasks(points, { az0, az1, elevation }) {
  const total = points.length / 3;
  // Mean spacing of a surface sample: the points cover roughly the area of
  // the bounding box's faces.
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i++) {
    min[i % 3] = Math.min(min[i % 3], points[i]);
    max[i % 3] = Math.max(max[i % 3], points[i]);
  }
  const [sx, sy, sz] = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const spacing = Math.sqrt((2 * (sx * sy + sy * sz + sz * sx)) / total);
  const radius = spacing * COVER_RADIUS;
  const radius2 = radius * radius;
  const depthSlack = spacing * COVER_DEPTH;
  const size = Math.ceil(2 / radius) + 2; // the model fits in a radius-1 ball

  const masks = new Uint16Array(total);
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const u = new Float32Array(total);
  const v = new Float32Array(total);
  const d = new Float32Array(total);
  const cellOf = new Int32Array(total);
  const start = new Int32Array(size * size + 1);
  const sorted = new Int32Array(total);

  for (let k = 0; k < VIEW_SAMPLES; k++) {
    const az = az0 + ((az1 - az0) * k) / (VIEW_SAMPLES - 1);
    forward.set(
      -Math.cos(elevation) * Math.sin(az),
      Math.sin(elevation),
      Math.cos(elevation) * Math.cos(az)
    );
    right.set(0, 1, 0).cross(forward).normalize();
    up.copy(forward).cross(right);

    // Counting sort of the points into grid cells.
    start.fill(0);
    for (let i = 0; i < total; i++) {
      const x = points[i * 3];
      const y = points[i * 3 + 1];
      const z = points[i * 3 + 2];
      u[i] = x * right.x + y * right.y + z * right.z;
      v[i] = x * up.x + y * up.y + z * up.z;
      d[i] = x * forward.x + y * forward.y + z * forward.z;
      cellOf[i] = (Math.floor((v[i] + 1) / radius) + 1) * size + Math.floor((u[i] + 1) / radius) + 1;
      start[cellOf[i] + 1]++;
    }
    for (let c = 0; c < size * size; c++) start[c + 1] += start[c];
    const fill = start.slice(0, size * size);
    for (let i = 0; i < total; i++) sorted[fill[cellOf[i]]++] = i;

    for (let i = 0; i < total; i++) {
      let covered = false;
      for (let dv = -1; dv <= 1 && !covered; dv++) {
        const row = cellOf[i] + dv * size;
        for (let j = start[row - 1], end = start[row + 2]; j < end; j++) {
          const q = sorted[j];
          const ahead = d[q] - d[i] - depthSlack;
          if (ahead <= 0) continue;
          const du = u[q] - u[i];
          const dw = v[q] - v[i];
          const side2 = du * du + dw * dw;
          if (side2 < radius2 && ahead * ahead > COVER_SLOPE * COVER_SLOPE * side2) {
            covered = true;
            break;
          }
        }
      }
      if (!covered) masks[i] |= 1 << k;
    }
  }
  return masks;
}

/**
 * Drop the candidates that are never visible, keeping the arrays in step,
 * and thin out the ones that are rarely visible (RARE_VIEW_DENSITY).
 */
function dropHidden(points, density, masks) {
  let kept = 0;
  for (let i = 0; i < masks.length; i++) if (masks[i]) kept++;
  const outPoints = new Float32Array(kept * 3);
  const outDensity = new Float32Array(kept);
  const outMasks = new Uint16Array(kept);
  let k = 0;
  for (let i = 0; i < masks.length; i++) {
    if (!masks[i]) continue;
    outPoints.set(points.subarray(i * 3, i * 3 + 3), k * 3);
    let views = 0;
    for (let b = masks[i]; b; b &= b - 1) views++;
    outDensity[k] =
      density[i] * (RARE_VIEW_DENSITY + (1 - RARE_VIEW_DENSITY) * (views / VIEW_SAMPLES));
    outMasks[k++] = masks[i];
  }
  return { points: outPoints, density: outDensity, masks: outMasks };
}

/**
 * Farthest-point sampling: each pick is the candidate farthest from all picks
 * so far. Distances to a candidate are scaled by its density, so denser
 * parts keep being "far" for longer and end up with closer-spaced nodes.
 * Returns the picked candidates' indices.
 */
function farthestPointSample(points, density, count) {
  const total = points.length / 3;
  const n = Math.min(count, total);
  const out = new Int32Array(n);
  const dist = new Float32Array(total).fill(Infinity);
  let current = 0;
  for (let k = 0; k < n; k++) {
    const cx = points[current * 3];
    const cy = points[current * 3 + 1];
    const cz = points[current * 3 + 2];
    out[k] = current;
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
  let { points, density, summary } = loadCandidates(model, rand);
  let masks = new Uint16Array(points.length / 3).fill(0xffff);
  let range = { az0: 0, az1: 0 };
  if (model.view) {
    const before = points.length / 3;
    range = viewRange(model.view);
    ({ points, density, masks } = dropHidden(points, density, visibilityMasks(points, range)));
    const deg = (r) => Math.round((r * 180) / Math.PI);
    summary +=
      `, ${points.length / 3} of ${before} ever visible over azimuth ` +
      `${deg(range.az0)}° to ${deg(range.az1)}° at elevation ${deg(range.elevation)}°`;
  }
  const picked = farthestPointSample(points, density, model.nodes);
  const n = picked.length;
  const nodes = new Float32Array(n * 3);
  const visible = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    nodes.set(points.subarray(picked[i] * 3, picked[i] * 3 + 3), i * 3);
    visible[i] = masks[picked[i]];
  }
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
  const HEADER = 24;
  const buf = Buffer.alloc(HEADER + n * 18 + m * 4);
  buf.write("NEST", 0, "ascii");
  buf.writeUInt32LE(2, 4);
  buf.writeUInt32LE(n, 8);
  buf.writeUInt32LE(m, 12);
  buf.writeFloatLE(range.az0, 16);
  buf.writeFloatLE(range.az1, 20);
  Buffer.from(nodes.buffer).copy(buf, HEADER);
  Buffer.from(order.buffer).copy(buf, HEADER + n * 12);
  Buffer.from(visible.buffer).copy(buf, HEADER + n * 16);
  const edgeView = new Uint16Array(m * 2);
  kept.forEach((e, i) => {
    edgeView[i * 2] = e.a;
    edgeView[i * 2 + 1] = e.b;
  });
  Buffer.from(edgeView.buffer).copy(buf, HEADER + n * 18);

  // How many nodes show at the middle of the swing — the rest are waiting
  // on a side the camera is not looking at.
  const mid = VIEW_SAMPLES >> 1;
  let showing = 0;
  for (let i = 0; i < n; i++) showing += (visible[i] >> mid) & 1;

  const out = path.join(OUT_DIR, `${model.name}.nest`);
  writeFileSync(out, buf);
  console.log(
    `${model.name}: ${summary} -> ${out}: ` +
      `${n} nodes (${showing} showing mid-swing), ${m} edges (${dropped} long ones dropped, ` +
      `median length ${median.toFixed(4)}), ${Math.round(buf.length / 1024)}KB`
  );
}

mkdirSync(OUT_DIR, { recursive: true });
MODELS.forEach(bake);
