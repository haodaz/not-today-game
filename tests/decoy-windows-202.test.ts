// #202 (author 2026-11-28: 「浏览器里奇怪的新闻，一些其他页面奇怪的效果，都记得做一下」): the calendar and
// settings windows say other things as the days go, and from day 10 a few letters of a line drift.
import { describe, expect, it } from "vitest";
import { dockFor } from "@world/desktop/dock";
import { aliveText } from "@world/desktop/shell";
import { filesAlive } from "@world/desktop/files/view";

const win = (day: number, id: string, lang: "zh" | "en" = "zh") => dockFor(day, lang).find((d) => d.id === id)!;

describe("the decoy windows change with the days", () => {
  it("days 1-6 are as they always were, and still", () => {
    expect(win(3, "calendar").window).toBe("今天没有日程。");
    expect(win(3, "settings").window).toBe("部分设置由你的组织管理。");
    expect(win(9, "settings").alive).toBe(0);
  });
  it("later the calendar runs out of pages and today does not end", () => {
    expect(win(12, "calendar").window).toContain("只剩下今天");
    expect(win(17, "calendar").window).toBe("今天没有日程。今天也不会结束。");
    expect(win(17, "calendar", "en").window).toBe("No events today. Today will not end, either.");
  });
  it("settings are managed for you, then nothing is left to set", () => {
    expect(win(14, "settings").window).toContain("包括你");
    expect(win(18, "settings", "en").window).toBe("There is nothing left to set.");
  });
  it("files and trash open the real file window, so the dock file gives them no day lines", () => {
    expect(win(13, "files").window).toBe("此位置没有文件。");
    expect(win(13, "trash").window).toBe("回收站是空的。");
  });
});

describe("letters that drift", () => {
  it("none before day 10; some from 10; more from 16", () => {
    expect(aliveText("今天没有日程。", 0)).toBe("今天没有日程。");
    const count = (h: string) => (h.match(/class="drift"/g) ?? []).length;
    const one = String((aliveText("今天没有日程。今天也不会结束。", 1) as { value: string }).value);
    const two = String((aliveText("今天没有日程。今天也不会结束。", 2) as { value: string }).value);
    expect(count(one)).toBeGreaterThan(0);
    expect(count(two)).toBeGreaterThan(count(one));
    expect(one.replace(/<[^>]+>/g, "")).toBe("今天没有日程。今天也不会结束。");
    expect([filesAlive(9), filesAlive(10), filesAlive(16)]).toEqual([0, 1, 2]);
  });
  it("rows of a list do not move in step", () => {
    const a = String((aliveText("未来智能BP_技术表达_v01.pptx", 2, 0) as { value: string }).value);
    const b = String((aliveText("未来智能BP_技术表达_v01.pptx", 2, 1) as { value: string }).value);
    expect(a).not.toBe(b);
  });
});
