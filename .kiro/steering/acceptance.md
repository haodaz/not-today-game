---
inclusion: always
---

# Acceptance: every spec ends with a playable capture

Green tests say the code does what the code says. They do not say what the player saw. From 2026-11-29 a spec is closed only when its folder holds a capture that someone else can replay.

## What a capture is

One file, `.kiro/specs/<spec>/acceptance.md`, with one entry per player-visible requirement:

```
### R3 · the ending card shows its picture
- build: 8bee866 (dist-dev, built 2026-11-29)
- reach: /?lang=zh&day=18&boss=survive&seed=found:all,recognised:all,affinity:95&endpage=lines, then press on to the card
- scene: the ending card of 回到未来（或许是最后一次）
- beat: the picture fills the left of the card; the name and one paragraph sit on the right
- seen: yes · acceptance/r3-card.jpg · no failed requests
```

- **build**: the commit the page was built from. A capture of an older build does not count for a newer one.
- **reach**: a jump address (`?day=N`, `&seed=`, `&boss=`, `&endpage=`, `&beat=`) or a saved event log, so the scene opens in under a minute. If no jump reaches the scene, adding one is part of the spec.
- **scene**: where the player is, in the game's own words.
- **beat**: what the player must see or be able to do, copied from the requirement. One sentence, in the player's terms, never in the code's.
- **seen**: yes or no, the frame's path, and whether any request failed.

## Who writes which line

- `scene` and `beat` come with the requirement. They are written before the code.
- Kiro fills `build` and `reach` when it finishes the job, and says in its report which requirements have no jump yet.
- The verifier opens the address in a real page, looks, and fills `seen`. Kiro never fills `seen`.

## What makes a capture void

- Any failed request or broken image on the page at the moment of the frame. (2026-11-28: a walk of all eighteen days kept running after its server had stopped; its last frames showed an ending card with no picture, and the game was fine.) The verifier checks that every `<img>` on the page has loaded and that the server answers, before the frame is taken.
- A frame taken while an entrance animation is still running.
- A frame from a different build than the one named.
- A beat that was rewritten after the frame to match what the frame shows.

## Size

One frame per beat, JPEG, 1600 px wide, under 200 KB, in `.kiro/specs/<spec>/acceptance/`. No videos in the repository.

## What does not need one

Requirements with nothing for the player to see (a loader's strictness, a state property). Their proof stays a test; the entry says `beat: none (test: tests/<file>)`.
