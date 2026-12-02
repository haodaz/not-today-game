// desktop-shell R2: the save bridge's pure parts — merge, parse, collect, the fallback to the backup,
// and damaged files. No Electron here; the file-choice logic is desktop/save-file.mjs (shared with the
// main process), the game-side mirror logic is src/desktop/save-bridge.ts.
import { describe, expect, it } from "vitest";
import { chooseSaveText, validText } from "../desktop/save-file.mjs";
import { collectSave, installDesktopSave, isSaveKey, mergeIntoStorage, parseSave, type KV, type SaveBridge } from "../src/desktop/save-bridge";

/** A Storage-shaped double over a Map, with wrappable setItem/removeItem (what installDesktopSave patches). */
function fakeStorage(init: Record<string, string> = {}): KV & { map: Map<string, string> } {
  const map = new Map(Object.entries(init));
  return {
    map,
    get length() { return map.size; },
    key(i) { return [...map.keys()][i] ?? null; },
    getItem(k) { return map.get(k) ?? null; },
    setItem(k, v) { map.set(k, v); },
    removeItem(k) { map.delete(k); },
  };
}

describe("chooseSaveText — fallback to backup, damaged files (desktop/save-file.mjs)", () => {
  it("takes a good main file", () => {
    expect(chooseSaveText('{"nt_run":"x"}', null)).toBe('{"nt_run":"x"}');
  });
  it("falls back to the backup when the main file is damaged or missing", () => {
    expect(chooseSaveText("{not json", '{"nt_run":"b"}')).toBe('{"nt_run":"b"}');
    expect(chooseSaveText(null, '{"nt_run":"b"}')).toBe('{"nt_run":"b"}');
  });
  it("both damaged (or missing) → null, never a throw", () => {
    expect(chooseSaveText("{bad", "also bad")).toBeNull();
    expect(chooseSaveText(null, null)).toBeNull();
    expect(chooseSaveText("[1,2]", "42")).toBeNull(); // an array or a number is not a save object
  });
  it("validText rejects non-objects", () => {
    expect(validText('{"a":1}')).toBe('{"a":1}');
    expect(validText("null")).toBeNull();
    expect(validText(123)).toBeNull();
  });
});

describe("parseSave — only nt_* strings survive", () => {
  it("keeps nt_* string values, drops the rest", () => {
    expect(parseSave('{"nt_run":"r","nt_lang":"zh","other":"x","nt_n":5}')).toEqual({ nt_run: "r", nt_lang: "zh" });
  });
  it("damaged or non-object → null", () => {
    expect(parseSave("{bad")).toBeNull();
    expect(parseSave("[1]")).toBeNull();
    expect(parseSave(null)).toBeNull();
  });
  it("isSaveKey: nt_* yes, .tmp no, others no", () => {
    expect(isSaveKey("nt_run")).toBe(true);
    expect(isSaveKey("nt_run.tmp")).toBe(false);
    expect(isSaveKey("nt_run.bak")).toBe(true);
    expect(isSaveKey("sb-auth-token")).toBe(false);
    expect(isSaveKey(null)).toBe(false);
  });
});

describe("collectSave — snapshots the save keys", () => {
  it("takes every nt_* key but not .tmp or foreign keys", () => {
    const s = fakeStorage({ nt_run: "r", nt_profile: "p", "nt_run.tmp": "mid", "sb-auth": "t", other: "x" });
    expect(collectSave(s)).toEqual({ nt_run: "r", nt_profile: "p" });
  });
});

describe("mergeIntoStorage — the file is authoritative at boot", () => {
  it("writes the file's keys over storage and counts them", () => {
    const s = fakeStorage({ nt_lang: "en" });
    const n = mergeIntoStorage({ nt_run: "r", nt_lang: "zh" }, s);
    expect(n).toBe(2);
    expect(s.getItem("nt_run")).toBe("r");
    expect(s.getItem("nt_lang")).toBe("zh"); // file wins
  });
  it("null file keys → nothing applied", () => {
    const s = fakeStorage({ nt_lang: "en" });
    expect(mergeIntoStorage(null, s)).toBe(0);
    expect(s.getItem("nt_lang")).toBe("en");
  });
});

describe("installDesktopSave — seed then mirror", () => {
  it("is a no-op with no bridge (the web build)", () => {
    const s = fakeStorage({ nt_run: "r" });
    expect(installDesktopSave(s, null)).toBe(false);
  });
  it("seeds from the file, then writes every nt_* change back", () => {
    const written: string[] = [];
    const bridge: SaveBridge = { read: () => '{"nt_run":"from-file","nt_lang":"zh"}', write: (t) => void written.push(t) };
    const s = fakeStorage();
    expect(installDesktopSave(s, bridge)).toBe(true);
    // 1. seeded from the file before the game reads
    expect(s.getItem("nt_run")).toBe("from-file");
    expect(s.getItem("nt_lang")).toBe("zh");
    // 2. a game write mirrors the whole save to the file
    s.setItem("nt_run", "advanced");
    expect(JSON.parse(written.at(-1)!)).toEqual({ nt_run: "advanced", nt_lang: "zh" });
    // a foreign key is not mirrored
    const n = written.length;
    s.setItem("sb-auth", "token");
    expect(written.length).toBe(n);
    // a removal mirrors too
    s.removeItem("nt_lang");
    expect(JSON.parse(written.at(-1)!)).toEqual({ nt_run: "advanced" });
  });
});
