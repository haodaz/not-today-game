// The conversations, in two registers (desktop-ui 2026-11-02): 消息, the personal app, looks like
// WeChat desktop (家里 and 朋友圈); 工作台's 消息 pane, the company's system, looks like DingTalk
// (the work conversations, 已读/未读 receipts, the boss's DING). Same transcripts, same reply bars,
// same events: only the markup differs. Pure: context in, markup out.
import { itemStates, loopContext } from "@world/loop/checklist";
import { threadCardFor } from "@world/loop/dialogue";
import { isDeregistered, menu } from "@state/replies/resolve";
import type { State } from "@state/types.gen";
import { cls, html, raw, type SafeHtml } from "@world/html";
import { getLocale, hasString, t, tr } from "@world/i18n";
import { aliasAvatar, npcAvatar } from "@world/npc";
import { faceAttr, markFaces, withoutFaces } from "./face-mark";
import { HOME_CONVERSATIONS, msgFaceNow, wrongAvatar } from "../workbench/collapse";
import { labelKey } from "@world/replies/labels";
import { fillPlaceholders } from "@world/replies/placeholders";
import type { AppContext, Session } from "../model";
import { voiceDay, voiceTable } from "@world/sound/voice-table";
import { previewOf, type Body } from "./bubbles";
import { renderCard, voiceNote, type VoiceView } from "./cards";
import { feedAt, feedFace, type FeedPost } from "./feed";
import { FEED, threadsIn, type ThreadApp } from "./threads";
import { inInputText, lastMessage, lastMessageDay, sentFiles, sentReplies, SPEAKER_CONVERSATIONS, transcript, unreadCount, type Bubble, type SentReply } from "./transcript";

/** WeChat (消息) or DingTalk (工作台's 消息 pane). */
type Register = "wx" | "ding";

/** The display name of a conversation or a speaker id. */
function nameOf(id: string): SafeHtml {
  if (id === "kuro") return tr("kuro.name");
  return tr(`msgs.${id}`);
}

/** An avatar `<img>` for an NPC (or a silhouette); never a letter. */
function avImg(id: string, css: string, faceOk = false): SafeHtml {
  const src = npcAvatar(id);
  // collapse-early R2: one that may go wrong (marked only while the wrong face shows).
  return html`<img class="${css}" src="${src}" alt="" aria-hidden="true" draggable="false"${raw(faceAttr(faceOk && !HOME_CONVERSATIONS.has(id)))}>`;
}

/**
 * The face on a bubble: the player's own is the neutral square; an NPC's is its avatar; a relative
 * or colleague with a written `alias` (大姨, Big Aunt) gets the picture that person chose (npc.json
 * `faces`), else a silhouette by name hash, the same every day. No letters.
 */
function bubbleAvatar(who: string, side: "me" | "them", alias?: string): SafeHtml {
  if (side === "me") return html`<div class="av me-av"></div>`;
  if (alias !== undefined) return html`<img class="av av-img" src="${aliasAvatar(alias)}" alt="" aria-hidden="true" draggable="false">`;
  return avImg(who, "av av-img", true);
}

export type { VoiceView } from "./cards";

