// Puts a program's frame on its canvas: whole pixels, never smoothed (the old things), or the smooth
// new-world screen for an upgraded object. The dictionary's cells are drawn here: ASCII by the 5 × 7
// glyphs, CJK by rasterising the system font at 12 px to 1 bit (no font files, nothing shipped).
import { Bits, drawDot, finer, cellWidth, type Frame } from "./frame";

/** The ink and the backlight of each old screen (colour depth: one bit). */
export const INK: Readonly<Record<string, string>> = { chick: "20,32,22", pager: "26,34,30", calculator: "28,30,34", dictionary: "34,44,36" };
const DEFAULT_INK = "20,24,22";
export const BACKLIGHT = "rgba(196,236,170,.55)";
/** The dictionary's half-width cell. */
const CW = 6;
const CH = 12;

type Raster = (ch: string) => Uint8Array | null;

/** 12 × 12 one-bit raster of a CJK character from the system font, or null without a canvas. */
export function systemRaster(doc: Document): Raster {
  const cache = new Map<string, Uint8Array | null>();
  return (ch) => {
    if (cache.has(ch)) return cache.get(ch)!;
    let out: Uint8Array | null = null;
    try {
      const c = doc.createElement("canvas");
      c.width = CH;
      c.height = CH;
      const g = c.getContext("2d", { willReadFrequently: true } as CanvasRenderingContext2DSettings);
      if (g) {
        g.fillStyle = "#fff";
        g.fillRect(0, 0, CH, CH);
        g.fillStyle = "#000";
        g.font = `${CH}px "PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif`;
        g.textBaseline = "top";
        g.fillText(ch, 0, 0);
        const d = g.getImageData(0, 0, CH, CH).data;
        out = new Uint8Array(CH * CH);
        for (let i = 0; i < out.length; i++) out[i] = d[i * 4]! < 128 ? 1 : 0;
      }
    } catch {
      out = null;
    }
    cache.set(ch, out);
    return out;
  };
}

/** The dictionary's two rows as one-bit pixels (base size 16 cells × 6, 2 rows × 12, a 1 px gap), at its dream level. */
export function cellsToBits(rows: readonly string[], cols: number, level: number, raster: Raster): { w: number; h: number; bits: Uint8Array } {
  const b = new Bits(cols * CW, rows.length * CH + (rows.length - 1));
  rows.forEach((row, r) => {
    let x = 0;
    const y = r * (CH + 1);
    for (const ch of row) {
      const wide = cellWidth(ch) === 2;
      if (x + (wide ? 2 : 1) > cols) break;
      if (wide) {
        const bits = raster(ch);
        if (bits) for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) if (bits[j * CH + i]) b.set(x * CW + i, y + j);
      } else drawDot(b, x * CW, y + 2, ch);
      x += wide ? 2 : 1;
    }
  });
  return finer(b, level);
}

export interface PaintTarget {
  readonly width: number;
  readonly height: number;
  getContext(kind: "2d"): CanvasRenderingContext2D | null;
}

/** A ghost underlay for the drawn device's normal screen: the unlit pixels at 7.5 % ink, with the gap. */
export interface PaintOptions {
  readonly ghost?: { readonly w: number; readonly h: number; readonly bits: Uint8Array };
}

