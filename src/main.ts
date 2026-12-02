// NOT TODAY — entry point. The title page first (title-page spec): with a save, 继续 · 第 N 天
// mounts the game on it; without one, 新游戏 asks the questions and 开始 starts a new run whose
// first event is the names. The run save is cleared by the endings, and (playtest-1105 R8) by
// 设置 → 重新开始这一局 / 清除全部记录 after their question.
// Debug: `?day=N` skips the title and builds day N from an empty log (never touches the saves);
// `?beat=night&t=23:41` sets the stand-in clock; `?view=desk|desktop|door`, `?focus=right`;
// `&night=1` / `&shutdown=1` preview that day's night or shutdown beat (world/loop/preview.ts).
// The game opens in English (README); `?lang=zh` opens in Chinese.
// desktop-shell R2: seed the disk save into localStorage before anything reads it (no-op on the web).
import "./desktop/boot-save";
import "./world/desktop/desktop.css";
import { watchIdleLoops } from "@world/dialogue/idle";
import { watchKuroDrag } from "@world/desktop/kuro/drag";
import "./world/room/room.css";
import { cutsSupported } from "./world/cut/layer";
import "./world/room/devices.css";
import "./world/room/fx.css";
import "./world/room/cursors.css";
import "./world/motion/motion.css";
import "./ui/fonts.css";
import "./ui/title/title.css";
import { taskForId } from "@state/days/board";
import { PORTRAITS, type Portrait } from "@state/events";
import { queueLaunchIntro } from "@world/desktop/workbench/actions";
import { debugStartDay } from "@state/clock";
import { syncProfile, withCloud } from "./ui/profile-sync";
import type { State } from "@state/types.gen";
import { deliveryUnitMs } from "@world/loop/waiting";
import { previewParam, startPreview } from "@world/loop/preview";
import { splatForGame } from "@world/room/splat";
import { doorMeal } from "@world/room/hud";
import { DOOR_STATES, type DoorState } from "@world/delivery/door";
import { ENDING_KINDS, type EndingKind } from "./ui/title/table";
import { fxForGame } from "@world/room/fx/layer";
import { createHandLayer } from "@world/objects/layer";
import { createRoom3dLayer } from "@world/room/outside";
import { onRoomMessage } from "@world/room/wake";
import { settleRoomFrame } from "@world/room/desk3d";
import { createNav } from "@world/room/nav";
import { settleSession } from "@world/dialogue/place";
import { stareTick } from "@world/room/stare";
import { createPullDriver } from "@world/endings/pullout-dom";
import { bossStart } from "@world/endings/boss";
import { createBossFx } from "@world/endings/boss-fx";
import { createParty3d } from "@world/endings/party3d";
import { clearAll, createProfileWriter, createRunSlot, restartRun } from "@state/saves";
import { createStore, type Store } from "@state/store";
import { parseBeatParams } from "@world/desktop/beat";
import { mountDesktop } from "@world/desktop/controller";
import { desktopActions } from "@world/desktop/actions";
import { hasWebGL } from "@world/room/splat/gate";
import { endingHost, onBossRoom } from "@world/endings/flow";
import { watchEndings, watchObjects } from "@world/endings/record";
import { getLocale, initialLocale, setLocale } from "@world/i18n";
import { syncLoop } from "@world/loop/runtime";
import { createMotion } from "@world/motion/dom";
import { loopActions, loopKeys, renderGame } from "@world/room/game";
import { startPrologue } from "@world/opening";
import { createSoundPlayer } from "@world/sound/player";
import { readCollection, readKurogotchi, readLook } from "./ui/collection";
import { readHintsOn, readHintsSeen, writeHintsOn } from "./ui/hints";
import { mountTitle } from "./ui/title/mount";
import { asMemory, type KuroMemory } from "@world/objects/kurogotchi";
import type { Json } from "@state/variables";
import { net, type RunSnapshot } from "@net/supabase";
import { pushDue } from "@net/sync";
import { RUN_VERSION as RUN_FORMAT_VERSION } from "@state/saves";
import { readCoat } from "@world/room/coat";
import { textLifeForGame } from "@world/desktop/textlife/layer";

const search = window.location.search;
const params = new URLSearchParams(search);
// The language is remembered across runs (title-page FR6): `?lang=` first, then the stored
// `nt_lang`, then English.
setLocale(initialLocale(search, window.localStorage));
document.documentElement.lang = getLocale();