export function renderBody(body: Body, names: State["names"], register: Register, ding = false, voice: VoiceView | null = null, later = false): SafeHtml {
  const fill = (s: string) => fillPlaceholders(s, names);
  switch (body.type) {
    case "voice": {
      // DingTalk: the boss's voice comes with the DING pill (its word from strings; none if missing).
      const pill = ding && hasString("wb.msgs.ding") ? html`<span class="ding">${tr("wb.msgs.ding")}</span>` : null;
      const trans = body.transcript !== null ? html`<div class="trans">${tr("msgs.transcript")}${fill(body.transcript)}</div>` : null;
      // voice-babble R4: the bubble is its own play / stop button (day 18 greyed, only hiss).
      return html`${voiceNote(body.sec, pill, voice, body.transcript !== null ? fill(body.transcript) : null)}${trans}`;
    }
    case "sticker":
      // texture-pass R7: the picture alone, no bubble (the two chat apps share the pack)
      return html`<img class="sticker" src="/msgs/stickers/${body.name}.png" alt="" draggable="false">`;
    case "card":
      // A forwarded card: an article card in WeChat, a task card in DingTalk (the same written text).
      return html`<div class="${cls("card", register === "wx" ? "article" : "task")}">${fill(body.raw)}</div>`;
    case "attach":
      return html`<div class="att">${fill(body.raw)}</div>`;
    case "system":
      return html`${fill(body.raw)}`;
    case "deliverable":
      // A clickable card that opens the doc and lifts the Vivi lock (desktop-ui 2026-11-02); it looks
      // like a link card with a file-type badge (desktop-ui 2026-11-03).
      return html`<button type="button" class="sc sc-link deliverable ${register}" data-action="open-deliverable" data-doc="${body.doc}"><div class="c-body"><div class="c-text"><div class="c-title two">${fill(body.raw)}</div>${hasString("msgs.card.site.doc") ? html`<div class="c-site">${tr("msgs.card.site.doc")}</div>` : null}</div><span class="fico x-html" aria-hidden="true">HTML</span></div></button>`;
    case "filecard":
      // The player's own sent file (work v2 addition 2026-11-03 night): the same card look as a
      // received deliverable, on 你's side, not clickable (no browser doc for a board deliverable).
      return html`<div class="sc sc-link deliverable ${register}"><div class="c-body"><div class="c-text"><div class="c-title two">${fill(body.raw)}</div>${hasString("msgs.card.site.doc") ? html`<div class="c-site">${tr("msgs.card.site.doc")}</div>` : null}</div><span class="fico x-html" aria-hidden="true">HTML</span></div></div>`;
    case "shared":
      // A shared thing drawn as what it is (desktop-ui 2026-11-03): WeChat in 消息, DingTalk in 工作台.
      // photos-twin R2: a forwarded voice note card plays like a voice bubble.
      return renderCard(body.card, fill, register, body.forwarded, body.card.type === "voice" ? voice : null, later);
    case "text":
      return html`<div class="bub">${fill(body.text)}</div>`;
  }
}

interface BubbleCtx {
  readonly today: number;
  readonly names: State["names"];
  readonly conv: string;
  readonly register: Register;
  /** voice-babble R4: the note playing now and the render time. */
  readonly voice: Session["voice"];
  readonly nowMs: number;
}

/** A voice bubble's play view (voice-babble R4), or null for any other body. */
function voiceView(b: Extract<Bubble, { kind: "msg" }>, c: BubbleCtx, index: number): VoiceView | null {
  // A voice note, or a forwarded voice note card (photos-twin R2): `who` is the bubble's speaker.
  if (b.body.type !== "voice" && !(b.body.type === "shared" && b.body.card.type === "voice")) return null;
  return { key: `${c.register}:${c.conv}:${index}`, who: b.side === "me" ? "me" : b.who, playing: c.voice, nowMs: c.nowMs, hissOnly: voiceDay(voiceTable, c.today).hiss >= 1 };
}

/** Older than yesterday: the story's own date, as a chat app prints it (author's rule: no 「第 N 天」 in the chats;
 *  day 1 is 2028-10-16, as the newspaper footer and the work documents). */
export function storyDateLabel(day: number): string {
  const d = new Date(Date.UTC(2028, 9, 16 + Math.max(1, Math.round(day)) - 1));
  const mon = d.toLocaleString("en", { month: "short", timeZone: "UTC" });
  return t("msgs.date", { m: d.getUTCMonth() + 1, d: d.getUTCDate(), mon });
}

function dayLabel(day: number, today: number): SafeHtml {
  return day === today ? tr("msgs.today") : day === today - 1 ? tr("msgs.yesterday") : html`${storyDateLabel(day)}`;
}

