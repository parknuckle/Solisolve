/* SoliSolve — level library. DATA ONLY: add levels here, no game code changes needed.
 *
 * Each level:
 *   id          unique, permanent (saves are keyed by it — never reuse or renumber)
 *   category    shown on the solitaire and phrase screens
 *   phrase      letters A–Z and single spaces only (any length, any number of words)
 *   environment optional theme name
 *   clue        optional, sold in the shop
 *   par         optional, deals for the efficiency bonus (default 4)
 *   speedTarget optional, seconds for the speed bonus (default 1200)
 *   difficulty  optional 'easy' | 'medium' | 'hard' — overrides the automatic difficulty for this level
 *
 * Play order is the order of this list. Every level is validated on load;
 * an invalid one is skipped with a console warning instead of breaking the game.
 */
(function (root) {
  const DATA = [
    // ---- Starter levels (original five — do not change their ids) ----
    { id: 'L001', category: 'Nature',        phrase: 'BREEZY DAY',     environment: 'Lakeside',      par: 3, clue: 'Perfect weather for flying a kite.' },
    { id: 'L002', category: 'Adventure',     phrase: 'HIDDEN PATH',    environment: 'Forest',        clue: 'A trail that not everyone can find.' },
    { id: 'L003', category: 'Travel',        phrase: 'OCEAN VIEW',     environment: 'Beach',         clue: 'What you hope to see from a seaside hotel window.' },
    { id: 'L004', category: 'Seasons',       phrase: 'HARVEST TIME',   environment: 'Autumn',        clue: 'When the farmers bring the crops in.' },
    { id: 'L005', category: 'Winter',        phrase: 'WINTER BREAK',   environment: 'Winter',        clue: 'Time off from school in the cold months.' },
    // ---- Levels 6–15 (approved 2026-12-08) ----
    { id: 'L006', category: 'Food & Drink',  phrase: 'HOT COCOA',      environment: 'Cozy Cabin',    clue: 'A warm mug on a snowy evening.' },
    { id: 'L007', category: 'Animals',       phrase: 'SLEEPY KITTEN',  environment: 'Farmhouse',     clue: 'A tiny cat that is ready for a nap.' },
    { id: 'L008', category: 'Entertainment', phrase: 'MOVIE NIGHT',    environment: 'Living Room',   clue: 'Popcorn, a comfy couch and the big screen.' },
    { id: 'L009', category: 'Sports',        phrase: 'HOME RUN',       environment: 'Ballpark',      clue: 'Over the outfield fence!' },
    { id: 'L010', category: 'Places',        phrase: 'CITY LIGHTS',    environment: 'Night Skyline', clue: 'What makes a skyline sparkle after dark.' },
    { id: 'L011', category: 'Outdoors',      phrase: 'PICNIC BASKET',  environment: 'Meadow',        clue: 'Carry your sandwiches to the park in this.' },
    { id: 'L012', category: 'Space',         phrase: 'SHOOTING STAR',  environment: 'Night Sky',     clue: 'Make a wish when you see one.' },
    { id: 'L013', category: 'Music',         phrase: 'ROCK AND ROLL',  environment: 'Concert Stage', clue: 'Elvis was crowned its king.' },
    { id: 'L014', category: 'Travel',        phrase: 'PACK YOUR BAGS', environment: 'Airport',       clue: 'What you do the night before a trip.' },
    { id: 'L015', category: 'Celebrations',  phrase: 'FIREWORKS SHOW', environment: 'Summer Night',  clue: 'A booming, colorful finale in the sky.' },
    // ---- Levels 16–30 (approved 2026-12-13) ----
    { id: 'L016', category: 'Food & Drink',  phrase: 'CHOCOLATE CAKE',   environment: 'Bakery',           clue: 'A rich dessert with frosting and candles.' },
    { id: 'L017', category: 'Animals',       phrase: 'PLAYFUL PUPPY',    environment: 'Backyard',         clue: 'A young dog that loves to fetch.' },
    { id: 'L018', category: 'Weather',       phrase: 'RAINY AFTERNOON',  environment: 'Front Porch',      clue: 'Perfect for a nap while drops tap the window.' },
    { id: 'L019', category: 'Sports',        phrase: 'SLAM DUNK',        environment: 'Basketball Court', clue: 'Two points, straight down through the hoop.' },
    { id: 'L020', category: 'Places',        phrase: 'COUNTRY ROAD',     environment: 'Rolling Hills',    clue: 'A quiet lane past farms and fields.' },
    { id: 'L021', category: 'Music',         phrase: 'FRONT ROW SEATS',  environment: 'Concert Hall',     clue: 'The closest you can get to the stage.' },
    { id: 'L022', category: 'Nature',        phrase: 'MOUNTAIN STREAM',  environment: 'Pine Forest',      clue: 'Cold, clear water tumbling over rocks.' },
    { id: 'L023', category: 'Holidays',      phrase: 'CANDY CANE',       environment: 'Winter Village',   clue: 'A striped peppermint treat hung on the tree.' },
    { id: 'L024', category: 'Travel',        phrase: 'SCENIC ROUTE',     environment: 'Coastal Highway',  clue: 'The long way, but with the best views.' },
    { id: 'L025', category: 'Entertainment', phrase: 'GAME NIGHT',       environment: 'Family Room',      clue: 'Board games, cards and snacks with friends.' },
    { id: 'L026', category: 'Food & Drink',  phrase: 'FRESH LEMONADE',   environment: 'Summer Porch',     clue: 'A sweet and sour drink on a hot day.' },
    { id: 'L027', category: 'Space',         phrase: 'FULL MOON',        environment: 'Night Sky',        clue: 'When its whole round face lights up the night.' },
    { id: 'L028', category: 'Outdoors',      phrase: 'CAMPFIRE STORIES', environment: 'Campground',       clue: 'Spooky tales told around the flames.' },
    { id: 'L029', category: 'Animals',       phrase: 'WISE OLD OWL',     environment: 'Forest at Night',  clue: 'A bird famous for being smart.' },
    { id: 'L030', category: 'Celebrations',  phrase: 'BIRTHDAY WISHES',  environment: 'Party Room',       clue: 'Made right before blowing out the candles.' },
  ];

  const DEFAULTS = { par: 4, speedTarget: 1200, environment: '', clue: '' };
  const MAX_WORD = 14;   // longest single word that still fits the phrase board on a phone

  /** Returns a list of problems; empty means the level is playable. */
  function validateLevel(lv, seenIds, P) {
    const errs = [];
    if (!lv || typeof lv !== 'object') return ['not an object'];
    if (typeof lv.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(lv.id)) errs.push('id must be letters, digits, - or _');
    else if (seenIds.has(lv.id)) errs.push(`duplicate id ${lv.id}`);
    if (typeof lv.category !== 'string' || !lv.category.trim()) errs.push('missing category');
    if (typeof lv.phrase !== 'string' || !/^[A-Z]+( [A-Z]+)*$/.test(lv.phrase)) errs.push('phrase must be CAPITAL letters A–Z with single spaces');
    if (errs.length) return errs;
    if (lv.phrase.split(' ').some(w => w.length > MAX_WORD)) errs.push(`a word is longer than ${MAX_WORD} letters`);
    const letters = P.lettersIn(lv.phrase);
    if (letters.length < 2) errs.push('needs at least 2 different letters');
    if (P.wrongPool(lv.phrase, []).length < 3) errs.push('uses too much of the alphabet to offer wrong-letter cards');
    if (lv.difficulty !== undefined && !['easy', 'medium', 'hard'].includes(lv.difficulty)) errs.push("difficulty must be 'easy', 'medium' or 'hard'");
    for (const k of ['par', 'speedTarget']) if (lv[k] !== undefined && !(lv[k] > 0)) errs.push(`${k} must be a positive number`);
    if (errs.length) return errs;
    // Prove the reward engine always deals valid cards for this phrase and the puzzle can always be completed.
    for (let seed = 1; seed <= 40; seed++) {
      const st = { revealed: [], eliminated: [] };
      for (let round = 0; round < 60 && !P.isFullyRevealed(lv.phrase, st.revealed); round++) {
        const ch = P.generateChoices(lv.phrase, st.revealed, st.eliminated, seed % 2 ? 3 : 2, seed * 101 + round);
        const bad = !ch.length || ch.some(c => st.revealed.includes(c.letter) || st.eliminated.includes(c.letter) || c.inPhrase !== letters.includes(c.letter))
          || new Set(ch.map(c => c.letter)).size !== ch.length || !ch.some(c => c.inPhrase);
        if (bad) return [`reward engine produced an invalid card set (seed ${seed})`];
        P.applyLetter(st, lv.phrase, ch[(seed + round) % ch.length].letter);
      }
      if (!P.isFullyRevealed(lv.phrase, st.revealed)) return ['puzzle could not be completed by the reward engine'];
      const j = P.jokerLetter(lv.phrase, [], [], seed);
      if (!letters.includes(j)) return ['joker produced an invalid letter'];
    }
    return [];
  }

  /** Validate the library and return the playable levels with their play number `n`. */
  function build(data, P, warn) {
    const seen = new Set(), out = [];
    for (const raw of data) {
      const errs = validateLevel(raw, seen, P);
      if (raw && typeof raw.id === 'string') seen.add(raw.id);
      if (errs.length) { (warn || console.warn)(`SoliSolve: level ${raw && raw.id} skipped — ${errs.join('; ')}`); continue; }
      out.push({ ...DEFAULTS, ...raw, n: out.length + 1 });
    }
    return out;
  }

  const API = { DATA, validateLevel, build };
  root.SS_LEVELS = API;
  if (root.SS_CONFIG && root.Phrase) root.SS_CONFIG.levels = build(DATA, root.Phrase);
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