const root = document.getElementById("app")!;
const run = createRunSlot(window.localStorage);
// profile sync (2026-11-09): every change to the cross-run profile is pushed to the account's cloud copy.
const profile = withCloud(createProfileWriter(window.localStorage), window.localStorage, net);
const collection = readCollection(window.localStorage);
// One sound player for the title page and the game: the context wakes on the first click or key.
const sound = createSoundPlayer();
sound.armGestures(window);
const home = () => window.location.assign(window.location.pathname);

// After the endings (san-and-endings FR2): the run save goes, the profile stays; back to the title.
endingHost.afterBad = () => {
  run.clear();
  profile.increment("runs");
  home();
};
endingHost.newRun = () => {
  run.clear();
  home();
};

/** Mount the game on `store`; `saved` stores keep themselves in the run save. */
/** The run as the cloud mirror keeps it (backend FR2/FR4). */
function snapshot(store: Store): RunSnapshot {
  const state = store.getState();
  return { runId: store.getRunId(), version: RUN_FORMAT_VERSION, events: store.getEvents(), day: state.day, san: state.san, ended: state.ending === "none" ? null : state.ending, updatedAt: Date.now() };
}

function startGame(store: Store, saved: boolean, prologue = false): void {
  root.innerHTML = "";
  if (saved) store.subscribe(() => run.save(store));
  // The cloud mirror (backend FR4): push on lie-down and every 20 events; a no-op offline.
  if (saved) {
    let pushed = store.getEvents().length;
    store.subscribe(() => {
      const events = store.getEvents();
      const kinds = events.slice(pushed).map((e) => e.kind);
      if (pushDue(pushed, events.length, kinds)) {
        pushed = events.length;
        void net.pushRun(snapshot(store));
      }
    });
  }
  // Every ending reached goes into the profile once, when it happens (title-page T8): endings
  // appended after this point only, and never for a debug run (`saved` is false for ?day=N).
  watchEndings(store, (kind) => profile.recordEnding(kind), saved);
  // Every object found (its box layer opened) goes into the profile once (object-drawer 1): a
  // saved run only, never a debug run; `?found=` grants are debug runs, so they never record.
  watchObjects(store, (id) => profile.recordObject(id), saved);
  const focus = params.get("focus");
  const view = params.get("view");
  watchIdleLoops(document);
  const game = mountDesktop(root, {
    store,
    clock: parseBeatParams(search),
    focus: focus === "right" ? "right" : "left",
    // lying-view R3: the day starts lying in bed; the title's new run lands there too (after the dream).
    view: view === "desktop" || view === "door" || view === "desk" || view === "bed" || view === "window" || view === "room" || view === "lying" ? view : "lying",
    render: renderGame,
    actions: {
      ...desktopActions,
      ...loopActions,
      // 返回首页: back to the title page. It keeps the run (no restart anywhere).
      "settings-home"() {
        home();
      },
      // playtest-1105 R8: 重新开始这一局, confirmed: the run save goes (the profile, language, mute
      // and the cloud copy stay); back to the title. Only from the question, only for a saved run.
      "settings-confirm"(ctx, data) {
        if (ctx.session.settingsConfirm !== "restart" || data.what !== "restart") return;
        if (saved) restartRun(run);
        home();
      },
    },
    onChange: (ctx) => syncLoop(ctx),
    onKey: loopKeys,
    // meters-v2 §2: before every render the stare countdown starts, keeps, resets or fires
    settle: (ctx) => {
      settleSession(ctx.session);
      // room-3d-window: the look-out belongs to 窗; any other view (a story moving the player) ends it
      if (ctx.session.outside !== null && ctx.session.view !== "window") ctx.session.outside = null;
      // room-3d-desk R1: the shared room frame is made on the first lying render (or 桌子 / the look-out)
      settleRoomFrame(ctx.session, ctx.store.getState().day);
      stareTick(ctx);
    },
    // tingtalk R1b: the windows' placement is remembered for this run (a fresh run starts default).
    placement: { storage: saved ? window.localStorage : null, runId: store.getRunId() },
    // photo-album R1: a room photo seen developed goes into the profile's 影集 (saved runs only).
    onPhotoDeveloped: saved ? (key) => profile.recordPhoto(key) : undefined,
    // bedside-book: the book's first opening is remembered in the profile (a debug run: this page only).
    onBookRead: saved ? () => profile.recordBookRead() : undefined,
    // first-use-hints R2: the switch (`nt_hints`, default on) and the hints earlier runs were shown;
    // a hint seen goes into the profile (a debug run only remembers it for the page).
    hints: {
      on: readHintsOn(window.localStorage),
      seen: readHintsSeen(window.localStorage),
      seenNow: (id) => {
        if (saved) profile.recordHint(id);
      },
      setOn: (on) => writeHintsOn(window.localStorage, on),
    },
    sound,
    motion: createMotion,
    // The room splat for 房间 ↔ 桌子 moves (room-scene): the game only, never the title page.
    splat: splatForGame(window),
    // The breathing collapse on the stills: a WebGL2 shader over the photo stack (the stack is its fallback).
    fx: fxForGame(window),
    textLife: textLifeForGame(),
    // Moving is pointing: hover, picking, back gestures, the head turn.
    nav: createNav(),
    // The day-18 pull-out's frames (splat or photo fallback).
    pull: createPullDriver(),
    // The boss fight's hits, slashes, sparks and jolts: one Pixi canvas over the page, loaded on demand.
    bossFx: createBossFx(),
    // the fight as a small 3D stage (2026-11-28, an experiment the author is looking at): only with ?party=3d
    ...(new URLSearchParams(search).get("party") === "3d" ? { party3d: createParty3d() } : {}),
    hand: createHandLayer(),
    // room-3d-wake: the code-built room's messages (day 4's wake flash).
    room3d: createRoom3dLayer(onRoomMessage, { boss: onBossRoom }),
  });
  // #133: Kuro can be carried to another place on the screen; where it is set down is kept in this browser
  watchKuroDrag(document, () => game, window.localStorage);
  // What finished runs left on the desk (presentation only; the story never reads it).
  game.session.collection = collection;
  // opening R2: a new run starts with the dream before day 1 (the box over the dream backdrops).
  if (prologue) {
    startPrologue(game.session);
    game.rerender();
  }
  // Debug speed, dev builds only (like ?day=): `?fast=1` counts delivery minutes as seconds.
  game.session.deliveryUnitMs = deliveryUnitMs(search, import.meta.env.DEV);
  // texture-pass R1: cutscenes play in a real browser, never in the fast replay or with reduced motion.
  game.session.cutsOn = cutsSupported() && new URLSearchParams(search).get("fast") !== "1";
  // Dev only: the running game at hand in the console (`__nt.session`, `__nt.store`), for looking, never for the story.
  if (import.meta.env.DEV) (window as unknown as { __nt: unknown }).__nt = { ...game, store };
  // room-3d-desk R6: `?desk=photo` keeps the photo 桌子 (the author's comparison; the replay driver passes it).
  game.session.deskPhoto = new URLSearchParams(search).get("desk") === "photo";
  // room-3d-room R6: no WebGL, no room frame on 房间 / 窗 / 门 / 床 (photographs)
  game.session.noWebGL = !hasWebGL(document);
  // 换一件: the garment left on the hook by the door is the browser's to remember
  game.session.coat = readCoat(window.localStorage);
  // Dev only, beside ?day=N (2026-11-12): `&launch=task3` stands at the desktop with 工作台 on that
  // task's page, so its launch page (and the work behind it) can be looked at without the morning.
  const launch = import.meta.env.DEV ? params.get("launch") : null;
  if (launch) {
    const s = game.session;
    // the tower is on (its boot step), so the screen shows the workbench
    if (!store.getEvents().some((e) => e.kind === "step" && e.name === "boot" && e.day === store.getState().day)) store.appendEvent({ kind: "step", name: "boot", t: s.clock.time });
    // the morning's messages read (day items chain boot → msgs → the tasks; the rest comes from `seed=flags:`)
    if (!store.getEvents().some((e) => e.kind === "step" && e.name === "openApp:msgs" && e.day === store.getState().day)) store.appendEvent({ kind: "step", name: "openApp:msgs", t: s.clock.time });
    // the task's page opened (as 工作台's row does), so the work layer has its task
    if (!store.getEvents().some((e) => e.kind === "open" && e.target === `task:${launch}` && e.day === store.getState().day)) store.appendEvent({ kind: "open", target: `task:${launch}`, t: s.clock.time });
    // `&filled=1` (dev, 2026-11-12): the task's board unlocked and every slot holding its answer, to look at what comes after the form (the chain, the settlement)
    if (params.get("filled") === "1") {
      const board = taskForId(store.getState().day, launch)?.board;
      if (board) {
        if (board.given.lock?.answer) store.appendEvent({ kind: "boardStep", taskId: launch, op: { t: "unlock", code: board.given.lock.answer } });
        for (const slot of board.slots) store.appendEvent({ kind: "boardStep", taskId: launch, op: { t: "fill", slot: slot.id, card: slot.answer } });
        // a tune board: the budget spent on the first open path of each module, so the settlement is up
        if (board.tune) for (const m of board.tune.mods.filter((x) => !x.from && x.paths.some((p) => !p.after && !p.from)).slice(0, board.tune.steps)) store.appendEvent({ kind: "boardStep", taskId: launch, op: { t: "mod", id: m.id, path: m.paths.find((p) => !p.after && !p.from)!.id } });
      }
    }
    s.view = "desktop";
    s.leftApp = "workbench";
    s.workbenchPage = `task:${launch}`;
    s.launchShow = `${store.getState().day}:${launch}`;
    const lt = taskForId(store.getState().day, launch);
    if (lt) queueLaunchIntro(s, lt, s.launchShow);
    game.rerender();
  }
  // Dev (2026-12-01): `&at=23:00` moves the clock on after everything above (booting resets it to the morning),
  // to look at what has come in by then (an evening message, Dad's chat) without playing the day.
  const atParam = import.meta.env.DEV ? params.get("at") : null;
  if (atParam && /^\d{2}:\d{2}$/.test(atParam)) { game.session.clock = { ...game.session.clock, time: atParam > game.session.clock.time ? atParam : game.session.clock.time }; game.rerender(); }
  // Debug, beside ?day=N (a debug run is never saved): `&night=1` / `&shutdown=1` put that day's
  // night or shutdown beat in the box at once, staged as at bedtime; nothing is logged.
  if (!saved) {
    const which = previewParam(search);
    if (which && startPreview(game.session, store.getState().day, which)) game.rerender();
  }
  // `&boss=bad|survive|good` (dev, 2026-11-13): the day-18 fight on its own — party from `found=` / `seed=`, no ending logged.
  const boss = params.get("boss");
  if (import.meta.env.DEV && (boss === "bad" || boss === "survive" || boss === "good")) {
    game.session.view = "desk";
    game.session.dialogue = { queue: [], line: 0 };
    // `&mercy=1`: the 对不起 run (the corridor cleared with no colleague swallowed) without the day's log;
    // `&bosshp=0.02` below leaves the first bar a hit from empty (the burst comes after it)
    game.session.boss = bossStart(store.getState(), boss, Date.now(), undefined, { mercy: params.get("mercy") === "1" });
    // the pages after the fight read the ending being looked at (no ending is logged in a debug run)
    game.session.endingPreview = boss;
    // `&bosshp=0.55`: the first bar already worn down, to look at Q-Kuro's entrance; `&bosshp=0.02` for the burst
    const frac = Number(params.get("bosshp"));
    if (frac > 0 && frac < 1) game.session.boss = { ...game.session.boss, boss: { ...game.session.boss.boss, hp: Math.round(game.session.boss.boss.max * frac) } };
    game.rerender();
  }
  // `&endpage=tender|wake|lines` (dev, endings-matrix): straight to that page of the ending `boss=` names
  // (tender is collapse's, wake is bad's), with no fight and no ending logged; its last click stays.
  const endpage = params.get("endpage");
  if (import.meta.env.DEV && (endpage === "tender" || endpage === "wake" || endpage === "lines")) {
    const ending = endpage === "tender" ? "collapse" : endpage === "wake" ? "bad" : boss === "bad" || boss === "survive" || boss === "good" ? boss : null;
    if (ending) {
      game.session.boss = null;
      game.session.view = "desk";
      game.session.dialogue = { queue: [], line: 0 };
      game.session.endingPreview = ending;
      game.session.endingPage = { phase: endpage, startMs: Date.now(), skipped: false, step: 1 };
      game.rerender();
    }
  }
  // room-3d-gaps R1 (dev): `&door=chainOpen|holding|onDesk|...` forces the day's door beat so the
  // delivery (the chain, the hand, the bag) is on the frame door view without playing it.
  const doorAt = params.get("door");
  if (import.meta.env.DEV && doorAt && (DOOR_STATES as readonly string[]).includes(doorAt)) {
    const st = game.session;
    // the door shows a delivery only when a meal has arrived (doorMeal, the photo's rule too): order one and let it arrive
    if (!doorMeal(store.getState(), store.getEvents(), st)) {
      store.appendEvent({ kind: "order", meal: "lunch", shopId: "huangmenji", itemId: "hmj", t: "11:30" } as never);
      store.appendEvent({ kind: "step", name: "delivery:arrives:lunch", t: "12:04" } as never);
      // 已送达 is read off the clock (mealView: now >= the arrival), so the jump stands after it
      if (st.clock.time < "12:30") st.clock = { ...st.clock, time: "12:30" };
    }
    const state = store.getState();
    const meal = doorMeal(state, store.getEvents(), st) ?? (st.clock.time < "17:00" ? "lunch" : "dinner");
    st.door = { day: state.day, meal, state: doorAt as DoorState };
    game.rerender();
  }
  // room-3d-gaps R6 (dev): `&figures=good+bad` puts those endings' figurines on the bed (the profile is empty on a jump).
  const figuresParam = params.get("figures");
  if (import.meta.env.DEV && figuresParam) {
    const kinds = figuresParam.split(/[+ ]/).filter((k) => (ENDING_KINDS as readonly string[]).includes(k)) as EndingKind[];
    const endings = { ...game.session.collection.endings };
    for (const k of kinds) endings[k] = Math.max(1, endings[k]);
    game.session.collection = { ...game.session.collection, endings };
    game.rerender();
  }
}

