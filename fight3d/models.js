// The fight's figures, each described the way the thing itself is made (see kit.js). One unit is one cube. A figure
// stands with its feet at y 0, its middle at x 0, its face toward +z; `figure()` gives it limbs that turn at a joint.
import * as THREE from "three";
import { Grid, ball, box, cap, cyl, thing, dice, mix } from "./kit.js";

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

// ---------------------------------------------------------------------------------------------------------------
// The other old things. Each is the thing as it was made, with a face where its screen or its front is, and small
// arms and legs in its own colour. `device()` is what they share: a case, what is on it, limbs.
function face(g, x, y, z, s = 1, col = 0x15151a) { // two eyes and the brows drawn down over them, on a surface facing +z
  for (const [ex, dx] of [[x - 2.6 * s, 1], [x + 2.6 * s, -1]]) { g.add(box([ex, y, z], [1.1 * s, 1.3 * s, 1]), { col, paint: true }); g.add(cap([ex - 1.7 * s * dx, y + 3.2 * s, z], [ex + 1.6 * s * dx, y + 2 * s, z], 0.8 * s), { col, paint: true }); }
}
function device({ w, h, d, lift = 9, round = 1.5, col, build, limbCol = col, shade = col, height }) {
  const g = new Grid(Math.ceil(w + 6), Math.ceil(h + 8), Math.ceil(d + 8), [-(w + 6) / 2, lift - 3, -(d + 8) / 2]), cy = lift + h / 2;
  g.add(box([0, cy, 0], [w / 2, h / 2, d / 2], round), { col });
  build(g, cy, d / 2);
  const arm = (s) => limb([s * w / 2, cy, 1], [s * w / 2 - 9, cy - 9, -4], [s * w / 2 + 9, cy + 9, 10], (a) => { a.add(cap([s * w / 2, cy, 1], [s * (w / 2 + 4.5), cy - 2.5, 4], 1.9), { col: limbCol }); a.add(ball([s * (w / 2 + 5.5), cy - 0.5, 5.5], 2.9), { col: limbCol }); });
  const leg = (s) => limb([s * w * 0.24, lift, 0], [s * w * 0.24 - 6, 0, -4], [s * w * 0.24 + 6, lift + 2, 8], (l) => { l.add(cap([s * w * 0.24, lift, 0], [s * (w * 0.24 + 1), 2.4, 0], 2), { col: limbCol }); l.add(box([s * (w * 0.24 + 1), 1.2, 1.5], [2.8, 1.2, 3.4], 0.8), { col: shade }); });
  return figure(thing(g), { armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) }, height ?? lift + h + 2);
}
/** The pager: a dark case wider than it is tall, a green-grey window, three keys under it, a clip on its back. */
export function pager() {
  return device({ w: 30, h: 19, d: 9, col: 0x26272c, shade: 0x18191d, build(g, cy, f) {
    g.add(box([0, cy + 2.5, f], [11, 5, 0.8]), { col: 0x0e0f12, paint: true }); g.add(box([0, cy + 2.5, f + 0.2], [10, 4, 0.8]), { col: 0xa9b59a, paint: true });
    face(g, 0, cy + 1.6, f + 0.3, 0.95);
    for (const [x, c] of [[-7, 0x3a3c44], [0, 0x3a3c44], [7, 0xc0392b]]) g.add(box([x, cy - 5.6, f], [2.4, 1.1, 0.9]), { col: c });
    g.add(box([0, cy + 1, -f - 1], [6, 6, 1.2]), { col: 0x18191d }); } });
}
/** The phone: a narrow bar, a stub of an aerial, a small window, the dots of its keys. */
export function phone() {
  return device({ w: 14, h: 30, d: 7, lift: 8, col: 0x6f7fae, shade: 0x55638c, build(g, cy, f) {
    g.add(cyl([4.5, cy + 17.5, -1], 1.2, 3.5, "y"), { col: 0x3a4262 });
    g.add(box([0, cy + 6.5, f], [5.4, 5.4, 0.8]), { col: 0x1b2030, paint: true }); g.add(box([0, cy + 6.5, f + 0.2], [4.6, 4.6, 0.8]), { col: 0xa9c4c0, paint: true });
    face(g, 0, cy + 5.6, f + 0.3, 0.7);
    for (let r = 0; r < 4; r++) for (let c = -1; c <= 1; c++) g.add(box([c * 3.6, cy - 3 - r * 3, f], [1.1, 0.8, 0.8]), { col: 0xdfe5f2, paint: true }); } });
}
/** The card: thin as a card, blue, its gold contacts, a stripe. */
export function iccard() {
  return device({ w: 20, h: 28, d: 3, lift: 8, round: 1, col: 0x3f7fd0, shade: 0x2f62a8, build(g, cy, f) {
    g.add(box([-3.5, cy - 5, f], [3.2, 2.8, 0.8]), { col: 0xe2b93a, paint: true }); g.add(box([-3.5, cy - 5, f + 0.1], [0.4, 2.8, 0.8]), { col: 0xa8851c, paint: true });
    g.add(box([0, cy + 11, f], [10, 1.1, 0.8]), { col: 0xe9f1fb, paint: true });
    face(g, 0, cy + 3, f + 0.2, 1); } });
}
/** The tape player: a grey box, a window with the two reels behind it, keys along its top. */
export function tape() {
  return device({ w: 26, h: 24, d: 10, col: 0x9a9da3, shade: 0x70737a, build(g, cy, f) {
    g.add(box([0, cy - 3.5, f], [10.5, 5, 0.8]), { col: 0x2a2c31, paint: true });
    for (const x of [-5.5, 5.5]) { g.add(cyl([x, cy - 3.5, f + 0.2], 3, 0.8), { col: 0xd9d6cc, paint: true }); g.add(cyl([x, cy - 3.5, f + 0.3], 1.1, 0.8), { col: 0x2a2c31, paint: true }); }
    face(g, 0, cy + 5.2, f + 0.2, 0.95);
    for (let i = 0; i < 4; i++) g.add(box([-7.5 + i * 5, cy + 12.6, 1], [1.8, 1, 2]), { col: i === 3 ? 0xc0392b : 0x2a2c31 }); } });
}
/** The pocket dictionary: open like a book, a window in its upper half, rows of keys in its lower. */
export function dictionary() {
  return device({ w: 28, h: 26, d: 5, col: 0x4b5058, shade: 0x33373d, build(g, cy, f) {
    g.add(box([0, cy, f], [14, 0.5, 0.9]), { col: 0x1f2226, paint: true }); // its hinge
    g.add(box([0, cy + 6.5, f], [10.5, 4.6, 0.8]), { col: 0x14161a, paint: true }); g.add(box([0, cy + 6.5, f + 0.2], [9.6, 3.8, 0.8]), { col: 0xb5c2a6, paint: true });
    face(g, 0, cy + 5.6, f + 0.3, 0.9);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) g.add(box([-10.5 + c * 3.5, cy - 4 - r * 3.2, f], [1.1, 0.9, 0.8]), { col: 0xcfd3da, paint: true }); } });
}
/** The calculator: a pale slab, the dark strip that feeds on light, a window, its grid of keys. */
export function calculator() {
  return device({ w: 20, h: 30, d: 4, lift: 8, col: 0xd9cba9, shade: 0xb5a783, build(g, cy, f) {
    g.add(box([3, cy + 12.6, f], [5.5, 1.1, 0.8]), { col: 0x2a1f3a, paint: true });
    g.add(box([0, cy + 7, f], [8, 3.6, 0.8]), { col: 0x1c1f1c, paint: true }); g.add(box([0, cy + 7, f + 0.2], [7.2, 2.8, 0.8]), { col: 0xa8b598, paint: true });
    face(g, 0, cy + 6.2, f + 0.3, 0.75);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) g.add(box([-6.6 + c * 4.4, cy + 0.5 - r * 3.6, f], [1.5, 1.1, 0.8]), { col: c === 3 ? 0xc87a3a : 0x55585e, paint: true }); } });
}

