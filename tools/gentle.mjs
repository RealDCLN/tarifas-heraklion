// No street is steeper than a cab can climb. The heights come from a surface model that sees the roofs as well, and around Lycabettus, which
// build-map.mjs also makes higher, streets came out at 60 %: cabs stood there with the gas down, leaning so much that the houses looked tilted.
// `npm run map` goes through it. By itself (node tools/gentle.mjs) it does the same to the map that is there, without the raw data.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as G from './geo.mjs';

/** The steepest a street may be, whichever way it falls: uphill a cab still gets away at 0.43, but backwards only at 0.29 (src/cab/drive.js), and with its nose against a wall that is the only way out. */
export const STEEPEST = 0.25;
const BANK = 0.7, AROUND = 8; // how steep the ground beside a street may become for it, unless it was already, and how many cells away it still gives way

export const cornersOf = (k, far, nx) => (far ? [k + nx + 1, k + nx, k + 1] : [k, k + 1, k + nx]); // of one half of a cell, see makeHeight: the right angle, its neighbour in x, its neighbour in z
/** The halves of cells that streets pass over, as cell * 2 + half. streets: [points, half the width]. */
export function under(streets, { x0, z0, nx, nz }) {
  const found = new Set();
  const add = (x, z) => {
    const fx = (x - x0) / G.CELL, fz = (z - z0) / G.CELL, i = Math.floor(fx), j = Math.floor(fz);
    if (i >= 0 && j >= 0 && i < nx - 1 && j < nz - 1) found.add((j * nx + i) * 2 + (fx - i + fz - j > 1));
  };
  for (const [pts, hw] of streets)
    for (let n = 1; n < pts.length; n++) {
      const [ax, az] = pts[n - 1], dx = pts[n][0] - ax, dz = pts[n][1] - az, l = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(l / 2));
      if (l) for (let s = 0; s <= steps; s++) for (const o of [-hw, 0, hw]) add(ax + (dx * s) / steps - (dz / l) * o, az + (dz * s) / steps + (dx / l) * o);
    }
  return found;
}
export const slope = (h, [a, b, c]) => Math.hypot(h[b] - h[a], h[c] - h[a]) / G.CELL;

/** Metres from every cell to the nearest of the seed cells (8-way chamfer, 1 and √2 cells). */
function apart(seeds, { nx, nz }) {
  const d = new Float32Array(nx * nz).fill(Infinity), D = Math.SQRT2;
  for (const k of seeds) d[k] = 0;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (i) d[k] = Math.min(d[k], d[k - 1] + 1);
      if (j) {
        d[k] = Math.min(d[k], d[k - nx] + 1);
        if (i) d[k] = Math.min(d[k], d[k - nx - 1] + D);
        if (i < nx - 1) d[k] = Math.min(d[k], d[k - nx + 1] + D);
      }
    }
  for (let j = nz - 1; j >= 0; j--)
    for (let i = nx - 1; i >= 0; i--) {
      const k = j * nx + i;
      if (i < nx - 1) d[k] = Math.min(d[k], d[k + 1] + 1);
      if (j < nz - 1) {
        d[k] = Math.min(d[k], d[k + nx] + 1);
        if (i) d[k] = Math.min(d[k], d[k + nx - 1] + D);
        if (i < nx - 1) d[k] = Math.min(d[k], d[k + nx + 1] + D);
      }
    }
  for (let k = 0; k < d.length; k++) d[k] *= G.CELL;
  return d;
}

/** The surface model also sees roofs and trees, so on the hills its ground can be rough from one cell to the next and the streets come out bumpy.
    `calm` lays the ground near the streets toward `target` (a land-only smoothing of the same heights, e.g. a Gaussian over a few hundred metres),
    by at most `cap` metres at a point: it moves all the way at a street and fades out by `reach` metres from one (from `near` metres in); it keeps
    off the water and fades in between one cell and `fade` metres from it. Only the cities that ask for it in PLACE.calm use it; `gentle` then takes
    what is still too steep. Changes `heights` (rounded to 0.1 m); returns how many points moved. */
export function calm(heights, streets, { sheet = G.CENTRE, target, wet = null, reach = 100, near = 15, fade = 80, cap = 6 } = {}) {
  const { nx, nz } = sheet, N = nx * nz, seeds = new Set();
  for (const id of under(streets, sheet)) seeds.add(id >> 1);
  const dr = apart(seeds, sheet), sea = wet ? Array.from(wet, (w, k) => (w ? k : -1)).filter((k) => k >= 0) : null, dw = sea ? apart(sea, sheet) : null;
  let moved = 0;
  for (let k = 0; k < N; k++) {
    if (wet && wet[k]) continue;
    const near0 = Math.min(Math.max((reach - dr[k]) / (reach - near), 0), 1), coast = dw ? Math.min(Math.max((dw[k] - G.CELL) / Math.max(fade - G.CELL, 1), 0), 1) : 1;
    const w = near0 * near0 * (3 - 2 * near0) * coast;
    if (w <= 0) continue;
    const h = Math.round((heights[k] + cap * Math.tanh(((target[k] - heights[k]) * w) / cap)) * 10) / 10;
    if (Math.abs(h - heights[k]) > 0.02) (heights[k] = h), moved++;
  }
  return moved;
}

