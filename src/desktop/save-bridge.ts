// desktop-shell R2 (game side): one small module that mirrors the game's localStorage to a JSON file
// on disk through the shell's bridge (window.ntDesktop.save), and does nothing in the web build where
// the bridge is absent. The save keys are every `nt_*` key the game keeps (the run, the profile, the
// guest choice, hints, mute, Kuro's spot, the desk layout, the language, the coat, and the .bak mirrors;
// all share the prefix) — matched by prefix, so no list here can drift from the game's own keys.
// The pure parts (collect, parse, merge) are tested in tests/desktop-save.test.ts.

/** Every persisted game key shares this prefix; the save file is exactly these keys. */
export const SAVE_PREFIX = "nt_";

/** The shell's save bridge, exposed by the preload; null in the web build (nothing to do then). */
export interface SaveBridge {
  read(): string | null;
  write(text: string): void;
}

/** A Storage-shaped thing (window.localStorage, or a map in tests). */
export interface KV {
  readonly length: number;
  key(i: number): string | null;
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

/** The game keys worth persisting: `nt_*`, but not the transient `.tmp` written mid-save. */
export function isSaveKey(key: string | null): key is string {
  return typeof key === "string" && key.startsWith(SAVE_PREFIX) && !key.endsWith(".tmp");
}

/** Snapshot every save key in storage, as a plain object (what gets written to the file). */
export function collectSave(storage: KV): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (isSaveKey(k)) {
      const v = storage.getItem(k);
      if (v !== null) out[k] = v;
    }
  }
  return out;
}

/** Parse the save file's text to a map of save keys, dropping anything that is not a `nt_*` string. */
export function parseSave(text: string | null): Record<string, string> | null {
  if (text === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return null;
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (isSaveKey(k) && typeof val === "string") out[k] = val;
  }
  return out;
}

/**
 * Put the file's keys into storage (the file is authoritative at boot: a reinstall or a Steam Cloud
 * sync brings the run back). Returns how many keys were applied. The file wins over whatever is there.
 */
export function mergeIntoStorage(fileKeys: Record<string, string> | null, storage: KV): number {
  if (!fileKeys) return 0;
  let n = 0;
  for (const [k, v] of Object.entries(fileKeys)) {
    if (storage.getItem(k) !== v) storage.setItem(k, v);
    n++;
  }
  return n;
}

/** The shell's bridge if present (the desktop build), else null (the web build). */
export function desktopBridge(w: unknown = typeof window !== "undefined" ? window : undefined): SaveBridge | null {
  const api = (w as { ntDesktop?: { save?: SaveBridge } } | undefined)?.ntDesktop?.save;
  return api && typeof api.read === "function" && typeof api.write === "function" ? api : null;
}

/**
 * Install the bridge: seed storage from the file before the game reads it, then mirror every save-key
 * change back to the file. A no-op when there is no bridge (the web build). Called once, first thing.
 */
export function installDesktopSave(storage: KV, bridge: SaveBridge | null): boolean {
  if (!bridge) return false;
  // 1. the file goes into storage first, so the game boots from the disk save
  mergeIntoStorage(parseSave(bridge.read()), storage);
  // 2. mirror every nt_* write back to the file (written atomically on the shell side)
  const flush = () => {
    try {
      bridge.write(JSON.stringify(collectSave(storage)));
    } catch {
      // the shell dropped the bridge; the run stays in localStorage
    }
  };
  const wrap = <M extends "setItem" | "removeItem">(name: M) => {
    const orig = storage[name].bind(storage) as KV[M];
    (storage as unknown as Record<string, unknown>)[name] = (...args: Parameters<KV[M]>) => {
      (orig as (...a: Parameters<KV[M]>) => void)(...args);
      if (isSaveKey(args[0])) flush();
    };
  };
  wrap("setItem");
  wrap("removeItem");
  return true;
}