function renderBubble(b: Bubble, c: BubbleCtx, receipt: "read" | "unread" | null, stamp: string | null, index: number, later = false): SafeHtml | null {
  switch (b.kind) {
    case "day":
      return html`<div class="sysline">${dayLabel(b.day, c.today)}</div>`;
    case "read":
      // DingTalk shows the receipt under the player's own message instead (see `receipt`).
      return c.register === "ding" ? null : html`<div class="read">${tr("reply.status.read")}</div>`;
    case "typing":
      return html`<div class="typing">${tr("reply.status.typing")}</div>`;
    case "recalled":
      return html`<div class="sysline">${tr("reply.status.recalled")}</div>`;
    case "msg": {
      if (b.body.type === "system") return html`<div class="sysline">${renderBody(b.body, c.names, c.register, false)}</div>`;
      // WeChat: the time sits centred between gaps, not beside the name.
      const st = c.register === "wx" && stamp !== null ? html`<div class="stamp">${stamp}</div>` : null;
      if (b.side === "me") {
        const inner = b.labelKey ? html`<div class="bub">${tr(b.labelKey)}</div>` : renderBody(b.body, c.names, c.register, false, voiceView(b, c, index), later);
        const rc =
          receipt === "read" ? html`<div class="rcpt read">${tr(hasString("wb.msgs.read") ? "wb.msgs.read" : "reply.status.read")}</div>`
          : receipt === "unread" && hasString("wb.msgs.unread") ? html`<div class="rcpt unread">${tr("wb.msgs.unread")}</div>`
          : null;
        return html`${st}<div class="m me">${bubbleAvatar("me", "me")}<div>${inner}${rc}</div></div>`;
      }
      // Group-type conversations name their speaker inline ("老周：…"); the transcript has already
      // resolved it: an NPC's id (name and avatar from npc.json) or a written alias (a silhouette).
      // In the parents' group the mother's bubbles say 妈 (the NPC "family" is the group's own face;
      // the father is 爸). The group's row and header keep 爸妈 (author, 2026-11-02).
      const whoName = b.alias !== undefined ? html`${b.alias}` : c.conv === "family" && b.who === "family" ? tr("msgs.mother") : nameOf(b.who);
      const ding = c.register === "ding" && c.conv === "boss" && b.body.type === "voice";
      // WeChat names the sender only in groups; DingTalk names it with the time, always.
      const who =
        c.register === "ding" ? html`<div class="who">${whoName} ${b.t}</div>`
        : SPEAKER_CONVERSATIONS.has(c.conv) ? html`<div class="who">${whoName}</div>`
        : null;
      return html`${st}<div class="m">${bubbleAvatar(b.who, "them", b.alias)}<div>${who}${renderBody(b.body, c.names, c.register, ding, voiceView(b, c, index), later)}</div></div>`;
    }
  }
}

/** The bubbles in order; DingTalk folds each 已读 into the player's message before it. */
function renderBubbles(bubbles: readonly Bubble[], c: BubbleCtx): (SafeHtml | null)[] {
  // collapse-early R2: home stays home: nothing in the parents' or the clan's conversation goes wrong.
  if (HOME_CONVERSATIONS.has(c.conv)) return withoutFaces(() => renderBubblesNow(bubbles, c));
  return renderBubblesNow(bubbles, c);
}

