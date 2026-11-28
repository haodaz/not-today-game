// The fight's figures, each described the way the thing itself is made (see kit.js). One unit is one cube. A figure
// stands with its feet at y 0, its middle at x 0, its face toward +z; `figure()` gives it limbs that turn at a joint.
import * as THREE from "three";
import { Grid, ball, box, cap, cyl, thing } from "./kit.js";

/** A part that turns about a joint: built in the figure's own measure, hung on a pivot at `joint`. */
function limb(joint, lo, hi, build) {
  const g = new Grid(Math.ceil(hi[0] - lo[0]), Math.ceil(hi[1] - lo[1]), Math.ceil(hi[2] - lo[2]), lo);
  build(g);
  const t = thing(g), pivot = new THREE.Group();
  pivot.position.set(joint[0], joint[1], joint[2]); t.position.set(-joint[0], -joint[1], -joint[2]); pivot.add(t);
  return pivot;
}
/** A figure: a body and named limbs; `rig.pose(t, kind)` moves it (the same small set of motions for every figure). */
function figure(body, limbs, height) {
  const g = new THREE.Group(); g.add(body);
  for (const l of Object.values(limbs)) g.add(l);
  g.userData = { body, limbs, height,
    /** idle: a breath and a slow sway of the arms; strike: the right arm goes through; hurt: thrown back. */
    pose(t, kind = "idle", k = 0) {
      const { armL, armR, legL, legR } = limbs, br = Math.sin(t * 2.4);
      body.position.y = 0.5 + 0.5 * br;
      if (armL) armL.rotation.set(0, 0, 0.12 * br);
      if (armR) armR.rotation.set(0, 0, -0.12 * br);
      if (legL) legL.rotation.set(0, 0, 0); if (legR) legR.rotation.set(0, 0, 0);
      if (kind === "strike") { const s = Math.sin(Math.min(1, k) * Math.PI); if (armR) armR.rotation.set(-1.5 * s, 0.5 * s, -0.3 * s); if (armL) armL.rotation.set(0.5 * s, 0, 0.3 * s); g.rotation.z = -0.12 * s; }
      else if (kind === "hurt") { const s = 1 - Math.min(1, k); g.rotation.z = 0.35 * s * s; if (armL) armL.rotation.z = 0.9 * s; if (armR) armR.rotation.z = -0.9 * s; }
      else g.rotation.z = 0;
    } };
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// The instant camera: a pale square case, a lens barrel standing out of its front, a red shutter button and a carrying
// handle on top, the small black window of its viewfinder, and the slot its pictures come out of.
export function camera() {
  const CASE = 0xf1eee6, SHADE = 0xd9d5ca, DARK = 0x1b1b20;
  const g = new Grid(44, 30, 34, [-22, 9, -14]);
  g.add(box([0, 22, 0], [15, 11, 9], 2.2), { col: (x, y) => (y < 14 ? SHADE : CASE) }); // the case, a darker skirt round its foot
  g.add(box([0, 12, 3], [13, 2.5, 7], 1), { col: SHADE }); // the film door under it, a little forward
  g.add(cyl([5, 23, 11], 8, 3.2), { col: (x, y) => { const r = Math.hypot(x - 5, y - 23); return r > 6.4 ? 0x3c3c44 : r > 4.4 ? DARK : r > 2 ? 0x121826 : 0x0a0d16; } }); // the lens: a ring, the barrel, the glass
  g.add(ball([3.6, 24.6, 14], 1.1), { col: 0xcfe0f2, paint: true }); // the light on the glass
  g.add(box([11.5, 30.5, 9], [2.6, 2, 1]), { col: DARK, paint: true }); // the viewfinder's window
  g.add(box([-10.5, 30.5, 9], [2.2, 1.6, 1]), { col: 0xe8e2c8, paint: true }); // the flash
  g.add(cyl([-9, 33.6, 1], 2.6, 1, "y"), { col: 0xd23a2e }); // the shutter button
  g.add(box([3, 35, 0], [6, 1.6, 2]), { col: 0x2a2a30 }); g.add(box([3, 34.2, 0], [4.2, 1, 3]), { cut: true }); // the handle: a strap with air under it
  g.add(box([1, 12.4, 10], [10.5, 1.1, 0.8]), { col: 0x101014, paint: true }); // the slot
  // its face, left of the lens: two eyes and the brows drawn down over them
  for (const [x, dx] of [[-10.5, 1], [-5.5, -1]]) { g.add(box([x, 23.6, 9], [1.3, 1.6, 1]), { col: 0x15151a, paint: true }); g.add(cap([x - 1.8 * dx, 27.4, 9], [x + 1.8 * dx, 26, 9], 0.9), { col: 0x15151a, paint: true }); }
  const arm = (s) => limb([s * 15, 22, 2], [s * 15 - 10, 12, -4], [s * 15 + 10, 30, 12], (a) => { a.add(cap([s * 15, 22, 2], [s * 20, 19, 6], 2.3), { col: CASE }); a.add(ball([s * 21, 21.5, 8], 3.6), { col: CASE }); a.add(box([s * 21, 21.5, 11.4], [2.2, 0.5, 0.5]), { col: SHADE, paint: true }); });
  const leg = (s) => limb([s * 7, 11, 0], [s * 7 - 7, 0, -5], [s * 7 + 7, 13, 8], (l) => { l.add(cap([s * 7, 11, 0], [s * 8.5, 3, 0], 2.6), { col: CASE }); l.add(box([s * 8.5, 1.4, 1.5], [3.4, 1.4, 4], 1), { col: SHADE }); });
  return figure(thing(g), { armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) }, 37);
}