function blurGrid(src, sigma, { nx, nz }) {
  const r = Math.ceil(sigma * 3), k = [];
  let sum = 0;
  for (let i = -r; i <= r; i++) sum += (k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)));
  const pass = (s, dx, dz) => {
    const o = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        let a = 0;
        for (let q = -r; q <= r; q++) {
          const ii = Math.min(Math.max(i + q * dx, 0), nx - 1), jj = Math.min(Math.max(j + q * dz, 0), nz - 1);
          a += s[jj * nx + ii] * k[q + r];
        }
        o[j * nx + i] = a / sum;
      }
    return o;
  };
  return pass(pass(src, 1, 0), 0, 1);
}

/** Coastal avenues (Heraklion's Sofokli Venizelou and Nearchou past the port and Koules) run so close to the sea that `calm`'s coast fade
    leaves the surface-model bumps in them. This smooths the ground along just those streets, toward a Gaussian of their own profile,
    and blends the land beside them in. Water is never changed and ground near the water is never raised above the shore's own RISE curve.
    graph is the object of graph.json (names and edges); names list the streets, box limits them to the stretch that needs it.
    Changes `heights` (rounded to 0.1 m); returns how many points moved. */
export function calmCoast(heights, graph, { sheet = G.CENTRE, wet, names = [], box = null, sigma = 4, reach = 120, near = 25, band = 35, fade = 80, cap = 8 } = {}) {
  if (!wet || !names.length) return 0;
  const { x0, z0, nx, nz } = sheet, N = nx * nz, H = G.makeHeight(heights, sheet), nameOf = (e) => graph.names[e[3]]?.[0] || '';
  const inBox = (e) => {
    if (!box) return true;
    const p = e[9];
    for (let i = 0; i < p.length; i += 2) {
      const x = p[i] / 10, z = p[i + 1] / 10;
      if (x > box[0] && x < box[1] && z > box[2] && z < box[3]) return true;
    }
    return false;
  };
  const wanted = new Set(names), picked = new Set();
  for (const e of graph.edges) if (wanted.has(nameOf(e)) && inBox(e)) picked.add(e);
  // unnamed connectors join the named pieces of the same avenue (name gaps in OpenStreetMap)
  for (let grew = true; grew; ) {
    grew = false;
    const nodes = new Set();
    for (const e of picked) nodes.add(e[0]), nodes.add(e[1]);
    for (const e of graph.edges) {
      if (picked.has(e) || nameOf(e) || e[2] > 2 || !inBox(e)) continue;
      if (nodes.has(e[0]) || nodes.has(e[1])) picked.add(e), (grew = true);
    }
  }
  if (!picked.size) return 0;
  const A = new Float32Array(N), B = new Float32Array(N), seeds = new Set();
  for (const e of picked) {
    const p = e[9];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i] / 10, az = p[i + 1] / 10, bx = p[i + 2] / 10, bz = p[i + 3] / 10;
      const len = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.ceil(len / 5));
      for (let s = 0; s < steps; s++) {
        const x = ax + ((bx - ax) * s) / steps, z = az + ((bz - az) * s) / steps;
        const i = Math.floor((x - x0) / G.CELL), j = Math.floor((z - z0) / G.CELL);
        if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) continue;
        const k = j * nx + i;
        A[k] += H(x, z); B[k] += 1; seeds.add(k);
      }
    }
  }
  for (let k = 0; k < N; k++) if (B[k]) A[k] /= B[k], (B[k] = 1);
  const ba = blurGrid(A, sigma, sheet), bb = blurGrid(B, sigma, sheet);
  const dr = apart(seeds, sheet), wetSeeds = [];
  for (let k = 0; k < N; k++) if (wet[k]) wetSeeds.push(k);
  const dw = apart(wetSeeds, sheet);
  const rise = (d) => (d >= 500 ? Infinity : 1.8 + d * 0.05 + (d / 45) ** 2);
  let moved = 0;
  for (let k = 0; k < N; k++) {
    if (wet[k] || dr[k] >= reach || bb[k] <= 1e-3) continue;
    const target = ba[k] / bb[k];
    if (!target) continue;
    const t = Math.min(Math.max((reach - dr[k]) / (reach - near), 0), 1), nw = t * t * (3 - 2 * t);
    const coast = fade ? Math.min(Math.max((dw[k] - G.CELL) / Math.max(fade - G.CELL, 1), 0), 1) : 1;
    const bandW = Math.min(Math.max((band - dr[k]) / Math.max(band - near, 1), 0), 1);
    const w = nw * Math.max(coast, bandW);
    if (w <= 0) continue;
    let nh = heights[k] + cap * Math.tanh(((target - heights[k]) * w) / cap);
    if (nh > heights[k]) nh = Math.min(nh, Math.max(heights[k], rise(dw[k])));
    nh = Math.round(Math.max(nh, 1.4) * 10) / 10;
    if (Math.abs(nh - heights[k]) > 0.02) heights[k] = nh, moved++;
  }
  return moved;
}

