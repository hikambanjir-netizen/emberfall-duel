# emberfall-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/hikambanjir-netizen/emberfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/hikambanjir-netizen/emberfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Emberfall Duel** — a tactical card duel against Vessa, Warden of the Ninth Tide. Play creatures and spells from four elements (◆ Ember, ● Tide, ▲ Stone, ✦ Gale), chain two cards of one element in a turn to trigger its combo, hide behind Guard creatures, strike with Swift attackers, and keep your lantern lit while you snuff the Warden's. Three difficulties, a readable AI opponent, synthesized sound, keyboard + mouse, and a career record — all in plain static files with no build step and no network requests.

- **21 original cards** across four elements, each with cost, attack/health or spell effect, rarity and keywords (Guard, Swift, Leech, Spark).
- **Element combos**: the 2nd+ card of one element in a turn burns, mends, shields or draws — every hand is a sequencing decision.
- **A Warden who plays back**: she chains her own combos, clears your Guards, takes favourable trades and goes for your lantern when she can.
- **Polish**: fanned hand with hover lift, deal/summon/combo animations, floating damage, screen shake, drifting embers, WebAudio-synthesized effects.
- **Structure**: `game/src/cards.js` (card pool), `engine.js` (rules + AI), `render.js` (table), `audio.js` (synth), `main.js` (input + screens), `style.css` (table felt and card art — zero image files).

## Run it

```sh
node serve.ts
# then open http://localhost:8080 — or just open game/index.html in a desktop browser
```

Controls: click a card to play it · click your creature, then a target, to attack · `1`–`7` play a card · `E` end turn · `H` help · `M` sound.

---

<sub>Entered on [make.fun](https://make.fun/?ref=dfkzjsa3&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