// ---------------------------------------------------------------------------------------------------------------
// The chick: the egg it lives in. A yellow egg, a grey screen set into its front, three buttons under the screen (red,
// blue, grey), and above the screen its own eyes, with the brows pulled down.
export function chick() {
  const EGG = 0xf6c51c, DEEP = 0xdba413, LINE = 0x2c1d08;
  const g = new Grid(34, 44, 28, [-17, 3, -13]);
  g.add(ball([0, 24, 0], [15, 20, 11]), { col: (x, y, z) => (y < 12 || z < -6 ? DEEP : EGG) }); // the shell, deeper underneath and behind
  g.add(ball([-6, 38, 4], [4, 3, 3]), { col: 0xfbe07a, paint: true }); // the light on its crown
  g.add(box([1, 19, 9.6], [8, 7, 2], 1.2), { col: 0x565a58 }); // the screen's frame, standing a little out of the shell
  g.add(box([1, 19, 11.4], [6.2, 5.2, 0.8]), { col: 0x97a394, paint: true }); // the glass
  g.add(box([1, 22.6, 11.4], [6.2, 1.2, 0.8]), { col: 0xb4bfb0, paint: true }); // the light across its top
  for (const [x, c] of [[-4, 0xd23a2e], [1, 0x3856c8], [6, 0x8c909a]]) g.add(cyl([x, 8.6, 7.6 + (x === 1 ? 0.5 : 0)], 1.7, 1.2), { col: c });
  for (const s of [-1, 1]) { // an eye: its white, its pupil looking in, the brow over it
    g.add(ball([s * 6.2, 31, 9.2], [3.2, 3, 1.6]), { col: 0xf6f3ea });
    g.add(ball([s * 5.2, 30.6, 10.4], 1.5), { col: 0x14100c });
    g.add(cap([s * 10.2, 35.4, 8.4], [s * 3, 33.2, 10], 1.15), { col: LINE });
  }
  g.add(cap([-2.5, 26.2, 10.6], [2.5, 26.2, 10.6], 0.6), { col: LINE, paint: true }); // its mouth, set
  const arm = (s) => limb([s * 14, 22, 2], [s * 14 - 11, 14, -4], [s * 14 + 11, 36, 12], (a) => { a.add(cap([s * 14, 22, 2], [s * 19.5, 26, 5], 2.3), { col: EGG }); a.add(ball([s * 20, 29.5, 6], 3.7), { col: EGG }); a.add(box([s * 20, 29.5, 9.6], [2.2, 0.5, 0.5]), { col: DEEP, paint: true }); });
  const leg = (s) => limb([s * 5, 6, 0], [s * 5 - 7, 0, -5], [s * 5 + 7, 8, 8], (l) => { l.add(cap([s * 5, 6, 0], [s * 7, 2.5, 0.5], 2.2), { col: DEEP }); l.add(box([s * 7.5, 1.3, 2], [3.2, 1.3, 3.6], 1), { col: DEEP }); });
  return figure(thing(g), { armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) }, 46);
}

export const FIGURES = { camera, chick };
