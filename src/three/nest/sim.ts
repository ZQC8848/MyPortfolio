import { UniformGrid } from "./grid";
import { VIEW_SAMPLES, type NestModel } from "./format";

/** Tunables — the values live in config.ts (NEST), this is just the shape. */
export interface NestParams {
  /** Half extents of the box free particles drift and bounce in. */
  bounds: readonly [number, number, number];
  /** Free particles closer than this are linked. Also the grid cell size. */
  linkRadius: number;
  maxLinksPerParticle: number;
  /**
   * A cell holding more free particles than this links over a shorter
   * distance, shrunk so each particle still sees about as many neighbours.
   * Keeps dense clumps (a just-released model, the cursor ring) from turning
   * into a solid mat of lines.
   */
  denseCellCount: number;
  /** Candidates one particle examines before giving up — bounds dense clumps. */
  maxLinkChecks: number;
  /** Capacity of the shared line buffer (all three kinds of line). */
  maxSegments: number;
  driftSpeed: number;
  /** How fast a bound particle closes on its slot (1/s, exponential). */
  seatRate: number;
  /** Speed cap for a particle travelling to its slot (units/s). */
  maxSeatSpeed: number;
  /** Closer than this to its slot, a travelling particle counts as seated. */
  arriveDistance: number;
  /** Distance over which model edges fade as a particle leaves its slot. */
  seatDistance: number;
  /** A seated particle dragged farther than this from its slot is let go. */
  releaseDistance: number;
  /** Seconds a particle dragged off a slot cannot be claimed again. */
  claimCooldown: number;
  claimsPerFrame: number;
  /** How many shells of grid cells a slot searches for a free particle. */
  claimSearchRings: number;
  /** Outward speed given to particles released by scrolling (units/s). */
  releaseKick: number;
  /** How fast that extra speed dies off (1/s). */
  kickDecay: number;
  /** Radius of the cursor's field around the camera→cursor ray. */
  cursorRadius: number;
  /** Fraction of the distance to the ray closed per 1/60 s (canvas-nest: 0.03). */
  cursorPull: number;
  edgeOpacity: number;
  linkOpacity: number;
  cursorOpacity: number;
}

/** Camera→cursor ray in world space; direction must be normalized. */
export interface NestRay {
  ox: number;
  oy: number;
  oz: number;
  dx: number;
  dy: number;
  dz: number;
}

/** Per-step timings (ms) and counts, overwritten every step. */
export interface NestStats {
  integrate: number;
  edges: number;
  grid: number;
  links: number;
  claims: number;
  total: number;
  free: number;
  bound: number;
  segments: number;
}

/**
 * The 13 "forward" neighbour cells of a cell, grouped by row. Cells that
 * are adjacent in x are adjacent in the grid's sorted array, so each row is
 * one contiguous run: the cell's own row contributes itself and x+1, and
 * these four (dy, dz) rows contribute x-1..x+1 each. Visiting only forward
 * neighbours means every pair of cells is compared exactly once.
 */
const FORWARD_ROWS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

/**
 * The particle nest simulation. Particles drift freely and link up when
 * close (canvas-nest, in 3D); a model is a set of slots that each grab the
 * nearest free particle, and whose edges show once both ends are seated.
 *
 * Pure typed-array code: no three.js, no DOM. All buffers are allocated
 * once; step() allocates nothing.
 */
export class NestSim {
  readonly count: number;
  /** World positions, xyz per particle. Rendered directly. */
  readonly pos: Float32Array;
  /** 0 = free or far from its slot … 1 = sitting on its slot. Rendered directly. */
  readonly seat: Float32Array;
  /**
   * Point opacity: 1 for a free particle, fading to its slot's visibility as
   * it sits down — a particle on a slot the model is covering is not drawn.
   * Rendered directly.
   */
  readonly show: Float32Array;
  /** Line endpoints (xyz, two per segment) and per-endpoint alpha. */
  readonly linePos: Float32Array;
  readonly lineAlpha: Float32Array;
  /** Segments written by the last step. */
  segCount = 0;
  readonly stats: NestStats = {
    integrate: 0,
    edges: 0,
    grid: 0,
    links: 0,
    claims: 0,
    total: 0,
    free: 0,
    bound: 0,
    segments: 0,
  };