export function paintFrame(canvas: PaintTarget, frame: Frame, object: string, raster: Raster, opts: PaintOptions = {}): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  const { width, height } = canvas;
  g.clearRect(0, 0, width, height);
  if (frame.kind === "none") return;
  // The drawn device's normal screen (使用): every pixel a square with a 1 px gap; the ghost shows
  // the unlit channel at 7.5 % ink under the lit frame. Integer scale, never smoothed.
  if (opts.ghost && (frame.kind === "pixels" || frame.kind === "cells")) {
    g.imageSmoothingEnabled = false;
    const px = frame.kind === "cells" ? cellsToBits(frame.rows, frame.cols, frame.level, raster) : frame;
    const ghost = opts.ghost;
    // The backing is the channel × 16, so a level-n frame (channel × 2ⁿ) scales by 16 / 2ⁿ. The
    // frame keeps the channel's aspect, so it is centred in the backing (letterbox) with no overflow.
    const scale = Math.max(1, Math.floor(Math.min(width / px.w, height / px.h)));
    const offX = Math.round((width - scale * px.w) / 2);
    const offY = Math.round((height - scale * px.h) / 2);
    const inkRgb = INK[object] ?? DEFAULT_INK;
    const ink = frame.kind === "pixels" ? (frame.ink ?? 1) : 1;
    // Each pixel a square `scale − gap`, `gap = max(1, round(scale / 5))` (thin dots: "你会觉得它瘦了").
    const gap = Math.max(1, Math.round(scale / 5));
    const cell = Math.max(1, scale - gap);
    // The ghost first (every ghost pixel the frame does not light), then the lit frame over it.
    if (ghost.w === px.w && ghost.h === px.h) {
      g.fillStyle = `rgba(${inkRgb},0.075)`;
      for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (ghost.bits[y * px.w + x] && !px.bits[y * px.w + x]) g.fillRect(offX + x * scale, offY + y * scale, cell, cell);
    }
    if (ink > 0) {
      g.fillStyle = `rgba(${inkRgb},${ink})`;
      // The dictionary's letters (author 2026-12-01, 「文曲星的字看不清楚」): with the gap, a thinned stroke
      // broke into a row of dots. Its lit pixels are drawn whole, so a stroke stays one line; the ghost keeps the gap.
      const lit = frame.kind === "cells" ? scale : cell;
      for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (px.bits[y * px.w + x]) g.fillRect(offX + x * scale, offY + y * scale, lit, lit);
    }
    return;
  }
  if (frame.kind === "hi") {
    // Kuro has moved in (object-upgrade 2026-11-03): its pixel-art pose fills the hi screen, never
    // smoothed, scaled to the glass height and centred; the object draws nothing of its own.
    if (frame.kuro) {
      kuroWide = WIDE_GLASS.has(object);
      drawKuro(g, width, height, frame.kuro);
      return;
    }
    // The new world: smooth, colour, it does it for you.
    g.imageSmoothingEnabled = true;
    if (frame.picture) {
      const p = frame.picture;
      const off = new OffscreenCanvasLike(p.w, p.h);
      for (let i = 0; i < p.bits.length; i++) if (p.bits[i]) off.dot(i % p.w, Math.floor(i / p.w));
      off.draw(g, width, height);
    }
    const lines = frame.lines;
    if (lines.length) {
      const size = Math.max(10, Math.floor(height / 3.2));
      g.font = `${size}px "PingFang SC","Hiragino Sans GB",sans-serif`;
      g.fillStyle = "#2c3a66";
      g.textBaseline = "top";
      const first = frame.scroll ?? 0;
      for (let i = 0; i < 3 && i < lines.length; i++) g.fillText(lines[(first + i) % lines.length]!, size * 0.4, size * 0.2 + i * size * 1.05, width - size * 0.8);
    }
    return;
  }
  g.imageSmoothingEnabled = false;
  const px = frame.kind === "cells" ? cellsToBits(frame.rows, frame.cols, frame.level, raster) : frame;
  if (frame.kind === "pixels" && frame.lit) {
    g.fillStyle = BACKLIGHT;
    g.fillRect(0, 0, width, height);
  }
  const ink = frame.kind === "pixels" ? (frame.ink ?? 1) : 1;
  if (ink <= 0) return;
  g.fillStyle = `rgba(${INK[object] ?? DEFAULT_INK},${ink})`;
  // One canvas pixel per frame pixel: the canvas's backing store is the channel at its level.
  const sx = width / px.w;
  const sy = height / px.h;
  for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (px.bits[y * px.w + x]) g.fillRect(Math.round(x * sx), Math.round(y * sy), Math.max(1, Math.round(sx)), Math.max(1, Math.round(sy)));
}

// ——— Kuro in the hi screen (object-upgrade 2026-11-03) ———

/** The eight Kurogotchi poses, preloaded once (object-upgrade 2026-11-03). */
export const KURO_POSES = ["base", "blink", "happy", "talk", "eat", "hungry", "sleep", "red"] as const;
const KURO_SIDE = 64;
/** The wide glasses (the pose sits at the left, the rest of the glass dark); the rest centre it. */
const WIDE_GLASS = new Set(["pager", "calculator", "dictionary"]);
/** The pale-green LCD the pose sits on (the tape's own window is dark; others get this glass). */
const KURO_GLASS = "#20311f";

let kuroImages: Map<string, HTMLImageElement> | null = null;
/** Preload the eight poses once (browser only); a missing image just never draws. */
export function preloadKuro(doc: Document): void {
  if (kuroImages || typeof doc.createElement !== "function") return;
  kuroImages = new Map();
  for (const pose of KURO_POSES) {
    const img = doc.createElement("img") as HTMLImageElement;
    img.src = `/objects/kurogotchi/${pose}.png`;
    kuroImages.set(pose, img);
  }
}

/** Draw a Kuro pose into the hi canvas: a dark glass, then the 64×64 art scaled to the glass height,
 *  never smoothed, left for the wide screens, centred for the rest. Silent if the image is not ready. */
function drawKuro(g: CanvasRenderingContext2D, width: number, height: number, pose: string): void {
  // The object id travels in the `object` arg to paintFrame; drawKuro reads the left-align set
  // through a closure set by paintFrame below.
  g.imageSmoothingEnabled = false;
  g.fillStyle = KURO_GLASS;
  g.fillRect(0, 0, width, height);
  const img = kuroImages?.get(pose);
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const scale = Math.max(1, Math.floor(height / KURO_SIDE));
  const size = scale * KURO_SIDE;
  const offY = Math.round((height - size) / 2);
  const offX = kuroWide ? 0 : Math.round((width - size) / 2);
  g.drawImage(img, offX, offY, size, size);
}
/** Set by paintFrame for the current object, read by drawKuro (same synchronous call). */
let kuroWide = false;

/** A colour picture of a one-bit frame, drawn smooth (the upgraded chick: yellow, soft). */
class OffscreenCanvasLike {
  private readonly dots: [number, number][] = [];
  constructor(
    private readonly w: number,
    private readonly h: number,
  ) {}
  dot(x: number, y: number): void {
    this.dots.push([x, y]);
  }
  draw(g: CanvasRenderingContext2D, width: number, height: number): void {
    const sx = width / this.w;
    const sy = height / this.h;
    g.fillStyle = "#f2c94c";
    for (const [x, y] of this.dots) {
      g.beginPath();
      g.arc((x + 0.5) * sx, (y + 0.5) * sy, Math.max(sx, sy) * 0.75, 0, Math.PI * 2);
      g.fill();
    }
  }
}
