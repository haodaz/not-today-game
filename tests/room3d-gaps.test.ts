// @vitest-environment happy-dom
// room-3d-gaps: the delivery at the door, the lock, today's meal, the chair, the lying ceiling, and the
// kept figures — the gaps the code-built room did not show on the days 10–17 frame views. Pure maps and
// posts where possible, with a markup check and a DOM pick-routing check.
import { describe, expect, it } from "vitest";
import { createStore, type Store } from "@state/store";
import type { BeatClock } from "@world/desktop/beat";
import type { ActionContext, ActionHandler } from "@world/desktop/controller";
import { initialSession, type Session } from "@world/desktop/model";
import { setLocale } from "@world/i18n";
import { EMPTY_DIALOGUE, push } from "@world/loop/dialogue";
import { doorFields, faceCommand, FACE_LOCATE_IDS, mealField, NOTHING_POSTED, room3dOn, roomPick, roomPosts, settleRoomFrame, type RoomWant } from "@world/room/desk3d";
import { faceRoomFields, renderRoom } from "@world/room/hud";
import { createRoom3dLayer } from "@world/room/outside";
import { onRoomMessage } from "@world/room/wake";
setLocale("zh");

const DAY_BEAT: BeatClock = { beat: "work", time: "14:00" };
function storeAt(day: number): Store {
  const store = createStore({ startDay: 1 });
  store.appendEvent({ kind: "names", names: { login: "林一", nick: "一一", calledBy: "老大", bossCalls: "小林", pronoun: "she", portrait: "p1" } });
  while (store.getState().day < day) store.appendEvent({ kind: "lieDown" });
  return store;
}
function rig(day: number, view: Session["view"] = "door", clock: BeatClock = DAY_BEAT) {
  const store = storeAt(day);
  let now = 1000;
  const timers: { at: number; fn: () => void }[] = [];
  const session = initialSession(clock, "left", view);
  const ctx: ActionContext = { store, session, rerender: () => {}, later: (ms, fn) => void timers.push({ at: now + ms, fn }), now: () => now };
  const room = () => {
    settleRoomFrame(session, store.getState().day);
    return renderRoom({ state: store.getState(), events: store.getEvents(), session, nowMs: now }).value;
  };
  return { store, session, ctx, room };
}

describe("R1 · the delivery at the door (doorFields)", () => {
  it("a shut / delivered door: nothing; chainOpen: ajar, no hand; holding: the hand with the bag; bleeding: the hand bleeds; onDesk: the bag", () => {
    expect(doorFields(null)).toEqual({ doorChain: false, doorHand: "none", doorBag: false });
    expect(doorFields({ at: "delivered", bleeding: false })).toEqual({ doorChain: false, doorHand: "none", doorBag: false });
    expect(doorFields({ at: "chainOpen", bleeding: false })).toEqual({ doorChain: true, doorHand: "none", doorBag: false });
    expect(doorFields({ at: "holding", bleeding: false })).toEqual({ doorChain: true, doorHand: "bag", doorBag: false });
    expect(doorFields({ at: "holding", bleeding: true })).toEqual({ doorChain: true, doorHand: "blood", doorBag: false });
    expect(doorFields({ at: "onDesk", bleeding: false })).toEqual({ doorChain: false, doorHand: "none", doorBag: true });
  });
});

describe("R2 / R4 / R6 · roomPick", () => {
  const c = (view: string) => ({ view, day: 12, found: ["chick"], doorStep: null });
  it("the lock runs room-look lock; the chair goes to 桌子; a figurine opens its ending; an unknown figure is nothing", () => {
    expect(roomPick("lock", c("door"))).toEqual({ action: "room-look", data: { look: "lock" } });
    expect(roomPick("chair", c("room"))).toEqual({ action: "view", data: { view: "desk" } });
    expect(roomPick("figure-good", c("bed"))).toEqual({ action: "figure-open", data: { ending: "good" } });
    expect(roomPick("figure-collapse", c("room"))).toEqual({ action: "figure-open", data: { ending: "collapse" } });
    expect(roomPick("figure-nope", c("bed"))).toBeNull();
    expect(roomPick("figure-", c("bed"))).toBeNull();
  });
});

describe("R3 · mealField", () => {
  it("none when nothing is taken in; there when delivered and uneaten; eaten after", () => {
    expect(mealField(null)).toBe("none");
    expect(mealField({ eaten: false })).toBe("there");
    expect(mealField({ eaten: true })).toBe("eaten");
  });
});

