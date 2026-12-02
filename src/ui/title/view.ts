// The title page (title-page FR1–FR3, FR7, FR8; mocks design/chrome/title.html and
// title-questions.html). Pure: the model in, markup out. The world fills the screen; the menu is a
// short column of outlined words laid on it. Every text is a string (`title.*`, `settings.*`) or
// content; the game's name is the one constant.
import { cls, html, raw, type SafeHtml } from "@world/html";
import { medal, type Rune } from "@world/room/runes";
import { getLocale, t, tr } from "@world/i18n";
import { bookReader, bookUrl, figureCard, figuresLayer, shelfBook, titleBookDays } from "@world/room/collection";
import { settingsPanel } from "@world/room/hud";
import { centre, rectStyle, ROOM_COLLECTION, ROOM_SHOT } from "@world/room/shots";
import { ROOM_PUSH } from "@world/motion/timing";
import { answered, canStart, cardOpen, diceOptions, hasDrawer, pastGate, portraitNo, QUESTIONS, rowsShown, type Account, type Question, type TitleModel } from "./model";
import { PORTRAIT_FILES } from "./../../world/dialogue/box";
import { titleTable } from "./table";
import { drawerPage } from "./drawer";
import { albumPage, hasAlbum } from "./album";

/** The game's name, as on the box (not story text). */
export const GAME_TITLE = "NOT TODAY";

/**
 * title-ambient (author 2026-11-15): the layer that never stops — the window's light breathing on two
 * periods and the right monitor's standby light (gone once a screen is lit). CSS keyframes only;
 * nothing to click. The author cut the rain, the film grain and the slow push the same evening
 * (「雨有点傻」「噪点晃眼」「推进突兀」): the standby light is the thing that works.
 */
function ambient(m: TitleModel): SafeHtml {
  const lit = m.monitorsAwake || m.idle?.layer === "monitor_right";
  return html`<div class="amb daylight" aria-hidden="true"></div><div class="amb daylight b" aria-hidden="true"></div>${lit ? null : html`<div class="amb led" aria-hidden="true"></div>`}`;
}

/** The room behind it, darkened, pushing in slowly; the idle layers and the figures move with it. */
function room(m: TitleModel): SafeHtml {
  const on = (layer: string) => m.idle?.layer === layer;
  const mon = (side: "left" | "right") =>
    html`<div class="${cls("idle", "monitor", side, (m.monitorsAwake || (side === "right" && on("monitor_right"))) && "on")}" style="${rectStyle(ROOM_SHOT.monitors[side])}"></div>`;
  // The camera (correction 2026-11-01): pushed around the desk along 房间→桌子's path. The mount
  // keeps a running move's place across re-renders (a negative animation delay).
  const p = centre(ROOM_SHOT.desk);
  const cam = `--m-tx:${Math.round(p.x * (1 - ROOM_PUSH))}px;--m-ty:${Math.round(p.y * (1 - ROOM_PUSH))}px;--m-z:${ROOM_PUSH}`;
  const camCls = m.moving ? (m.framing === "desk" ? "cam-in" : "cam-out") : m.framing === "desk" && "cam-desk";
  return html`<div class="${cls("title-room", camCls, m.starting && "starting")}" style="${cam}"><div class="title-photo"></div>${ambient(m)}<div class="${cls("idle", "chair", m.chairCut && "cut")}" style="${rectStyle(ROOM_COLLECTION.chair)}"></div>${mon("left")}${mon("right")}<div class="${cls("idle", "gap", on("gap") && "on")}" style="${rectStyle(ROOM_SHOT.gap)}"></div>${figuresLayer(m.collection)}${shelfBook()}<div class="${cls("idle", "lamp", on("lamp") && "on", m.starting && "off")}"></div><div class="${cls("idle", "window", on("window") && "on")}"></div></div><div class="title-vig"></div>`;
}

