/* SoliSolve — deal generator: only hands out deals that are proven winnable.
 *
 * Quality levels (set per level tier in config.js):
 *   easy    a simple no-tricks player wins it                   (starter levels)
 *   medium  a player who looks a few moves ahead wins it        (needs a little thinking)
 *   hard    the full search proves it can be won                (needs real skill)
 * If the preferred check takes too long, it falls back to the next, stricter-to-find
 * but still winnable check — it never falls back to an unchecked random deal.
 * Runs in a Web Worker when available (js/dealworker.js), or on the page otherwise.
 */
(function (root) {
  const S = root.Solitaire, V = root.Solver;

  /** Plays the deal by repeatedly heading for the nearest real progress (same logic as hints). */
  function lookaheadWins(seed, opts) {
    const g = S.newGame(seed, opts);
    for (let i = 0; i < 400; i++) {
      if (S.isWon(g)) return true;
      const p = V.findProgress(g, 8000);
      if (p.status !== 'progress') return false;
      for (const m of p.path) { const e = V.toEngine(g, m); e.draw ? S.drawStock(g) : S.move(g, e.src, e.dst); }
    }
    return S.isWon(g);
  }

  const CHECKS = {
    easy: (seed, o) => S.greedyWins(seed, o),
    medium: (seed, o) => lookaheadWins(seed, o),
    hard: (seed, o) => V.solve(S.newGame(seed, o), 50000).result === 'win',
  };
  // Order to try, with a time budget (ms) for each step before falling back.
  const PLAN = {
    easy:   [['easy', 2500], ['medium', 4000], ['hard', Infinity]],
    medium: [['medium', 6000], ['hard', Infinity]],
    hard:   [['hard', Infinity]],
  };

  function find(startSeed, opts, quality) {
    let seed = startSeed >>> 0, tries = 0;
    const t0 = Date.now();
    for (const [check, budget] of (PLAN[quality] || PLAN.hard)) {
      const until = Date.now() + budget;
      while (Date.now() < until) {
        tries++;
        if (CHECKS[check](seed, opts)) return { seed, quality: check, tries, ms: Date.now() - t0 };
        seed = (seed + 0x9E3779B9) >>> 0;
      }
    }
    return null; // unreachable: the last step has no time limit
  }

  const API = { find, lookaheadWins, CHECKS };
  root.DealGen = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
