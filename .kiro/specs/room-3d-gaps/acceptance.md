# room-3d-gaps — acceptance

Build: `room-3d-gaps` on `main` (the commit that adds this file). Jump addresses are dev-only
(`import.meta.env.DEV`); on the deployed build they are ignored and guest play / `?day=N` are
unchanged. The **seen** frames are left empty for Claude (headless Chrome): drop one real-browser
page per row into `.kiro/specs/room-3d-gaps/acceptance/`, under 200 KB, with no failed request.

The frame views are days 10–17, day beats only (nights stay photographs).

## R1 · The delivery at the door
- **reach**: `/?day=12&view=door&door=holding` — the hand through the gap holding the bag.
  - `/?day=12&view=door&door=chainOpen` — the door ajar on its chain, no hand yet.
  - `/?day=12&view=door&door=onDesk` — the bag set down on the floor inside the door.
  - `/?day=12&view=door&door=holding&bleed=1` — the bleeding hand (darkened, wet).
- **scene**: the code-built door wall; the chain across the ajar gap; a plain paper takeaway bag.
- **beat**: click the hand / the bag → runs the next `loop-door` step (same as the photo's door-spot).
- **seen**: `acceptance/r1-hand-and-bag.jpg`, `acceptance/r1-bleeding-hand.jpg` (Claude, headless Chrome on Metal, 2026-12-01). Changed in the browser pass: the leaf and its hardware now turn together on the hinges (`setDoorAjar`, the chain pulls straight); the hand is a dark sleeve out of the gap with a bare wrist and hand; while the door is open the camera walks up to it (`spot: "door"`, knob side, `SPOTS.door.yaw`), because from where the player stands the knob side is at the picture's edge. The jump now orders and delivers lunch and sets 12:30 (已送达 is read off the clock); `&bleed=1` writes a valid chat event.

## R2 · The lock
- **reach**: `/?day=12&view=door` — the latch / slide-bolt / chain plate on the door's west side.
- **scene**: the door wall; hovering the lock shows its chip.
- **beat**: click the lock → the same `room-look lock` inner line as the photo.
- **seen**: the plate is on the door in `acceptance/r1-hand-and-bag.jpg`; the pick is test-covered.

## R3 · Today's meal on the window table
- **reach**: `/?day=12&view=window&meal=there` — the meal on the folding table, delivered, uneaten.
  (Without `&meal=`, the table is empty: the room is told `mealState:"none"`.)
- **scene**: the window wall; the meal sits on the folding table only because the game says it is there.
- **beat**: click the meal → `meal-table` (the close-up), as the photo's meal slot does.
- **seen**: `acceptance/r3-meal-on-table.jpg`. (The "下午 09:03" in the corner is the dev jump's pickup with the clock left at 09:03.)

## R4 · The chair
- **reach**: `/?day=12&view=room` — the desk chair in the room.
- **scene**: the desk wall; the chair's chip on hover.
- **beat**: click the chair → `view desk` (sit at the desk), as `PROXIES.chair` does.
- **seen**: `acceptance/r4-room-chair-and-tower.jpg`; the pick is test-covered.

## R5 · Lying, looking up
- **reach**: `/?day=12&view=lying` — the ceiling from the pillow (camera `face:"up"`).
- **scene**: the code-built ceiling and the light; the collapse on it follows `dayLook` like the walls.
- **beat**: the 起床 / rise pill and the ceiling-lamp hit work as on the photo; the night's 睡 dialogue is unchanged.
- **seen**: `acceptance/r5-lying-ceiling.jpg`. Changed: the first aim (yaw −π/2, pitch 1.38) looked into the bare corner; now yaw 2.44, pitch 0.86, toward the dish.

## R6 · The endings' figures on the bed
- **reach**: `/?day=12&view=bed&figures=good+bad` — a figurine for each ending reached.
  - `/?day=12&view=room&figures=good+survive+warm+collapse+bad` — all five, seen from the room wall.
  - `/?day=12&view=bed` (no `&figures=`) — nothing on the bed (none reached).
- **scene**: small original collectible figurines standing on the bed, one colour per ending.
- **beat**: click a figurine → `figure-open` for that ending (the ending's card), as `figuresLayer` does.
- **seen**: `acceptance/r6-figures-on-bed.jpg`. Changed: the primitive figurines were replaced by the endings' own figure pictures (`/room/fig_<kind>.png`, as the photo shows) standing as cards that face the eye, 20 cm, kept out of the occlusion pass (they drew black blocks), row moved toward the foot.

## Checks (all green at the commit)
- `npx tsc --noEmit` — clean.
- `npm run validate` — clean.
- `npx vitest run --maxWorkers=3` — 238 files, 2898 tests pass.
- New tests: `tests/room3d-gaps.test.ts` (the picks, the door/meal fields, the lying frame, the posts, DOM routing). `tests/room3d-room.test.ts` updated: `lying` is now a frame view (R5).

## Notes for Claude / the browser pass
- The 3D geometry (the hand, the bag, the chain-ajar, the figurines, the up camera) was written blind
  (no browser here); positions and proportions likely need tuning. Least sure: the hand/bag placement
  in the door gap, the figurine scale/placement on the blanket, and the `up` camera framing.
- The bleeding hand uses a dark wet flesh material (`0x5c2a30`), not bright paint; adjust to match the
  room's flesh palette if it reads wrong.
- Figurine colours are rough stand-ins (`room3d/things/figures.js` `COLOR`); match them to the ending pictures.
- The spec's face numbers (窗 1 / 床 3) differ from `room.js` FACES (床 1 / 窗 3); the code follows
  room.js (see `.kiro/specs/room-3d-room/design.md`). `face:"up"` is the new ceiling camera.


## Also fixed in the browser pass
- A guide chip (开机) floated at the tower's place on every facing: the room answered `locate` before its camera had moved to the new wall. `setFace` now marks the camera dirty until the next frame, and `where` says `moving` meanwhile (the game asks again).