describe("R5 · lying is a frame view on days 10–17, face up", () => {
  const on = (day: number, view: Session["view"], beat: BeatClock["beat"] = "work") =>
    room3dOn(day, Object.assign(initialSession({ beat, time: "14:00" }, "left", view), { roomFrame: { day } }));
  it("true for lying on days 10–17 in the day beats; false at night, on day 9 and day 18", () => {
    for (let day = 10; day <= 17; day++) expect(on(day, "lying"), `day ${day}`).toBe(true);
    expect(on(12, "lying", "night")).toBe(false);
    expect(on(9, "lying")).toBe(false);
    expect(on(18, "lying")).toBe(false);
  });
  it("the lying command faces up", () => {
    const s = Object.assign(initialSession(DAY_BEAT, "left", "lying"), { roomFrame: { day: 12 } });
    expect(faceCommand(storeAt(12).getState(), s)).toMatchObject({ face: "up", spot: null });
  });
  it("a frame lying view: the room host, frame-on, no photo ceiling, and the rise pill kept", () => {
    const out = rig(12, "lying").room();
    expect(out).toContain('class="outside-host room face" data-host="face"');
    expect(out).toMatch(/class="stage room lying-view[^"]* frame-on/);
    expect(out).not.toContain('class="fx"');
    expect(out).toContain("rise-spot");
  });
});

describe("the posts (roomPosts) carry the new fields in face mode, not in desk mode", () => {
  const faceWant = (over: Partial<RoomWant> = {}): RoomWant => ({ mode: "face", main: faceCommand(storeAt(12).getState(), Object.assign(initialSession(DAY_BEAT, "left", "door"), { roomFrame: { day: 12 } })), objects: [], prints: false, chick: "idle-1", mealState: "there", figures: ["figure-good"], doorChain: true, doorHand: "bag", doorBag: false, ...over });
  it("face mode posts mealState, figures and the door fields", () => {
    const { posts } = roomPosts(NOTHING_POSTED, faceWant());
    expect(posts).toContainEqual({ target: "nt-room", mealState: "there" });
    expect(posts).toContainEqual({ target: "nt-room", figures: ["figure-good"] });
    expect(posts).toContainEqual({ target: "nt-room", doorChain: true });
    expect(posts).toContainEqual({ target: "nt-room", doorHand: "bag" });
  });
  it("desk mode (no gap fields set) posts none of them", () => {
    const deskWant: RoomWant = { mode: "desk", main: faceWant().main, objects: [], prints: false, chick: "idle-1" };
    const { posts } = roomPosts(NOTHING_POSTED, deskWant);
    for (const k of ["mealState", "figures", "doorChain", "doorHand", "doorBag"]) expect(posts.some((p) => k in (p as object)), k).toBe(false);
  });
});

describe("faceRoomFields reads the same state the photo reads", () => {
  it("the figures come from the collection; a holding door gives the hand with the bag", () => {
    const r = rig(12, "door");
    r.session.collection = { ...r.session.collection, endings: { ...r.session.collection.endings, good: 1 } };
    const f = faceRoomFields(r.store.getState(), r.store.getEvents(), r.session);
    expect(f.figures).toContain("figure-good");
    // force the door beat to holding (as the dev ?door= param does); the hand shows with the bag
    const day = r.store.getState().day;
    r.session.door = { day, meal: "lunch", state: "holding" };
    const held = faceRoomFields(r.store.getState(), r.store.getEvents(), r.session);
    expect(held.doorHand === "bag" || held.doorHand === "blood").toBe(true);
    expect(held.doorChain).toBe(true);
  });
});

describe("DOM · a pick on a facing routes to the photo's action", () => {
  const setup = (view: Session["view"]) => {
    const r = rig(12, view);
    const root = document.createElement("div");
    document.body.appendChild(root);
    const win = { postMessage: () => {} } as unknown as Window;
    const paint = () => {
      root.innerHTML = r.room().replace(/ src="[^"]*"/g, "");
      const f = root.querySelector<HTMLIFrameElement>('iframe[data-keep="room3d:room"]');
      if (f) Object.defineProperty(f, "contentWindow", { get: () => win, configurable: true });
    };
    const calls: [string, Record<string, string | undefined>][] = [];
    const spy = (name: string): ActionHandler => (_c, data) => void calls.push([name, { ...data }]);
    const names = ["view", "room-look", "loop-door", "figure-open"];
    const actions: Record<string, ActionHandler> = Object.fromEntries(names.map((n) => [n, spy(n)]));
    const layer = createRoom3dLayer(onRoomMessage)(root, r.ctx, actions);
    const from = (data: object) => window.dispatchEvent(new MessageEvent("message", { data: { source: "nt-room", ...data }, source: win as unknown as MessageEventSource }));
    paint();
    layer.after();
    from({ type: "ready" });
    return { ...r, calls, from, done: () => { layer.destroy(); root.remove(); } };
  };
  it("lock → room-look lock; chair → view desk; a figurine → figure-open; door delivery step → loop-door", () => {
    const r = setup("door");
    r.session.door = { day: r.store.getState().day, meal: "lunch", state: "chainOpen" };
    r.from({ type: "pick", id: "lock" });
    r.from({ type: "pick", id: "chair" });
    r.from({ type: "pick", id: "figure-good" });
    r.from({ type: "pick", id: "door" });
    expect(r.calls).toContainEqual(["room-look", { look: "lock" }]);
    expect(r.calls).toContainEqual(["view", { view: "desk" }]);
    expect(r.calls).toContainEqual(["figure-open", { ending: "good" }]);
    expect(r.calls.some(([n]) => n === "loop-door")).toBe(true);
    r.done();
  });
});
