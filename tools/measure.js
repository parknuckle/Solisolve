// node tools/measure.js [N]  — deal-quality report
global.window = undefined;
const S = require('../js/solitaire.js'); const V = require('../js/solver.js');
const N = +process.argv[2] || 300, LIMIT = 150000;
function run(label, opts, seeds) {
  const r = { win: 0, lose: 0, unknown: 0 }; const t = Date.now();
  seeds.forEach(seed => r[V.solve(S.newGame(seed, opts), LIMIT).result]++);
  const n = seeds.length, known = r.win + r.lose;
  console.log(`${label.padEnd(46)} winnable ${(100 * r.win / n).toFixed(1)}%  unwinnable ${(100 * r.lose / n).toFixed(1)}%  undecided ${(100 * r.unknown / n).toFixed(1)}%  (${n} deals, ${((Date.now() - t) / n).toFixed(0)} ms/deal)`);
  return r;
}
const rand = Array.from({ length: N }, (_, i) => (i * 2654435761 + 12345) >>> 0);
run('Random Draw 1, unlimited passes (lvls 11+)', { draw: 1, redeals: Infinity }, rand);
run('Random Draw 1, 3 passes (lvls 6-10)', { draw: 1, redeals: 3 }, rand);
run('Starter "easy" Draw 1 (lvls 1-5, current)', { draw: 1, redeals: Infinity }, rand.slice(0, 100).map(s => S.easySeed(s, { draw: 1 })));
run('Random Draw 3, unlimited passes', { draw: 3, redeals: Infinity }, rand.slice(0, 150));
