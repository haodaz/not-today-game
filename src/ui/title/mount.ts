// The title page's DOM side (title-page FR1–FR3, FR7): clicks, typing, keys, the idle events,
// the rain, and the camera push to the desk where the question card opens (correction
// 2026-11-01). The view is pure (view.ts); this file owns timers and sound only.
import type { Portrait } from "@state/events";
import { type EndingKind } from "./table";
import { getLocale, persistLocale, setLocale, type Locale } from "@world/i18n";
import { applyFit, BACKDROPS } from "@world/fit";
import { onEmailChange, sendEmailLink, setEmailDraft } from "@net/email";
import { looksLikeEmail } from "@net/email";
import { net } from "@net/supabase";
import type { State } from "@state/types.gen";
import type { Collection } from "@world/room/collection";
import { titlePlan } from "@world/sound/plan";
import type { SoundPlayer } from "@world/sound/player";
import { arrived, canStart, diceOptions, gateFor, initialTitle, needsGate, pastGate, QUESTIONS, rowsShown, toMenu, toNames, toQuestions, turnPortrait, withAnswer, withPortrait, withPronoun, type Account, type TextQuestion, type TitleModel } from "./model";
import { titleTable, type IdleEvent } from "./table";
import { renderTitle } from "./view";
import { morph } from "../dom/morph";
import { createDrawerObject, createKurogotchiDrawer, drawerIds, GAME_IDS, KURO_ID, type DrawerObject, type KuroDrawerObject, type KuroMemoryStore } from "./drawer";
import { albumRing, albumStep, hasAlbum } from "./album";
import type { OpeningPhase } from "./model";
import { playSfx } from "@world/loop/sfx";

export interface TitleDeps {
  readonly save: { readonly day: number } | null;
  readonly collection: Collection;
  /** 继续: mount the game on the saved run. */
  readonly onContinue: () => void;
  /** 开始 (after the push): a new run with these names as its first event. */
  readonly onStart: (names: State["names"]) => void;
  /** Cosmetic randomness (idle timing, the dice); injectable for tests. */
  readonly random?: () => number;
  /** The sound layer: the rain bed and the title music play through it (sound spec FR2). */
  readonly sound?: SoundPlayer;
  /** Which theme is sung: from a saved run's pronoun; m when there is none yet. */
  readonly voice?: "m" | "f";
  /** The Kurogotchi's cross-run memory (object-drawer 3): read on open, written after every change. */
  readonly kuroMemory?: KuroMemoryStore;
  /** title-badge: the profile's look, read on mount and written on every turn of the badge's ‹ ›. */
  readonly look?: { readonly read: () => Portrait | null; readonly write: (p: Portrait) => void };
  /** first-use-hints R2: the hints' switch (`nt_hints`): read on open, written on change. Absent = no row. */
  readonly hints?: { readonly on: boolean; readonly setOn: (on: boolean) => void };
  /** playtest-1105 R8: 重新开始这一局, confirmed: clear the run save and show the title again. */
  readonly onRestart?: () => void;
  /** playtest-1105 R8: 清除全部记录, confirmed: clear the run and the profile and show the title again. */
  readonly onClearAll?: () => void;
  /**
   * login-first (author 2026-11-09): the account gate. Absent = no gate (tests, pure renders).
   * `storage` remembers a guest's choice (`nt_guest`) so a returning guest is not asked again.
   */
  readonly account?: { readonly storage: Pick<Storage, "getItem" | "setItem" | "removeItem">; readonly origin: string };
}

/** The guest choice is kept here (login-first); logging in clears it. */
export const GUEST_KEY = "nt_guest";

const STAGE = { w: 1600, h: 900 };
/** Rain volume: settled, and louder once the computer turns on (FR7). */
const RAIN = { low: 0.12, high: 0.3 };
/** 开始: the lamp's fade (title.css `.idle.lamp.off`) before the label (opening R1) starts. */
const LAMP_MS = 400;
/** opening R1's timing (ms): the column's fade, each printed character, the stick, the hold, the fade. */
export const OPENING = { columnMs: 300, charMs: 90, stickMs: 400, holdMs: 1200, fadeMs: 1200 } as const;

/** The wait before the next idle event: never in the first quiet stretch, then 20–40 s. */
export function idleDelay(random: () => number, first: boolean): number {
  const { firstQuietMs, everyMs } = titleTable.idle;
  const [lo, hi] = everyMs;
  return (first ? firstQuietMs : 0) + lo + Math.floor(random() * (hi - lo + 1));
}

