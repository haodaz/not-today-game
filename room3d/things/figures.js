// The kept figures on the bed (room-3d-gaps R6, 2026-12-01): one figure per ending ever reached.
// On the photo bed view figuresLayer draws the endings' own figure pictures (content/title.json `figures`,
// /room/fig_<kind>.png, cut out); the room stands the same pictures on the blanket as little upright cards that
// always face the eye, so the photo and the room show the same five things. Clicked → `figure-open`.
// The game sends the list through `setFigures` (room3d/PROTOCOL.md: `figures`).
const KINDS = ["bad", "survive", "warm", "good", "collapse"];
/** How tall a figure stands on the blanket (metres); its width follows its picture. */
const TALL = 0.2;
export default {
  id: "figures",
  slot: "figures", // on the blanket, the near side of the bed; local +x runs along the bed toward its foot
  build({ THREE, add }) {
    const groups = {};
    const loader = new THREE.TextureLoader();
    KINDS.forEach((kind, i) => {
      const g = new THREE.Group();
      g.position.set(i * 0.2, 0, (i % 2) * 0.06); // a loose row, every other one a little further in
      g.visible = false;
      add(g);
      groups[kind] = g;
      const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, alphaTest: 0.08 });
      const sprite = new THREE.Sprite(mat);
      sprite.center.set(0.5, 0.02); // standing on its feet
      sprite.scale.set(TALL, TALL, 1);
      // as the mug's steam: the occlusion / edge pass leaves a see-through card alone (else it draws a black block)
      sprite.isLine2 = true; sprite.userData.noEdge = true;
      loader.load(`/room/fig_${kind}.png`, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        mat.map = tex; mat.needsUpdate = true;
        const im = tex.image; if (im && im.height) sprite.scale.set(TALL * (im.width / im.height), TALL, 1);
      });
      g.add(sprite);
    });
    return {
      // room-3d-gaps R6: show a figure for each ending reached (ids "figure-<kind>"); none reached = nothing
      setFigures(list) {
        const reached = new Set((list ?? []).map((s) => String(s).replace(/^figure-/, "")));
        for (const kind of KINDS) groups[kind].visible = reached.has(kind);
      },
      picks: KINDS.map((kind) => ({ id: `figure-${kind}`, group: groups[kind] })),
    };
  },
};
