// 2026-12-01: older chat days are labelled with the story's date, as a chat app does (no 「第 N 天」 in a chat;
// day 1 is 2028-10-16, as the newspaper footer and the work documents).
import { afterEach, describe, expect, it } from "vitest";
import { setLocale } from "@world/i18n";
import { storyDateLabel } from "@world/desktop/messages/view";

afterEach(() => setLocale("zh"));

describe("chat day labels older than yesterday", () => {
  it("zh: month and day", () => {
    setLocale("zh");
    expect(storyDateLabel(1)).toBe("10月16日");
    expect(storyDateLabel(16)).toBe("10月31日");
    expect(storyDateLabel(17)).toBe("11月1日");
  });
  it("en: short month and day", () => {
    setLocale("en");
    expect(storyDateLabel(1)).toBe("Oct 16");
    expect(storyDateLabel(18)).toBe("Nov 2");
  });
});
