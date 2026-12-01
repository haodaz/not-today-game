# desktop-shell — NOT TODAY as a desktop program (first step toward Steam)

Branch: **`steam`** only (folder `/Users/aisandbox/Documents/holloween/nt-steam`, a worktree of the same repo).
Never commit to `main`: `main` is the Kiroween submission and auto-deploys to the web. The web build must keep
working exactly as now (`npm run dev`, `npm run build`, Vercel); everything here is additive.

Reference: the author's other game already has a working Electron shell — read
`/Users/aisandbox/Documents/drago/desktop/main.mjs` and its `package.json` scripts (`desktop`, `desktop:dev`,
`"main"`, the `app://` scheme rooted at `dist/`, the atomic JSON save with a backup, the `DRAGO_SHOT` self-check).
Follow the same shape; do not copy drago's game code. Read `.kiro/steering/acceptance.md` (every spec ends with a
playable acceptance capture).

## R1 · The window
- `npm run desktop` builds and opens the game in its own window; `npm run desktop:dev` loads the Vite dev server.
- Assets load from `dist/` through a privileged `app://` scheme (the game uses absolute paths like `/room/…`,
  `/npc/…`, `/room3d/index.html` in an iframe — the iframe and its module imports must load too).
- Default 1600 × 900 content size, resizable, keeps the game's own letterboxing; F11 and Alt+Enter toggle full
  screen; no menu bar on Windows/Linux (macOS keeps the standard app menu with Quit).
- Audio plays without a click (the browser's autoplay gate does not apply in the shell).
- The title is "NOT TODAY"; the app icon reuses an existing image from `public/` (no new art).

## R2 · Saves on disk
- Today the game keeps its state in `localStorage` (`nt_run`, `nt_profile`, `nt_muted`, `nt_guest`, the coat, the
  layout and the other `nt_*` keys — find them all with a search, do not guess). In the shell these keys are also
  written to one JSON file under `<userData>/save/not-today-save.json`, atomically with a `.bak`, as drago does.
- At start the shell puts the file's keys back into `localStorage` before the game reads them, so a reinstall or a
  Steam Cloud sync of that folder brings the run back. A damaged file falls back to the backup; both damaged →
  a fresh start, never a crash.
- The bridge is a preload script exposing a tiny API (e.g. `window.ntDesktop.save.read/write`); the game side is
  one small module that does nothing when the API is absent (the web build).

## R3 · Offline
- The game must start and play day 1 → day 18 with no network.
- Sign-in (Supabase) needs the network: the title page's login-first rule stays (email login or 游客 / guest), but
  offline the login card says plainly that signing in needs a connection and guest play is offered; no spinner
  that never ends. This line is new text: add it to `content/strings/zh.json` and `en.json` (short, plain).
- Kuro's chat already works client-side (the deterministic core); anything that calls the network (the online
  answer, voice, analytics if any) must fail quietly offline and fall back to what the web build does when a
  request fails. List every network call you found and what it does offline in `design.md`.

## R4 · Quitting
- 关机 / the game's own way out ends the run as now; closing the window saves first (R2) and quits.
- A second instance does not start (focus the first window instead).

## R5 · Packages
- `npm run desktop:dist` makes an unsigned Windows build (zip or NSIS) and an unsigned macOS build (dmg or zip)
  with electron-builder (or Electron Forge if you prefer; say which and why). No code signing, no Steamworks
  SDK yet (a later spec). Output goes to `release/` (git-ignored).
- The repo's licence lines (README: code MIT; story and art CC BY-NC-ND) are not changed by this spec.

## Not in this spec
- Steamworks (overlay, achievements, cloud config), controller support, settings for resolution, any change to
  the game's look, lines or rules, any paid generation.

## Acceptance
For each R the player can see, per `.kiro/steering/acceptance.md`: build, how to reach it, scene, beat, and a frame.
Add a self-check like drago's: `NT_SHOT=<file.png>` (optionally `NT_QUERY=` for `?day=N…` dev jumps in a dev
build, `NT_EVAL=` JavaScript run before the frame) saves one frame once the page is ready, then quits, using a
throwaway `userData` so a check never touches a real save. Put frames (< 200 KB each) in
`.kiro/specs/desktop-shell/acceptance/`: the title page in the window, day 1 lying in bed, the 3D room on a
late day (`NT_QUERY=day=12&view=door` in dev), a save surviving a restart (frame after relaunch), offline title.

Gates: `npx tsc --noEmit`, `npm run validate`, `npx vitest run --maxWorkers=3` green; new tests for the save
bridge's pure parts (merge, fallback to backup, damaged files). Commit on `steam`, push `steam`. In the chat at
the end: the scripts, where the save file lives on macOS and Windows, the network calls and their offline
behaviour, and what you could not check (for example the Windows build on this Mac).
