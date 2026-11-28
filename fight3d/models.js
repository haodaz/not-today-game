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
// The chick (author 2026-11-28, on the first build, which was the egg-shaped toy with arms: 「鸡的形象好像不是一个壳子呀」).
// It is the chick itself, come out to fight: a round yellow body that is mostly head, an orange beak, the red band
// tied round its brow with the ends flying behind, red gloves on its wings, orange feet.
export function chick() {
  const DOWN = 0xf7cf2a, DEEP = 0xe0ae16, PALE = 0xfbe58a, RED = 0xd0302a, BEAK = 0xf08a1c, LINE = 0x2c1d08;
  const g = new Grid(40, 40, 34, [-20, 2, -18]);
  g.add(ball([0, 18, 0], [12.5, 15, 11.5]), { col: (x, y, z) => (y < 9 || z < -7 ? DEEP : DOWN) }); // its body, deeper underneath and behind
  g.add(ball([0, 12.5, 7.5], [7.5, 6.5, 5]), { col: PALE, paint: true }); // its pale front
  for (const [x, h] of [[-2.2, 4], [0.4, 5.5], [2.8, 3.6]]) g.add(cap([x, 31.5, -1], [x * 1.5, 31.5 + h, -2.5], 1.1, 0.6), { col: DOWN }); // the tuft on its crown
  g.add(ball([0, 11, -11.5], 3.2), { col: DEEP }); // its stub of a tail
  g.add(box([0, 26.6, 0], [14, 1.9, 13]), { col: RED, paint: true }); // the band round its brow
  g.add(ball([-9.5, 26.8, -8.5], 2.2), { col: RED }); // its knot, and the two ends flying
  g.add(cap([-10, 27, -9], [-17, 23.5, -13], 1.5, 1), { col: RED }); g.add(cap([-10, 27.5, -9.5], [-16, 29.5, -15], 1.4, 0.9), { col: RED });
  for (const s of [-1, 1]) { // an eye: its white, its pupil looking in, the brow drawn down over it
    g.add(ball([s * 5.2, 21.2, 10], [3, 3.2, 1.7]), { col: 0xf6f3ea });
    g.add(ball([s * 4.3, 20.8, 11.2], 1.5), { col: 0x14100c });
    g.add(cap([s * 9, 24.6, 9.2], [s * 2.6, 23.2, 11], 1.05), { col: LINE });
  }
  g.add(ball([0, 16.6, 12.2], [2.8, 1.9, 2.9]), { col: BEAK }); g.add(ball([0, 15.4, 11.8], [2, 1.1, 2.1]), { col: 0xd9741a }); // its beak, shut
  // a wing with a glove on it: the glove is most of what shows
  const arm = (s) => limb([s * 11.5, 17, 2], [s * 11.5 - 12, 9, -5], [s * 11.5 + 12, 31, 15], (a) => { a.add(cap([s * 11.5, 17, 2], [s * 16.5, 19.5, 6], 2.4, 2), { col: DOWN }); a.add(cyl([s * 17.4, 20.6, 6.9], 3, 1.1, "x"), { col: 0xf3f0e8 }); a.add(ball([s * 19, 22.5, 8.2], [4.3, 4.6, 4.4]), { col: RED }); a.add(ball([s * 17.6, 24.8, 11], 1.9), { col: RED }); a.add(ball([s * 20.2, 24.6, 10.6], 1.2), { col: 0xf08a7e, paint: true }); });
  const leg = (s) => limb([s * 4.5, 5, 0], [s * 4.5 - 6, 0, -4], [s * 4.5 + 6, 7, 9], (l) => { l.add(cap([s * 4.5, 5, 0], [s * 5.2, 1.6, 0.6], 1.5), { col: BEAK }); l.add(box([s * 5.4, 0.9, 2.6], [1.1, 0.9, 3.4]), { col: BEAK }); for (const dx of [-2.2, 2.2]) l.add(cap([s * 5.4, 0.9, 1.6], [s * 5.4 + dx, 0.9, 5.4], 0.9), { col: BEAK }); });
  return figure(thing(g), { armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) }, 38);
}

export const FIGURES = { camera, chick };