// ---------------------------------------------------------------------------------------------------------------
// The player: small and mostly head, as the old games drew a person. A grey hooded top, dark trousers, pale shoes.
export function player(look = "she") {
  const SKIN = 0xefc9a6, HAIR = 0x17151a, TOP = 0x767a82, TOPD = 0x5a5e66, LEGS = 0x1c1c22;
  const g = new Grid(30, 40, 26, [-15, 14, -13]);
  g.add(box([0, 24, 0], [8, 8, 5.5], 2.5), { col: (x, y) => (y < 18.5 ? TOPD : TOP) }); // the top, its hem darker
  g.add(ball([0, 31, -4.5], [6.5, 4, 4]), { col: TOPD }); // the hood, down on the shoulders
  g.add(box([0, 22.5, 5.4], [3.6, 2, 0.8]), { col: TOPD, paint: true }); // its pocket
  g.add(ball([0, 40, 0], [9, 8.6, 8.2]), { col: SKIN }); // the head
  g.add(ball([0, 42, -1.2], [9.8, 8.4, 8.8]), { col: HAIR }); g.add(box([0, 37, 6], [7.2, 4.4, 5]), { cut: true }); g.add(ball([0, 39.4, 0.6], [8.4, 7.8, 7.6]), { col: SKIN }); // hair over it, cut away from the face
  if (look !== "he") for (const s of [-1, 1]) g.add(cap([s * 8.4, 40, 1], [s * 9, 29, 0], 2.4, 1.6), { col: HAIR }); // (she, none) hair down to the shoulders
  for (const s of [-1, 1]) { g.add(box([s * 3.4, 39, 7.6], [1.1, 1.6, 0.9]), { col: 0x1a1418, paint: true }); g.add(box([s * 3.4, 41.6, 7.4], [1.8, 0.5, 0.9]), { col: HAIR, paint: true }); }
  g.add(box([0, 35.4, 7.6], [1.4, 0.4, 0.8]), { col: 0xb9735f, paint: true });
  const arm = (s) => limb([s * 8, 28, 0], [s * 8 - 9, 15, -5], [s * 8 + 9, 31, 10], (a) => { a.add(cap([s * 8, 28, 0], [s * 11.5, 20.5, 2.5], 2.6, 2.3), { col: TOP }); a.add(ball([s * 12, 18.6, 3.4], 2.6), { col: SKIN }); });
  const leg = (s) => limb([s * 3.6, 16, 0], [s * 3.6 - 6, 0, -5], [s * 3.6 + 6, 18, 9], (l) => { l.add(cap([s * 3.6, 16, 0], [s * 4.2, 4, 0], 3, 2.6), { col: LEGS }); l.add(box([s * 4.4, 1.6, 1.8], [3.2, 1.6, 4.4], 1.2), { col: 0xe9e7e0 }); l.add(box([s * 4.4, 0.5, 1.8], [3.2, 0.5, 4.4]), { col: 0x2a2a30, paint: true }); });
  return figure(thing(g), { armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) }, 50);
}