/** One event from the fixed list (content/title.json). */
export function pickIdle(random: () => number): IdleEvent {
  const list = titleTable.idle.events;
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))]!;
}

export function mountTitle(root: HTMLElement, deps: TitleDeps): { destroy: () => void; model: () => TitleModel } {
  const random = deps.random ?? Math.random;
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  let model: TitleModel = { ...initialTitle(deps.save, deps.collection), muted: deps.sound?.muted ?? false, ...(deps.hints ? { hintsOn: deps.hints.on } : {}), ...(deps.account ? { account: { kind: "checking" } as Account } : {}), look: deps.look?.read() ?? "p1" };
  /** When the running camera move began (performance.now), or null. */
  let movedAt: number | null = null;
  const timers = new Set<number>();
  const later = (ms: number, fn: () => void) => {
    const id = win.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  // Rain and the title music go through the sound player (sound spec FR2); a missing file is
  // silence. `rainOn` is the waiting room's pause, `rainVol` the quiet / louder level (FR7).
  let rainOn = true;
  let rainVol = RAIN.low;
  // playtest-1105 R9: the sung theme only once a run has been finished (the profile's count).
  // The walkman in 老物件 plays the sung theme whatever the count (`walkmanOn` while it plays).
  let walkmanOn = false;
  const sound = () => deps.sound?.apply(titlePlan(rainOn ? rainVol : null, { voice: deps.voice, lang: getLocale(), finishedRuns: deps.collection.finishedRuns, walkman: walkmanOn }));
  const rainVolume = (v: number) => {
    rainVol = v;
    sound();
  };
  sound();
  const fit = () => {
    const stage = root.querySelector<HTMLElement>(".stage");
    if (!stage) return;
    applyFit(root, stage, STAGE, BACKDROPS.title);
  };

  const render = () => {
    const active = doc.activeElement as HTMLInputElement | null;
    const focusKey = active?.dataset?.focus ?? null;
    const caret = active?.selectionStart ?? null;
    // playtest 2026-11-11: patched in place, so the photo keeps drifting and a half-typed name survives.
    morph(root, renderTitle(model).value);
    doc.documentElement.lang = getLocale() === "en" ? "en" : "zh";
    fit();
    // A camera move in progress continues from where it was, not from the start.
    if (movedAt !== null) {
      const ago = `${-Math.round(win.performance.now() - movedAt)}ms`;
      root.querySelector<HTMLElement>(".stage")?.style.setProperty("--t-ago", ago);
    }
    if (focusKey) {
      const again = root.querySelector<HTMLInputElement>(`[data-focus="${focusKey}"]`);
      if (again) {
        again.focus();
        if (caret !== null) again.setSelectionRange(caret, caret);
      }
    }
  };
  const set = (next: TitleModel) => {
    model = next;
    render();
  };

  // login-first: read the stored session quietly; the card comes only when 新游戏 / 继续 is pressed
  // by somebody with no account and no guest choice (author 2026-11-09).
  const gate = (a: Partial<Extract<Account, { kind: "gate" }>>) => ({ ...(model.account?.kind === "gate" ? model.account : gateFor("new")), ...a }) as Account;
  if (deps.account) {
    const storage = deps.account.storage;
    void net.whoami().then((who) => {
      if (!deps.account) return;
      if (who.kind === "user") {
        storage.removeItem(GUEST_KEY);
        set({ ...model, account: { kind: "user", email: who.email } });
      } else if (storage.getItem(GUEST_KEY) === "1") set({ ...model, account: { kind: "guest" } }); // only a chosen guest; an old anonymous session alone still gets the card
      else if (who.kind === "offline") set({ ...model, account: { kind: "offline" } });
      else set({ ...model, account: { kind: "none" } });
    });
  }
  /** The card, for the action that was pressed; its email field gets the cursor. */
  function openGate(then: "new" | "continue" | "stay"): void {
    set({ ...model, account: gateFor(then) });
    root.querySelector<HTMLElement>('[data-focus="auth-email"]')?.focus();
  }
  /** Past the card: the action that was pressed goes on ("stay": the menu, with the chip). */
  function proceed(then: "new" | "continue" | "stay"): void {
    if (then === "stay") return;
    if (then === "continue") deps.onContinue();
    else actions["title-new"]!(root);
  }
  /** 登录 / 注册 with what is typed; the card shows busy, then the error, the confirm note, or the menu. */
  async function authSubmit(): Promise<void> {
    const a = model.account;
    if (!a || a.kind !== "gate" || a.status === "busy" || !deps.account) return;
    const email = a.email.trim();
    if (!looksLikeEmail(email) || a.password.length < 6) {
      set({ ...model, account: gate({ status: "error" }) });
      return;
    }
    set({ ...model, account: gate({ status: "busy" }) });
    const r = a.mode === "register" ? await net.register(email, a.password, deps.account.origin) : await net.login(email, a.password);
    if (model.account?.kind !== "gate") return;
    if (r === "ok") {
      deps.account.storage.removeItem(GUEST_KEY);
      set({ ...model, account: { kind: "user", email } });
      proceed(a.then);
    } else if (r === "confirm") set({ ...model, account: gate({ status: "confirm", mode: "login", password: "", reason: undefined }) });
    else set({ ...model, account: gate({ status: "error", reason: r.error }) });
  }

  /** The first question still open gets the cursor. */
  const focusOpen = () => {
    const q = QUESTIONS[rowsShown(model.answers) - 1];
    root.querySelector<HTMLElement>(q === "pronoun" ? '[data-action="title-pronoun"]' : `[data-input="title-${q}"]`)?.focus();
  };

  // The waiting room (FR7): one small thing at a time, never in the first 15 s.
  const idleNext = (first: boolean) =>
    later(idleDelay(random, first), () => {
      const e = pickIdle(random);
      if (e.layer === "rain") {
        rainOn = false;
        sound();
        later(e.ms, () => {
          rainOn = true;
          sound();
          idleNext(false);
        });
        return;
      }
      if (e.ms === 0) {
        // A cut: it stays (the chair one pixel to the left) until the next event.
        set({ ...model, chairCut: !model.chairCut });
        idleNext(false);
        return;
      }
      set({ ...model, idle: { id: e.id, layer: e.layer } });
      later(e.ms, () => {
        set({ ...model, idle: null });
        idleNext(false);
      });
    });
  idleNext(true);

  /**
   * A camera move (correction 2026-11-01): 新游戏 pushes to the desk, Esc pulls back. The view
   * draws the move as a class; each re-render during it resumes from where it was.
   */
  function move(next: TitleModel, then?: () => void): void {
    movedAt = win.performance.now();
    set(next);
    later(titleTable.start.pushMs, () => {
      movedAt = null;
      set(arrived(model));
      then?.();
    });
  }

  // ——— the object drawer (object-drawer 2) ———
  // The opened object's own controller (store-free), or null on the grid. The title theme pauses
  // while the walkman plays and resumes after.
  let drawerObj: DrawerObject | null = null;
  let kuroObj: KuroDrawerObject | null = null;
  const closeDrawerObject = () => {
    walkmanOn = false;
    drawerObj?.destroy();
    drawerObj = null;
    kuroObj?.destroy();
    kuroObj = null;
  };
  const prefersReducedMotion = () => !!win.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const openDrawerObject = (id: string, game = false) => {
    closeDrawerObject();
    // The Kurogotchi (object-drawer 3) is its own machine, with memory; the eight objects are the
    // store-free device/photo preview.
    if (id === KURO_ID) {
      if (!deps.kuroMemory) return; // no memory wired (e.g. a test without one): show the shell only
      kuroObj = createKurogotchiDrawer(root, { memory: deps.kuroMemory, muted: () => model.muted, reducedMotion: prefersReducedMotion, today: todayISO });
      return;
    }
    drawerObj = createDrawerObject(id, root, {
      themePlay: () => {
        rainOn = false;
        walkmanOn = true;
        sound();
      },
      themeStop: () => {
        rainOn = true;
        walkmanOn = false;
        sound();
      },
      muted: () => model.muted,
    }, { game, seed: `drawer:${id}:${todayISO()}` });
  };
  const toDrawer = (open: string | null, game = false) => {
    closeDrawerObject();
    set({ ...model, screen: "drawer", drawerOpen: open });
    if (open) openDrawerObject(open, game);
  };

  /** 影集's ← → (photo-album R2): the previous / next collected photo, wrapping. */
  function albumMove(by: -1 | 1): void {
    if (model.screen !== "album" || !model.albumOpen) return;
    const next = albumStep(model.collection, model.albumOpen, by);
    if (next) set({ ...model, albumOpen: next });
  }

  /** Esc from the card or 返回 from 制作/道具: the menu; from the desk the camera pulls back. */
  function back(): void {
    // Leaving the drawer stops its object (and resumes the theme if the walkman had it).
    closeDrawerObject();
    // The monitors sleep again and the rain settles (FR7).
    rainVolume(RAIN.low);
    const next = toMenu(model);
    if (next.moving) move(next);
    else set(next);
  }

  /** Choose the language and remember it across runs (title-page FR6): `nt_lang` in localStorage. */
  function pickLang(l: Locale): void {
    setLocale(l);
    persistLocale(l, win.localStorage);
    sound();
    render();
  }

  function start(): void {
    if (!canStart(model.answers) || model.starting) return;
    // The card closes and the lamp goes off; the game begins at the desk framing (FR7).
    set({ ...model, starting: true });
    const names = toNames(model.answers);
    // opening R1: the column fades (300 ms); the name prints into the label one character every
    // 90 ms; the label sticks onto the box (400 ms); hold 1.2 s; fade to black 1.2 s; then the game.
    const chars = Array.from(names.login).length;
    const phase = (p: OpeningPhase, n = chars) => set({ ...model, opening: { name: names.login, chars: n, phase: p } });
    const type = (n: number) => {
      if (n > chars) return stick();
      phase("print", n);
      later(OPENING.charMs, () => type(n + 1));
    };
    const stick = () => {
      phase("stick");
      later(OPENING.stickMs, () => {
        phase("hold");
        later(OPENING.holdMs, () => {
          phase("fade");
          later(OPENING.fadeMs, () => deps.onStart(names));
        });
      });
    };
    later(Math.max(LAMP_MS, OPENING.columnMs), () => {
      playSfx("key-press", model.muted); // the label types itself letter by letter (there never was a label-print sound: a 404 each start, Kiro 2026-12-02)
      type(0);
    });
  }

  const actions: Record<string, (el: HTMLElement) => void> = {
    "title-new": () => {
      if (needsGate(model.account)) return openGate("new");
      // The computer turns on: the monitors wake and stay lit, the rain gets louder.
      rainVolume(RAIN.high);
      if (model.save) return;
      move(toQuestions(model), focusOpen);
    },
    "title-continue": () => {
      if (needsGate(model.account)) return openGate("continue");
      deps.onContinue();
    },
    "title-settings": () => set({ ...model, settingsOpen: true }),
    "settings-close": () => set({ ...model, settingsOpen: false, settingsConfirm: null }),
    // playtest-1105 R8: each asks first; 确定 runs the host's (main.ts) and comes back to the title.
    // first-use-hints R2: 新手提示 开 / 关, kept across runs.
    "hints-set": (el) => {
      if (!deps.hints || (el.dataset.on !== "1" && el.dataset.on !== "0")) return;
      const on = el.dataset.on === "1";
      deps.hints.setOn(on);
      set({ ...model, hintsOn: on });
    },
    "settings-restart": () => set({ ...model, settingsConfirm: "restart" }),
    "settings-clear-all": () => set({ ...model, settingsConfirm: "clearAll" }),
    "settings-confirm-cancel": () => set({ ...model, settingsConfirm: null }),
    "settings-confirm": (el) => {
      const what = el.dataset.what;
      if (!what || what !== model.settingsConfirm) return;
      if (what === "restart") deps.onRestart?.();
      else deps.onClearAll?.();
    },
    // 绑定邮箱 (backend FR1): the same row as in the game; the link returns to this origin.
    "settings-email-send": () => void sendEmailLink(win.location.origin, render),
    "settings-lang": (el) => {
      const l = el.dataset.lang;
      if (l === "zh" || l === "en") pickLang(l);
    },
    "loop-mute": () => {
      set({ ...model, muted: !model.muted });
      deps.sound?.setMuted(model.muted);
    },
    "title-credits": () => set({ ...model, screen: "credits" }),
    // the ending figurines on the bed (author 2026-11-12): a click opens one large; the page closes it
    "figure-open": (el) => {
      const kind = el.dataset.ending as EndingKind | undefined;
      if (model.screen === "menu" && kind && model.collection.endings[kind] > 0) set({ ...model, figureOpen: kind });
    },
    "figure-close": () => set({ ...model, figureOpen: null }),
    // bedside-book: the book on the headboard shelf opens on the menu too (no run: no names; the whole
    // book once a run has finished). No box here, so no lines; the first-time lines wait for a run.
    "book-open": () => {
      if (model.screen === "menu" && !model.figureOpen) set({ ...model, bookOpen: true });
    },
    "book-close": () => set({ ...model, bookOpen: false }),
    "title-back": () => {
      // From an opened object, 返回 goes back to the grid; from the grid (or elsewhere) to the menu.
      if (model.screen === "drawer" && model.drawerOpen) toDrawer(null);
      else if (model.screen === "album" && model.albumOpen) set({ ...model, albumOpen: null });
      else back();
    },
    // photo-album R2: 影集, store-free like the drawer. A collected photo opens large; ← → walk the
    // collected ones; 返回 / the back control returns to the grid.
    "title-album": () => {
      if (hasAlbum(model.collection)) set({ ...model, screen: "album", albumOpen: null });
    },
    "album-open": (el) => {
      const key = el.dataset.photo;
      if (key && albumRing(model.collection).includes(key)) set({ ...model, albumOpen: key });
    },
    "album-grid": () => set({ ...model, albumOpen: null }),
    "album-prev": () => albumMove(-1),
    "album-next": () => albumMove(1),
    "title-drawer": () => toDrawer(null),
    "drawer-open": (el) => {
      const id = el.dataset.object;
      const ids = drawerIds(model.collection);
      if (id && ids.includes(id)) toDrawer(id);
    },
    "drawer-grid": () => toDrawer(null),
    // device-games: 玩一局 — the calculator or the 文曲星, opened in its game
    "drawer-play": (el) => {
      const id = el.dataset.object;
      if (id && GAME_IDS.includes(id) && drawerIds(model.collection).includes(id)) toDrawer(id, true);
    },
    "obj-flip": (el) => {
      if (drawerObj && el.dataset.object === model.drawerOpen) drawerObj.flip();
    },
    "obj-rotate": (el) => {
      if (drawerObj && el.dataset.object === model.drawerOpen) drawerObj.rotate();
    },
    "obj-key": (el) => {
      const key = el.dataset.key;
      if (!key || el.dataset.object !== model.drawerOpen) return;
      if (el.dataset.object === KURO_ID) kuroObj?.key(key);
      else drawerObj?.key(key);
    },
    // The character select's ‹ › (author 2026-11-09): the next look; the questions are untouched.
    // title-badge: the staff badge over the menu; its ‹ › change the profile's look at once
    "badge-open": () => {
      if (model.screen === "menu" && (model.account?.kind === "user" || model.account?.kind === "guest")) set({ ...model, badgeOpen: true });
    },
    "badge-close": () => set({ ...model, badgeOpen: false }),
    "badge-turn": (el) => {
      if (!model.badgeOpen) return;
      const look = turnPortrait({ ...model.answers, portrait: model.look }, el.dataset.by === "-1" ? -1 : 1);
      set({ ...model, look });
      deps.look?.write(look);
    },
    "title-pick-turn": (el) => {
      const by = el.dataset.by === "-1" ? -1 : 1;
      set(withPortrait(model, turnPortrait(model.answers, by)));
    },
    "title-pronoun": (el) => {
      const p = el.dataset.pronoun;
      if (p === "she" || p === "he" || p === "none") set(withPronoun(model, p));
      focusOpen();
    },
    "title-dice": (el) => {
      const q = el.dataset.q as TextQuestion;
      const options = diceOptions(q, model.answers, titleTable.dice[getLocale()][q] ?? []);
      if (!options.length) return;
      set(withAnswer(model, q, options[Math.min(options.length - 1, Math.floor(random() * options.length))]!));
      focusOpen();
    },
    "title-start": () => start(),
    // login-first (author 2026-11-09): the gate's own actions.
    "auth-mode": (el) => {
      const mode = el.dataset.mode;
      if (model.account?.kind === "gate" && (mode === "login" || mode === "register")) set({ ...model, account: gate({ mode, status: "idle" }) });
    },
    // game-menu (author 2026-11-25): the identity card of somebody not signed in opens the login card
    "auth-open": () => {
      if (model.account?.kind === "none") openGate("stay");
    },
    "auth-submit": () => void authSubmit(),
    "auth-guest": () => {
      if (!deps.account || model.account?.kind !== "gate") return;
      const then = model.account.then;
      deps.account.storage.setItem(GUEST_KEY, "1");
      set({ ...model, account: { kind: "guest" } });
      proceed(then);
    },
    // A guest who wants an account (author 2026-11-09): the anonymous session goes, the card opens.
    "auth-upgrade": () => {
      if (!deps.account || model.account?.kind !== "guest") return;
      deps.account.storage.removeItem(GUEST_KEY);
      set({ ...model, badgeOpen: false });
      void net.logout().then(() => openGate("stay"));
    },
    "auth-cancel": () => {
      if (model.account?.kind === "gate") set({ ...model, account: { kind: "none" } });
    },
    "auth-logout": () => {
      if (!deps.account || model.account?.kind !== "user") return;
      deps.account.storage.removeItem(GUEST_KEY);
      // title-badge: the badge closes with it (nobody is signed in to wear it)
      void net.logout().then(() => set({ ...model, account: { kind: "none" }, badgeOpen: false }));
    },
  };

  const onClick = (e: MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
    if (!el || !root.contains(el) || (el as HTMLButtonElement).disabled || model.starting || model.moving) return;
    const act = actions[el.dataset.action!];
    if (!act) return;
    // login-first: behind the gate only its own actions, the language and the settings work.
    if (!pastGate(model.account) && !/^(auth-|settings-|title-settings$|hints-set$|loop-mute$)/.test(el.dataset.action!)) return;
    e.preventDefault();
    deps.sound?.unlock();
    act(el);
  };
  const onInput = (e: Event) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.input === "settings-email") return setEmailDraft(el.value);
    // login-first: typing into the gate keeps the draft without a re-render (a status clears).
    if (el.dataset.input === "auth-email" || el.dataset.input === "auth-password") {
      if (model.account?.kind !== "gate") return;
      const key = el.dataset.input === "auth-email" ? "email" : "password";
      const cleared = model.account.status === "error" ? { status: "idle" as const, reason: undefined } : {};
      model = { ...model, account: gate({ [key]: el.value, ...cleared }) };
      if (cleared.status) render();
      return;
    }
    const q = el.dataset.q as TextQuestion | undefined;
    if (!q || !el.dataset.input?.startsWith("title-")) return;
    const before = { shown: rowsShown(model.answers), ready: canStart(model.answers) };
    model = withAnswer(model, q, el.value);
    // Typing does not re-render, unless a row appears or 开始 changes (then the caret is kept).
    if (rowsShown(model.answers) !== before.shown || canStart(model.answers) !== before.ready) render();
  };
  const onKey = (e: KeyboardEvent) => {
    if (model.starting || model.moving) return;
    if (e.key === "Escape") {
      if (model.bookOpen) set({ ...model, bookOpen: false });
      else if (model.badgeOpen) set({ ...model, badgeOpen: false });
      else if (model.settingsOpen && model.settingsConfirm) set({ ...model, settingsConfirm: null });
      else if (model.settingsOpen) set({ ...model, settingsOpen: false });
      else if (model.account?.kind === "gate") set({ ...model, account: { kind: "none" } });
      else if (model.screen === "album" && model.albumOpen) set({ ...model, albumOpen: null });
      else if (model.screen !== "menu") back();
      e.preventDefault();
      return;
    }
    // 影集's ← → between the collected photos (photo-album R2).
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && model.screen === "album" && model.albumOpen) {
      albumMove(e.key === "ArrowLeft" ? -1 : 1);
      e.preventDefault();
      return;
    }
    if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
      e.preventDefault();
      // Enter in 绑定邮箱 sends the link; it never starts a run. Enter in the gate submits it.
      const input = (e.target as HTMLElement).dataset.input;
      if (input === "settings-email") actions["settings-email-send"]!((e.target as HTMLElement));
      else if (input === "auth-email" || input === "auth-password") void authSubmit();
      else if (canStart(model.answers)) start();
      else focusOpen();
    }
  };

  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  win.addEventListener("keydown", onKey);
  win.addEventListener("resize", fit);
  // 绑定邮箱: opening the link binds the email; the settings row shows it at once.
  const unsubscribeEmail = onEmailChange(() => {
    if (model.settingsOpen) render();
  });
  render();

  return {
    model: () => model,
    destroy() {
      closeDrawerObject();
      unsubscribeEmail();
      timers.forEach((id) => win.clearTimeout(id));
      root.removeEventListener("click", onClick);
      root.removeEventListener("input", onInput);
      win.removeEventListener("keydown", onKey);
      win.removeEventListener("resize", fit);
      root.innerHTML = "";
    },
  };
}
