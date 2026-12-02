# desktop-shell · design

Same shape as the author's drago shell (`/Users/aisandbox/Documents/drago/desktop/main.mjs`); no drago
game code. Everything is additive: the web build never loads `desktop/` and the game-side module is a
no-op without the bridge.

## Files

| file | what it is |
|---|---|
| `desktop/main.mjs` | Electron main process: the window, the `app://` scheme, the save file, single instance, the `NT_SHOT` self-check |
| `desktop/preload.cjs` | sandboxed preload; exposes only `window.ntDesktop.save.read/write` |
| `desktop/save-file.mjs` (+ `.d.mts`) | pure choice of the save text: main file, else the backup, else nothing (shared with the tests) |
| `src/desktop/save-bridge.ts` | game side: collect / parse / merge the `nt_*` keys; seed `localStorage` from the file, mirror writes back |
| `src/desktop/boot-save.ts` | the first import of `src/main.ts`: runs the bridge before anything reads `localStorage` |
| `script/tools/nt-shot.sh`, `nt-shot-newrun.js` | the acceptance captures through `NT_SHOT` |

## R1 · the window
- `app://game/…` is registered privileged (standard, secure, fetch, stream) and served from `dist/` with a
  path check; the game's absolute paths (`/room/…`, `/npc/…`) and the room iframe
  (`/room3d/index.html`) and its module imports resolve under it.
- **Electron 45** (as drago). Electron 33 was tried first: its Chromium has no `moveBefore`, so the game's
  kept iframes (`keepframes.ts`) reloaded on every render and the 3D room never kept its `ready`. Chromium
  in Electron 45 has `moveBefore`, as the browsers the web build is played in do.
- 1600 × 900, resizable (min 960 × 540); the game's own letterbox. F11 / Alt+Enter toggle full screen.
  `Menu.setApplicationMenu(null)` on Windows / Linux; macOS keeps Electron's default app menu (Quit).
- `autoplayPolicy: "no-user-gesture-required"`: audio without a click. Title "NOT TODAY"; icon
  `public/icon-512.png` (existing art).

## R2 · saves
- Keys: everything with the `nt_` prefix, except the transient `.tmp`. Found by search: `nt_run`,
  `nt_profile` (holds the Kurogotchi and the look), their `.bak` mirrors (state/slot.ts), `nt_guest`,
  `nt_hints`, `nt_muted`, `nt_kuro_at`, `nt_place`, `nt_lang`, `nt_coat`. The prefix rule means a key added
  later is saved without touching this module.
- File: `<userData>/save/not-today-save.json`, one JSON object `{ key: string }`. Write = temp file →
  copy the current file to `not-today-save.bak.json` → rename. A write whose text is not a JSON object is
  refused. Read = the main file if it parses to an object, else the backup, else nothing (a fresh start).
- Boot: the file's keys are written into `localStorage` (the file wins), then `setItem` / `removeItem` are
  wrapped so every `nt_*` change sends the whole snapshot to the file. Closing the window therefore loses
  nothing (R4).
- `userData` (packaged): macOS `~/Library/Application Support/NOT TODAY/`, Windows `%APPDATA%\NOT TODAY\`.
  Unpackaged (`npm run desktop`) Electron names it after the package: `…/not-today-game/`.

## R3 · network calls and what they do offline
All of them live in `src/net/supabase.ts` (plus the profile sync in `src/ui/profile-sync.ts`). The client
is created lazily and only when `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` were set at build time;
every call is in a `try` and returns a plain value.

| call | what it does | offline |
|---|---|---|
| `whoami` → `auth.getSession` | the title reads the stored session | reads local storage, no request; no session → the login card on 新游戏 |
| `login` → `signInWithPassword`, `register` → `signUp` | the login card | the request fails → the card's error; **new**: with `navigator.onLine` false the card says `auth.offline` and 登录 / 注册 are disabled, 游客 stays |
| `bindEmail` → `updateUser` / `signInWithOtp` | 绑定邮箱 in settings | returns `"error"`, the row says so |
| `signIn` → `signInAnonymously`, `profiles.upsert` | at 开始 / 继续 | returns false; the run goes on locally |
| `pullProfile` / `pushProfile` (`profile-sync.ts`) | the cross-device profile | `"offline"` / a warning; the local profile stands |
| `pullRun` / `pushRun`, `decide` | the cloud copy of the run | `"offline"` → `syncDecision` keeps the local run |
| `pushJudgement` | Kuro's assessment rows | a warning, nothing else |
| `functions.invoke("kuro-chat")` (timeout) | Kuro's online answer | throws → the client's deterministic Kuro and the scripted lines, as on the web when a request fails |
| `logout` → `signOut` | settings | the local session is dropped |

No analytics calls exist. Fonts, images, sounds and the room are local files (`app://`).

## R4 · quitting
- 关机 / the endings are the game's and unchanged. Saves are written through on every change, so closing
  the window (or Cmd+Q) quits with the save already on disk.
- `app.requestSingleInstanceLock()`; a second launch focuses (and restores) the first window.

## R5 · packages
- electron-builder (drago's ecosystem, one config in `package.json`, builds a macOS zip and a Windows zip
  from one command without code signing). Output `release/` (git-ignored). `desktop:dist` makes both;
  `desktop:dist:mac` makes the macOS zip only.

## The self-check (`NT_SHOT`)
`NT_SHOT=<file>` opens the window hidden, waits until `#app` has content, every `<img>` has loaded, the
fonts are in and any shown room frame has said `ready`; runs `NT_EVAL` (awaited); waits 1.4 s for an
entrance to settle; saves one JPEG (1600 px wide, under 200 KB) and quits. `NT_QUERY` is the jump
(`day=12&view=door`). A throwaway `userData` unless `NT_USERDATA` names one (the restart check).
`NT_OFFLINE=1` cuts the window's network. The page's console and every failed request are printed.
