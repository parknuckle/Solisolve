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
    // ---- Levels 31–45 (added 2026-12-15) ----
    { id: 'L031', category: 'Food & Drink',  phrase: 'PANCAKE BREAKFAST', environment: 'Diner',            clue: 'The first meal of the day, stacked high with syrup.' },
    { id: 'L032', category: 'Animals',       phrase: 'BUSY BUMBLEBEE',    environment: 'Flower Garden',    clue: 'A fuzzy, buzzing flower visitor that never stops working.' },
    { id: 'L033', category: 'Jobs',          phrase: 'LIGHTHOUSE KEEPER', environment: 'Rocky Coast',      clue: 'The person who keeps the light burning for passing ships.' },
    { id: 'L034', category: 'Nature',        phrase: 'AUTUMN LEAVES',     environment: 'Maple Grove',      clue: 'Red and gold, they crunch under your feet in the fall.' },
    { id: 'L035', category: 'Sports',        phrase: 'HOLE IN ONE',       environment: 'Golf Course',      clue: "A golfer's dream shot." },
    { id: 'L036', category: 'Entertainment', phrase: 'MAGIC SHOW',        environment: 'Theater',          clue: 'Rabbits, top hats and disappearing coins on stage.' },
    { id: 'L037', category: 'Travel',        phrase: 'PASSPORT STAMP',    environment: 'Customs Hall',     clue: 'Proof that you visited another country.' },
    { id: 'L038', category: 'Weather',       phrase: 'SNOW DAY',          environment: 'Snowy Street',     clue: 'When school is canceled because of the weather.' },
    { id: 'L039', category: 'Music',         phrase: 'SING ALONG',        environment: 'Karaoke Night',    clue: 'When everyone joins in on the song.' },
    { id: 'L040', category: 'Space',         phrase: 'SOLAR ECLIPSE',     environment: 'Observatory',      clue: 'When the moon blocks out the sun.' },
    { id: 'L041', category: 'Hobbies',       phrase: 'JIGSAW PUZZLE',     environment: 'Cozy Den',         clue: 'Hundreds of pieces that fit together into one picture.' },
    { id: 'L042', category: 'Outdoors',      phrase: 'FISHING TRIP',      environment: 'Quiet Lake',       clue: 'Rod, reel and a cooler, out on the water.' },
    { id: 'L043', category: 'Food & Drink',  phrase: 'ICE CREAM SUNDAE',  environment: 'Ice Cream Parlor', clue: 'Scoops topped with fudge, whipped cream and a cherry.' },
    { id: 'L044', category: 'Holidays',      phrase: 'TRICK OR TREAT',    environment: 'Haunted Street',   clue: 'What kids say at the door on Halloween.' },
    { id: 'L045', category: 'Celebrations',  phrase: 'WEDDING BELLS',     environment: 'Chapel',           clue: 'They ring when the happy couple says I do.' },

    { id: 'L046', category: 'Nature',       phrase: 'DOUBLE RAINBOW',   environment: 'Meadow',           clue: 'Two colorful arcs appear after a shower.' },
    { id: 'L047', category: 'Food & Drink', phrase: 'GRILLED CHEESE',   environment: 'Diner',            clue: 'A golden sandwich often served with tomato soup.' },
    { id: 'L048', category: 'Sports',       phrase: 'PHOTO FINISH',     environment: 'Racetrack',        clue: 'The winner is too close to call with the naked eye.' },
    { id: 'L049', category: 'Animals',      phrase: 'HERMIT CRAB',      environment: 'Tide Pool',        clue: 'It moves into a bigger shell as it grows.' },
    { id: 'L050', category: 'Travel',       phrase: 'WINDOW SEAT',      environment: 'Airplane',         clue: 'The best spot to watch the clouds from above.' },
    { id: 'L051', category: 'Hobbies',      phrase: 'PATCHWORK QUILT',  environment: 'Sewing Room',      clue: 'Scraps of fabric stitched into a warm bedcover.' },
    { id: 'L052', category: 'Outdoors',     phrase: 'SKIPPING STONES',  environment: 'Lakeside',         clue: 'A flick of the wrist sends a flat rock bouncing across water.' },
    { id: 'L053', category: 'Entertainment',phrase: 'CURTAIN CALL',     environment: 'Theater',          clue: 'The cast returns to take a bow.' },
    { id: 'L054', category: 'Food & Drink', phrase: 'BANANA SPLIT',     environment: 'Ice Cream Parlor', clue: 'Three scoops nestled between two halves of a fruit.' },
    { id: 'L055', category: 'Nature',       phrase: 'NORTHERN LIGHTS',  environment: 'Arctic Sky',       clue: 'Ribbons of color dance across the polar sky.' },
    { id: 'L056', category: 'Sports',       phrase: 'HAT TRICK',        environment: 'Ice Rink',         clue: 'One hockey player scores three goals in a game.' },
    { id: 'L057', category: 'Holidays',     phrase: 'EASTER EGG HUNT',  environment: 'Backyard',         clue: 'Children search the grass with baskets in hand.' },
    { id: 'L058', category: 'Animals',      phrase: 'HUMPBACK WHALE',   environment: 'Open Ocean',       clue: 'A giant ocean singer known for leaping out of the water.' },
    { id: 'L059', category: 'Travel',       phrase: 'ROAD TRIP',        environment: 'Highway',          clue: 'Load up the car and hit the highway for a vacation.' },
    { id: 'L060', category: 'Celebrations', phrase: 'MIDNIGHT TOAST',   environment: 'Rooftop',          clue: 'Raise a glass as the new year begins.' },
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
