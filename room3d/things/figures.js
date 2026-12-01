// The kept figures on the bed (room-3d-gaps R6, 2026-12-01): one small figurine per ending ever reached.
// On the photo bed view figuresLayer draws them; on a frame view they are off, so the room draws them here.
// Small, simple, clearly a collectible — an original little standing piece, one colour per ending (the colours
// are rough stand-ins for the ending pictures; Claude tunes them). Built from kit primitives only; no textures,
// no characters. The game sends the list through `setFigures` (room3d/PROTOCOL.md: `figures`).
const KINDS = ["bad", "survive", "warm", "good", "collapse"];
// rough colours, to be matched to the ending pictures: ash / cold blue / amber / green / deep red
const COLOR = { bad: 0x6b6e74, survive: 0x8aa0b4, warm: 0xd2a24f, good: 0x5c9a63, collapse: 0x9a3a32 };
export default {
  id: "figures",
  slot: "figures", // on the blanket near the pillow end; local +x runs the row
  build({ THREE, M, cyl, ball, box, add, into }) {
    const groups = {};
    KINDS.forEach((kind, i) => {
      const g = new THREE.Group();
      g.position.set((i - (KINDS.length - 1) / 2) * 0.075, 0, 0);
      g.visible = false;
      add(g);
      groups[kind] = g;
      const m = M({ color: COLOR[kind], roughness: 0.55 });
      into(g, () => {
        cyl(0.019, 0.01, m, 0, 0.005, 0, { seg: 16 });                 // a little base
        cyl(0.012, 0.045, m, 0, 0.032, 0, { seg: 16 });                // a tapered body
        ball(0.016, m, 0, 0.062, 0, {});                               // a round head
        // one small tell per ending so the five are not identical
        if (kind === "good") ball(0.006, m, 0, 0.082, 0.004, {});       // a small ear/crest
        else if (kind === "collapse") box(0.03, 0.006, 0.006, m, 0, 0.06, 0, { r: 0.002 }); // arms out
        else if (kind === "warm") cyl(0.02, 0.004, m, 0, 0.072, 0, { seg: 16 }); // a brim
        else if (kind === "survive") box(0.01, 0.018, 0.01, m, 0, 0.078, 0, { r: 0.003 }); // a cap
      });
    });
    return {
      // room-3d-gaps R6: show a figurine for each ending reached (ids "figure-<kind>"); none reached = nothing
      setFigures(list) {
        const reached = new Set((list ?? []).map((s) => String(s).replace(/^figure-/, "")));
        for (const kind of KINDS) groups[kind].visible = reached.has(kind);
      },
      picks: KINDS.map((kind) => ({ id: `figure-${kind}`, group: groups[kind] })),
    };
  },
};