/** Dev only: the `&seed=` patch (see createStore's `patch`). Unknown keys are ignored; nothing is validated beyond numbers. */
function debugSeed(raw: string | null): Partial<State> | undefined {
  if (!raw) return undefined;
  const out: Record<string, unknown> = {};
  for (const pair of raw.split(",")) {
    const [k, v] = pair.split(":");
    if (!k || v === undefined) continue;
    if (k === "san" || k === "affinity" || k === "assimilation" || k === "fullness") out[k] = Number(v); // fullness (2026-11-27): a jump start that has eaten, so 开始工作 is not held
    else if (k === "flags") out.flags = v.split(/[+ ]/).filter(Boolean); // a "+" in a query string reads as a space: both split
    else if (k === "shook" && v === "1") out.flags = [...((out.flags as string[]) ?? []), "shook_hand"];
    else if (k === "recognised") out.recognised = v === "all" ? ["chick", "camera", "pager", "iccard", "tape", "dictionary", "calculator", "phone"] : v.split("+").filter(Boolean);
    else if (k === "found") out.found = v === "all" ? ["chick", "camera", "pager", "iccard", "tape", "dictionary", "calculator", "phone"] : v.split("+").filter(Boolean);
  }
  return out as Partial<State>;
}

const jump = debugStartDay(search);
if (jump !== null) {
  // Dev only, beside ?day=N (2026-11-09): `&seed=san:80,affinity:70,assimilation:10,shook:1,recognised:all,flags:a+b`
  // lays meters, flags and recognised objects over the fresh state (to stand on day 17/18 and see the ending).
  const store = createStore({ startDay: jump, ...(import.meta.env.DEV ? { patch: debugSeed(params.get("seed")) } : {}) });
  // Dev only, beside ?day=N (2026-11-27, for recording takes): `&names=login|nick|calledBy|bossCalls|she|p1` gives the jump run
  // the names a real run gets from the title, so no line falls back to a default name.
  const namesParam = import.meta.env.DEV ? params.get("names") : null;
  if (namesParam) {
    const [login = "", nick = "", calledBy = "", bossCalls = "", pronoun = "", portrait = "p1"] = namesParam.split("|");
    store.appendEvent({ kind: "names", names: { login, nick, calledBy, bossCalls, pronoun: pronoun === "she" || pronoun === "he" ? pronoun : null, portrait: (PORTRAITS as readonly string[]).includes(portrait) ? (portrait as Portrait) : "p1" } });
  }
  // Dev only, beside ?day=N: `&found=chick,pager` takes those out of the box first (to try them in hand).
  if (import.meta.env.DEV) for (const id of (params.get("found") ?? "").split(",").filter(Boolean)) store.appendEvent({ kind: "openLayer", objectId: id });
  // Dev only, after ?found=: `&upgraded=chick,pager` upgrades those today (to look at the upgraded screens).
  if (import.meta.env.DEV) for (const id of (params.get("upgraded") ?? "").split(",").filter(Boolean)) {
    try {
      store.appendEvent({ kind: "upgrade", object: id });
    } catch (e) {
      console.warn(`?upgraded: ${id} skipped (${(e as Error).message})`); // not offered yet on this day
    }
  }
  // room-3d-gaps R3 (dev): `&meal=there` takes today's meal in (a pickup), so the window table shows it.
  if (import.meta.env.DEV && params.get("meal") === "there") store.appendEvent({ kind: "pickup", meal: (params.get("t") ?? "09:00") < "17:00" ? "lunch" : "dinner" } as never);
  // room-3d-gaps R1 (dev): `&bleed=1` marks today bleeding, so `&door=holding` shows the bleeding hand.
  if (import.meta.env.DEV && params.get("bleed") === "1") store.appendEvent({ kind: "chat", q: 1, taboo: "blood" } as never);
  // Dev only (2026-11-18): `&prologue=1` plays the opening dream first, to look at its scenes.
  startGame(store, false, import.meta.env.DEV && params.get("prologue") === "1");
  // Dev only (2026-11-09): a debug run signs in too, so Kuro answers online (kuroOnline needs a
  // session); its run id is fresh each load and nothing of it is pushed or saved.
  if (import.meta.env.DEV) void net.signIn();
} else {
  const saved = run.load();
  // The Kurogotchi's memory (object-drawer 3): read from and written to the profile (src/ui is the
  // only profile reader). The drawer reads on open and writes after every change.
  const kuroMemory = {
    read: () => asMemory(readKurogotchi(window.localStorage)),
    write: (m: KuroMemory) => profile.writeKurogotchi(m as unknown as Json),
  };
  const title = mountTitle(root, {
    save: saved ? { day: saved.day } : null,
    collection,
    // login-first (author 2026-11-09): register / log in, or 游客, before anything starts.
    account: { storage: window.localStorage, origin: window.location.origin },
    sound,
    kuroMemory,
    // title-badge §3: the profile's look, worn on the menu's badge and the default for a new run.
    look: { read: () => readLook(window.localStorage), write: (p) => profile.writeLook(p) },
    // first-use-hints R2: the same switch as in the game.
    hints: { on: readHintsOn(window.localStorage), setOn: (on) => writeHintsOn(window.localStorage, on) },
    // playtest-1105 R8: from the title's settings, each after its question; the page reloads on the title.
    onRestart() {
      restartRun(run);
      home();
    },
    onClearAll() {
      // login-first: a blank slate also means no session and no guest choice (author 2026-11-09).
      window.localStorage.removeItem("nt_guest");
      void net.logout();
      clearAll(run, profile);
      home();
    },
    // The theme's voice follows the pronoun a saved run was started with; m when there is none.
    voice: saved?.events.some((e) => e.kind === "names" && e.names.pronoun === "she") ? "f" : "m",
    async onContinue() {
      if (!saved) return;
      title.destroy();
      // Boot (backend FR4): the cloud copy is used only if it is ahead of this one; on a conflict
      // local wins and the cloud copy is kept. Offline (or no env) this is instant and does nothing.
      let events = saved.events;
      if (await net.signIn()) {
        void syncProfile(window.localStorage, profile, net);
        const local = { runId: saved.runId, events: saved.events, updatedAt: 0 };
        const { decision, cloud } = await net.decide(local);
        if (decision === "pull" && cloud) events = cloud.events as typeof saved.events;
        const store = createStore({ runId: saved.runId, startDay: saved.startDay, events });
        if (decision === "push") void net.pushRun(snapshot(store));
        if (decision === "conflict") void net.pushRun(snapshot(store), cloud);
        startGame(store, true);
        return;
      }
      startGame(createStore({ runId: saved.runId, startDay: saved.startDay, events }), true);
    },
    onStart(names) {
      title.destroy();
      // A new run: a fresh id (it only seeds per-run orders), the names as its first event.
      const store = createStore({ runId: crypto.randomUUID() });
      store.appendEvent({ kind: "names", names });
      run.save(store);
      startGame(store, true, true);
      // Anonymous sign-in on the first 开始 (backend FR1); the mirror starts with this run.
      void net.signIn(names).then((ok) => {
        if (ok) {
          void net.pushRun(snapshot(store));
          void syncProfile(window.localStorage, profile, net);
        }
      });
    },
  });
}
