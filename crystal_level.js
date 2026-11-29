/* =========================================================
   Calculus Adventure - CRYSTAL CAVERN (crystal_level.js)
   Level 4. Load this BEFORE game.js on crystal.html.
   Positions are in picture pixels (the picture is 1952 x 544).
   Waves 1-3: demons. Wave 4: the CRYSTAL LORD (final boss).
   Before the boss shows up: the boss awakens on the map, then the story plays.
   The overworld opens this level only after the Sunken Ruins are cleared.
   ========================================================= */
window.CC_LEVEL = {
  id: 'purple',
  title: 'CRYSTAL CAVERN',
  bg: 'assets/crystal_map.png',
  w: 1952, h: 544,
  ground: 440,                                            // the stone floor with the purple glow line
  spawn: 380,                                             // start on the floor, next to the left gate
  exit: [1725, 185, 75, 245],                             // the blue gate on the right = level finished
  solids: [
    [675, 172, 331, 14],                                  // high shelf (top middle)
    [1021, 250, 149, 12],                                 // shelf (right)
    [750, 362, 321, 12]                                   // low shelf (middle)
  ],
  boxes: [                                                // breakable boxes: x = centre, y = the surface they sit on
    { x: 760, y: 172 }, { x: 1150, y: 250 }, { x: 1000, y: 362 },
    { x: 560, y: 440 }, { x: 1300, y: 440 }
  ],
  scrolls: 10,                                            // 10 scrolls fall in this level ...
  need: 8,                                                // ... and 8 must be solved to open the exit (0/8)
  waves: { 0: [
    { type: 'demon', n: 3 },
    { type: 'demon', n: 4 },
    { type: 'demon', n: 4 },
    { type: 'boss',  n: 1 }                                // wave 4 = the CRYSTAL LORD, the final boss
  ] },
  story: [                                                // shown after the boss awakens, before it appears (one panel per click)
    { title: 'CRYSTAL CAVERN', text: 'Deep beneath these caves, something ancient has been sleeping for centuries. The world has long forgotten it.' },
    { title: 'THE CRYSTAL LORD', text: 'They call him the Crystal Lord. The crystal crown on his head feeds him power that never runs out.' },
    { title: 'WHY HE IS SO STRONG', text: 'He is the strongest being in this kingdom. Every demon in these caves was born from his power.' },
    { title: 'WHY HE MUST BE DEFEATED', text: 'When he fully wakes, darkness will swallow every land. Only a brave hero can stop him before it is too late.' },
    { title: 'THE BATTLE', text: 'Defeat him before his power is complete. Sharpen your blade, steady your mind, and fight!' }
  ]
};