function renderBubblesNow(bubbles: readonly Bubble[], c: BubbleCtx): (SafeHtml | null)[] {
  const receipts = new Map<number, "read" | "unread">();
  let mine: number | null = null;
  bubbles.forEach((b, i) => {
    if (b.kind === "msg" && b.side === "me") {
      mine = i;
      receipts.set(i, "unread");
    } else if (mine !== null && (b.kind === "read" || b.kind === "typing" || (b.kind === "msg" && b.side === "them"))) {
      // day1-playtest-1117 R5: 未读 turns 已读 just before the other side starts answering
      receipts.set(mine, "read");
    }
  });
  let lastT: string | null = null;
  // hichat-polish R1: the day a message came on (the day separators), so a transfer seen later reads as returned
  let onDay: number | null = null;
  return bubbles.map((b, i) => {
    let stamp: string | null = null;
    if (b.kind === "day") { lastT = null; onDay = b.day; }
    if (b.kind === "msg") {
      stamp = b.t !== lastT ? b.t : null;
      lastT = b.t;
    }
    return renderBubble(b, c, c.register === "ding" ? (receipts.get(i) ?? null) : null, stamp, i, onDay !== null && onDay < c.today);
  });
}

interface ConversationData {
  readonly id: string;
  readonly bubbles: Bubble[];
  readonly unread: number;
}

function conversations(ctx: AppContext, replies: readonly SentReply[], app: ThreadApp): ConversationData[] {
  const files = sentFiles(ctx.events);
  return threadsIn(app, ctx.state.day).map((id) => {
    const bubbles = transcript({ conversation: id, state: ctx.state, replies, clock: ctx.session.clock, progress: ctx.session.progress, files });
    return { id, bubbles, unread: unreadCount(bubbles, ctx.events, id, ctx.state.day) };
  });
}

/** Unread across the conversations `app` shows (its dock tile's count). */
export function threadsUnread(ctx: AppContext, app: ThreadApp): number {
  return conversations(ctx, sentReplies(ctx.startDay, ctx.events), app).reduce((n, c) => n + c.unread, 0);
}

function rowText(c: ConversationData, today: number, names: State["names"]): { preview: string; when: SafeHtml | string | null } {
  const last = lastMessage(c.bubbles);
  const lastDay = lastMessageDay(c.bubbles);
  // The list shows who spoke last in a group: the prefix as written ("大姨：…", "Big Aunt：…").
  const said = last ? (last.labelKey ? t(last.labelKey) : fillPlaceholders(previewOf(last.body), names)) : "";
  // An NPC written by id (「father：」 in the parents' group) is shown by name (爸), never by the id.
  const speaker = last?.prefix === undefined ? undefined : last.alias === undefined && hasString(`msgs.${last.who}`) ? t(`msgs.${last.who}`) : last.prefix;
  const preview = speaker !== undefined ? `${speaker}：${said}` : said;
  const when = last === null ? null : lastDay === today ? last.t : dayLabel(lastDay ?? 1, today);
  return { preview, when };
}

/** Who has spoken in a group (faces for the mosaic, and the member count): alias or NPC id, in order. */
function speakers(bubbles: readonly Bubble[]): { key: string; src: string }[] {
  const out = new Map<string, string>();
  for (const b of bubbles) {
    if (b.kind !== "msg" || b.side !== "them") continue;
    const key = b.alias ?? b.who;
    if (!out.has(key)) out.set(key, b.alias !== undefined ? aliasAvatar(b.alias) : npcAvatar(b.who));
  }
  return [...out].map(([key, src]) => ({ key, src }));
}

/** A group's avatar: a 3×3 mosaic of its members' faces (one face when fewer than two have spoken). */
function groupAvatar(c: ConversationData): SafeHtml {
  const faces = speakers(c.bubbles).slice(0, 9);
  if (faces.length < 2) return avImg(c.id, "av av-img");
  return html`<span class="av mosaic" aria-hidden="true">${faces.map((f) => html`<img src="${f.src}" alt="" draggable="false">`)}</span>`;
}

