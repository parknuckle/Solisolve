// Run: node tests/engine.test.js
const assert = require('assert');
global.window = undefined;
const C = require('../js/config.js');
const S = require('../js/solitaire.js');
const P = require('../js/phrase.js');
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
t('starter levels use easy deals, later tiers do not', () => {
  for (let lv = 1; lv <= 5; lv++) assert.ok(C.tierFor(lv).easyDeals); assert.ok(!C.tierFor(6).easyDeals);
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
    const st = { revealed: [], eliminated: ['Q', 'X', 'J'] };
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
  assert.deepStrictEqual(C.beginnerProtection.levels, [1]);
});
console.log(`\n${n} tests passed`);
