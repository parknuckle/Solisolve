/* SoliSolve — all tunable values live here. */
(function (root) {
  const CONFIG = {
    startingCoins: 500,

    // Difficulty tiers by level (designed for; MVP ships levels 1–5 on tier 1).
    tiers: [
      // Draw 1 / Draw 3 is the PLAYER's choice (Settings) and is never changed by level.
      // easyDeals: only deal games a simple no-tricks player can win (starter levels)
      { from: 1,  to: 5,        redeals: Infinity, choices: 3, easyDeals: true },
      { from: 6,  to: 10,       redeals: 3,        choices: 3, easyDeals: false },
      { from: 11, to: 20,       redeals: Infinity, choices: 3, easyDeals: false },
      { from: 21, to: 30,       redeals: 3,        choices: 2, easyDeals: false },
      { from: 31, to: Infinity, redeals: 1,        choices: 2, easyDeals: false },
    ],

    // Level 1 beginner protection: the first N reward fans of each Level 1 game hold only correct letters.
    beginnerProtection: { levels: [1], rewards: 1 },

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

    levels: [
      { n: 1, environment: 'Lakeside', category: 'Nature',    phrase: 'BREEZY DAY',   par: 3, speedTarget: 1200, clue: 'Perfect weather for flying a kite.' },
      { n: 2, environment: 'Forest',   category: 'Adventure', phrase: 'HIDDEN PATH',  par: 4, speedTarget: 1200, clue: 'A trail that not everyone can find.' },
      { n: 3, environment: 'Beach',    category: 'Travel',    phrase: 'OCEAN VIEW',   par: 4, speedTarget: 1200, clue: 'What you hope to see from a seaside hotel window.' },
      { n: 4, environment: 'Autumn',   category: 'Seasons',   phrase: 'HARVEST TIME', par: 4, speedTarget: 1200, clue: 'When the farmers bring the crops in.' },
      { n: 5, environment: 'Winter',   category: 'Winter',    phrase: 'WINTER BREAK', par: 4, speedTarget: 1200, clue: 'Time off from school in the cold months.' },
    ],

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
  CONFIG.jokerThreshold = function (level) {
    return CONFIG.jokerThresholdSeconds[level] || CONFIG.jokerThresholdSeconds.default;
  };

  root.SS_CONFIG = CONFIG;
  if (typeof module !== 'undefined') module.exports = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
