// The fight's world is built of volumes, not of pictures (author 2026-11-28: 「layer太粗糙了。然后拍立得中间有一块是透明的。请你认真
// 考虑一下3d的世界什么样子」; before that: 「目前人物都是加厚的纸片，而不是3d」, 「好好构建一下3d效果，而不是打补丁」; the engine she
// pointed at: loktar00.github.io/sprite-stack-engine; her CTO's lab: github.com/bigdrum/caelune2, whose VoxelBuilder /
// mesher this follows in idea, rewritten).
//
// A thing is described the way it is made: a body, a lens barrel, a button, each a simple solid (ball, box, capsule,
// cylinder) with a colour. The solids are laid into a grid of small cubes, later ones over earlier ones; a "cut" takes
// material away (a screen's recess, a slot), a "paint" recolours what is already there (a stripe, an eye). The grid is
// then turned into one mesh of the faces that can be seen, each corner a little darker where two cubes meet (that
// seam shade is most of what makes a block of cubes read as a made thing). Everything in the world uses one cube size.
import * as THREE from "three";

// ---- solids: each returns { d(x, y, z) → distance (negative inside), lo: [x, y, z], hi: [x, y, z] } ----
const len3 = (x, y, z) => Math.hypot(x, y, z);
/** A ball, or an egg: centre, radii. */
export function ball(c, r) {
  const [rx, ry, rz] = typeof r === "number" ? [r, r, r] : r, m = Math.min(rx, ry, rz);
  return { d: (x, y, z) => (len3((x - c[0]) / rx, (y - c[1]) / ry, (z - c[2]) / rz) - 1) * m, lo: [c[0] - rx, c[1] - ry, c[2] - rz], hi: [c[0] + rx, c[1] + ry, c[2] + rz] };
}
/** A box: centre, half sizes, and how round its edges are. */
export function box(c, h, round = 0) {
  return { d: (x, y, z) => { const qx = Math.abs(x - c[0]) - h[0] + round, qy = Math.abs(y - c[1]) - h[1] + round, qz = Math.abs(z - c[2]) - h[2] + round;
    return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round; },
    lo: [c[0] - h[0], c[1] - h[1], c[2] - h[2]], hi: [c[0] + h[0], c[1] + h[1], c[2] + h[2]] };
}
/** A capsule from a to b: a limb, a cord, a length of tentacle. `rb` gives it a taper. */
export function cap(a, b, r, rb = r) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz || 1, R = Math.max(r, rb);
  return { d: (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / bb)); return len3(px - bx * t, py - by * t, pz - bz * t) - (r + (rb - r) * t); },
    lo: [Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R], hi: [Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R] };
}
/** A cylinder: centre, radius, half length, along "x" | "y" | "z". */
export function cyl(c, r, half, axis = "z") {
  const i = axis === "x" ? 0 : axis === "y" ? 1 : 2, h = [r, r, r]; h[i] = half;
  return { d: (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]], along = Math.abs(p[i]) - half; p[i] = 0; const across = len3(p[0], p[1], p[2]) - r; return Math.min(Math.max(across, along), 0) + len3(Math.max(across, 0), Math.max(along, 0), 0); },
    lo: [c[0] - h[0], c[1] - h[1], c[2] - h[2]], hi: [c[0] + h[0], c[1] + h[1], c[2] + h[2]] };
}

// ---- the grid ----
export class Grid {
  /** w × h × d cubes; `origin` is where the grid's own (0, 0, 0) corner is in the thing's own measure. */
  constructor(w, h, d, origin = [0, 0, 0]) { this.w = w; this.h = h; this.d = d; this.o = origin; this.c = new Int32Array(w * h * d).fill(-1); this.glow = new Uint8Array(w * h * d); }
  at(x, y, z) { return x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.h || z >= this.d ? -1 : this.c[(z * this.h + y) * this.w + x]; }
  /**
   * Lay a solid in. opts.col: a colour, or (x, y, z) → colour, in the thing's own measure. opts.cut: take away instead.
   * opts.paint: only recolour cubes that are already there. opts.glow: these cubes give light (a screen, an eye).
   * opts.skin: with paint, only cubes within this distance of the solid's surface (a stripe on a face, not through it).
   */
  add(s, opts = {}) {
    const { o } = this, x0 = Math.max(0, Math.floor(s.lo[0] - o[0])), x1 = Math.min(this.w - 1, Math.ceil(s.hi[0] - o[0])), y0 = Math.max(0, Math.floor(s.lo[1] - o[1])), y1 = Math.min(this.h - 1, Math.ceil(s.hi[1] - o[1])), z0 = Math.max(0, Math.floor(s.lo[2] - o[2])), z1 = Math.min(this.d - 1, Math.ceil(s.hi[2] - o[2]));
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 + o[0], py = y + 0.5 + o[1], pz = z + 0.5 + o[2], dist = s.d(px, py, pz);
      if (dist > 0) continue;
      const i = (z * this.h + y) * this.w + x;
      if (opts.cut) { this.c[i] = -1; this.glow[i] = 0; continue; }
      if (opts.paint && this.c[i] < 0) continue;
      this.c[i] = typeof opts.col === "function" ? opts.col(px, py, pz) : opts.col ?? 0x808080;
      this.glow[i] = opts.glow ? 1 : 0;
    }
    return this;
  }
  /** How many cubes it has (a thing with none was described wrongly). */
  count() { let n = 0; for (const v of this.c) if (v >= 0) n++; return n; }
}

