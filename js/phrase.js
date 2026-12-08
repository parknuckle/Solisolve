/* SoliSolve — phrase engine and letter-reward engine. Pure logic, no DOM. */
(function (root) {
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(arr, rand) { return arr.splice(Math.floor(rand() * arr.length), 1)[0]; }

  const normalize = s => String(s || '').toUpperCase().replace(/[^A-Z ]/g, '').replace(/\s+/g, ' ').trim();
  const lettersIn = phrase => Array.from(new Set(normalize(phrase).replace(/ /g, '').split(''))).sort();

  /** Letters in the phrase not yet revealed. */
  function unrevealed(phrase, revealed) {
    return lettersIn(phrase).filter(l => !revealed.includes(l));
  }
  /** Letters not in the phrase that are not yet eliminated. */
  function wrongPool(phrase, eliminated) {
    const inPhrase = new Set(lettersIn(phrase));
    return ALPHABET.filter(l => !inPhrase.has(l) && !eliminated.includes(l));
  }

  /**
   * Build the reward choices.
   * 3-choice mode: two letters that are in the phrase + one that is not.
   * 2-choice mode: one in, one out.
   * Never offers a revealed or eliminated letter. If too few letters remain,
   * offers fewer cards rather than breaking the correct/incorrect rule.
   */
  function generateChoices(phrase, revealed, eliminated, numChoices, seed, opts) {
    const rand = rng(seed);
    const good = unrevealed(phrase, revealed);
    const bad = (opts && opts.allCorrect) ? [] : wrongPool(phrase, eliminated);
    const wantGood = (opts && opts.allCorrect) ? numChoices : (numChoices === 2 ? 1 : 2);
    const choices = [];
    if (!good.length) return choices;              // puzzle fully revealed
    const g = good.slice(), b = bad.slice();
    const nGood = Math.min(wantGood, g.length);
    for (let i = 0; i < nGood; i++) choices.push({ letter: pick(g, rand), inPhrase: true });
    if (b.length) choices.push({ letter: pick(b, rand), inPhrase: false });
    // shuffle positions
    for (let i = choices.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [choices[i], choices[j]] = [choices[j], choices[i]]; }
    return choices;
  }

  /** Apply a chosen letter. Returns {inPhrase, count}. */
  function applyLetter(state, phrase, letter) {
    const n = normalize(phrase).split('').filter(c => c === letter).length;
    if (n > 0) { if (!state.revealed.includes(letter)) state.revealed.push(letter); }
    else if (!state.eliminated.includes(letter)) state.eliminated.push(letter);
    return { inPhrase: n > 0, count: n };
  }

  /**
   * Joker: pick ONE random letter that is in the phrase, not yet revealed and not eliminated.
   * The player never sees the candidates. Returns null when nothing is left to reveal.
   */
  function jokerLetter(phrase, revealed, eliminated, seed) {
    const pool = unrevealed(phrase, revealed).filter(l => !(eliminated || []).includes(l));
    if (!pool.length) return null;
    return pool[Math.floor(rng(seed)() * pool.length)];
  }

  const isCorrect = (guess, phrase) => normalize(guess) === normalize(phrase);
  const isFullyRevealed = (phrase, revealed) => unrevealed(phrase, revealed).length === 0;
  const hiddenTileCount = (phrase, revealed) => normalize(phrase).replace(/ /g, '').split('').filter(c => !revealed.includes(c)).length;

  const API = { ALPHABET, normalize, lettersIn, unrevealed, wrongPool, generateChoices, applyLetter, jokerLetter, isCorrect, isFullyRevealed, hiddenTileCount };
  root.Phrase = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
