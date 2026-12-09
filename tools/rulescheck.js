// Cross-check: engine legal moves == solver legal moves on positions from random play.
global.window = undefined;
const S = require('../js/solitaire.js'); const V = require('../js/solver.js');
let positions = 0, moveChecks = 0, problems = 0;
for (let seed = 1; seed <= 300; seed++) {
  const g = S.newGame(seed * 7 + 1, { draw: seed % 2 ? 1 : 3 });
  const rand = S.rng(seed);
  for (let step = 0; step < 120; step++) {
    positions++;
    // every engine-legal move
    const srcs = [{ type: 'waste' }, ...[0, 1, 2, 3].map(i => ({ type: 'foundation', idx: i }))];
    g.tableau.forEach((col, c) => col.forEach((_, i) => srcs.push({ type: 'tableau', col: c, index: i })));
    const dsts = [...[0, 1, 2, 3].map(i => ({ type: 'foundation', idx: i })), ...[0, 1, 2, 3, 4, 5, 6].map(c => ({ type: 'tableau', col: c }))];
    const engineMoves = [];
    for (const src of srcs) for (const dst of dsts) {
      const cards = S.pickCards(g, src);
      if (cards.length && S.canPlace(g, cards, dst) && !(src.type === dst.type && (src.col === dst.col && src.col !== undefined || src.idx === dst.idx && src.idx !== undefined))) {
        if (src.type === 'foundation' && dst.type === 'foundation') continue;
        if (src.type === 'tableau' && src.index === 0 && dst.type === 'tableau' && !g.tableau[dst.col].length) continue; // engine allows; solver skips (no-op)
        engineMoves.push(JSON.stringify([src, dst.type === 'foundation' ? 'F' : dst]));
      }
    }
    const st = V.encode(g);
    const solverMoves = V.moves(st).filter(m => m.k !== 'draw').map(m => { const e = V.toEngine(g, m); return JSON.stringify([e.src, e.dst.type === 'foundation' ? 'F' : e.dst]); });
    const a = new Set(engineMoves), b = new Set(solverMoves);
    for (const x of a) if (!b.has(x)) { problems++; if (problems < 5) console.log('engine-only', x); }
    for (const x of b) if (!a.has(x)) { problems++; if (problems < 5) console.log('solver-only', x); }
    // solver apply == engine move result
    for (const m of V.moves(st)) {
      const e = V.toEngine(g, m), copy = JSON.parse(JSON.stringify(g)); copy.history = []; copy.redeals = g.redeals;
      const ok = e.draw ? S.drawStock(copy) : S.move(copy, e.src, e.dst);
      moveChecks++;
      if (!ok || V.key(V.encode(copy)) !== V.key(V.apply(st, m))) { problems++; if (problems < 5) console.log('apply mismatch', m); }
    }
    // random legal step
    const ms = V.moves(st); if (!ms.length) break;
    const m = ms[Math.floor(rand() * ms.length)], e = V.toEngine(g, m);
    e.draw ? S.drawStock(g) : S.move(g, e.src, e.dst);
  }
}
console.log(`rules cross-check: ${positions} positions, ${moveChecks} moves compared, problems: ${problems}`);
