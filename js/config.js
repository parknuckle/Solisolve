/* SoliSolve — all tunable values live here. */
(function (root) {
  const CONFIG = {
    startingCoins: 500,

    // Difficulty tiers by level (designed for; MVP ships levels 1–5 on tier 1).
    // Draw 1 / Draw 3 is the PLAYER's choice (Settings) and is never changed by level.
    // Draw 1 always has unlimited passes through the stock. Pass limits below apply to Draw 3 only.
    tiers: [
      // choices: reward cards per win (3 = two right + one wrong). Kept at 3 on every level by design.
      { from: 1,  to: 10,       draw3Redeals: Infinity, choices: 3 },
      { from: 11, to: 20,       draw3Redeals: 3,        choices: 3 },
      { from: 21, to: 30,       draw3Redeals: 3,        choices: 3 },
      { from: 31, to: Infinity, draw3Redeals: 1,        choices: 3 },
    ],

    // Deal difficulty. Every deal is checked winnable before it is dealt (js/dealgen.js):
    //   Easy   = a simple no-tricks player wins it
    //   Medium = a player looking a few moves ahead wins it
    //   Hard   = the full search proves a win exists (needs real skill)
    // A level in js/levels.js can override with  difficulty: 'easy' | 'medium' | 'hard'.
    // The word puzzle is the point, so Hard is a rare spice: Easy 1-10, Medium after that,
    // and a Hard level slipped in at level 30 and every 10th level after (40, 50, ...).
    difficulty: { easyThrough: 10, firstHard: 30, hardEvery: 10 },

    freeHintsPerDeal: 1,

    // Level links: adding #level15 to the game's address unlocks levels 1-15 and starts level 15
    // (only ever adds progress). Handy for helping family and testers; set false to turn off.
    levelLinks: true,

    // Level 1 beginner protection: the first N reward fans of each Level 1 game hold only correct letters.
    beginnerProtection: { levelIds: ['L001'], rewards: 1 },

    // Win a deal faster than this (seconds) to earn a Joker token. Owner will tune.
    jokerThresholdSeconds: { 1: 300, 2: 300, 3: 300, 4: 300, 5: 300, default: 240 },

    coins: {
      winSolitaire: 100,
      solvePhrase: 250,
      efficiencyBonus: 100,
      speedBonus: 100,
      threeStar: 150,
      fastWinStreak: 500,      // awarded when the fast-win streak reaches streakLength
      streakLength: 5,
    },

    score: {
      solve: 1000,
      perHiddenTile: 50,        // tiles still hidden when solved
      perRoundUnderPar: 150,
      speed: 300,
      perUnusedJoker: 200,
      perStar: 100,
    },

    prices: {
      randomLetter: 200,
      chooseLetter: 400,
      clue: 600,
      hint: 100,
      undo: 0,                  // brief lists Undo 50; free while levels 1–5 are tested. Set to 50 to charge.
      extraRedeal: 250,
    },

    // Levels live in js/levels.js (data only) and are validated on load.
    levels: [],

    shop: {
      tables: [
        { id: 'emerald', name: 'Emerald Casino', price: 0 },
        { id: 'royal',   name: 'Royal Purple & Gold', price: 500 },
        { id: 'autumn',  name: 'Autumn Forest', price: 750 },
        { id: 'beach',   name: 'Tropical Beach', price: 750 },
        { id: 'winter',  name: 'Winter Landscape', price: 750 },
        { id: 'vintage', name: 'Classic Vintage Casino', price: 1000 },
      ],
      backs: [
        { id: 'solisolve', name: 'SoliSolve Crest', price: 0 },
        { id: 'emerald',   name: 'Emerald Lattice', price: 600 },
        { id: 'midnight',  name: 'Midnight Gold', price: 900 },
      ],
    },
  };

  CONFIG.tierFor = function (level) {
    return CONFIG.tiers.find(t => level >= t.from && level <= t.to) || CONFIG.tiers[0];
  };
  /** 'easy' | 'medium' | 'hard' for a level number (or level object with an optional override). */
  CONFIG.difficultyFor = function (level) {
    const lv = typeof level === 'object' ? level : CONFIG.levels.find(l => l.n === level);
    if (lv && lv.difficulty) return lv.difficulty;
    const n = typeof level === 'object' ? level.n : level, d = CONFIG.difficulty;
    if (n <= d.easyThrough) return 'easy';
    return n >= d.firstHard && (n - d.firstHard) % d.hardEvery === 0 ? 'hard' : 'medium';
  };
  CONFIG.difficultyLabel = q => ({ easy: 'Easy', medium: 'Medium', hard: 'Hard' }[q] || q);
  CONFIG.jokerThreshold = function (level) {
    return CONFIG.jokerThresholdSeconds[level] || CONFIG.jokerThresholdSeconds.default;
  };

  root.SS_CONFIG = CONFIG;
  if (typeof module !== 'undefined') module.exports = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