  private readonly p: NestParams;
  private readonly vel: Float32Array;
  /** Decaying extra velocity (scroll-release burst). */
  private readonly kick: Float32Array;
  private readonly slotOf: Int32Array;
  private readonly seated: Uint8Array;
  private readonly cooldown: Float32Array;
  private readonly blocked: Uint8Array;
  private readonly degree: Uint8Array;
  private readonly freeIds: Uint32Array;
  private freeCount = 0;
  private readonly grid: UniformGrid;
  /** Scratch: the five contiguous runs of sorted items a cell is compared against. */
  private readonly rowStart = new Uint32Array(5);
  private readonly rowEnd = new Uint32Array(5);

  private model: NestModel | null = null;
  private occupant: Int32Array = new Int32Array(0);
  private slotWorld: Float32Array = new Float32Array(0);
  /** 0 = covered by the model from where the camera is … 1 = in view. */
  private slotVis: Float32Array = new Float32Array(0);
  private claimCursor = 0;
  private rand: () => number;

  constructor(count: number, params: NestParams, rand: () => number = Math.random) {
    this.count = count;
    this.p = params;
    this.rand = rand;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.kick = new Float32Array(count * 3);
    this.seat = new Float32Array(count);
    this.show = new Float32Array(count).fill(1);
    this.slotOf = new Int32Array(count).fill(-1);
    this.seated = new Uint8Array(count);
    this.cooldown = new Float32Array(count);
    this.blocked = new Uint8Array(count);
    this.degree = new Uint8Array(count);
    this.freeIds = new Uint32Array(count);
    this.linePos = new Float32Array(params.maxSegments * 6);
    this.lineAlpha = new Float32Array(params.maxSegments * 2);

    const [hx, hy, hz] = params.bounds;
    this.grid = new UniformGrid([-hx, -hy, -hz], [hx, hy, hz], params.linkRadius, count);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      this.pos[i3] = (rand() * 2 - 1) * hx;
      this.pos[i3 + 1] = (rand() * 2 - 1) * hy;
      this.pos[i3 + 2] = (rand() * 2 - 1) * hz;
      // Uniform random direction, speed in [0.5, 1] × driftSpeed.
      const z = rand() * 2 - 1;
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      const speed = params.driftSpeed * (0.5 + 0.5 * rand());
      this.vel[i3] = r * Math.cos(a) * speed;
      this.vel[i3 + 1] = r * Math.sin(a) * speed;
      this.vel[i3 + 2] = z * speed;
    }
  }

  /** Radius of the cursor's field in world units; may change every frame. */
  setCursorRadius(radius: number): void {
    this.p.cursorRadius = radius;
  }

  /** Swap the active model. Every particle bound to the old one is set free. */
  setModel(model: NestModel | null): void {
    if (model === this.model) return;
    for (let s = 0; s < this.occupant.length; s++) {
      if (this.occupant[s] >= 0) this.release(s, 0, true);
    }
    this.model = model;
    const n = model ? model.count : 0;
    if (this.occupant.length !== n) {
      this.occupant = new Int32Array(n);
      this.slotWorld = new Float32Array(n * 3);
      this.slotVis = new Float32Array(n);
    }
    this.occupant.fill(-1);
    this.claimCursor = 0;
  }

  /**
   * Place the slots in the world: `m` is a column-major 4×4 matrix (as in
   * THREE.Matrix4.elements) applied to the model's unit-sized positions. It
   * must be a rotation, a uniform scale and a translation. The camera
   * position decides which slots the model itself is covering.
   */
  updateSlots(m: ArrayLike<number>, camX: number, camY: number, camZ: number): void {
    const model = this.model;
    if (!model) return;
    const src = model.positions;
    const out = this.slotWorld;

    const vis = this.slotVis;
    if (model.az1 > model.az0) {
      // Direction to the camera in the model's own space (the transpose of
      // the matrix's rotation undoes it; the scale does not change an angle).
      const cx = camX - m[12];
      const cy = camY - m[13];
      const cz = camZ - m[14];
      const lx = m[0] * cx + m[1] * cy + m[2] * cz;
      const lz = m[8] * cx + m[9] * cy + m[10] * cz;
      const az = Math.atan2(-lx, lz);
      const f = Math.min(
        Math.max(((az - model.az0) / (model.az1 - model.az0)) * (VIEW_SAMPLES - 1), 0),
        VIEW_SAMPLES - 1
      );
      const k0 = Math.min(Math.floor(f), VIEW_SAMPLES - 2);
      const w = f - k0;
      const bits = model.visible;
      // Blend the two baked angles on either side, so a slot fades in and
      // out as the model turns instead of popping.
      for (let s = 0, n = model.count; s < n; s++) {
        const b = bits[s] >> k0;
        vis[s] = (b & 1) * (1 - w) + ((b >> 1) & 1) * w;
      }
    } else {
      vis.fill(1);
    }
    for (let s = 0, n = model.count; s < n; s++) {
      const s3 = s * 3;
      const x = src[s3];
      const y = src[s3 + 1];
      const z = src[s3 + 2];
      out[s3] = m[0] * x + m[4] * y + m[8] * z + m[12];
      out[s3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      out[s3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    }
  }

  /** Seat every active slot at once, with no travel (reduced motion). */
  settle(activation: number): void {
    this.step(0, activation, null, Infinity);
    for (let i = 0; i < this.count; i++) {
      const s = this.slotOf[i];
      if (s < 0) continue;
      this.pos[i * 3] = this.slotWorld[s * 3];
      this.pos[i * 3 + 1] = this.slotWorld[s * 3 + 1];
      this.pos[i * 3 + 2] = this.slotWorld[s * 3 + 2];
      this.seated[i] = 1;
      this.seat[i] = 1;
      this.show[i] = this.slotVis[s];
    }
  }

  /**
   * Advance one frame.
   * @param activation fraction of the model's slots that are switched on
   * @param ray camera→cursor ray, or null when there is no pointer
   * @param claimLimit overrides params.claimsPerFrame for this step
   */
  step(dt: number, activation: number, ray: NestRay | null, claimLimit?: number): void {
    const t0 = performance.now();
    const p = this.p;
    const { pos, vel, kick, seat, show, slotOf, seated, cooldown, blocked, freeIds } = this;
    const model = this.model;
    const occupant = this.occupant;
    const slotWorld = this.slotWorld;
    const slotVis = this.slotVis;
    this.segCount = 0;

    // Slots that scrolled out of the active range let their particle go.
    if (model) {
      const order = model.order;
      for (let s = 0, n = model.count; s < n; s++) {
        if (occupant[s] >= 0 && order[s] >= activation) this.release(s, 0, true);
      }
    }

    // --- integrate ----------------------------------------------------
    const [hx, hy, hz] = p.bounds;
    const seatK = 1 - Math.exp(-p.seatRate * dt);
    const kickK = Math.exp(-p.kickDecay * dt);
    const maxStep = p.maxSeatSpeed * dt;
    const pull = 1 - Math.pow(1 - p.cursorPull, dt * 60);
    const R2 = p.cursorRadius * p.cursorRadius;
    const inner2 = R2 * 0.5;
    const inner = Math.sqrt(inner2);
    const invBand = 1 / (p.cursorRadius - inner);
    const seatSpan = Math.max(p.seatDistance - p.arriveDistance, 1e-6);
    let nFree = 0;
    let nBound = 0;

    for (let i = 0, n = this.count; i < n; i++) {
      const i3 = i * 3;
      let x = pos[i3];
      let y = pos[i3 + 1];
      let z = pos[i3 + 2];

      // Cursor: particles in the outer band of the field are drawn toward
      // the ray, and everything inside the field is linked to it. canvas-nest
      // switches the pull on and off at the band's two edges, which makes
      // particles chatter there (pulled in, drift out, pulled in…). Here the
      // pull is a smooth bump — zero at both edges, full in the middle — so a
      // particle settles where the pull balances its drift instead.
      if (ray) {
        const tx = x - ray.ox;
        const ty = y - ray.oy;
        const tz = z - ray.oz;
        const along = tx * ray.dx + ty * ray.dy + tz * ray.dz;
        if (along > 0) {
          const qx = ray.ox + along * ray.dx;
          const qy = ray.oy + along * ray.dy;
          const qz = ray.oz + along * ray.dz;
          const rx = x - qx;
          const ry = y - qy;
          const rz = z - qz;
          const d2 = rx * rx + ry * ry + rz * rz;
          if (d2 < R2) {
            if (d2 > inner2) {
              const u = (Math.sqrt(d2) - inner) * invBand;
              const w = pull * 4 * u * (1 - u);
              x -= rx * w;
              y -= ry * w;
              z -= rz * w;
            }
            this.pushLine(x, y, z, qx, qy, qz, ((R2 - d2) / R2) * p.cursorOpacity * show[i]);
          }
        }
      }

      if (cooldown[i] > 0) cooldown[i] -= dt;
      const s = slotOf[i];
      if (s < 0) {
        x += (vel[i3] + kick[i3]) * dt;
        y += (vel[i3 + 1] + kick[i3 + 1]) * dt;
        z += (vel[i3 + 2] + kick[i3 + 2]) * dt;
        kick[i3] *= kickK;
        kick[i3 + 1] *= kickK;
        kick[i3 + 2] *= kickK;
        if (x > hx) {
          x = hx;
          vel[i3] = -Math.abs(vel[i3]);
          kick[i3] = -Math.abs(kick[i3]);
        } else if (x < -hx) {
          x = -hx;
          vel[i3] = Math.abs(vel[i3]);
          kick[i3] = Math.abs(kick[i3]);
        }
        if (y > hy) {
          y = hy;
          vel[i3 + 1] = -Math.abs(vel[i3 + 1]);
          kick[i3 + 1] = -Math.abs(kick[i3 + 1]);
        } else if (y < -hy) {
          y = -hy;
          vel[i3 + 1] = Math.abs(vel[i3 + 1]);
          kick[i3 + 1] = Math.abs(kick[i3 + 1]);
        }
        if (z > hz) {
          z = hz;
          vel[i3 + 2] = -Math.abs(vel[i3 + 2]);
          kick[i3 + 2] = -Math.abs(kick[i3 + 2]);
        } else if (z < -hz) {
          z = -hz;
          vel[i3 + 2] = Math.abs(vel[i3 + 2]);
          kick[i3 + 2] = Math.abs(kick[i3 + 2]);
        }
      } else {
        const s3 = s * 3;
        const dx = slotWorld[s3] - x;
        const dy = slotWorld[s3 + 1] - y;
        const dz = slotWorld[s3 + 2] - z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (seated[i]) {
          if (d > p.releaseDistance) {
            // Dragged off by the cursor: free it, and keep it unclaimable
            // for a moment so a different particle fills the slot.
            pos[i3] = x;
            pos[i3 + 1] = y;
            pos[i3 + 2] = z;
            this.release(s, p.claimCooldown, false);
            continue;
          }
          x += dx * seatK;
          y += dy * seatK;
          z += dz * seatK;
        } else if (d > 1e-6) {
          const move = Math.min(d * seatK, maxStep) / d;
          x += dx * move;
          y += dy * move;
          z += dz * move;
          if (d < p.arriveDistance) seated[i] = 1;
        } else {
          seated[i] = 1;
        }
        const u = Math.min(Math.max((d - p.arriveDistance) / seatSpan, 0), 1);
        seat[i] = 1 - u * u * (3 - 2 * u);
        show[i] = 1 - seat[i] * (1 - slotVis[s]);
        nBound++;
      }
      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
    }

    // Free list for the grid (after the loop: releases above changed it).
    for (let i = 0, n = this.count; i < n; i++) {
      if (slotOf[i] >= 0) continue;
      freeIds[nFree++] = i;
      blocked[i] = cooldown[i] > 0 ? 1 : 0;
    }
    this.freeCount = nFree;
    const t1 = performance.now();

    // --- model edges --------------------------------------------------
    if (model) {
      const edges = model.edges;
      for (let e = 0, n = model.edgeCount; e < n; e++) {
        const sa = edges[e * 2];
        const sb = edges[e * 2 + 1];
        const a = occupant[sa];
        const b = occupant[sb];
        if (a < 0 || b < 0) continue;
        const alpha = seat[a] * seat[b] * slotVis[sa] * slotVis[sb] * p.edgeOpacity;
        if (alpha < 0.004) continue;
        this.pushLine(
          pos[a * 3],
          pos[a * 3 + 1],
          pos[a * 3 + 2],
          pos[b * 3],
          pos[b * 3 + 1],
          pos[b * 3 + 2],
          alpha
        );
      }
    }
    const t2 = performance.now();

    // --- grid + free links --------------------------------------------
    this.grid.build(pos, freeIds, nFree);
    const t3 = performance.now();
    this.linkFree();
    const t4 = performance.now();

    // --- claims -------------------------------------------------------
    if (model && activation > 0) this.claim(activation, ray, claimLimit ?? p.claimsPerFrame);
    const t5 = performance.now();

    const st = this.stats;
    st.integrate = t1 - t0;
    st.edges = t2 - t1;
    st.grid = t3 - t2;
    st.links = t4 - t3;
    st.claims = t5 - t4;
    st.total = t5 - t0;
    st.free = nFree;
    st.bound = nBound;
    st.segments = this.segCount;
  }

  private pushLine(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    alpha: number
  ): void {
    const k = this.segCount;
    if (k >= this.p.maxSegments) return;
    const o = k * 6;
    const lp = this.linePos;
    lp[o] = ax;
    lp[o + 1] = ay;
    lp[o + 2] = az;
    lp[o + 3] = bx;
    lp[o + 4] = by;
    lp[o + 5] = bz;
    this.lineAlpha[k * 2] = alpha;
    this.lineAlpha[k * 2 + 1] = alpha;
    this.segCount = k + 1;
  }

  private release(slot: number, cooldown: number, burst: boolean): void {
    const i = this.occupant[slot];
    if (i < 0) return;
    this.occupant[slot] = -1;
    this.slotOf[i] = -1;
    this.seated[i] = 0;
    this.seat[i] = 0;
    this.show[i] = 1;
    this.cooldown[i] = cooldown;
    if (burst && this.p.releaseKick > 0) {
      const z = this.rand() * 2 - 1;
      const a = this.rand() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      const speed = this.p.releaseKick * (0.4 + 0.6 * this.rand());
      this.kick[i * 3] = r * Math.cos(a) * speed;
      this.kick[i * 3 + 1] = r * Math.sin(a) * speed;
      this.kick[i * 3 + 2] = z * speed;
    }
  }

  /** canvas-nest's rule on the grid: link every free pair closer than linkRadius. */
  private linkFree(): void {
    const p = this.p;
    const { pos, degree, grid, rowStart, rowEnd } = this;
    const { cellStart, sorted, nx, ny, nz } = grid;
    const r2 = p.linkRadius * p.linkRadius;
    const maxDeg = p.maxLinksPerParticle;
    const maxSeg = p.maxSegments;
    const opacity = p.linkOpacity;
    const dense = p.denseCellCount;
    const maxChecks = p.maxLinkChecks;
    const lp = this.linePos;
    const la = this.lineAlpha;
    // Kept in a local through the hot loop; written back on every exit.
    let k = this.segCount;
    degree.fill(0);

    for (let cz = 0; cz < nz; cz++) {
      for (let cy = 0; cy < ny; cy++) {
        const row = nx * (cy + ny * cz);
        for (let cx = 0; cx < nx; cx++) {
          const s0 = cellStart[row + cx];
          const e0 = cellStart[row + cx + 1];
          if (s0 === e0) continue;
          const crowd = e0 - s0;
          const r2c = crowd > dense ? r2 * Math.pow(dense / crowd, 2 / 3) : r2;

          // Run 0: the rest of this cell plus the cell at x+1.
          rowEnd[0] = cx + 1 < nx ? cellStart[row + cx + 2] : e0;
          const xlo = cx > 0 ? cx - 1 : 0;
          const xhi = cx + 1 < nx ? cx + 1 : cx;
          for (let q = 0; q < 4; q++) {
            const y2 = cy + FORWARD_ROWS[q][0];
            const z2 = cz + FORWARD_ROWS[q][1];
            if (y2 < 0 || y2 >= ny || z2 >= nz) {
              rowStart[q + 1] = 0;
              rowEnd[q + 1] = 0;
            } else {
              const row2 = nx * (y2 + ny * z2);
              rowStart[q + 1] = cellStart[row2 + xlo];
              rowEnd[q + 1] = cellStart[row2 + xhi + 1];
            }
          }

          for (let a = s0; a < e0; a++) {
            const i = sorted[a];
            if (degree[i] >= maxDeg) continue;
            const x = pos[i * 3];
            const y = pos[i * 3 + 1];
            const z = pos[i * 3 + 2];
            rowStart[0] = a + 1;
            let checks = 0;
            scan: for (let q = 0; q < 5; q++) {
              for (let b = rowStart[q], end = rowEnd[q]; b < end; b++) {
                if (++checks > maxChecks) break scan;
                const j = sorted[b];
                const dx = pos[j * 3] - x;
                const dy = pos[j * 3 + 1] - y;
                const dz = pos[j * 3 + 2] - z;
                const d2 = dx * dx + dy * dy + dz * dz;
                if (d2 >= r2c || degree[j] >= maxDeg) continue;
                if (k >= maxSeg) {
                  this.segCount = k;
                  return;
                }
                const o = k * 6;
                lp[o] = x;
                lp[o + 1] = y;
                lp[o + 2] = z;
                lp[o + 3] = pos[j * 3];
                lp[o + 4] = pos[j * 3 + 1];
                lp[o + 5] = pos[j * 3 + 2];
                const alpha = (1 - d2 / r2c) * opacity;
                la[k * 2] = alpha;
                la[k * 2 + 1] = alpha;
                k++;
                degree[j]++;
                if (++degree[i] >= maxDeg) break scan;
              }
            }
          }
        }
      }
    }
    this.segCount = k;
  }

  /** Each active, empty slot outside the cursor's field grabs the nearest free particle. */
  private claim(activation: number, ray: NestRay | null, limit: number): void {
    const model = this.model!;
    const p = this.p;
    const { pos, blocked, occupant, slotWorld, grid } = this;
    const order = model.order;
    const n = model.count;
    const R2 = p.cursorRadius * p.cursorRadius;
    let available = this.freeCount;
    let claims = 0;
    let k = 0;
    const start = this.claimCursor % n;

    for (; k < n && claims < limit && available > 0; k++) {
      const s = (start + k) % n;
      if (occupant[s] >= 0 || order[s] >= activation) continue;
      const x = slotWorld[s * 3];
      const y = slotWorld[s * 3 + 1];
      const z = slotWorld[s * 3 + 2];
      if (ray) {
        const tx = x - ray.ox;
        const ty = y - ray.oy;
        const tz = z - ray.oz;
        const along = tx * ray.dx + ty * ray.dy + tz * ray.dz;
        if (along > 0) {
          const rx = tx - along * ray.dx;
          const ry = ty - along * ray.dy;
          const rz = tz - along * ray.dz;
          if (rx * rx + ry * ry + rz * rz < R2) continue;
        }
      }
      let id = grid.nearest(pos, blocked, x, y, z, p.claimSearchRings);
      if (id < 0) id = this.nearestOfRandom(x, y, z);
      if (id < 0) continue;
      occupant[s] = id;
      this.slotOf[id] = s;
      this.seated[id] = 0;
      blocked[id] = 1;
      this.kick[id * 3] = 0;
      this.kick[id * 3 + 1] = 0;
      this.kick[id * 3 + 2] = 0;
      claims++;
      available--;
    }
    this.claimCursor = (start + k) % n;
  }

  /**
   * Fallback when nothing is free near a slot (the neighbourhood has been
   * emptied by other slots): take the closest of a few random free particles,
   * so the model always completes instead of waiting for drift.
   */
  private nearestOfRandom(x: number, y: number, z: number): number {
    const { pos, blocked, freeIds, freeCount } = this;
    let best = -1;
    let bestD = Infinity;
    for (let t = 0; t < 12; t++) {
      const id = freeIds[Math.floor(this.rand() * freeCount)];
      if (blocked[id]) continue;
      const dx = pos[id * 3] - x;
      const dy = pos[id * 3 + 1] - y;
      const dz = pos[id * 3 + 2] - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  }
}
