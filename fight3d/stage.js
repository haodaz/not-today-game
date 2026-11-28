// The fight's stage (author 2026-11-28: 「请你认真考虑一下3d的世界什么样子」; 「目前远景的感觉是在墙皮上」; 「把这部分…和房间的3d
// 世界分离，这样运算才简单」). A shoebox with no back: a strip of ground a fixed width across, cut off clean at the front
// like a model's base, running back into dark. Nothing in it is a picture. Depth is made of things standing at different
// distances — the arches of what lives here, rank behind rank; eyes hung at their own depths on their own stalks; far
// off, trunks too large to see the top of — and of the dark thickening over them. One lamp lights it: the small lit room
// hanging over the middle, warm, casting everyone's shadow on the ground. From the side where he will be, a red light.
// One cube size for everything. The eye looks from the front, a little down, and can be turned by hand.
import * as THREE from "three";
import { Grid, ball, box, cap, cyl, thing, dice, mix } from "./kit.js";
import { FIGURES } from "./models.js";

export const STAGE = { W: 420, FRONT: 60, BACK: -330, VIEW_H: 214 }; // cubes: the strip's width, its front edge, how far back it is built, how much of it the frame is tall

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Smooth noise in two measures, 0…1, the same every time. */
function noise2(seed) {
  const R = dice(seed), P = new Float32Array(4096); for (let i = 0; i < 4096; i++) P[i] = R();
  const at = (x, y) => P[((x & 63) + (y & 63) * 64) & 4095];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v; };
}

/** The ground: a slab with a worn top (low swells, a few channels), its cut front showing what it is made of. */
function ground() {
  const { W, FRONT, BACK } = STAGE, D = FRONT - BACK, H = 16, n = noise2(11), g = new Grid(W, H, D, [-W / 2, -H + 4, BACK]);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const wx = x - W / 2, wz = z + BACK;
    const swell = 2.2 * n(wx / 46, wz / 46) + 1.2 * n(wx / 17 + 9, wz / 17), groove = Math.abs(n(wx / 30 + 40, wz / 70) - 0.5) < 0.02 ? 1.2 : 0; // a channel where two swells meet
    const top = Math.round(H - 4 + swell - groove);
    for (let y = 0; y < Math.min(H, top); y++) {
      const depth = top - 1 - y, wet = n(wx / 9 + 3, wz / 9 + 7);
      // on top: dark stone, paler where it is worn, a dull red in the channels; below: bands, as a cut bank shows
      const col = depth === 0 ? (groove ? mix(0x1c0a10, 0x3a0e16, wet) : mix(0x1b1a27, 0x2e2c3c, wet * wet)) : y % 5 === 0 ? 0x16131c : mix(0x0e0d14, 0x1a1620, n(wx / 6, y * 2.1));
      g.c[(z * H + y) * W + x] = col;
    }
  }
  return thing(g, { cast: false });
}

/** One of the arches: a length of something thick, out of the ground and back into it, with a ridge of paler hide along its back. */
function arch(x0, x1, z, rise, r, seed) {
  const R = dice(seed), pts = [], N = 12, lean = (R() - 0.5) * 24;
  for (let i = 0; i <= N; i++) { const t = i / N, a = Math.PI * t; pts.push([x0 + (x1 - x0) * t + Math.sin(a) * lean * 0.3, -6 + Math.sin(a) * rise * (1 + 0.12 * Math.sin(t * 9 + seed)), z + Math.sin(a) * lean]); }
  const lo = [Math.min(x0, x1) - r - 14, -8, z - r - 16], hi = [Math.max(x0, x1) + r + 14, rise * 1.2 + r + 2, z + r + 16];
  const g = new Grid(Math.ceil(hi[0] - lo[0]), Math.ceil(hi[1] - lo[1]), Math.ceil(hi[2] - lo[2]), lo), n = noise2(seed);
  for (let i = 0; i < N; i++) { const ra = r * (0.72 + 0.28 * Math.sin((i / N) * Math.PI)), rb = r * (0.72 + 0.28 * Math.sin(((i + 1) / N) * Math.PI)), a = pts[i], b = pts[i + 1], top = Math.max(a[1], b[1]);
    g.add(cap(a, b, ra, rb), { col: (x, y, zz) => { const up = (y - (top - ra)) / (2 * ra), ring = Math.abs(((x + zz * 0.7) % 9) - 4.5) < 0.7; return ring ? 0x0f0e15 : mix(0x17151f, 0x34303f, smooth(0.45, 1.1, up) * (0.6 + 0.4 * n(x / 7, y / 7))); } }); }
  return thing(g);
}

