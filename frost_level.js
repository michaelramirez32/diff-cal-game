
/* =========================================================
   Calculus Adventure - FROST PEAKS (frost_level.js)
   Level 2. Load this BEFORE game.js on frost.html.
   Positions are in picture pixels (the picture is 1952 x 544).
   No zombies or officers here yet: waves = {} (add them later like the Lava Realm).
   The overworld only opens this level after the Lava Realm is cleared.
   ========================================================= */
window.CC_LEVEL = {
  id: 'snow',
  title: 'FROST PEAKS',
  bg: 'assets/frost_map.png',
  w: 1952, h: 544,
  ground: 480,                                            // top of the frozen floor
  spawn: 150,                                             // start next to the ice gate on the left
  exit: [1864, 294, 88, 202],                             // the ice gate on the right = level finished
  solids: [
    [455, 152, 365, 36],                                  // ice ledge (left, high)
    [1075, 258, 320, 36],                                 // ice ledge (right, high)
    [925, 418, 195, 60],                                  // crate + barrel pile (ground)
    [975, 370, 55, 48],                                   // crate on the pile
    [1025, 318, 52, 52],                                  // crate on top of that
    [495, 420, 40, 58],                                   // crate (ground, left)
    [1145, 418, 38, 60],                                  // barrel (ground)
    [1690, 430, 42, 48]                                   // crate (ground, right)
  ],
  boxes: [                                                // breakable boxes: x = centre, y = the surface they sit on
    { x: 760, y: 152 }, { x: 1150, y: 258 },
    { x: 680, y: 480 }, { x: 1600, y: 480 }
  ],
  scrolls: 8,                                             // 8 scrolls fall in this level ...
  need: 5,                                                // ... and 5 must be solved to open the exit (0/5). The 3 spare ones are for the scrolls you lose (time up)
  waves: { 0: [ { type: 'zombie', n: 4 }, { type: 'officer', n: 2 }, { type: 'zombie', n: 5 }, { type: 'officer', n: 3 }, { type: 'zombie', n: 4 } ] }   // 18 enemies = lots of coins
};