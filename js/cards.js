/* SoliSolve — reusable card components (playing cards, letter reward cards). */
(function (root) {
  const VS = '︎'; // force text (non-emoji) glyphs on iOS/Android
  const GLYPH = { S: '♠' + VS, H: '♥' + VS, D: '♦' + VS, C: '♣' + VS };
  const RANK = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
  const rankLabel = r => RANK[r] || String(r);

  // Pip positions [x%, y%] for 2–10
  const PIPS = {
    2: [[50, 18], [50, 82]],
    3: [[50, 18], [50, 50], [50, 82]],
    4: [[30, 18], [70, 18], [30, 82], [70, 82]],
    5: [[30, 18], [70, 18], [50, 50], [30, 82], [70, 82]],
    6: [[30, 18], [70, 18], [30, 50], [70, 50], [30, 82], [70, 82]],
    7: [[30, 18], [70, 18], [50, 34], [30, 50], [70, 50], [30, 82], [70, 82]],
    8: [[30, 18], [70, 18], [50, 34], [30, 50], [70, 50], [50, 66], [30, 82], [70, 82]],
    9: [[30, 16], [70, 16], [30, 39], [70, 39], [50, 50], [30, 61], [70, 61], [30, 84], [70, 84]],
    10: [[30, 16], [70, 16], [50, 28], [30, 39], [70, 39], [30, 61], [70, 61], [50, 72], [30, 84], [70, 84]],
  };
  const COURT = { 11: '⚜' + VS, 12: '♛' + VS, 13: '♚' + VS };

  function faceHTML(card) {
    const g = GLYPH[card.suit], r = rankLabel(card.rank);
    const color = (card.suit === 'H' || card.suit === 'D') ? 'red' : 'black';
    let center;
    if (card.rank === 1) {
      center = `<div class="ace-pip">${g}</div>`;
    } else if (card.rank > 10) {
      center = `<div class="court"><span class="court-crown">${COURT[card.rank]}</span><span class="court-rank">${r}</span><span class="court-suit">${g}</span></div>`;
    } else {
      center = '<div class="pips">' + PIPS[card.rank].map(([x, y]) => `<span class="pip${y > 50 ? ' flip' : ''}" style="left:${x}%;top:${y}%">${g}</span>`).join('') + '</div>';
    }
    return `<div class="face ${color}">
      <div class="corner tl"><span class="cr">${r}</span><span class="cs">${g}</span></div>
      <div class="center">${center}<div class="big-suit">${g}</div></div>
      <div class="corner br"><span class="cr">${r}</span><span class="cs">${g}</span></div>
      <div class="emblem">S</div>
    </div>`;
  }

  function makeCardEl(card) {
    const el = document.createElement('div');
    el.className = 'card';
    el.dataset.id = card.id;
    el.innerHTML = `<div class="card-inner">${faceHTML(card)}<div class="back"></div></div>`;
    return el;
  }

  /** Reward card. Letter cards are face-down and flip to a large letter.
      The Joker is dealt FACE-UP with the approved Joker artwork. */
  function rewardCardEl(choice) {
    const el = document.createElement('button');
    if (choice.joker) {
      el.className = 'rcard is-joker';
      el.innerHTML = `<div class="rinner"><div class="rface joker-face"><img src="assets/joker.webp" alt=""></div></div>`;
      el.setAttribute('aria-label', 'Joker card, face up: reveals a random letter in the phrase');
      return el;
    }
    el.className = 'rcard';
    el.innerHTML = `<div class="rinner"><div class="back"></div><div class="rface letter-face ${choice.inPhrase ? 'good' : 'bad'}"><span class="rl">${choice.letter}</span><span class="rmark">${choice.inPhrase ? '✓' : '✕'}</span><span class="remb">S</span></div></div>`;
    el.setAttribute('aria-label', 'Face-down letter card');
    return el;
  }

  root.Cards = { GLYPH, rankLabel, faceHTML, makeCardEl, rewardCardEl };
})(typeof window !== 'undefined' ? window : globalThis);