// ---------------------------------------------------------------------------------------------------------------
// Him. Built facing −x (the party is to the left of him). A long skull with a heavy snout, horns swept back, the pair of
// eyes and the smaller ones scattered over him, a jaw that opens on the red inside him, and behind the head the mass of
// him going off the stage, with the long ones hanging from it. `userData.jaw` turns; `userData.pose(t)` breathes.
export function kuro() {
  const R = dice(18), n = (x, y) => Math.sin(x * 0.31 + y * 0.17) * Math.sin(y * 0.29 - x * 0.11) * 0.5 + 0.5;
  const hide = (x, y, z) => mix(0x2e2233, 0x624050, n(x + z * 0.6, y) * (0.5 + 0.5 * n(z, x))); // dark, but a colour: he is lit, not cut out
  const g = new Grid(214, 150, 130, [-92, -6, -65]);
  g.add(cap([30, 62, 0], [118, 30, -34], 36, 44), { col: hide }); // the mass of him, going off behind
  g.add(ball([4, 72, 0], [36, 30, 30]), { col: hide }); // the skull
  g.add(ball([-38, 66, 0], [34, 15, 19]), { col: hide }); g.add(ball([-62, 62, 0], [14, 10, 13]), { col: hide }); // the snout, and its end
  g.add(ball([-30, 86, 0], [22, 6, 12]), { col: (x, y, z) => mix(0x3a2c3c, 0x6a4a56, n(x, z)) }); // the ridge of the brow
  for (const s of [-1, 1]) { // horns, two a side, swept back and up
    g.add(cap([14, 94, s * 16], [44, 120, s * 30], 7, 4), { col: 0x4c4252 }); g.add(cap([44, 120, s * 30], [70, 138, s * 26], 4, 1.4), { col: 0x6a5e70 });
    g.add(cap([30, 84, s * 24], [62, 96, s * 44], 5, 1.6), { col: 0x4c4252 });
    g.add(ball([-18, 80, s * 20], 6.5), { col: 0x0a0406, paint: true }); g.add(ball([-19, 80, s * 21.4], 5), { col: 0xff3a1c, glow: true }); g.add(box([-20.5, 80, s * 25], [0.9, 3.6, 2]), { col: 0x120204, paint: true }); // the pair
  }
  for (let i = 0; i < 26; i++) { // the others, scattered over him, small
    const a = R() * 6.28, y = 44 + R() * 62, x = -20 + R() * 120, z = Math.sin(a) * (24 + R() * 14), r = 1.4 + R() * 2.2;
    g.add(ball([x, y, z], r + 1.2), { col: 0x0a0406, paint: true }); g.add(ball([x, y, z + Math.sign(z) * 1], r), { col: 0xe0241c, glow: true, paint: true });
  }
  g.add(ball([-34, 55, 0], [30, 7, 15]), { cut: true }); // the mouth's hollow
  g.add(ball([-24, 55, 0], [18, 5, 11]), { col: (x) => mix(0xff5a1c, 0x8a0c10, Math.min(1, Math.max(0, (x + 44) / 30))), glow: true }); // what burns inside
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.add(cap([-64 + i * 6.4, 59.5, s * (5 + i * 1.3)], [-64 + i * 6.4, 53 - (i % 2) * 2, s * (5 + i * 1.3)], 1.5, 0.5), { col: 0xe9e2d2 }); // the upper teeth
  for (let i = 0; i < 16; i++) { // the long ones, hanging from the back of his head and his sides down to the ground
    const a = (i / 16) * 6.28, x0 = 18 + R() * 60, z0 = Math.sin(a) * (26 + R() * 10), y0 = 46 + R() * 30; let p = [x0, y0, z0];
    const out = (R() - 0.3) * 1.2, r0 = 4 + R() * 3.5;
    for (let k = 0; k < 6; k++) { const q = [p[0] - 14 * (0.6 + out) + (R() - 0.5) * 10, Math.max(0, p[1] - 13 - R() * 6), p[2] + Math.sign(z0 || 1) * (6 + R() * 8)]; g.add(cap(p, q, r0 * (1 - k * 0.13), r0 * (1 - (k + 1) * 0.13)), { col: hide }); if (k % 2) g.add(ball([q[0], q[1] + 1, q[2] + Math.sign(z0 || 1) * 2], 1.3), { col: 0xc8201a, glow: true }); p = q; }
  }
  const body = thing(g);
  const jaw = limb([-6, 52, 0], [-70, 34, -18], [0, 56, 18], (j) => {
    j.add(ball([-36, 46, 0], [30, 7, 15]), { col: hide }); j.add(ball([-36, 50, 0], [26, 4, 12]), { col: 0x5a0c10 });
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) j.add(cap([-60 + i * 6.4, 49, s * (4.5 + i * 1.3)], [-60 + i * 6.4, 55 + (i % 2) * 2, s * (4.5 + i * 1.3)], 1.4, 0.5), { col: 0xe9e2d2 });
  });
  const k = new THREE.Group(); k.add(body, jaw);
  k.userData = { jaw, height: 140, pose(t) { jaw.rotation.z = 0.16 + 0.1 * Math.sin(t * 0.8) + 0.05 * Math.sin(t * 3.1); body.position.y = 1.2 * Math.sin(t * 0.6); jaw.position.y = 52 + 1.2 * Math.sin(t * 0.6); } };
  return k;
}

export const FIGURES = { camera, chick, pager, phone, iccard, tape, dictionary, calculator, player, kuro };