// ---- the mesh: the faces that can be seen, seams shaded ----
const FACES = [ // normal, then the face's four corners (cube-local), then the two in-plane axes
  { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] }, { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] }, { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] }, { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];
const SEAM = [0.52, 0.7, 0.86, 1]; // a corner with three cubes against it … with none
const _col = new THREE.Color();
/**
 * The grid as geometry: { solid, glow } (either may be null). Positions are in the thing's own measure (one cube = one
 * unit). Colours are baked with the seam shade; the light is the scene's.
 */
export function mesh(grid) {
  const out = { solid: { p: [], n: [], c: [], i: [] }, glow: { p: [], n: [], c: [], i: [] } };
  const { w, h, d, o } = grid, full = (x, y, z) => grid.at(x, y, z) >= 0;
  for (let z = 0; z < d; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const rgb = grid.c[(z * h + y) * w + x];
    if (rgb < 0) continue;
    const buf = grid.glow[(z * h + y) * w + x] ? out.glow : out.solid;
    _col.setHex(rgb, THREE.SRGBColorSpace);
    for (const f of FACES) {
      const [nx, ny, nz] = f.n;
      if (full(x + nx, y + ny, z + nz)) continue;
      const base = buf.p.length / 3, shade = [];
      for (const [vx, vy, vz] of f.v) {
        buf.p.push(x + vx + o[0], y + vy + o[1], z + vz + o[2]); buf.n.push(nx, ny, nz);
        // the seam at this corner: the two cubes beside it in the layer the face looks into, and the one between them
        const ax = nx ? 0 : vx ? 1 : -1, ay = ny ? 0 : vy ? 1 : -1, az = nz ? 0 : vz ? 1 : -1;
        let s1, s2;
        if (nx) { s1 = full(x + nx, y + ay, z); s2 = full(x + nx, y, z + az); } else if (ny) { s1 = full(x + ax, y + ny, z); s2 = full(x, y + ny, z + az); } else { s1 = full(x + ax, y, z + nz); s2 = full(x, y + ay, z + nz); }
        const corner = full(x + nx + ax, y + ny + ay, z + nz + az), k = buf === out.glow ? 1 : SEAM[s1 && s2 ? 0 : 3 - (s1 + s2 + corner)];
        shade.push(k); buf.c.push(_col.r * k, _col.g * k, _col.b * k);
      }
      // split the square along the diagonal that keeps the shade even
      if (shade[0] + shade[2] > shade[1] + shade[3]) buf.i.push(base, base + 1, base + 2, base, base + 2, base + 3); else buf.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    }
  }
  const geo = (b) => { if (!b.i.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); return g; };
  return { solid: geo(out.solid), glow: geo(out.glow) };
}

const SOLID = new THREE.MeshLambertMaterial({ vertexColors: true }), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
/** A grid as something to put in a scene: a group holding its lit mesh and, if it has any, its glowing one. */
export function thing(grid, { cast = true, receive = true } = {}) {
  const g = new THREE.Group(), m = mesh(grid);
  if (m.solid) { const s = new THREE.Mesh(m.solid, SOLID); s.castShadow = cast; s.receiveShadow = receive; g.add(s); }
  if (m.glow) g.add(new THREE.Mesh(m.glow, GLOW));
  g.userData.grid = grid;
  return g;
}

/** A small seeded dice, so a world is the same world every time. */
export function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Mix two colours (0xrrggbb), t from 0 to 1. */
export function mix(a, b, t) { const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t, g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t, bl = (a & 255) + ((b & 255) - (a & 255)) * t; return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl); }
