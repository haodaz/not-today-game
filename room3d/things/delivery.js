// The delivery at the door (room-3d-gaps R1, 2026-12-01): on a frame door view the photo's chain / hand /
// bag are off, so the room shows them. The door ajar a hand's width with the chain across the gap; a hand and
// wrist coming through holding a plain takeaway bag (no logo, no text); the bleeding variant darkens and wets
// the hand with the room's flesh (not bright paint); the bag on the floor inside the door once taken.
// Built from kit primitives only (room3d/things/CONTRACT.md). The game drives it through `setDelivery`
// (room3d/PROTOCOL.md: doorChain / doorHand / doorBag); a thing has no messages of its own.
export default {
  id: "delivery",
  slot: "delivery", // the inner face of the door; local -z reaches into the room
  build({ THREE, M, mat, box, cyl, tube, add, into }) {
    const skin = M({ color: 0xc7a688, roughness: 0.74 });               // a plain hand
    const blood = M({ color: 0x5c2a30, roughness: 0.3 });               // darkened and wet, the room's flesh
    const bagPaper = M({ color: 0xcdb085, roughness: 0.86 });           // unbleached paper, no print
    const cord = M({ color: 0xb08a58, roughness: 0.95 });               // twisted-paper handles
    const dark = M({ color: 0x050403, roughness: 1 });                  // the corridor dark through the gap
    const skinMeshes = [];
    const S = (m) => { skinMeshes.push(m); return m; };

    // the door ajar: a dark vertical sliver just inside the leaf, and the chain taut across it
    const chainG = new THREE.Group(); add(chainG); chainG.visible = false;
    into(chainG, () => {
      box(0.016, 1.9, 0.08, dark, -0.33, 1.0, -0.04, { cast: false, noEdge: true });
      cyl(0.005, 0.46, mat.brass, -0.33, 1.3, -0.03, { rz: Math.PI / 2 + 0.25, seg: 10 }); // the chain, pulled straight
    });

    // the hand and wrist, reaching in through the gap, holding a bag
    const handG = new THREE.Group(); add(handG); handG.visible = false;
    into(handG, () => {
      S(cyl(0.033, 0.18, skin, -0.3, 1.14, 0.0, { rx: Math.PI / 2 - 0.2, seg: 16 }));   // forearm through the gap
      S(box(0.085, 0.034, 0.1, skin, -0.3, 1.09, -0.12, { r: 0.012 }));                  // palm
      for (let k = 0; k < 4; k++) S(cyl(0.011, 0.075, skin, -0.33 + k * 0.022, 1.08, -0.18, { rx: Math.PI / 2 - 0.45, seg: 8 })); // four fingers, curled round the handle
      S(cyl(0.013, 0.055, skin, -0.25, 1.08, -0.13, { rz: 0.7, seg: 8 }));               // thumb
      box(0.17, 0.21, 0.11, bagPaper, -0.3, 0.95, -0.2, { r: 0.012 });                   // the bag it holds
      for (const s of [-1, 1]) tube([[-0.3 + s * 0.055, 1.06, -0.17], [-0.3 + s * 0.06, 1.12, -0.19], [-0.3 + s * 0.03, 1.12, -0.23], [-0.3, 1.07, -0.24]], 0.0028, cord);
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