function menu(m: TitleModel): SafeHtml {
  // With a save there is no 新游戏, and there is no restart anywhere (FR2).
  const first = m.save
    ? html`<button type="button" data-action="title-continue">${tr("title.continue", { n: m.save.day })}</button>`
    : html`<button type="button" data-action="title-new">${tr("title.new")}</button>`;
  // It fades out during the push to the desk, and back in during the pull-back.
  const fade = m.moving ? (m.screen === "questions" ? "leaving" : "arriving") : null;
  // game-menu (author 2026-11-25, #84): 设置 / 老物件 / 影集 are the rune medallions at the bottom
  // right; the column keeps 继续 or 新游戏, 制作 and, last, who you are (the identity card).
  const inert = m.screen === "questions" || m.badgeOpen || !pastGate(m.account);
  // author 2026-11-26 (#93): 设置 sits with the other words again, not as a medallion
  return html`<nav class="${cls("title-menu", fade)}" aria-label="${t("hud.menu")}"${inert ? html` inert` : null}>${first}<button type="button" data-action="title-settings" aria-haspopup="dialog">${tr("title.settings")}</button><button type="button" data-action="title-credits">${tr("title.credits")}</button>${badge(m)}</nav>`;
}

/**
 * game-menu (#84, #86): the title's medallions, bottom right — 老物件 (once the drawer has something,
 * object-drawer 2), 影集 (once the camera was found in any run, photo-album R2), 设置. No words.
 */
function titleDock(m: TitleModel): SafeHtml | null {
  if (m.screen !== "menu") return null;
  const med = (action: string, name: Rune, word: string, extra = "") => html`<button type="button" class="med" data-action="${action}" title="${word}" aria-label="${word}"${raw(extra)}>${medal(name)}</button>`;
  const drawer = hasDrawer(m.collection) ? med("title-drawer", "egg", t("title.drawer")) : null;
  const album = hasAlbum(m.collection) ? med("title-album", "album", t("title.album")) : null;
  if (!drawer && !album) return null;
  const inert = m.badgeOpen || !pastGate(m.account);
  return html`<nav class="title-dock hud-tiles" aria-label="${t("title.drawer")}"${inert ? html` inert` : null}>${drawer}${album}</nav>`;
}

/** title-badge: who wears the badge — a user or a guest; nobody else has one. */
type Wearer = Extract<Account, { kind: "user" | "guest" }>;
function wearer(a: Account | undefined): Wearer | null {
  return a && (a.kind === "user" || a.kind === "guest") ? a : null;
}

/** The name on the badge: the email's part before `@`, or `badge.guest`. */
function badgeName(a: Wearer): SafeHtml {
  return a.kind === "user" ? html`${a.email.split("@")[0] ?? a.email}` : tr("badge.guest");
}

/**
 * title-badge §1 (author 2026-11-15): the account as the menu's last card, a staff badge hanging
 * from a lanyard — the look on the left, the name and the company on the right.
 */
function badge(m: TitleModel): SafeHtml | null {
  const a = wearer(m.account);
  // game-menu (author 2026-11-25): nobody signed in has the card too — 未登录, and a click is the login
  if (!a) {
    if (m.account?.kind !== "none" && m.account?.kind !== "gate") return null;
    return html`<button type="button" class="title-badge none" data-action="auth-open" aria-haspopup="dialog" aria-label="${t("badge.signIn")}"><span class="lanyard" aria-hidden="true"></span><span class="face"><img src="/player/${PORTRAIT_FILES[m.look]}.png" alt="" draggable="false"></span><span class="who"><span class="name">${tr("badge.none")}</span><span class="co">${tr("badge.signIn")}</span></span></button>`;
  }
  return html`<button type="button" class="${cls("title-badge", a.kind)}" data-action="badge-open" aria-haspopup="dialog" aria-label="${t("badge.open")}"><span class="lanyard" aria-hidden="true"></span><span class="face"><img src="/player/${PORTRAIT_FILES[m.look]}.png" alt="" draggable="false"></span><span class="who"><span class="name">${badgeName(a)}</span><span class="co">${tr("badge.company")}</span></span></button>`;
}

/**
 * title-badge §2: the badge open — the look large with ‹ › (each turn is written at once), the
 * name, the company and the role, who is signed in, and 退出登录 / 注册 and 返回.
 */
