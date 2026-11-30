/* =========================================================
   Calculus Adventure - SUNKEN RUINS (sunken_level.js)
   Level 3. Load this BEFORE game.js on game_sunken.html.
   Positions are in picture pixels (the picture is 1952 x 544).
   The king and the sea guardians walk on the CONCRETE walkway (ground = its top edge).
   The water below the walkway is not walkable.
   The overworld opens this level only after the Frost Peaks are cleared.
   ========================================================= */
window.CC_LEVEL = {
  id: 'teal',
  title: 'SUNKEN RUINS',
  bg: 'assets/sunken_map.png',
  w: 1952, h: 544,
  ground: 392,                                            // top edge of the concrete walkway
  spawn: 240,                                             // start right beside the LEFT portal (also where you respawn)
  exit: [1735, 265, 90, 127],                             // the blue portal on the right = level finished
  solids: [
    [956, 118, 202, 14],                                  // mossy floating ledge (top middle)
    [1168, 218, 201, 14],                                 // mossy floating ledge (right)
    [691, 274, 199, 14]                                   // mossy floating ledge (left middle)
  ],
  boxes: [                                                // breakable boxes: x = centre, y = the surface they sit on
    { x: 900, y: 392 }, { x: 1300, y: 392 }, { x: 1060, y: 118 }, { x: 1260, y: 218 }, { x: 800, y: 274 }
  ],
  scrolls: 11,                                            // 11 scrolls fall in this level ...
  need: 7,                                                // ... and 7 must be solved to open the exit (0/7)
  waves: { 0: [ { type: 'sunkmon', n: 4 }, { type: 'sunkmon', n: 4 }, { type: 'sunkmon', n: 3 }, { type: 'sunkmon', n: 4 }, { type: 'sunkmon', n: 4 }, { type: 'sunkmon', n: 3 } ] }   // 22 enemies
};