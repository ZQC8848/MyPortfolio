/**
 * Uniform grid over a fixed box, rebuilt every frame with a counting sort.
 * Everything lives in preallocated typed arrays — no per-frame allocation.
 *
 * After build(), the items of cell c are sorted[cellStart[c] .. cellStart[c+1]).
 * Positions outside the box are clamped into the border cells.
 */
export class UniformGrid {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly cellSize: number;
  /** Start offset of each cell in `sorted`, plus one trailing end offset. */
  readonly cellStart: Uint32Array;
  /** Item ids grouped by cell. */
  readonly sorted: Uint32Array;
  /** Number of items in the last build. */
  size = 0;

  private readonly minX: number;
  private readonly minY: number;
  private readonly minZ: number;
  private readonly inv: number;
  private readonly fill: Uint32Array;
  private readonly cellOf: Uint32Array;

  constructor(
    min: readonly [number, number, number],
    max: readonly [number, number, number],
    cellSize: number,
    capacity: number
  ) {
    this.cellSize = cellSize;
    this.inv = 1 / cellSize;
    [this.minX, this.minY, this.minZ] = min;
    this.nx = Math.max(1, Math.ceil((max[0] - min[0]) * this.inv));
    this.ny = Math.max(1, Math.ceil((max[1] - min[1]) * this.inv));
    this.nz = Math.max(1, Math.ceil((max[2] - min[2]) * this.inv));
    const cells = this.nx * this.ny * this.nz;
    this.cellStart = new Uint32Array(cells + 1);
    this.fill = new Uint32Array(cells);
    this.sorted = new Uint32Array(capacity);
    this.cellOf = new Uint32Array(capacity);
  }

  cellX(x: number): number {
    const c = Math.floor((x - this.minX) * this.inv);
    return c < 0 ? 0 : c >= this.nx ? this.nx - 1 : c;
  }
  cellY(y: number): number {
    const c = Math.floor((y - this.minY) * this.inv);
    return c < 0 ? 0 : c >= this.ny ? this.ny - 1 : c;
  }
  cellZ(z: number): number {
    const c = Math.floor((z - this.minZ) * this.inv);
    return c < 0 ? 0 : c >= this.nz ? this.nz - 1 : c;
  }

  /** Insert `n` items; ids[k] indexes xyz triplets in `pos`. */
  build(pos: Float32Array, ids: Uint32Array, n: number): void {
    const { cellStart, fill, sorted, cellOf, nx, ny } = this;
    cellStart.fill(0);
    for (let k = 0; k < n; k++) {
      const i = ids[k] * 3;
      const c =
        this.cellX(pos[i]) + nx * (this.cellY(pos[i + 1]) + ny * this.cellZ(pos[i + 2]));
      cellOf[k] = c;
      cellStart[c + 1]++;
    }
    const cells = fill.length;
    for (let c = 0; c < cells; c++) {
      cellStart[c + 1] += cellStart[c];
      fill[c] = cellStart[c];
    }
    for (let k = 0; k < n; k++) sorted[fill[cellOf[k]]++] = ids[k];
    this.size = n;
  }

  /**
   * Nearest item to (x, y, z) that is not blocked, searching outward one
   * shell of cells at a time up to `maxRing`. Exact within that range: the
   * search only stops once no farther shell could hold anything closer.
   * Returns -1 when nothing is found.
   */
  nearest(
    pos: Float32Array,
    blocked: Uint8Array,
    x: number,
    y: number,
    z: number,
    maxRing: number
  ): number {
    const { cellStart, sorted, nx, ny, nz, cellSize } = this;
    const cx = this.cellX(x);
    const cy = this.cellY(y);
    const cz = this.cellZ(z);
    let best = -1;
    let bestD = Infinity;
    for (let r = 0; r <= maxRing; r++) {
      for (let dz = -r; dz <= r; dz++) {
        const zz = cz + dz;
        if (zz < 0 || zz >= nz) continue;
        const az = dz < 0 ? -dz : dz;
        for (let dy = -r; dy <= r; dy++) {
          const yy = cy + dy;
          if (yy < 0 || yy >= ny) continue;
          const ay = dy < 0 ? -dy : dy;
          // Interior rows only contribute their two end cells to this shell.
          const step = az === r || ay === r ? 1 : 2 * r;
          for (let dx = -r; dx <= r; dx += step || 1) {
            const xx = cx + dx;
            if (xx < 0 || xx >= nx) continue;
            const c = xx + nx * (yy + ny * zz);
            for (let a = cellStart[c], end = cellStart[c + 1]; a < end; a++) {
              const id = sorted[a];
              if (blocked[id]) continue;
              const px = pos[id * 3] - x;
              const py = pos[id * 3 + 1] - y;
              const pz = pos[id * 3 + 2] - z;
              const d = px * px + py * py + pz * pz;
              if (d < bestD) {
                bestD = d;
                best = id;
              }
            }
          }
        }
      }
      // Anything in shell r+1 is at least r cells away from the query point.
      const reach = r * cellSize;
      if (best >= 0 && bestD <= reach * reach) break;
    }
    return best;
  }
}