function badgeCard(m: TitleModel): SafeHtml | null {
  const a = wearer(m.account);
  if (!a || m.screen !== "menu" || !m.badgeOpen) return null;
  const p = m.look;
  const who = a.kind === "user" ? tr("auth.signedAs", { email: a.email }) : tr("auth.guestHint");
  const act = a.kind === "user"
    ? html`<button type="button" class="auth-logout" data-action="auth-logout">${tr("auth.logout")}</button>`
    : html`<button type="button" class="auth-logout" data-action="auth-upgrade">${tr("auth.upgrade")}</button>`;
  return html`<button type="button" class="title-badge-dim" data-action="badge-close" tabindex="-1" aria-label="${t("title.back")}"></button><section class="title-card title-badge-card" role="dialog" aria-modal="true" aria-labelledby="title-badge-h"><div class="title-pick" role="group" aria-label="${t("badge.look")}"><div class="big" data-portrait="${p}"><img src="/player/${PORTRAIT_FILES[p]}.png" alt="" draggable="false"></div><div class="pick-row"><button type="button" class="arrow prev" data-action="badge-turn" data-by="-1" aria-label="${t("badge.look")}">‹</button><div class="pick-label">${tr("title.pick.n", { n: portraitNo(p) })}</div><button type="button" class="arrow next" data-action="badge-turn" data-by="1" aria-label="${t("badge.look")}">›</button></div></div><div class="badge-info"><h2 id="title-badge-h" class="badge-name">${badgeName(a)}</h2><div class="badge-co">${tr("badge.company")} · ${tr("badge.role")}</div><div class="badge-who">${who}</div></div><div class="title-badge-foot">${act}<button type="button" class="title-back" data-action="badge-close">${tr("title.back")}</button></div></section>`;
}

/**
 * login-first (author 2026-11-09): the card before the menu — email and password, 登录 or 注册
 * (one switch between them), and 游客身份进入 under it. Every text is a string (`auth.*`).
 */
function gateCard(a: Extract<Account, { kind: "gate" }>): SafeHtml {
  const busy = a.status === "busy";
  // desktop-shell R3: offline, signing in cannot work — say so plainly and leave only 游客 (no endless spinner).
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  const status = offline ? html`<div class="auth-status offline">${tr("auth.offline")}</div>` : a.status === "error" ? html`<div class="auth-status error">${tr(a.mode === "register" ? "auth.errorRegister" : "auth.error")}${a.reason ? html`<div class="auth-reason">${a.reason}</div>` : null}</div>` : a.status === "confirm" ? html`<div class="auth-status">${tr("auth.confirm")}</div>` : a.status === "busy" ? html`<div class="auth-status">${tr("auth.busy")}</div>` : html`<div class="auth-status hint">${tr("auth.hint")}</div>`;
  const other = a.mode === "login" ? html`<button type="button" class="auth-switch" data-action="auth-mode" data-mode="register">${tr("auth.toRegister")}</button>` : html`<button type="button" class="auth-switch" data-action="auth-mode" data-mode="login">${tr("auth.toLogin")}</button>`;
  return html`<section class="title-card title-auth" role="dialog" aria-modal="true" aria-labelledby="title-auth-h" data-mode="${a.mode}"><h2 id="title-auth-h">${tr(a.mode === "register" ? "auth.title" : "auth.titleLogin")}</h2><div class="auth-sub">${tr("auth.sub")}</div><div class="row"><label for="auth-email">${tr("auth.email")}</label><input id="auth-email" type="email" data-input="auth-email" data-focus="auth-email" value="${a.email}" autocomplete="email" spellcheck="false"${busy ? html` disabled` : null}></div><div class="row"><label for="auth-password">${tr("auth.password")}</label><input id="auth-password" type="password" data-input="auth-password" data-focus="auth-password" value="${a.password}" autocomplete="${a.mode === "register" ? "new-password" : "current-password"}"${busy ? html` disabled` : null}></div>${status}<button type="button" class="title-start ready" data-action="auth-submit"${busy || offline ? html` disabled` : null}>${tr(a.mode === "register" ? "auth.register" : "auth.login")}</button><div class="auth-foot">${other}<button type="button" class="auth-guest" data-action="auth-guest"${busy ? html` disabled` : null}>${tr("auth.guest")}</button></div><div class="auth-guest-hint">${tr("auth.guestHint")}</div><button type="button" class="auth-cancel" data-action="auth-cancel"${busy ? html` disabled` : null}>${tr("settings.cancel")}</button></section>`;
}

