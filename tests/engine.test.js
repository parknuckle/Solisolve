// Run: node tests/engine.test.js
const assert = require('assert');
global.window = undefined;
const C = require('../js/config.js');
const S = require('../js/solitaire.js');
const P = require('../js/phrase.js');
const LV = require('../js/levels.js');
const V = require('../js/solver.js');
const DG = require('../js/dealgen.js');   // fills C.levels from the validated library
global.SS_CONFIG = C; global.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
const Store = require('../js/storage.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok -', name); };

t('deal has 52 unique cards, 28 in tableau, 24 in stock', () => {
  const g = S.newGame(42);
  const all = [...g.stock, ...g.tableau.flat()];
  assert.strictEqual(all.length, 52); assert.strictEqual(new Set(all.map(c => c.id)).size, 52);
  assert.strictEqual(g.stock.length, 24);
  g.tableau.forEach((col, i) => { assert.strictEqual(col.length, i + 1); assert.ok(col[i].up); col.slice(0, -1).forEach(c => assert.ok(!c.up)); });
});
t('deals are deterministic by seed', () => assert.deepStrictEqual(S.newGame(7).tableau, S.newGame(7).tableau));
t('foundation needs ace, then same suit ascending', () => {
  const g = S.newGame(1); g.foundations = [[], [], [], []];
  assert.ok(S.canPlace(g, [{ suit: 'H', rank: 1, up: true }], { type: 'foundation', idx: 0 }));
  assert.ok(!S.canPlace(g, [{ suit: 'H', rank: 2, up: true }], { type: 'foundation', idx: 0 }));
  g.foundations[0] = [{ suit: 'H', rank: 1, up: true }];
  assert.ok(S.canPlace(g, [{ suit: 'H', rank: 2, up: true }], { type: 'foundation', idx: 0 }));
  assert.ok(!S.canPlace(g, [{ suit: 'D', rank: 2, up: true }], { type: 'foundation', idx: 0 }));
});
t('tableau alternates colour, descends; only kings on empty', () => {
  const g = S.newGame(1); g.tableau[0] = [{ suit: 'S', rank: 8, up: true }]; g.tableau[1] = [];
  assert.ok(S.canPlace(g, [{ suit: 'H', rank: 7, up: true }], { type: 'tableau', col: 0 }));
  assert.ok(!S.canPlace(g, [{ suit: 'C', rank: 7, up: true }], { type: 'tableau', col: 0 }));
  assert.ok(!S.canPlace(g, [{ suit: 'H', rank: 6, up: true }], { type: 'tableau', col: 0 }));
  assert.ok(S.canPlace(g, [{ suit: 'H', rank: 13, up: true }], { type: 'tableau', col: 1 }));
  assert.ok(!S.canPlace(g, [{ suit: 'H', rank: 12, up: true }], { type: 'tableau', col: 1 }));
});
t('moving uncovers the next card; undo restores', () => {
  const g = S.newGame(1);
  g.tableau[0] = [{ id: 'S8', suit: 'S', rank: 8, up: true }];
  g.tableau[1] = [{ id: 'C2', suit: 'C', rank: 2, up: false }, { id: 'H7', suit: 'H', rank: 7, up: true }];
  const before = JSON.stringify(g.tableau);
  assert.ok(S.move(g, { type: 'tableau', col: 1, index: 1 }, { type: 'tableau', col: 0 }));
  assert.ok(g.tableau[1][0].up); assert.strictEqual(g.tableau[0].length, 2);
  S.undo(g); assert.strictEqual(JSON.stringify(g.tableau), before);
});
t('draw-1 stock and unlimited recycle', () => {
  const g = S.newGame(3);
  for (let i = 0; i < 24; i++) assert.ok(S.drawStock(g));
  assert.strictEqual(g.waste.length, 24); assert.ok(S.drawStock(g)); assert.strictEqual(g.stock.length, 24); assert.ok(g.stock.every(c => !c.up));
});
t('limited redeals are enforced', () => {
  const g = S.newGame(3, { redeals: 1 });
  for (let i = 0; i < 24; i++) S.drawStock(g);
  assert.ok(S.drawStock(g)); for (let i = 0; i < 24; i++) S.drawStock(g); assert.ok(!S.drawStock(g));
});
t('win detection via auto-finish', () => {
  const g = S.newGame(1); S.forceWin(g); assert.ok(S.isWon(g));
});
t('phrase: choices are 2 correct + 1 wrong, never known letters', () => {
  for (const lv of C.levels) for (let seed = 0; seed < 300; seed++) {
    const state = { revealed: [], eliminated: [] };
    let guard = 0;
    while (!P.isFullyRevealed(lv.phrase, state.revealed) && guard++ < 40) {
      const ch = P.generateChoices(lv.phrase, state.revealed, state.eliminated, 3, seed * 31 + guard);
      const good = ch.filter(c => c.inPhrase), bad = ch.filter(c => !c.inPhrase);
      const remaining = P.unrevealed(lv.phrase, state.revealed).length;
      assert.strictEqual(good.length, Math.min(2, remaining)); assert.strictEqual(bad.length, Math.min(1, P.wrongPool(lv.phrase, state.eliminated).length));
      ch.forEach(c => { assert.ok(!state.revealed.includes(c.letter) && !state.eliminated.includes(c.letter)); assert.strictEqual(c.inPhrase, P.lettersIn(lv.phrase).includes(c.letter)); });
      assert.strictEqual(new Set(ch.map(c => c.letter)).size, ch.length);
      P.applyLetter(state, lv.phrase, ch[(seed + guard) % ch.length].letter);
    }
    assert.ok(P.isFullyRevealed(lv.phrase, state.revealed), 'puzzle always completable');
  }
});
t('two-choice mode: one correct, one wrong', () => {
  const ch = P.generateChoices('HIDDEN PATH', [], [], 2, 9);
  assert.strictEqual(ch.length, 2); assert.strictEqual(ch.filter(c => c.inPhrase).length, 1);
});
t('choices are deterministic', () => assert.deepStrictEqual(P.generateChoices('OCEAN VIEW', ['E'], ['S'], 3, 5), P.generateChoices('OCEAN VIEW', ['E'], ['S'], 3, 5)));
t('solving normalises case and spaces', () => {
  assert.ok(P.isCorrect('  breezy   day ', 'BREEZY DAY')); assert.ok(!P.isCorrect('BREEZY DAYS', 'BREEZY DAY'));
});
t('reveal shows every occurrence', () => {
  const st = { revealed: [], eliminated: [] }; const r = P.applyLetter(st, 'BREEZY DAY', 'E');
  assert.strictEqual(r.count, 2); assert.strictEqual(P.hiddenTileCount('BREEZY DAY', st.revealed), 7);
});
t('easySeed always returns a deal the greedy player wins', () => {
  for (let i = 0; i < 25; i++) { const seed = S.easySeed(i * 99991 + 3, { draw: 1 }); assert.ok(S.greedyWins(seed, { draw: 1 })); }
});
t('difficulty schedule: Easy 1-10, then Medium with Hard at 30, 40, 50...', () => {
  assert.deepStrictEqual([1, 8, 10, 11, 19, 20, 23, 27, 29, 30, 31, 39, 40, 50].map(l => C.difficultyFor(l)),
    ['easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'medium', 'medium', 'hard', 'medium', 'medium', 'hard', 'hard']);
  [1, 21, 31, 99].forEach(l => assert.strictEqual(C.tierFor(l).choices, 3, '3 reward cards on every level'));
  assert.strictEqual(C.difficultyFor({ n: 3, difficulty: 'hard' }), 'hard', 'per-level override');
  C.tiers.forEach(tr => assert.strictEqual(tr.redeals, undefined, 'pass limits are Draw 3 only (draw3Redeals)'));
});
t('[brief 1] Joker reveals a valid random phrase letter, every occurrence', () => {
  const seen = new Set();
  for (let seed = 0; seed < 200; seed++) {
    const st = { revealed: [], eliminated: [] }; const l = P.jokerLetter('BREEZY DAY', st.revealed, st.eliminated, seed);
    assert.ok(P.lettersIn('BREEZY DAY').includes(l)); seen.add(l);
    const r = P.applyLetter(st, 'BREEZY DAY', l); assert.ok(r.inPhrase);
    assert.strictEqual(r.count, 'BREEZY DAY'.split('').filter(c => c === l).length);
  }
  assert.ok(seen.size >= 5, 'random across letters, got ' + [...seen]);
});
t('[brief 2] Joker never reveals eliminated or already revealed letters; null when none left', () => {
  for (const lv of C.levels) for (let seed = 0; seed < 50; seed++) {
    const st = { revealed: [], eliminated: ['Q', 'X', 'J'].filter(x => !P.lettersIn(lv.phrase).includes(x)) };   // only letters truly not in the phrase can be eliminated
    let l, guard = 0;
    while ((l = P.jokerLetter(lv.phrase, st.revealed, st.eliminated, seed * 13 + guard)) && guard++ < 30) {
      assert.ok(!st.revealed.includes(l) && !st.eliminated.includes(l) && P.lettersIn(lv.phrase).includes(l));
      P.applyLetter(st, lv.phrase, l);
    }
    assert.strictEqual(l, null); assert.ok(P.isFullyRevealed(lv.phrase, st.revealed));
  }
});
t('[brief 4] beginner-protection fan holds only correct letters; normal fans keep 2 right + 1 wrong', () => {
  for (let seed = 0; seed < 100; seed++) {
    const prot = P.generateChoices('BREEZY DAY', [], [], 3, seed, { allCorrect: true });
    assert.strictEqual(prot.length, 3); assert.ok(prot.every(c => c.inPhrase));
    const norm = P.generateChoices('BREEZY DAY', [], [], 3, seed);
    assert.strictEqual(norm.filter(c => c.inPhrase).length, 2); assert.strictEqual(norm.filter(c => !c.inPhrase).length, 1);
  }
  assert.deepStrictEqual(C.beginnerProtection.levelIds, ['L001']);
});
t('[brief 5] Draw 1 draws one card at a time and recycles the whole waste', () => {
  const g = S.newGame(11, { draw: 1 });
  assert.ok(S.drawStock(g)); assert.strictEqual(g.waste.length, 1); assert.strictEqual(g.stock.length, 23);
  const order = g.stock.slice().reverse().map(c => c.id);
  while (g.stock.length) S.drawStock(g);
  assert.ok(S.drawStock(g)); assert.strictEqual(g.stock.length, 24); assert.strictEqual(g.waste.length, 0);
  S.drawStock(g); S.drawStock(g); assert.strictEqual(g.waste[1].id, order[0], 'recycled stock keeps the original order');
});
t('[brief 6] Draw 3: three at a time, only the top waste card playable, partial last draw, recycle keeps order', () => {
  const g = S.newGame(12, { draw: 3 });
  const firstPass = [];
  while (g.stock.length) { S.drawStock(g); firstPass.push(g.waste[g.waste.length - 1].id); }
  assert.strictEqual(g.waste.length, 24); assert.strictEqual(firstPass.length, 8);
  // only the top waste card can be picked
  assert.deepStrictEqual(S.pickCards(g, { type: 'waste' }).map(c => c.id), [g.waste[23].id]);
  assert.ok(S.drawStock(g)); assert.strictEqual(g.stock.length, 24);
  const second = []; while (g.stock.length) { S.drawStock(g); second.push(g.waste[g.waste.length - 1].id); }
  assert.deepStrictEqual(second, firstPass, 'same 3-card sequence after recycling');
  const h = S.newGame(13, { draw: 3 }); for (let i = 0; i < 7; i++) S.drawStock(h);
  assert.strictEqual(h.stock.length, 3); S.drawStock(h); assert.strictEqual(h.stock.length, 0);
  const m = S.newGame(15, { draw: 3 }); m.stock = m.stock.slice(0, 2); S.drawStock(m); assert.strictEqual(m.waste.length, 2, 'partial final draw');
  const lim = S.newGame(16, { draw: 3, redeals: 1 }); while (lim.stock.length) S.drawStock(lim); assert.ok(S.drawStock(lim));
  while (lim.stock.length) S.drawStock(lim); assert.ok(!S.drawStock(lim), 'redeal limit respected in Draw 3');
});
t('Draw 3 easy deals for starter levels', () => { const s = S.easySeed(77, { draw: 3 }); assert.ok(S.greedyWins(s, { draw: 3 })); });
t('levels never force a draw style', () => { C.tiers.forEach(tr => assert.strictEqual(tr.draw, undefined)); });
t('[brief 8] v1 save migrates: progress, coins, scores kept and filed as Draw 1', () => {
  const v1 = { version: 1, coins: 1234, unlocked: 3, levels: { 1: { bestScore: 2500, stars: 3, fastestSeconds: 400, fewestRounds: 2, completions: 1 }, 2: { bestScore: 1800, stars: 2, fastestSeconds: 900, fewestRounds: 4, completions: 1 } },
    records: { highestScore: 2500, fastestSolve: 400, fewestRounds: 2, fastWinStreak: 1, longestFastWinStreak: 2, levelsCompleted: 2, totalCoinsEarned: 999 },
    owned: { tables: ['emerald', 'royal'], backs: ['solisolve'] }, selected: { table: 'royal', back: 'solisolve' }, settings: { testMode: true, deckRight: false } };
  localStorage.setItem('solisolve.profile.v1', JSON.stringify(v1));
  const p = Store.load();
  assert.strictEqual(p.coins, 1234); assert.strictEqual(p.unlocked, 3); assert.strictEqual(p.selected.table, 'royal'); assert.strictEqual(p.settings.deckRight, false);
  assert.strictEqual(p.settings.draw, 1, 'existing players default to Draw 1');
  assert.deepStrictEqual(p.byMode.draw1.levels, { L001: v1.levels[1], L002: v1.levels[2] }); assert.deepStrictEqual(p.byMode.draw3.levels, {});
  assert.strictEqual(p.byMode.draw1.records.highestScore, 2500); assert.strictEqual(p.byMode.draw3.records.highestScore, 0);
  assert.strictEqual(p.records.totalCoinsEarned, 999); assert.deepStrictEqual(p.legacyV1.levels, v1.levels);
  Store.save(p); const again = Store.load(); assert.deepStrictEqual(again.byMode, p.byMode, 'migration is stable on reload');
});
t('[brief 7] draw preference is saved and reloaded', () => {
  localStorage.removeItem('solisolve.profile.v1'); const p = Store.load(); p.settings.draw = 3; Store.save(p);
  assert.strictEqual(Store.load().settings.draw, 3);
});
t('[brief 9] the original five levels are unchanged and playable, in order', () => {
  const orig = [['L001', 'Nature', 'BREEZY DAY'], ['L002', 'Adventure', 'HIDDEN PATH'], ['L003', 'Travel', 'OCEAN VIEW'], ['L004', 'Seasons', 'HARVEST TIME'], ['L005', 'Winter', 'WINTER BREAK']];
  orig.forEach(([id, cat, ph], i) => { const lv = C.levels[i]; assert.deepStrictEqual([lv.id, lv.category, lv.phrase, lv.n], [id, cat, ph, i + 1]); });
  assert.strictEqual(C.levels[0].par, 3); assert.strictEqual(C.levels[1].par, 4);
});
t('library: every level valid with a unique id, none skipped', () => {
  const warns = []; const built = LV.build(LV.DATA, P, w => warns.push(w));
  assert.ok(built.length >= 60); assert.strictEqual(built.length, LV.DATA.length); assert.deepStrictEqual(warns, []);
  assert.strictEqual(new Set(built.map(l => l.id)).size, built.length);
  assert.strictEqual(C.difficultyFor(40), 'hard'); assert.ok([31, 39, 41, 45].every(n => C.difficultyFor(n) === 'medium'));
  assert.strictEqual(built[29].phrase, 'BIRTHDAY WISHES');
  assert.deepStrictEqual(built.slice(5, 15).map(l => l.phrase), ['HOT COCOA', 'SLEEPY KITTEN', 'MOVIE NIGHT', 'HOME RUN', 'CITY LIGHTS', 'PICNIC BASKET', 'SHOOTING STAR', 'ROCK AND ROLL', 'PACK YOUR BAGS', 'FIREWORKS SHOW']);
});
t('validator rejects bad levels and keeps the rest playable', () => {
  const bad = [
    { id: 'X1', category: 'Test', phrase: "IT'S FINE" },        // punctuation
    { id: 'X2', category: 'Test', phrase: 'lower case' },
    { id: 'X3', category: '', phrase: 'NO CATEGORY' },
    { id: 'L001', category: 'Dup', phrase: 'DUPLICATE ID' },
    { id: 'X4', category: 'Test', phrase: 'AAAA' },             // one letter only
    { id: 'X5', category: 'Test', phrase: 'THE QUICK BROWN FOX JUMPS OVER A LAZY DOG' }, // whole alphabet: no wrong cards
    { id: 'X6', category: 'Test', phrase: 'DOUBLE  SPACE' },
    { id: 'X7', category: 'Test', phrase: 'SUPERCALIFRAGILISTIC' },
  ];
  const warns = []; const built = LV.build([LV.DATA[0], ...bad, LV.DATA[1]], P, w => warns.push(w));
  assert.deepStrictEqual(built.map(l => l.id), ['L001', 'L002']); assert.strictEqual(warns.length, bad.length);
  assert.strictEqual(built[1].n, 2, 'play numbers stay consecutive');
});
t('[brief 8] v2 save (numbered levels) migrates to level ids; in-progress game keeps its level', () => {
  localStorage.setItem('solisolve.profile.v1', JSON.stringify({ version: 2, coins: 50, unlocked: 4, byMode: { draw1: { levels: { 3: { bestScore: 10, stars: 1 } }, records: {} }, draw3: { levels: { 1: { bestScore: 20, stars: 2 } }, records: {} } }, records: { totalCoinsEarned: 5 }, settings: { draw: 3 } }));
  const p = Store.load();
  assert.deepStrictEqual(Object.keys(p.byMode.draw1.levels), ['L003']); assert.deepStrictEqual(Object.keys(p.byMode.draw3.levels), ['L001']);
  assert.strictEqual(p.unlocked, 4); assert.strictEqual(p.settings.draw, 3); assert.strictEqual(p.version, 3);
  localStorage.setItem('solisolve.session.v1', JSON.stringify({ level: 2, sol: { history: [] } }));
  assert.strictEqual(Store.loadSession().levelId, 'L002');
});
t('rules: solver and game agree on every legal move (cross-check)', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = S.newGame(seed * 7 + 1, { draw: seed % 2 ? 1 : 3 }); const rand = S.rng(seed);
    for (let step = 0; step < 80; step++) {
      const st = V.encode(g);
      for (const m of V.moves(st)) {
        const e = V.toEngine(g, m), copy = JSON.parse(JSON.stringify(g)); copy.history = []; copy.redeals = g.redeals;
        assert.ok(e.draw ? S.drawStock(copy) : S.move(copy, e.src, e.dst), 'solver move is legal in the game');
        assert.strictEqual(V.key(V.encode(copy)), V.key(V.apply(st, m)));
      }
      const ms = V.moves(st); if (!ms.length) break;
      const e = V.toEngine(g, ms[Math.floor(rand() * ms.length)]); e.draw ? S.drawStock(g) : S.move(g, e.src, e.dst);
    }
  }
});
t('stuck detection: a dead deal is reported stuck; normal deals show progress', () => {
  assert.strictEqual(V.findProgress(S.newGame(1011, { draw: 1 })).status, 'stuck');
  for (let seed = 1; seed <= 30; seed++) assert.strictEqual(V.findProgress(S.easySeed(seed, { draw: 1 }) && S.newGame(S.easySeed(seed, { draw: 1 }), { draw: 1 })).status, 'progress');
});
t('hint: first suggested move is legal and leads to a reveal or foundation card', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = S.newGame(seed * 13, { draw: seed % 2 ? 1 : 3 }); const plan = V.findProgress(g);
    if (plan.status !== 'progress') continue;
    const d0 = g.tableau.flat().filter(c => !c.up).length, f0 = g.foundations.flat().length;
    for (const m of plan.path) { const e = V.toEngine(g, m); assert.ok(e.draw ? S.drawStock(g) : S.move(g, e.src, e.dst)); }
    assert.ok(g.tableau.flat().filter(c => !c.up).length < d0 || g.foundations.flat().length > f0);
  }
});
t('starter-level easy deals are winnable (solver confirms)', () => {
  for (let i = 0; i < 8; i++) { const seed = S.easySeed(i * 7777 + 5, { draw: 1 }); assert.notStrictEqual(V.solve(S.newGame(seed, { draw: 1 }), 300000).result, 'lose'); }
});
t('winnable deals: every quality returns a deal that passes its check, in both draw modes', () => {
  for (const draw of [1, 3]) for (const [quality, redeals] of [['easy', Infinity], ['medium', 3], ['hard', Infinity]]) {
    for (let i = 0; i < 3; i++) {
      const o = { draw, redeals }, r = DG.find(i * 99991 + draw, o, quality);
      assert.ok(r && DG.CHECKS[r.quality](r.seed, o), `${quality} draw ${draw}`);
      const order = ['easy', 'medium', 'hard']; assert.ok(order.indexOf(r.quality) >= order.indexOf(quality), 'falls back only to a stricter winnable check');
    }
  }
});
t('winnable deals: a passed deal is really won by playing it out (medium) / proven by the solver (hard)', () => {
  const r = DG.find(4242, { draw: 1, redeals: 3 }, 'medium');
  const g = S.newGame(r.seed, { draw: 1, redeals: 3 });
  for (let i = 0; i < 400 && !S.isWon(g); i++) { const p = V.findProgress(g, 8000); for (const m of p.path) { const e = V.toEngine(g, m); e.draw ? S.drawStock(g) : S.move(g, e.src, e.dst); } }
  assert.ok(S.isWon(g));
  const h = DG.find(777, { draw: 3, redeals: Infinity }, 'hard');
  assert.strictEqual(V.solve(S.newGame(h.seed, { draw: 3, redeals: Infinity }), 50000).result, 'win');
});
t('saved Draw 1 game from before the change gets unlimited passes', () => {
  localStorage.setItem('solisolve.session.v1', JSON.stringify({ level: 8, levelId: 'L008', sol: { draw: 1, redeals: 3, history: [] } }));
  assert.strictEqual(Store.loadSession().sol.redeals, Infinity);
  localStorage.setItem('solisolve.session.v1', JSON.stringify({ level: 8, levelId: 'L008', sol: { draw: 3, redeals: 3, history: [] } }));
  assert.strictEqual(Store.loadSession().sol.redeals, 3, 'Draw 3 keeps its limit');
});
t('level validator accepts a difficulty override and rejects a bad one', () => {
  assert.deepStrictEqual(LV.validateLevel({ id: 'Z1', category: 'T', phrase: 'TEST ME', difficulty: 'hard' }, new Set(), P), []);
  assert.strictEqual(LV.validateLevel({ id: 'Z2', category: 'T', phrase: 'TEST ME', difficulty: 'brutal' }, new Set(), P).length, 1);
});
t('backup code round-trips progress and only ever adds', () => {
  localStorage.removeItem('solisolve.profile.v1'); localStorage.removeItem('solisolve.profile.v1.backup');
  const a = Store.load(); a.coins = 2750; a.unlocked = 15; a.byMode.draw1.levels.L003 = { bestScore: 2100, stars: 3, fastestSeconds: 410, fewestRounds: 2, completions: 1 };
  a.byMode.draw1.records.highestScore = 2100; a.owned.tables.push('royal');
  const code = Store.exportCode(a);
  assert.ok(code.startsWith('SOLI1-'));
  const b = Store.defaults(); Store.applyCode(b, code);
  assert.strictEqual(b.unlocked, 15); assert.strictEqual(b.coins, 2750); assert.deepStrictEqual(b.byMode.draw1.levels.L003, a.byMode.draw1.levels.L003);
  assert.ok(b.owned.tables.includes('royal')); assert.strictEqual(b.tutorial.done, true);
  const c = Store.defaults(); c.unlocked = 20; c.coins = 9000; c.byMode.draw1.levels.L003 = { bestScore: 3000, stars: 2, fastestSeconds: 300, fewestRounds: 3, completions: 4 };
  Store.applyCode(c, code);
  assert.strictEqual(c.unlocked, 20); assert.strictEqual(c.coins, 9000);
  assert.deepStrictEqual(c.byMode.draw1.levels.L003, { bestScore: 3000, stars: 3, fastestSeconds: 300, fewestRounds: 2, completions: 4 });
  assert.throws(() => Store.applyCode(Store.defaults(), code.slice(0, -5)), /incomplete|mistyped|read/);
  assert.throws(() => Store.applyCode(Store.defaults(), 'hello'), /SOLI1-/);
  assert.doesNotThrow(() => Store.applyCode(Store.defaults(), ' ' + code.slice(0, 20) + '\n' + code.slice(20) + ' '), 'spaces and line breaks from texting are ignored');
});
t('safer saving: a broken main save falls back to the backup and is kept aside', () => {
  localStorage._d = {};
  const p = Store.load(); p.unlocked = 12; p.coins = 1234; Store.save(p);
  localStorage.setItem('solisolve.profile.v1', '{"oops": broken');
  const q = Store.load();
  assert.strictEqual(q.unlocked, 12); assert.strictEqual(q.coins, 1234);
  assert.ok(Object.keys(localStorage._d).some(k => k.startsWith('solisolve.profile.v1.unreadable.')));
});
console.log(`\n${n} tests passed`);