function wxRow(c: ConversationData, active: boolean, today: number, names: State["names"]): SafeHtml {
  const { preview, when } = rowText(c, today, names);
  const face = SPEAKER_CONVERSATIONS.has(c.id) ? groupAvatar(c) : avImg(c.id, "av av-img", true);
  // The unread red dot on the avatar's corner; a count only when more than one.
  const dot = c.unread > 0 ? html`<span class="dot">${c.unread > 1 ? c.unread : null}</span>` : null;
  return html`<button type="button" class="${cls("row", "wx-row", active && "on")}" data-action="conv" data-conv="${c.id}"><span class="av-wrap">${face}${dot}</span><div class="t"><div class="l1"><b>${nameOf(c.id)}</b><time>${when}</time></div><small>${preview}</small></div></button>`;
}

function dingRow(c: ConversationData, active: boolean, today: number, names: State["names"]): SafeHtml {
  const { preview, when } = rowText(c, today, names);
  return html`<button type="button" class="${cls("row", active && "on")}" data-action="conv" data-conv="${c.id}"><span class="av-wrap">${avImg(c.id, "av av-img", true)}</span><div class="t"><b>${nameOf(c.id)}</b><small>${preview}</small></div><div class="meta">${when}${c.unread > 0 ? html`<br><span class="n">${c.unread}</span>` : null}</div></button>`;
}

/** R5: the prompt key heading this thread's choices now, or null: the day's reply to it is open and content has the line. */
export function replyPromptKey(ctx: Pick<AppContext, "state" | "events">, conversation: string): string | null {
  const key = `msgs.reply.prompt.d${String(ctx.state.day)}`;
  if (!hasString(key)) return null;
  const lc = loopContext(ctx.state, ctx.events);
  const item = lc?.file.items.find((it) => it.done.kind === "event" && it.done.event.type === "reply" && it.done.event.recipient === conversation);
  if (!lc || !item) return null;
  const st = itemStates(lc).get(item.id);
  return st?.unlocked && !st.done ? key : null;
}

function replyBar(ctx: AppContext, conversation: string, register: Register): SafeHtml {
  const { state, session } = ctx;
  const day = state.day;
  const items = menu(day, conversation, state);
  const gone = isDeregistered(conversation, state);
  // guidance R9: the four words are the rule: a thread with no hint of its own says so once (the
  // first time its bar is shown in the run; it is seen when the player leaves the thread).
  const ownHint = hasString(`reply.hint.${conversation}`);
  const otherHint = !ownHint && hasString("reply.hint.other") && !session.replyHintSeen.has(conversation);
  // day1-playtest-1117 R5: when the day's reply to this thread is the thing to do, its prompt
  // (`msgs.reply.prompt.d<day>`, when content has one) heads the choices; the choices are the guide
  const prompt = replyPromptKey(ctx, conversation);
  const hint = prompt ? html`<div class="hint prompt">${tr(prompt)}</div>` : ownHint ? html`<div class="hint">${tr(`reply.hint.${conversation}`)}</div>` : otherHint ? html`<div class="hint">${tr(hasString(`reply.hint.other.${conversation}`) ? `reply.hint.other.${conversation}` : "reply.hint.other")}</div>` : null; // a thread with three replies says three (Dad's chat)
  const chips = items
    .filter((item) => item.kind !== "free")
    .map((item) => {
      const label = tr(labelKey(conversation, item.word, ctx.state.day)!);
      if (item.gone) return html`<button type="button" data-conv="${conversation}" class="chip gone" data-action="gone" data-word="${item.word}">${label}</button>`;
      return html`<button type="button" data-conv="${conversation}" class="${cls("chip", item.kind === "object" && "lent", session.selected === item.word && "on")}" data-action="chip" data-word="${item.word}"${gone ? html` disabled` : null}>${label}</button>`;
    });
  const free = items.some((item) => item.kind === "free" && !item.gone);
  const ownInput = inInputText({ conversation, state, clock: session.clock });
  let kbd: SafeHtml | null = null;
  if (gone) kbd = html`<div class="kbd">${tr("msgs.input.disabled")}</div>`;
  else if (ownInput !== null) kbd = html`<div class="kbd" data-own-input>${fillPlaceholders(ownInput, state.names)}</div>`;
  else if (free) kbd = html`<div class="kbd"><input data-input="draft" data-focus="draft" placeholder="${t("msgs.input.free")}" value="${session.draft}"></div>`;
  const chosen = session.selected !== null && items.some((i) => i.word === session.selected && i.kind !== "free");
  // author 2026-11-11: the picked word sits in the input box, as typed, so 发送 is the next thing.
  if (kbd === null && chosen && !gone) kbd = html`<div class="kbd draft">${tr(labelKey(conversation, session.selected!, ctx.state.day)!)}</div>`;
  const canSend = !gone && (chosen || (free && session.draft.trim() !== ""));
  const inner = session.inner && !prompt
    ? html`<div class="inner">${session.inner.text !== null ? fillPlaceholders(session.inner.text, state.names) : session.inner.key ? tr(session.inner.key) : null}</div>`
    : null;
  const send = html`<button type="button" data-conv="${conversation}" class="send" data-action="send"${canSend ? null : html` disabled`}>${tr("msgs.send")}</button>`;
  // author 2026-11-16 (Windows playtest): 发送 sits at the end of the input's row, not floating after the chips.
  if (register === "ding") return html`<div class="reply">${hint}${chips}<div class="kbd-row">${kbd}${send}</div>${inner}</div>`;
  // WeChat's composer: the chips above, a tall white input, a grey Send. The row of empty tool
  // placeholders is gone until each glyph has a function (desktop-ui 2026-11-02, point 2).
  return html`<div class="reply wx-composer">${hint}<div class="chips">${chips}</div>${kbd ?? html`<div class="kbd"></div>`}${send}${inner}</div>`;
}