function questionRow(m: TitleModel, q: Question, current: boolean): SafeHtml {
  const done = answered(m.answers, q) && !current;
  // The card's header is `title.q.login` itself, so the name row carries no second label; its
  // input is named by the header. TODO(Claude): a short `title.q.name` (the mock's 名字) label.
  const label = q === "login" ? null : html`<label for="title-q-${q}">${tr(`title.q.${q}`)}</label>`;
  const named = q === "login" ? html` aria-labelledby="title-card-h"` : null;
  if (q === "pronoun") {
    const opt = (p: "she" | "he" | "none") =>
      html`<button type="button" class="${m.answers.pronoun === p ? "on" : ""}" data-action="title-pronoun" data-pronoun="${p}" aria-pressed="${m.answers.pronoun === p ? "true" : "false"}">${tr(`title.pronoun.${p}`)}</button>`;
    return html`<div class="${cls("row", done && "done")}" data-q="${q}"><span id="title-q-${q}">${tr(`title.q.${q}`)}</span><span class="g" role="group" aria-labelledby="title-q-${q}">${opt("she")}${opt("he")}${opt("none")}</span></div>`;
  }
  const dice = diceOptions(q, m.answers, titleTable.dice[getLocale()][q] ?? []);
  return html`<div class="${cls("row", done && "done")}" data-q="${q}">${label}<input id="title-q-${q}"${named} data-focus="title-${q}" data-input="title-${q}" data-q="${q}" value="${m.answers[q]}" autocomplete="off" spellcheck="false"><button type="button" class="d" data-action="title-dice" data-q="${q}" aria-label="${t("title.dice")}"${dice.length === 0 ? html` disabled` : null}>🎲</button></div>`;
}

/**
 * The character select (author 2026-11-09): 选择玩家形象 — one big portrait (public/player, the same
 * files the dialogue box uses) on the card's right, ‹ › turning through 形象 1 / 2 / 3. Nothing to
 * do with the pronoun question; the look starts at 形象 1.
 */
function portraitPick(m: TitleModel): SafeHtml {
  const p = m.answers.portrait;
  // The author's sketch (2026-11-09): the label above, the picture, then ‹ 形象 N › under it.
  return html`<div class="title-pick" role="group" aria-label="${t("title.pick.title")}"><div class="pick-title">${tr("title.pick.title")}</div><div class="big" data-portrait="${p}"><img src="/player/${PORTRAIT_FILES[p]}.png" alt="" draggable="false"></div><div class="pick-row"><button type="button" class="arrow prev" data-action="title-pick-turn" data-by="-1" aria-label="${t("title.pick.prev")}">‹</button><div class="pick-label">${tr("title.pick.n", { n: portraitNo(p) })}</div><button type="button" class="arrow next" data-action="title-pick-turn" data-by="1" aria-label="${t("title.pick.next")}">›</button></div></div>`;
}

function questions(m: TitleModel): SafeHtml {
  // The author's sketch (2026-11-09): every row at once; the first open one is the current.
  const current = rowsShown(m.answers) - 1;
  const rows = QUESTIONS.map((q, i) => questionRow(m, q, i === current));
  const ready = canStart(m.answers);
  // A centred card like the settings panel (correction 2026-11-01): the header, one row at a
  // time, 开始, and 返回 under it like every other page (author 2026-11-09; Esc still works); the
  // portraits to pick on the right, like a game's character select.
  // The card is one fixed size (author 2026-11-09): the rows fill the left column from the top,
  // 开始 and 返回 sit on the card's bottom edge whatever the row count.
  return html`<section class="title-card title-q" role="dialog" aria-modal="true" aria-labelledby="title-card-h"><h2 id="title-card-h">${tr("title.q.login")}</h2><div class="title-q-left">${rows}</div>${portraitPick(m)}<div class="title-q-foot"><button type="button" class="title-cancel" data-action="title-back">${tr("settings.cancel")}</button><button type="button" class="${cls("title-start", ready && "ready")}" data-action="title-start"${ready ? null : html` disabled`}>${tr("title.start")}</button></div></section>`;
}

