/* SoliSolve — Klondike search engine.
 * Used for: (1) measuring/validating deals, (2) look-ahead hints, (3) stuck-game detection.
 * Works on a compact copy of the game; never changes the real game.
 *
 * Card codes: suit*13 + (rank-1), suits in Solitaire.SUITS order (S,H,D,C).
 */
(function (root) {
  const SUITS = ['S', 'H', 'D', 'C'];
  const RED = [false, true, true, false];
  const suitOf = c => (c / 13) | 0, rankOf = c => (c % 13) + 1, red = c => RED[suitOf(c)];
  const code = card => SUITS.indexOf(card.suit) * 13 + card.rank - 1;

  /** Compact copy of an engine game. Columns: { d: face-down count, c: [codes] } */
  function encode(g) {
    const f = [0, 0, 0, 0];
    g.foundations.forEach(p => { if (p.length) f[SUITS.indexOf(p[0].suit)] = p.length; });
    return {
      t: g.tableau.map(col => ({ d: col.filter(c => !c.up).length, c: col.map(code) })),
      f, s: g.stock.map(code), w: g.waste.map(code),
      draw: g.draw, rl: g.redeals === Infinity ? Infinity : g.redeals - g.redealsUsed,
    };
  }
  const clone = st => ({ t: st.t.map(x => ({ d: x.d, c: x.c.slice() })), f: st.f.slice(), s: st.s.slice(), w: st.w.slice(), draw: st.draw, rl: st.rl, tal: st.tal && st.tal.slice() });
  const key = st => st.t.map(x => x.d + ':' + x.c.join(',')).join('|') + '#' + st.f.join(',') + '#' + (st.tal ? 'P' + st.tal.join(',') : st.s.join(',') + '#' + st.w.join(',')) + (st.rl === Infinity ? '' : '#' + st.rl);
  const downCount = st => st.t.reduce((a, x) => a + x.d, 0);
  const fTotal = st => st.f[0] + st.f[1] + st.f[2] + st.f[3];
  const fits = (card, onto) => red(card) !== red(onto) && rankOf(onto) === rankOf(card) + 1;
  const toF = (st, card) => st.f[suitOf(card)] === rankOf(card) - 1;

  function flipTop(col) { if (col.d && col.d >= col.c.length) col.d = col.c.length - 1; }

  /** All legal moves. kind: 'f' to foundation, 'tt' tableau run, 'wt' waste->tableau, 'ft' foundation->tableau, 'draw'. */
  function moves(st) {
    const out = [];
    if (st.tal) {   // Draw 1 + unlimited passes: every stock/waste card can be reached, so treat them as one pool
      let prev = -1;
      for (const c of st.tal) {
        if (c === prev) continue; prev = c;
        if (toF(st, c)) out.push({ k: 'pf', card: c });
        st.t.forEach((dst, j) => { if ((!dst.c.length && rankOf(c) === 13) || (dst.c.length && fits(c, dst.c[dst.c.length - 1]))) out.push({ k: 'pt', card: c, to: j }); });
      }
    }
    const w = st.w.length ? st.w[st.w.length - 1] : -1;
    if (w >= 0 && toF(st, w)) out.push({ k: 'f', from: 'w' });
    st.t.forEach((col, i) => { if (col.c.length > col.d && toF(st, col.c[col.c.length - 1])) out.push({ k: 'f', from: i }); });
    st.t.forEach((col, i) => {
      for (let s = col.d; s < col.c.length; s++) {
        let ok = true;
        for (let k = s + 1; k < col.c.length; k++) if (!fits(col.c[k], col.c[k - 1])) { ok = false; break; }
        if (!ok) continue;
        const lead = col.c[s];
        st.t.forEach((dst, j) => {
          if (j === i) return;
          if (!dst.c.length) { if (rankOf(lead) === 13 && s > 0) out.push({ k: 'tt', from: i, idx: s, to: j }); }
          else if (fits(lead, dst.c[dst.c.length - 1])) out.push({ k: 'tt', from: i, idx: s, to: j });
        });
      }
    });
    if (w >= 0) st.t.forEach((dst, j) => {
      if ((!dst.c.length && rankOf(w) === 13) || (dst.c.length && fits(w, dst.c[dst.c.length - 1]))) out.push({ k: 'wt', to: j });
    });
    for (let s = 0; s < 4; s++) if (st.f[s]) {
      const card = s * 13 + st.f[s] - 1;
      st.t.forEach((dst, j) => { if (dst.c.length && fits(card, dst.c[dst.c.length - 1])) out.push({ k: 'ft', suit: s, to: j }); });
    }
    if (!st.tal && (st.s.length || (st.w.length && st.rl > 0))) out.push({ k: 'draw' });
    return out;
  }

  function apply(st, m) {
    const n = clone(st);
    if (m.k === 'pf' || m.k === 'pt') {
      n.tal.splice(n.tal.indexOf(m.card), 1);
      if (m.k === 'pf') n.f[suitOf(m.card)]++; else n.t[m.to].c.push(m.card);
    } else if (m.k === 'f') {
      const card = m.from === 'w' ? n.w.pop() : n.t[m.from].c.pop();
      n.f[suitOf(card)]++;
      if (m.from !== 'w') flipTop(n.t[m.from]);
    } else if (m.k === 'tt') {
      const run = n.t[m.from].c.splice(m.idx); n.t[m.to].c.push(...run); flipTop(n.t[m.from]);
    } else if (m.k === 'wt') n.t[m.to].c.push(n.w.pop());
    else if (m.k === 'ft') { n.t[m.to].c.push(m.suit * 13 + n.f[m.suit] - 1); n.f[m.suit]--; }
    else if (m.k === 'draw') {
      if (n.s.length) { for (let i = 0; i < n.draw && n.s.length; i++) n.w.push(n.s.pop()); }
      else { n.s = n.w.reverse(); n.w = []; n.rl--; }
    }
    return n;
  }

  /** Cards that can never be needed again can go up automatically (standard "safe" foundation play). */
  function autoSafe(st) {
    let moved = true;
    while (moved) {
      moved = false;
      for (const m of moves(st)) {
        if (m.k !== 'f' && m.k !== 'pf') continue;
        const card = m.k === 'pf' ? m.card : m.from === 'w' ? st.w[st.w.length - 1] : st.t[m.from].c[st.t[m.from].c.length - 1];
        const r = rankOf(card), opp = RED[suitOf(card)] ? [st.f[0], st.f[3]] : [st.f[1], st.f[2]];
        if (r <= 2 || Math.min(opp[0], opp[1]) >= r - 1) { st = apply(st, m); moved = true; break; }
      }
    }
    return st;
  }

  /** Is the deal winnable (perfect information)? Returns 'win' | 'lose' | 'unknown' (search limit hit). */
  function solve(g, limit) {
    limit = limit || 200000;
    const seen = new Set();
    const start = encode(g);
    if (start.draw === 1 && start.rl === Infinity) { start.tal = start.s.concat(start.w).sort((a, b) => a - b); start.s = []; start.w = []; }
    const stack = [autoSafe(start)];
    let nodes = 0;
    while (stack.length) {
      const st = stack.pop();
      if (fTotal(st) === 52) return { result: 'win', nodes };
      const k = key(st); if (seen.has(k)) continue; seen.add(k);
      if (++nodes > limit) return { result: 'unknown', nodes };
      const ms = moves(st).filter(m => !(m.k === 'tt' && pointless(st, m)));
      // explore order (stack => push worst first): draws, foundation->tableau, rest, flips, foundation
      const score = m => (m.k === 'f' || m.k === 'pf') ? 5 : (m.k === 'tt' && reveals(st, m)) ? 4 : (m.k === 'wt' || m.k === 'pt') ? 3 : m.k === 'tt' ? 2 : m.k === 'draw' ? 1 : 0;
      ms.sort((a, b) => score(a) - score(b)).forEach(m => stack.push(autoSafe(apply(st, m))));
    }
    return { result: 'lose', nodes };
  }
  const reveals = (st, m) => m.k === 'tt' && m.idx === st.t[m.from].d && st.t[m.from].d > 0;
  /** Run moves that can't help: moving part of a run onto an equivalent card, without exposing anything useful. */
  function pointless(st, m) {
    const col = st.t[m.from];
    if (m.idx === col.d && col.d > 0) return false;                 // reveals a card
    if (m.idx === 0) return !st.t[m.to].c.length;                   // whole column to an empty column
    if (m.idx === col.d) return false;                              // empties column (idx 0 handled) / n/a
    const exposed = col.c[m.idx - 1];                               // face-up card left behind
    if (toF(st, exposed)) return false;                             // lets it go to the foundation
    const w = st.w.length ? st.w[st.w.length - 1] : -1;
    if (w >= 0 && fits(w, exposed)) return false;                   // lets the waste card play
    return true;
  }

  /**
   * Look-ahead from the current position for the nearest REAL progress:
   * a face-down card turned over, or a card added to the foundations.
   * Returns { status: 'progress', path, kind } | { status: 'stuck' } | { status: 'unknown' }.
   * 'stuck' is exact: every reachable position was checked and none makes progress.
   */
  function findProgress(g, limit) {
    limit = limit || 40000;
    const start = encode(g), d0 = downCount(start), f0 = fTotal(start);
    const seen = new Set([key(start)]);
    let frontier = [{ st: start, path: [] }], nodes = 0;
    while (frontier.length) {
      const next = [];
      // Within one depth, prefer reveals > foundation > anything else
      const found = [];
      for (const node of frontier) {
        for (const m of moves(node.st)) {
          const st = apply(node.st, m);
          const path = node.path.concat([m]);
          if (downCount(st) < d0) found.push({ path, kind: 'reveal', pri: 3 });
          else if (fTotal(st) > f0) found.push({ path, kind: 'foundation', pri: 2 });
          if (found.length) continue;
          const k = key(st); if (seen.has(k)) continue; seen.add(k);
          if (++nodes > limit) return { status: 'unknown' };
          next.push({ st, path });
        }
      }
      if (found.length) {
        found.sort((a, b) => b.pri - a.pri || a.path.length - b.path.length);
        return { status: 'progress', path: found[0].path, kind: found[0].kind };
      }
      frontier = next;
    }
    return { status: 'stuck' };
  }

  /** Translate a solver move into an engine (Solitaire.move) source/destination. */
  function toEngine(g, m) {
    const fIdx = suit => {
      const s = SUITS[suit];
      let i = g.foundations.findIndex(p => p.length && p[0].suit === s);
      return i >= 0 ? i : g.foundations.findIndex(p => !p.length);
    };
    if (m.k === 'draw') return { draw: true };
    if (m.k === 'f') {
      const card = m.from === 'w' ? g.waste[g.waste.length - 1] : g.tableau[m.from][g.tableau[m.from].length - 1];
      return { src: m.from === 'w' ? { type: 'waste' } : { type: 'tableau', col: m.from, index: g.tableau[m.from].length - 1 }, dst: { type: 'foundation', idx: fIdx(SUITS.indexOf(card.suit)) } };
    }
    if (m.k === 'tt') return { src: { type: 'tableau', col: m.from, index: m.idx }, dst: { type: 'tableau', col: m.to } };
    if (m.k === 'wt') return { src: { type: 'waste' }, dst: { type: 'tableau', col: m.to } };
    if (m.k === 'ft') return { src: { type: 'foundation', idx: fIdx(m.suit) }, dst: { type: 'tableau', col: m.to } };
  }

  const API = { encode, moves, apply, solve, findProgress, toEngine, key };
  root.Solver = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
