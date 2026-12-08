# SoliSolve

Klondike Solitaire meets a hidden-phrase word puzzle. Win a deal, pick a face-down card, reveal letters, solve the phrase.

Plain HTML/CSS/JS — no build step, no dependencies. Works on GitHub Pages: just serve the repo root.

## Play locally
Open `index.html` in a browser, or run `python3 -m http.server` in this folder and visit http://localhost:8000.

## What's in this first build (levels 1–5)
- Opening screen, level select, How to Play, Shop, High Scores, Settings
- Klondike, Draw 1, unlimited redeals, undo, hints, auto-finish, win detection
- Drag **or tap** cards (tap sends a card to its best spot). Mouse and touch.
- Phrase Board on a second view with a horizontal slide; switching never resets anything
- Reward fan after every win: 2 letters in the phrase + 1 that isn't; never repeats known letters
- Joker earned by winning a deal under the speed threshold (5 min for now); choose any hidden letter
- Solve any time; stars, score, coins, efficiency/speed bonuses
- Shop: random letter, choose letter, clue, hint, extra redeal; table backgrounds and card backs
- Everything saved in localStorage; reset in Settings
- Settings → **Test mode** adds an "Instant Win" button so you can try rewards without playing a full deal

## Where things live
| File | Responsibility |
|---|---|
| `js/config.js` | **All tunable numbers**: coin values, prices, Joker speed thresholds, difficulty tiers, levels & phrases |
| `js/solitaire.js` | Klondike engine (pure logic) |
| `js/phrase.js` | Phrase engine + letter-reward generator (pure, seeded, deterministic) |
| `js/storage.js` | Local save data |
| `js/cards.js` | Playing-card and reward-card components |
| `js/game.js` | Screens, rendering, input, scoring, shop |
| `assets/` | Approved card back and Joker art (cropped from the supplied concept) |
| `tests/engine.test.js` | `node tests/engine.test.js` — engine and reward-rule tests |

## Open decisions for the owner
- Undo is free for now (`prices.undo = 0`); the brief lists both an Undo button and a 50-coin Undo purchase.
- "Five-level streak" is implemented as 5 fast wins in a row (+500 coins).
- Stars: 3 criteria — deals ≤ par with no bought help, beat the speed target, ≥30% tiles still hidden. Meet 2+ → ★★★, 1 → ★★, 0 → ★.
- The opening screen and redesigned solitaire screen reference images weren't supplied yet; current screens follow the brand palette and the phrase-board reference.
