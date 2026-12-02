# desktop-shell · acceptance

All frames were taken through the shell's own self-check (`NT_SHOT`, `script/tools/nt-shot.sh`) in a hidden
Electron 45 window, 1600 px wide JPEG. The `seen` lines were filled by Kiro at the author's request (she
asked Kiro to capture the frames itself); the verifier may re-take them with the same commands.

- **build** (all entries): `dist/` built from **9bf260b** (`npm run build`, with `VITE_SUPABASE_URL` /
  `VITE_SUPABASE_ANON_KEY` set as the web build has them), served by `desktop/main.mjs` as committed with
  this file (the only shell change after 9bf260b is `NT_OFFLINE`, used by R3's frame alone).
- **requests**: every frame on a day with a room frame logs one or two `net::ERR_ABORTED` for
  `app://game/room3d/index.html?embed=1&day=N`. Those are the game's own kept-iframe copies being
  superseded (`src/world/desktop/keepframes.ts`: each render parses a copy and the kept frame takes its
  place), not a failed asset; the frame that stays loads and says `ready`. No other request failed in
  these five frames.

### R1 · the game opens in its own window
- build: 9bf260b
- reach: `script/tools/nt-shot.sh "$PWD/.kiro/specs/desktop-shell/acceptance/r1-title.jpg"`
- scene: the title page, in the NOT TODAY window
- beat: the title fills the window at 1600 × 900 with the game's own picture; the menu and the room photo load
- seen: yes · acceptance/r1-title.jpg · no failed requests

### R1 · day 1 starts lying in bed
- build: 9bf260b
- reach: `script/tools/nt-shot.sh "$PWD/.kiro/specs/desktop-shell/acceptance/r1-day1-lying.jpg" "day=1&view=lying"`
- scene: day 1, morning, the ceiling from the bed
- beat: the ceiling, the day card (Day 1 · Morning), Kuro's first line and the Get up pill, as in the browser
- seen: yes · acceptance/r1-day1-lying.jpg · two aborted room-iframe copies (see above), nothing else

### R1 · the 3D room loads in the window (its iframe and module imports through app://)
- build: 9bf260b
- reach: `script/tools/nt-shot.sh "$PWD/.kiro/specs/desktop-shell/acceptance/r1-room3d-day12-door.jpg" "day=12&view=door"`
  (a production jump; no dev server needed)
- scene: day 12, morning, the door wall
- beat: the code-built room shows the door wall (the coat, the chain on the door), with the HUD over it
- seen: yes · acceptance/r1-room3d-day12-door.jpg · one aborted room-iframe copy (see above), nothing else

### R2 · a save survives a restart
- build: 9bf260b
- reach: two launches on one user-data folder:
  1. `script/tools/nt-shot.sh /tmp/run1.jpg "" /tmp/nt-restart-check "$(cat script/tools/nt-shot-newrun.js)"` —
     新游戏 → 游客 → the dice → 开始; the shell writes `/tmp/nt-restart-check/save/not-today-save.json`
     (`nt_run` day 1, `nt_guest`)
  2. `script/tools/nt-shot.sh "$PWD/.kiro/specs/desktop-shell/acceptance/r2-save-after-relaunch.jpg" "" /tmp/nt-restart-check`
- scene: the title page after the relaunch
- beat: the menu offers Continue · Day 1 and the badge says Guest: the run came back from the file on disk
- seen: yes · acceptance/r2-save-after-relaunch.jpg · no failed requests

### R2 · damaged save files, fallback to the backup
- beat: none (test: tests/desktop-save.test.ts)

### R3 · offline, the title says signing in needs a connection
- build: 9bf260b (shell with `NT_OFFLINE`)
- reach: `NT_OFFLINE=1 script/tools/nt-shot.sh "$PWD/.kiro/specs/desktop-shell/acceptance/r3-offline-title.jpg" "" "" 'document.querySelector("[data-action=title-new]").click(); await new Promise((r) => setTimeout(r, 1500));'`
- scene: the title page, the account card after New game, with no connection
- beat: the card says that signing in needs a connection and that the player can play as a guest; Register is greyed out; Continue as a guest works
- seen: yes · acceptance/r3-offline-title.jpg · the network is cut on purpose; the page's own files all loaded

### R3 · day 1 → 18 with no network
- beat: none in a frame. Every network call is listed with its offline result in design.md; all are in `try`
  and fall back as on the web. Not walked end to end offline in the shell.

### R4 · one instance; closing saves
- beat: none in a frame (a second launch focuses the first window: `requestSingleInstanceLock`; the save is
  written through on every change, which R2's restart frame shows)

### R5 · packages
- beat: none (`npx electron-builder --mac zip` on 2026-12-02, from the 9bf260b dist: `release/NOT TODAY-0.0.0-arm64-mac.zip`
  589 MB, the app 829 MB unpacked; the packaged app opened the title and the day-12 door room through
  NT_SHOT; `release/` deleted afterwards). Windows not built.
