// The delivery at the door (room-3d-gaps R1, 2026-12-01): on a frame door view the photo's chain / hand /
// bag are off, so the room shows them. The door ajar a hand's width with the chain across the gap; a hand and
// wrist coming through holding a plain takeaway bag (no logo, no text); the bleeding variant darkens and wets
// the hand with the room's flesh (not bright paint); the bag on the floor inside the door once taken.
// Built from kit primitives only (room3d/things/CONTRACT.md). The game drives it through `setDelivery`
// (room3d/PROTOCOL.md: doorChain / doorHand / doorBag); a thing has no messages of its own.
export default {
  id: "delivery",
  slot: "delivery", // the inner face of the door; local -z reaches into the room
  build({ THREE, M, mat, box, cyl, ball, tube, add, into }) {
    const skin = M({ color: 0xc7a688, roughness: 0.74 });               // a plain hand
    const blood = M({ color: 0x5c2a30, roughness: 0.3 });               // darkened and wet, the room's flesh
    const bagPaper = M({ color: 0xcdb085, roughness: 0.86 });           // unbleached paper, no print
    const cord = M({ color: 0xb08a58, roughness: 0.95 });               // twisted-paper handles
    const dark = M({ color: 0x050403, roughness: 1 });                  // the corridor dark through the gap
    const skinMeshes = [];
    const S = (m) => { skinMeshes.push(m); return m; };

    // The door itself opens on its chain (room.js setDoorAjar, 2026-12-01): the leaf turns in on its hinges and
    // the chain pulls straight, so nothing of that is drawn here. `chainG` stays as an empty group for the hook.
    const chainG = new THREE.Group(); add(chainG); chainG.visible = false;

    // the hand and wrist, out of the gap on the knob side (local x ≈ -0.41, the leaf's edge once it is ajar),
    // reaching into the room at chest height and holding the bag by its handles; the bag hangs under it
    const handG = new THREE.Group(); add(handG); handG.visible = false;
    into(handG, () => {
      // forearm and wrist: a soft tube out of the dark gap, angling into the room toward the viewer's side
      // a dark sleeve out of the gap (a rider's jacket, no colours, no logo); only the wrist and the hand are bare
      const sleeve = M({ color: 0x2a2d33, roughness: 0.92 });
      tube([[-0.47, 1.165, 0.08], [-0.44, 1.16, -0.04], [-0.405, 1.145, -0.13], [-0.375, 1.135, -0.185]], 0.046, sleeve);
      box(0.1, 0.1, 0.035, sleeve, -0.372, 1.134, -0.19, { r: 0.03, ry: -0.5 });                      // the cuff
      S(tube([[-0.385, 1.135, -0.17], [-0.36, 1.128, -0.215], [-0.335, 1.12, -0.25]], 0.03, skin));   // the wrist
      S(ball(0.03, skin, -0.335, 1.12, -0.25));
      S(box(0.072, 0.032, 0.09, skin, -0.31, 1.1, -0.29, { r: 0.012, ry: -0.35 }));                     // the back of the hand
      for (let k = 0; k < 4; k++) { // fingers, hooked down round the handles: a knuckle, then the hanging part
        const fx = -0.334 + k * 0.016, fz = -0.318 + k * 0.006;
        S(ball(0.0095, skin, fx, 1.088, fz)); S(cyl(0.0085, 0.042, skin, fx, 1.064, fz - 0.006, { rx: 0.25, seg: 8 })); S(ball(0.0085, skin, fx, 1.043, fz - 0.012));
      }
      S(cyl(0.012, 0.05, skin, -0.285, 1.085, -0.27, { rz: 0.9, seg: 8 }));                             // thumb
      box(0.2, 0.24, 0.12, bagPaper, -0.31, 0.84, -0.34, { r: 0.012, ry: -0.2 });                        // the bag it holds
      box(0.2, 0.012, 0.12, M({ color: 0xb79a6e, roughness: 0.9 }), -0.31, 0.966, -0.34, { r: 0.004, ry: -0.2 }); // its folded top
      for (const s of [-1, 1]) tube([[-0.31 + s * 0.06, 0.96, -0.33], [-0.31 + s * 0.05, 1.04, -0.33], [-0.31 + s * 0.02, 1.07, -0.33], [-0.31, 1.06, -0.33]], 0.0032, cord);
    });

    // the bag, set down on the floor just inside the door
    const bagG = new THREE.Group(); add(bagG); bagG.visible = false;
    into(bagG, () => {
      box(0.18, 0.27, 0.13, bagPaper, -0.3, 0.135, -0.22, { r: 0.012 });
      for (const s of [-1, 1]) tube([[-0.3 + s * 0.055, 0.27, -0.19], [-0.3 + s * 0.06, 0.34, -0.21], [-0.3 + s * 0.03, 0.34, -0.25], [-0.3, 0.3, -0.26]], 0.0028, cord);
    });

    return {
      // room-3d-gaps R1: chain = the door ajar on its chain; hand = "none" | "bag" | "blood"; bag = on the floor
      setDelivery(chain, hand, bag) {
        chainG.visible = !!chain || hand !== "none";
        handG.visible = hand !== "none";
        for (const mesh of skinMeshes) mesh.material = hand === "blood" ? blood : skin;
        bagG.visible = !!bag;
      },
      // the hand and the standing bag run the same door step the photo's door-spot runs (pick id "door")
      picks: [{ id: "door", group: handG }, { id: "door", group: bagG }],
    };
  },
};
