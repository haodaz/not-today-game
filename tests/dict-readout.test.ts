// author 2026-12-01: 「文曲星的字看不清楚」「对我看着像天收录」「你干脆用普通的ui显示，先把游戏信号传递出来也行」.
// The dot matrix stays; what it shows is also written beside the device in plain type (devices.ts `.dict-read`).
import { describe, expect, it } from "vitest";
import { createStore } from "@state/store";
import { DEFAULT_CLOCK } from "@world/desktop/beat";
import { initialSession } from "@world/desktop/model";
import { dictionary, type DictionaryState } from "@world/objects/dictionary";
import type { ObjectEnv } from "@world/objects/program";
import { renderDevice } from "@world/room/devices";

const env = (over: Partial<ObjectEnv> = {}): ObjectEnv => ({ day: 9, level: 0, upgraded: false, taken: false, time: "09:30", t: 0, seed: "run:9:dict", lit: 1, pager: [], uses: 0, ...over });

function draw(p: DictionaryState, using = true): string {
  const store = createStore({ startDay: 9 });
  const session = initialSession(DEFAULT_CLOCK, "left", "desk");
  session.hand = { ...session.hand, using };
  return renderDevice("dictionary", store.getState(), session, 0, 0, true, p)!.value;
}

const type = (word: string): DictionaryState => {
  let s = dictionary.key(dictionary.init(env()), "open", env()).state;
  for (const ch of word.toUpperCase()) s = dictionary.key(s, ch, env()).state;
  return s;
};

describe("the dictionary's plain readout", () => {
  it("shows what is typed", () => {
    expect(draw(type("hello"))).toMatch(/class="dict-read"[^>]*><span>hello<\/span><\/div>/);
  });

  it("shows both rows of an answer, the unknown line included", () => {
    const s = dictionary.key(type("gkhello"), "lookup", env()).state;
    const out = draw(s);
    expect(out).toContain("<span>gkhello</span>");
    expect(out).toMatch(/<span>[^<]+<\/span><\/div>/);
    expect(s.answer).not.toBeNull();
    expect(out).toContain(`<span>${s.answer![1]}</span>`);
  });

  it("is not there while only holding, closed, off, or empty", () => {
    expect(draw(type("hello"), false)).not.toContain("dict-read");
    expect(draw(dictionary.init(env()))).not.toContain("dict-read");
    expect(draw(type(""))).not.toContain("dict-read");
  });
});