/** Lowers and raises the ground under the streets that are too steep, and lets the ground beside them follow; returns how many points moved. heights: metres, in whole decimetres, of a sheet (see geo.mjs). still: says which points stay as they are, because they belong to somebody else. rounds: after so many it gives up, where those that stay leave no way. */
export function gentle(heights, streets, { sheet = G.CENTRE, still = () => false, most = STEEPEST, rounds = 20000 } = {}) {
  const { nx, nz } = sheet, road = under(streets, sheet), h = Float64Array.from(heights), near = new Set(), all = [];
  for (const id of road) {
    if (slope(h, cornersOf(id >> 1, id & 1, nx)) <= most) continue;
    const i = (id >> 1) % nx, j = Math.floor((id >> 1) / nx);
    for (let b = Math.max(0, j - AROUND); b <= Math.min(nz - 2, j + AROUND); b++) for (let a = Math.max(0, i - AROUND); a <= Math.min(nx - 2, i + AROUND); a++) near.add((b * nx + a) * 2).add((b * nx + a) * 2 + 1);
  }
  // each half of a cell that is too steep is laid flatter about its middle, again and again, until none is
  for (const id of near) {
    const t = cornersOf(id >> 1, id & 1, nx), free = t.filter((k) => !still(k));
    if (free.length) all.push([t, free, road.has(id) ? most - 0.006 : Math.max(BANK, slope(h, t))]); // 0.006: what the rounding may add again
  }
  for (let round = 0, left = 1; left && round < rounds; round++) {
    left = 0;
    for (const [t, free, may] of all) {
      const s = slope(h, t);
      if (s <= may + 1e-4) continue;
      left++;
      const mid = (h[t[0]] + h[t[1]] + h[t[2]]) / 3;
      for (const k of free) h[k] = mid + ((h[k] - mid) * may) / s;
    }
  }
  let moved = 0;
  h.forEach((v, k) => { if (Math.abs(v - heights[k]) > 0.02) (heights[k] = Math.round(v * 10) / 10), moved++; });
  return moved;
}

export const readHeights = (file) => { const b = fs.readFileSync(file); return Float32Array.from(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), (v) => v / 10); };
export const streetsOf = (graph) => graph.edges.map((e) => [Array.from({ length: e[9].length / 2 }, (_, k) => [e[9][k * 2] / 10, e[9][k * 2 + 1] / 10]), e[5] / 10]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const map = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/map'), at = (f) => path.join(map, f);
  const heights = readHeights(at('height.bin')), was = G.makeHeight(heights.slice()), H = G.makeHeight(heights);
  const moved = gentle(heights, streetsOf(JSON.parse(fs.readFileSync(at('graph.json')))));
  fs.writeFileSync(at('height.bin'), Buffer.from(Int16Array.from(heights, (v) => Math.round(v * 10)).buffer));
  // what stands on that ground with a height of its own: the boxes of the skyline and the landmarks
  const b = fs.readFileSync(at('far.bin')), far = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), said = [];
  for (let k = 0; k < far.length; k += 8) far[k + 6] += Math.round((H(far[k] / 5, far[k + 1] / 5) - was(far[k] / 5, far[k + 1] / 5)) * 10);
  fs.writeFileSync(at('far.bin'), Buffer.from(far.buffer));
  const marks = JSON.parse(fs.readFileSync(at('landmarks.json')));
  for (const l of marks) {
    const d = H(l.x, l.z) - was(l.x, l.z);
    if (Math.abs(d) > 0.05) (l.y = +(l.y + d).toFixed(2)), said.push(`${l.name} ${d.toFixed(1)} m`);
  }
  if (said.length) fs.writeFileSync(at('landmarks.json'), JSON.stringify(marks));
  console.log(`${moved} points of the ground moved`, said.join(', '));
}