/** The three glyphs on the right of WeChat's conversation head (chat, call, more); decorative. */
/** A name in 朋友圈: an NPC's (Mum by her own name, not the parents' group's), or the name as written. */
function feedName(who: string): SafeHtml {
  if (who === "family") return tr("msgs.mother");
  return hasString(`msgs.${who}`) ? nameOf(who) : html`${who}`;
}

/** One post: face, name, words, the photograph (its caption on a tile until there is a picture), where, when, likes and comments. */
function feedPost(p: FeedPost, today: number): SafeHtml {
  const photo = p.photo === undefined ? null : p.img !== undefined ? html`<button type="button" class="photo-btn" data-action="photo-open" data-src="${p.img}" data-focus="photo:${p.img}"><img class="fp-photo" src="${p.img}" alt="${p.photo}" loading="lazy" draggable="false"></button>` : html`<div class="fp-photo" role="img" aria-label="${p.photo}"><span>${p.photo}</span></div>`;
  const place = p.place !== undefined ? html`<small class="fp-place">${p.place}</small>` : null;
  const likes = p.likes.length > 0 ? html`<div class="fp-likes">${p.likes.map((w, i) => html`${i > 0 ? tr("msgs.feed.sep") : ""}<b>${feedName(w)}</b>`)}</div>` : null;
  const comments = p.comments.map((c) => html`<div class="fp-c"><b>${feedName(c.who)}</b>${tr("msgs.feed.colon")}${c.text}</div>`);
  const social = likes || comments.length > 0 ? html`<div class="fp-social">${likes}${comments}</div>` : null;
  const when = p.day === today ? html`${p.t}` : dayLabel(p.day, today);
  return html`<article class="fp" data-day="${p.day}"><img class="av av-img" src="${feedFace(p.who)}" alt="" aria-hidden="true" draggable="false"><div class="fp-b"><b class="fp-who">${feedName(p.who)}</b><p class="fp-text">${p.text}</p>${photo}${place}<time class="fp-when">${when}</time>${social}</div></article>`;
}

const HEAD_GLYPHS = html`<span class="glyphs" aria-hidden="true"><i class="g chat"></i><i class="g call"></i><i class="g more"></i></span>`;