/** An eye: hung on a stalk from above, a dark ball, a red iris turned toward the eye that looks at it, a slit. */
function eye(r, drop) {
  const g = new Grid(Math.ceil(r * 2 + 4), Math.ceil(r * 2 + drop + 4), Math.ceil(r * 2 + 4), [-r - 2, -r - 2, -r - 2]);
  g.add(cap([0, r - 1, -1], [r * 0.4, r + drop, -r * 0.5], Math.max(1.2, r * 0.22), Math.max(1, r * 0.14)), { col: 0x14121a });
  g.add(ball([0, 0, 0], r), { col: (x, y, z) => mix(0x1c0a10, 0x3a0c14, smooth(-r, r, y)) });
  g.add(cyl([0, 0, r * 0.82], r * 0.62, r * 0.3), { col: 0x7a0e16, paint: true });
  g.add(cyl([0, 0, r * 0.9], r * 0.44, r * 0.3), { col: 0xe0241c, paint: true, glow: true });
  g.add(box([0, 0, r * 0.95], [Math.max(0.6, r * 0.09), r * 0.36, r * 0.4]), { col: 0x0a0204, paint: true });
  return thing(g, { receive: false });
}

/** The lit room: a small box of dark wood with paper panels, the light inside it; a cord up into the dark. */
function lamp() {
  const g = new Grid(30, 60, 22, [-15, -14, -11]);
  g.add(box([0, 0, 0], [12, 9, 9], 0.5), { col: 0x2e2018 });
  g.add(box([0, 0, 0], [10.4, 7, 10]), { cut: true }); g.add(box([0, 0, 0], [13, 7, 7.4]), { cut: true }); // the frame's openings, front to back and side to side
  g.add(box([0, 0, 0], [10.6, 7.2, 7.6]), { col: (x, y) => mix(0xffb65c, 0xfff0c2, smooth(-7, 5, y) * (0.7 + 0.3 * Math.abs(Math.sin(x * 0.9)))), glow: true }); // the paper, lit from inside
  for (const x of [-5.2, 0, 5.2]) g.add(box([x, 0, 8.4], [0.5, 7.2, 0.6]), { col: 0x2e2018 }); // the lattice
  g.add(box([0, 2.4, 8.4], [10.6, 0.5, 0.6]), { col: 0x2e2018 });
  g.add(box([0, 10.5, 0], [14, 1.5, 10.6], 0.6), { col: 0x1d1410 }); g.add(box([0, 12.6, 0], [9, 1, 7]), { col: 0x241914 }); // its roof
  g.add(box([0, -10, 0], [11, 1, 8.4]), { col: 0x1d1410 }); // its floor
  g.add(cap([0, 13, 0], [0, 44, 0], 0.9), { col: 0x15110f });
  return thing(g, { cast: false, receive: false });
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
  const scene = new THREE.Scene(), DARK = 0x060813;
  scene.background = new THREE.Color(DARK); scene.fog = new THREE.Fog(DARK, 470, 980);
  const camera = new THREE.OrthographicCamera(-200, 200, 112, -112, 1, 1600);
  const look = { yaw: 0, pitch: 0.34, at: new THREE.Vector3(6, 58, -14), dist: 520 };

  scene.add(ground());
  // rank behind rank: the nearer ones frame the stage's sides and leave its middle clear for the fight
  for (const [x0, x1, z, rise, r, s] of [[-214, -168, -104, 74, 9, 1], [150, 215, -30, 60, 8, 2], [-170, -40, -78, 98, 11, 3], [40, 190, -96, 84, 10, 4], [-120, 60, -150, 120, 13, 5], [-215, -150, -168, 70, 9, 6], [90, 214, -196, 132, 14, 7], [-60, 150, -250, 150, 16, 8], [-210, -40, -292, 160, 17, 9]]) scene.add(arch(x0, x1, z, rise, r, s));
  for (const [x, y, z, r, drop] of [[-128, 118, -64, 11, 60], [-52, 96, -132, 15, 90], [-176, 150, -150, 8, 50], [64, 132, -180, 12, 70], [-6, 160, -238, 18, 80], [138, 106, -120, 9, 60], [176, 170, -230, 13, 60], [-100, 176, -270, 10, 40], [30, 82, -292, 7, 90]]) { const e = eye(r, drop); e.position.set(x, y, z); scene.add(e); }
  { // far off: trunks too large to see the top of
    const g = new Grid(STAGE.W, 240, 40, [-STAGE.W / 2, -8, STAGE.BACK - 6]), n = noise2(77);
    for (const [x, r] of [[-170, 30], [-70, 22], [20, 34], [120, 26], [190, 20]]) g.add(cap([x, -8, STAGE.BACK + 14], [x + (n(x, 1) - 0.5) * 60, 240, STAGE.BACK + 14], r, r * 0.8), { col: (px, py) => mix(0x0d0c13, 0x1a1822, n(px / 12, py / 30)) });
    scene.add(thing(g, { cast: false }));
  }
  const lit = lamp(); lit.position.set(-44, 136, 20); scene.add(lit); // over the middle and a little toward the eye, so it lights faces and not backs
  // the lamp's light: one cone down and outward from it (one shadow to work out, not six), and a small glow round the
  // lamp itself that casts none
  const key = new THREE.SpotLight(0xffc98a, 52000, 760, 1.25, 0.75, 1.5); key.position.set(-44, 128, 20); key.target.position.set(-50, 0, -22); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 8; key.shadow.camera.far = 640; key.shadow.bias = -0.0015; key.shadow.normalBias = 0.7;
  scene.add(key, key.target);
  const glow = new THREE.PointLight(0xffb060, 9000, 220, 1.8); glow.position.set(-44, 132, 24); scene.add(glow);
  scene.add(new THREE.HemisphereLight(0x5a6694, 0x2a141c, 1.7)); // (author 2026-11-28: 「舞台有点暗」) the dark here is a dim blue, not black
  const rim = new THREE.DirectionalLight(0xff3a26, 0.9); rim.position.set(300, 60, 40); scene.add(rim); // from his side
  const front = new THREE.DirectionalLight(0xb4bce0, 1.1); front.position.set(-80, 140, 300); scene.add(front); // so a face toward the eye is never black

  // The party, left of the middle, in three ranks, each turned toward his side; him on the right, facing them.
  // (author 2026-11-28: 「我现在看不到真实的人物、克总都在的效果」)
  const figures = [];
  const place = (name, x, z, yaw, arg) => { const f = FIGURES[name](arg); f.position.set(x, 4, z); f.rotation.y = yaw; scene.add(f); figures.push(f); return f; };
  for (const [name, x, z] of [["phone", -168, -58], ["iccard", -138, -64], ["dictionary", -102, -58], ["calculator", -66, -64], ["tape", -150, -22], ["camera", -110, -18], ["pager", -68, -24], ["chick", -40, 14], ["player", -6, 18]]) place(name, x, z, 0.62, "she");
  const him = FIGURES.kuro(); him.position.set(128, 2, -30); scene.add(him);
  const breath = new THREE.PointLight(0xff3018, 60000, 420, 1.6); breath.position.set(70, 58, -26); scene.add(breath); // the red out of his mouth, on whoever stands before it

  function resize() {
    const w = canvas.clientWidth || 1600, h = canvas.clientHeight || 900, half = STAGE.VIEW_H / 2;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(w, h, false);
    camera.left = -half * (w / h); camera.right = half * (w / h); camera.top = half; camera.bottom = -half; camera.updateProjectionMatrix();
  }
  function frame(ms) {
    const t = ms / 1000;
    for (const f of figures) f.userData.pose(t + f.position.x * 0.07, "idle");
    him.userData.pose(t); breath.intensity = 60000 * (0.8 + 0.2 * Math.sin(t * 0.8));
    lit.rotation.z = 0.02 * Math.sin(t * 0.7); key.intensity = 52000 * (0.96 + 0.04 * Math.sin(t * 9.1) * Math.sin(t * 2.3)); // the lamp hangs, and its flame is a flame
    camera.position.set(look.at.x + look.dist * Math.sin(look.yaw) * Math.cos(look.pitch), look.at.y + look.dist * Math.sin(look.pitch), look.at.z + look.dist * Math.cos(look.yaw) * Math.cos(look.pitch));
    camera.lookAt(look.at);
    renderer.render(scene, camera);
  }
  resize();
  return { renderer, scene, camera, look, figures, resize, frame };
}
