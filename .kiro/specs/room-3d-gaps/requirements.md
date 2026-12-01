# room-3d-gaps — what the code-built room still does not show (days 10–17)

Follows `.kiro/specs/room-3d-room/` (done, f9e1233). On days 10–17 the 房间 / 床 / 门 / 窗 views are the
code-built room (`room3d/room.js` in an iframe; `room3dWants` / `room3dOn` in `src/world/room/desk3d.ts`).
That spec's `design.md` § "Needs the room" lists what the photographs show and the room does not. The
author wants them in the room **before the Kiroween edit window closes (2026-12-04 14:00 PT)**.

Branch: **`main`** (the submitted build; it auto-deploys). Commit early, push only when everything below is
green, and keep every change limited to days 10–17 frame views: days 1–9, nights, day 18, the endings and the
final battle must look and play exactly as now. Guest play and `?day=N` on the deployed site must keep working.

Read first: `room3d/PROTOCOL.md` (the whole game ↔ room contract; a new field or reply goes on that page in the
same change, `tests/room-protocol.test.ts` checks), `room3d/things/CONTRACT.md` (a new thing = one module in
`room3d/things/`, drawn with `kit`, placed by a slot), `.kiro/specs/room-3d-room/design.md` (the R4 table: what
is photo-only now).

## R1 · The delivery at the door

On the photo door view the delivery shows as `.door-bg.chain` (the door open on its chain) and `.door-hand`
(a hand through the gap holding the bag; from its day the hand bleeds), and `door-spot` buttons run the next
`loop-door` step. On a frame view these are off and one `door` pick runs the next step.

- New Game → room fields (names are yours, put them in PROTOCOL.md): whether the door is open on the chain;
  the hand: none / holding the bag / the bleeding hand; whether the bag stands inside the door.
- The room draws: the door ajar a hand's width with the chain across the gap; a hand and wrist coming through
  holding a plain takeaway bag (paper or plastic, no logo, no text); the bleeding variant darkens and wets the
  hand with the room's existing flesh palette (not bright red paint); the bag on the floor inside the door
  once taken. Things go in `room3d/things/` per the contract.
- Picks: the hand / the bag are pickable ids that run exactly the step the photo's `door-spot` runs now
  (same `loop-door` step, same lines). The plain `door` pick keeps working when nothing is there.
- The game sends these fields from the same state the photo door view reads (no new state).

## R2 · The lock

The photo has `room-look lock`. Add a `lock` id on the door (the latch / chain plate) so a click on it runs the
same `room-look lock` as the photo. No new line.

## R3 · Today's meal on the window table

The room shows meals by `day` only. Add a field for the meal's state from the game (none / delivered and not
eaten / eaten), so the table shows today's meal only when the game says it is there; keep `eaten` working (or
fold it into the new field and update every sender). The `meal` place / pick stays.

## R4 · The chair

`PROXIES.chair` maps the photo's chair to 桌子. Add a `chair` id on the desk chair, pick → the same action
the photo's chair runs.

## R5 · Lying, looking up

The lying view (`session.view === "lying"`) is still the photograph on days 10–17. The author wants the
ceiling in the room too on those days: add a camera from the pillow looking up at the ceiling and the light
(field name yours, e.g. `face: "up"`), include `lying` in the frame views for days 10–17 by day (nights stay
photographs), and keep the 起床 / rise flow, the lying hotspots and the dialogue exactly as they work on the
photo. The collapse on the ceiling follows `dayLook` like the walls.

## R6 · The endings' figures on the bed

`figuresLayer` puts the figures of endings already reached on the bed in the photo (`ROOM_COLLECTION` rects),
`figure-open` opens one. On a frame view they are off. Send the list of figures to the room; draw each as a
small figurine standing on the bed (small, simple, clearly a collectible; one look per ending, colours from
the ending pictures); pick → the same `figure-open`. No figures reached → nothing on the bed.

## Not in this spec

- Any line, chip text or name (no new strings; reuse what the photo views use).
- Nights in 3D, day 18, days 1–9, the `table` close-up (`spot: "meal"`), the final battle, the endings.
- Paid image or video generation of any kind.
- How severe the collapse looks on days 16–17 (an open question with the author).

## Acceptance (each R)

For each requirement the player can see, write in `.kiro/specs/room-3d-gaps/acceptance.md`:
- **build**: the commit;
- **reach**: a jump address that lands on the scene (e.g. `/?day=12&view=…`; if no address reaches it,
  adding one in dev builds is part of this spec);
- **scene** and **beat**: what is on screen and what the player does;
- **seen**: one frame from a real browser page under 200 KB in `.kiro/specs/room-3d-gaps/acceptance/`.
  A frame with a failed request or a broken image is void.

Then: `npx tsc --noEmit`, `npm run validate`, `npx vitest run --maxWorkers=3` all green; new tests for the new
protocol fields and picks (pure logic where possible). In the chat at the end: what each R does, the jump
addresses, what was not checked in a real browser, and anything that had to differ from this page.