/** 消息, the personal app (WeChat desktop look): 家里 and 朋友圈. */
export function renderMessages(ctx: AppContext): { body: SafeHtml; badge: number } {
  return withWrongFace(ctx, "msgs", () => renderMessagesNow(ctx), (o) => o.body, (o, body) => ({ ...o, body }));
}

/**
 * collapse-early R2: an app drawn while its wrong face shows: the eligible avatars are marked while
 * it is drawn (the open conversation's only when it is not home's) and one of them is drawn wrong.
 */
function withWrongFace<T extends { readonly badge: number }>(ctx: AppContext, app: "msgs" | "tingtalk", draw: () => T, part: (t: T) => SafeHtml, put: (t: T, m: SafeHtml) => T): T {
  const seed = msgFaceNow(ctx.session.collapse.msg, app, ctx.state.day, ctx.nowMs);
  if (!seed) return draw();
  markFaces(true);
  try {
    const out = draw();
    return put(out, raw(wrongAvatar(part(out).value, seed)));
  } finally {
    markFaces(false);
  }
}

/** hichat-polish R2: the picture opened large over the app's window (a click anywhere, or Esc, closes it). */
function photoVeil(ctx: AppContext): SafeHtml | null {
  const src = ctx.session.photoOpen;
  return src ? html`<div class="photo-veil" data-action="photo-close"><img class="photo-big" src="${src}" alt="" draggable="false"></div>` : null;
}
/**
 * hichat-polish R3: a post is new when its (day, t) is later than the one last seen; with nothing seen yet,
 * any post of today is new. `posts` newest first (feedAt). Pure.
 */
export function feedHasNew(posts: readonly { readonly day: number; readonly t: string }[], seen: { readonly day: number; readonly t: string } | null, today: number): boolean {
  const top = posts[0];
  if (!top) return false;
  if (seen === null) return posts.some((p) => p.day === today);
  return top.day > seen.day || (top.day === seen.day && top.t > seen.t);
}
function renderMessagesNow(ctx: AppContext): { body: SafeHtml; badge: number } {
  const replies = sentReplies(ctx.startDay, ctx.events);
  const all = conversations(ctx, replies, "msgs");
  const badge = all.reduce((n, c) => n + c.unread, 0);
  const today = ctx.state.day;
  const names = ctx.state.names;
  const feedOpen = ctx.session.homeConversation === FEED;
  const active = feedOpen ? undefined : (all.find((c) => c.id === ctx.session.homeConversation) ?? all[0]);
  const search = html`<div class="wx-top"><div class="search"><i class="mag" aria-hidden="true"></i>${tr("msgs.search")}</div><span class="plus" aria-hidden="true"></span></div>`;
  // hichat-polish R3: what has been posted so far; open, the newest shown is seen (session only); closed, a
  // newer post puts an empty red dot on the row (no number, not in the dock badge)
  const posts = feedAt(today, ctx.session.clock.time, getLocale());
  if (feedOpen && posts[0]) ctx.session.feedSeen = { day: posts[0].day, t: posts[0].t };
  const fresh = !feedOpen && feedHasNew(posts, ctx.session.feedSeen, today);
  const feedRow = html`<button type="button" class="${cls("row", "wx-row", "feed-row", feedOpen && "on")}" data-action="feed"><span class="av-wrap"><span class="av feed-av" aria-hidden="true"></span>${fresh ? html`<span class="dot"></span>` : null}</span><div class="t"><div class="l1"><b>${tr("msgs.feed")}</b></div></div></button>`;
  const list = html`<div class="list wx-list">${search}${all.map((c) => wxRow(c, c.id === active?.id, today, names))}${feedRow}</div>`;

  if (feedOpen) {
    // 朋友圈 (author 2026-11-28): what everyone has posted so far, the newest first (content/feed.json).
    return { body: html`<div class="body wx">${list}<div class="conv feed"><div class="head"><b>${tr("msgs.feed")}</b>${HEAD_GLYPHS}</div><div class="feed-list">${posts.map((p) => feedPost(p, today))}</div></div>${photoVeil(ctx)}</div>`, badge };
  }
  if (!active) return { body: html`<div class="body wx">${list}<div class="conv empty"></div></div>`, badge };
  // 「群名 (N)」: who has spoken so far, and the player; none before anyone has.
  const members = speakers(active.bubbles).length;
  const count = SPEAKER_CONVERSATIONS.has(active.id) && members > 0 ? html` <small>(${members + 1})</small>` : null;
  const c: BubbleCtx = { today, names, conv: active.id, register: "wx", voice: ctx.session.voice, nowMs: ctx.nowMs };
  const conv = html`<div class="conv"><div class="head"><b>${nameOf(active.id)}</b>${count}${HEAD_GLYPHS}</div><div class="msgs">${renderBubbles(active.bubbles, c)}</div>${replyBar(ctx, active.id, "wx")}</div>`;
  return { body: html`<div class="body wx">${list}${conv}${photoVeil(ctx)}</div>`, badge };
}

