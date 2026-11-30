/* =========================================================
   Calculus Adventure - CRYSTAL CAVERN (crystal_level.js)
   Level 4. Load this BEFORE game.js on crystal.html.
   Positions are in picture pixels (the picture is 1952 x 544).
   Waves 1-3: demons. Wave 4: the NECROMANCER (final boss).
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
    { type: 'crystal', n: 3 },
    { type: 'demon', n: 4 },
    { type: 'demon', n: 4 },
    { type: 'boss',  n: 1 }                                // wave 4 = the NECROMANCER, the final boss
  ] },
  story: [
    {
      title: 'CRYSTAL CAVERN',
      text: 'Deep beneath the Crystal Cavern, the final realm of the kingdom, an ancient evil has been waiting in the darkness for centuries.'
    },
    {
      title: 'THE NECROMANCER',
      text: 'The one who awaits is the Necromancer, a powerful dark sorcerer who commands the forces of darkness and seeks to conquer the entire kingdom.'
    },
    {
      title: 'HIS DARK ARMY',
      text: 'The demons guarding the Crystal Cavern are his summoned servants. They protect the remaining scrolls and obey his every command.'
    },
    {
      title: 'WHY HE MUST BE DEFEATED',
      text: 'The Necromancer is the source of the darkness spreading across every realm. If he is not stopped, the entire kingdom will fall under his control forever.'
    },
    {
      title: 'THE FINAL BATTLE',
      text: 'Defeat the demons, collect the remaining scrolls, and open the blue gate. Face the Necromancer and destroy his dark power once and for all. The fate of the kingdom is in your hands!'
    }
],
  ending: [                                               // shown the moment the FINAL boss (the Necromancer) falls
    {
      title: 'THE NECROMANCER IS DEFEATED',
      bg: 'map',
      text: 'With his final breath, the Necromancer falls to the ground. His dark magic disappears, his evil crown shatters, and the darkness that once protected him is gone forever.'
    },
    {
      title: 'THE END OF THE DARK ARMY',
      bg: 'map',
      text: 'Without the Necromancer, his summoned demons lose their power. One by one, they disappear into the shadows, and the Crystal Cavern finally becomes silent and peaceful.'
    },
    {
      title: 'LIGHT RETURNS TO THE KINGDOM',
      bg: 'world',
      text: 'The dark clouds slowly fade away. The corrupted lands become beautiful again, the rivers shine, and sunlight returns to every corner of the kingdom.'
    },
    {
      title: 'THE HERO RETURNS',
      bg: 'world',
      text: 'After conquering every realm, collecting the ancient scrolls, and defeating the greatest evil, the King returns as a true hero. The people welcome him with joy and gratitude.'
    },
    {
      title: 'A NEW ERA BEGINS',
      bg: 'world',
      text: 'The kingdom is finally free. Peace has returned, and the darkness is nothing but a distant memory. The King has saved his people, and his legend will live forever.'
    },
    {
      title: 'THE END.',
      bg: 'world',
      text: ''
    }
  ]
};