function creditsPage(): SafeHtml {
  return html`<section class="title-credits-page" aria-labelledby="title-credits-h"><h2 id="title-credits-h">${tr("title.credits")}</h2><div class="body"><p>${tr("title.creditsPage.team")}</p><p>${tr("title.creditsPage.tools")}</p><p>${tr("title.creditsPage.disclosure")}</p></div><button type="button" class="title-back" data-action="title-back">${tr("title.back")}</button></section>`;
}

/**
 * opening R1: the name printed into a shipping label (收件人 the name, slightly askew; 寄件人 empty),
 * a cardboard box rising behind it, the label stuck onto its side, then the fade to black. The phase
 * classes drive the CSS; the characters typed so far are the model's.
 */
export function openingLabel(o: NonNullable<TitleModel["opening"]>): SafeHtml {
  const typed = Array.from(o.name).slice(0, o.chars).join("");
  const label = html`<div class="opening-label" role="img" aria-label="${t("opening.to")} ${o.name}"><div class="ol-row"><span class="ol-k">${tr("opening.to")}</span><span class="ol-v ol-name">${typed}</span></div><div class="ol-row"><span class="ol-k">${tr("opening.from")}</span><span class="ol-v ol-from"></span></div></div>`;
  return html`<div class="opening-scene phase-${o.phase}" data-phase="${o.phase}"><div class="opening-box" aria-hidden="true"><i class="flap l"></i><i class="flap r"></i><i class="tape"></i></div>${label}<div class="opening-black" aria-hidden="true"></div></div>`;
}

export function renderTitle(m: TitleModel): SafeHtml {
  // The menu stays while the camera pushes (it fades); the card replaces it once the push ends,
  // and is gone at once when 开始 is pressed.
  // login-first: on the menu screen, the gate card stands where the menu would be until the
  // player has an account or chose 游客; while the session is read, only the room.
  const gated = m.screen === "menu" && !pastGate(m.account);
  // game-menu (author 2026-11-25): the login card opens over the menu (from the identity card, or
  // 新游戏 / 继续 with nobody signed in); the menu stays behind it
  const gate = gated && m.account?.kind === "gate" ? html`<button type="button" class="title-badge-dim" data-action="auth-cancel" tabindex="-1" aria-label="${t("settings.cancel")}"></button>${gateCard(m.account)}` : null;
  const middle = m.screen === "credits" ? creditsPage() : m.screen === "drawer" ? drawerPage(m.collection, m.drawerOpen) : m.screen === "album" ? albumPage(m.collection, m.albumOpen) : m.screen === "questions" ? (m.starting ? null : cardOpen(m) ? questions(m) : menu(m)) : menu(m);
  const badgeOpen = gated ? null : badgeCard(m);
  return html`<div class="${cls("stage", "title-page", `screen-${m.screen}`, cardOpen(m) && "card-open", gated && "gated", badgeOpen && "badge-open")}" data-screen="${m.screen}">${room(m)}<h1 class="title-name"><img class="title-logo" src="/logo.svg" alt="${GAME_TITLE}"></h1>${middle}${titleDock(m)}${gate}${badgeOpen}<div class="title-ver">${tr("title.version")}<br>${tr("title.byline")}</div>${m.screen === "menu" ? figureCard(m.collection, m.figureOpen) : null}${m.screen === "menu" && m.bookOpen ? bookReader(bookUrl(null, titleBookDays(m.collection))) : null}${settingsPanel({ settingsOpen: m.settingsOpen, muted: m.muted, settingsConfirm: m.settingsConfirm ?? null, ...(m.hintsOn !== undefined ? { hintsOn: m.hintsOn } : {}) }, { home: false, clearAll: true, inline: true })}${m.opening ? openingLabel(m.opening) : null}</div>`;
}