/**
 * 听听 / TingTalk (tingtalk 2026-11-04): the work conversations, moved out of 工作台's 消息 pane
 * unchanged — the DingTalk list and the open one — as an app of its own.
 */
export function renderTingTalk(ctx: AppContext): { body: SafeHtml; badge: number } {
  const { pane, badge } = renderWorkMessages(ctx);
  return { body: html`<div class="body"><div class="wb-msgs">${pane}</div>${photoVeil(ctx)}</div>`, badge };
}

/** The work conversations (DingTalk register): the list and the open one (听听's body). */
export function renderWorkMessages(ctx: AppContext): { pane: SafeHtml; badge: number } {
  return withWrongFace(ctx, "tingtalk", () => renderWorkMessagesNow(ctx), (o) => o.pane, (o, pane) => ({ ...o, pane }));
}

function renderWorkMessagesNow(ctx: AppContext): { pane: SafeHtml; badge: number } {
  const replies = sentReplies(ctx.startDay, ctx.events);
  const all = conversations(ctx, replies, "tingtalk");
  const badge = all.reduce((n, c) => n + c.unread, 0);
  const today = ctx.state.day;
  const names = ctx.state.names;
  // guidance R2 (G3): day 1's first open is a client on launch: no conversation is active (the right
  // pane empty) until a row is clicked (an `open conv:*` today). Days 2+ open on the boss as before.
  // (The run's first desktop visit with its coach marks done: the real first open.)
  const launch = today === 1 && ctx.session.onboard === "done" && !ctx.events.some((e) => e.kind === "open" && e.day === today && e.target.startsWith("conv:"));
  const active = launch ? undefined : (all.find((c) => c.id === ctx.session.conversation) ?? all[0]);
  const list = html`<div class="list"><div class="search">${tr("msgs.search")}</div>${all.map((c) => dingRow(c, c.id === active?.id, today, names))}</div>`;
  if (!active) return { pane: html`${list}<div class="conv empty"></div>`, badge };
  // The role line under the name (msgs.<id>.role, e.g. Vivi's 合伙人 · VP), when strings have one.
  const role = hasString(`msgs.${active.id}.role`) ? html`<small>${tr(`msgs.${active.id}.role`)}</small>` : null;
  const c: BubbleCtx = { today, names, conv: active.id, register: "ding", voice: ctx.session.voice, nowMs: ctx.nowMs };
  // R5: while a line card about this thread is up, the thread leaves room for it at the bottom
  const carded = threadCardFor(ctx.session.dialogue) === active.id;
  const conv = html`<div class="${cls("conv", "ding", carded && "carded")}"><div class="head"><b>${nameOf(active.id)}</b> ${role}</div><div class="msgs">${renderBubbles(active.bubbles, c)}</div>${replyBar(ctx, active.id, "ding")}</div>`;
  return { pane: html`${list}${conv}`, badge };
}
