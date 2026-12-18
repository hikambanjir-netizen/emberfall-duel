// engine.js — Emberfall Duel rules: turns, Ember energy, combos, combat and the Warden AI.
// Pure state transitions; rendering and sound live in render.js / audio.js.

import { ELEMENTS, buildDeckList, cardById } from "./cards.js";

export const MAX_BOARD = 4;
export const MAX_HAND = 7;
export const MAX_EMBER = 8;

let nextInstanceId = 1;
export const makeInstance = (cardId) => ({ uid: nextInstanceId++, cardId });

export function shuffledDeck(rng) {
  const deck = buildDeckList().map(makeInstance);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function freshHero(name, hp) {
  return { name, hp, maxHp: hp, shield: 0, hand: [], board: [], deck: [], ember: 0, maxEmber: 0, fatigue: 0 };
}

export function newDuel({ difficulty, rng = Math.random }) {
  const state = {
    difficulty,
    rng,
    turn: 1,
    activeSide: "player",
    phase: "playing", // playing | won | lost
    player: freshHero("You, the Ember-Bearer", 30),
    warden: freshHero(difficulty.wardenName, difficulty.wardenHp),
    comboElement: null,
    comboCount: 0,
    log: [],
    stats: { cardsPlayed: 0, damageDealt: 0, combos: 0, biggestHit: 0, turnsTaken: 0 },
    lastEvent: null,
  };
  state.player.deck = shuffledDeck(rng);
  state.warden.deck = shuffledDeck(rng);
  drawCards(state, "player", 4);
  drawCards(state, "warden", 4);
  startTurn(state, "player", true);
  return state;
}

export const heroOf = (state, side) => state[side];
export const foeOf = (side) => (side === "player" ? "warden" : "player");

export function logEvent(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 4);
  state.lastEvent = text;
}

export function drawCards(state, side, count) {
  const hero = heroOf(state, side);
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (hero.deck.length === 0) {
      hero.fatigue += 1;
      damageHero(state, side, hero.fatigue, "fatigue");
      logEvent(state, `${hero.name} has no cards left — fatigue ${hero.fatigue}!`);
      continue;
    }
    const card = hero.deck.pop();
    if (hero.hand.length >= MAX_HAND) {
      logEvent(state, `${cardById(card.cardId).name} burned away (hand full).`);
      continue;
    }
    hero.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

export function startTurn(state, side, isFirstTurn = false) {
  const hero = heroOf(state, side);
  state.activeSide = side;
  state.comboElement = null;
  state.comboCount = 0;
  hero.maxEmber = Math.min(MAX_EMBER, hero.maxEmber + 1);
  hero.ember = hero.maxEmber;
  for (const creature of hero.board) creature.ready = true;
  if (!isFirstTurn) drawCards(state, side, 1);
  if (side === "player") state.stats.turnsTaken += 1;
}

export function endTurn(state) {
  if (state.phase !== "playing") return;
  if (state.activeSide === "player") {
    startTurn(state, "warden");
  } else {
    state.turn += 1;
    startTurn(state, "player");
  }
}

// Damage soaks into shield first; returns the HP actually lost.
export function damageHero(state, side, amount, source = "") {
  const hero = heroOf(state, side);
  const soaked = Math.min(hero.shield, amount);
  hero.shield -= soaked;
  const lost = amount - soaked;
  hero.hp -= lost;
  if (side === "warden" && lost > 0) {
    state.stats.damageDealt += lost;
    state.stats.biggestHit = Math.max(state.stats.biggestHit, lost);
  }
  if (hero.hp <= 0 && state.phase === "playing") {
    state.phase = side === "warden" ? "won" : "lost";
    logEvent(state, side === "warden" ? "The Warden's lantern shatters!" : "Your lantern goes dark…");
  }
  return lost;
}

export function healHero(state, side, amount) {
  const hero = heroOf(state, side);
  hero.hp = Math.min(hero.maxHp, hero.hp + amount);
}

function applyComboBonus(state, side, element) {
  const foe = foeOf(side);
  if (element === "ember") { damageHero(state, foe, 2, "combo"); logEvent(state, "◆ Ember combo — 2 burn damage!"); }
  if (element === "tide") { healHero(state, side, 3); logEvent(state, "● Tide combo — lantern mended for 3!"); }
  if (element === "stone") { heroOf(state, side).shield += 4; logEvent(state, "▲ Stone combo — +4 shield!"); }
  if (element === "gale") { drawCards(state, side, 1); logEvent(state, "✦ Gale combo — draw a card!"); }
  if (side === "player") state.stats.combos += 1;
}

export function canPlayCard(state, side, instance) {
  if (state.phase !== "playing" || state.activeSide !== side) return false;
  const card = cardById(instance.cardId);
  const hero = heroOf(state, side);
  if (card.cost > hero.ember) return false;
  if (card.kind === "creature" && hero.board.length >= MAX_BOARD) return false;
  return true;
}

// Plays a card from hand. Returns a short event tag for sound/animation, or null if illegal.
export function playCard(state, side, uid) {
  const hero = heroOf(state, side);
  const index = hero.hand.findIndex((c) => c.uid === uid);
  if (index < 0) return null;
  const instance = hero.hand[index];
  if (!canPlayCard(state, side, instance)) return null;
  const card = cardById(instance.cardId);
  hero.hand.splice(index, 1);
  hero.ember -= card.cost;
  if (side === "player") state.stats.cardsPlayed += 1;

  // Element combo: the 2nd+ card of one element in a turn triggers its bonus.
  if (state.comboElement === card.element) {
    state.comboCount += 1;
    applyComboBonus(state, side, card.element);
  } else {
    state.comboElement = card.element;
    state.comboCount = 1;
  }

  const foe = foeOf(side);
  if (card.kind === "creature") {
    const creature = {
      uid: instance.uid, cardId: card.id, attack: card.attack, health: card.health,
      maxHealth: card.health, ready: card.keywords.includes("swift"), justPlayed: true,
    };
    hero.board.push(creature);
    logEvent(state, `${hero.name} summons ${card.name} (${card.attack}/${card.health}).`);
    for (const keyword of card.keywords) {
      if (keyword.startsWith("spark")) damageHero(state, foe, Number(keyword.slice(5)), "spark");
      if (keyword === "draw1") drawCards(state, side, 1);
    }
    return "summon";
  }

  logEvent(state, `${hero.name} casts ${card.name}.`);
  resolveSpell(state, side, card.effect);
  return "spell";
}

function strongestCreature(hero) {
  return [...hero.board].sort((a, b) => b.attack + b.health - (a.attack + a.health))[0] ?? null;
}

export function resolveSpell(state, side, effect) {
  const hero = heroOf(state, side);
  const foeHero = heroOf(state, foeOf(side));
  switch (effect) {
    case "burn2": damageHero(state, foeOf(side), 2, "spell"); break;
    case "wildfire":
      for (const c of [...foeHero.board]) damageCreature(state, foeOf(side), c.uid, 2);
      break;
    case "mend5draw": healHero(state, side, 5); drawCards(state, side, 1); break;
    case "snipe4": {
      const target = strongestCreature(foeHero);
      if (target) damageCreature(state, foeOf(side), target.uid, 4);
      else damageHero(state, foeOf(side), 2, "spell");
      break;
    }
    case "shield6draw": hero.shield += 6; drawCards(state, side, 1); break;
    case "quake":
      for (const c of [...hero.board]) damageCreature(state, side, c.uid, 3);
      for (const c of [...foeHero.board]) damageCreature(state, foeOf(side), c.uid, 3);
      hero.shield += 4;
      break;
    case "surge2draw": hero.ember = Math.min(MAX_EMBER + 2, hero.ember + 2); drawCards(state, side, 1); break;
    case "bounce": {
      const target = strongestCreature(foeHero);
      if (target && foeHero.hand.length < MAX_HAND) {
        foeHero.board = foeHero.board.filter((c) => c.uid !== target.uid);
        foeHero.hand.push(makeInstance(target.cardId));
        logEvent(state, `${cardById(target.cardId).name} is blown back to hand!`);
      }
      break;
    }
  }
}

export function damageCreature(state, side, uid, amount) {
  const hero = heroOf(state, side);
  const creature = hero.board.find((c) => c.uid === uid);
  if (!creature) return false;
  creature.health -= amount;
  if (creature.health <= 0) {
    hero.board = hero.board.filter((c) => c.uid !== uid);
    logEvent(state, `${cardById(creature.cardId).name} falls.`);
    return true;
  }
  return false;
}

export function legalAttackTargets(state, side) {
  const foeHero = heroOf(state, foeOf(side));
  const guards = foeHero.board.filter((c) => cardById(c.cardId).keywords.includes("guard"));
  return guards.length > 0
    ? guards.map((c) => ({ type: "creature", uid: c.uid }))
    : [...foeHero.board.map((c) => ({ type: "creature", uid: c.uid })), { type: "hero" }];
}

// target: {type:"hero"} or {type:"creature", uid}. Returns event tag or null if illegal.
export function attackWith(state, side, attackerUid, target) {
  if (state.phase !== "playing" || state.activeSide !== side) return null;
  const hero = heroOf(state, side);
  const attacker = hero.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready) return null;
  const legal = legalAttackTargets(state, side);
  const isLegal = legal.some((t) => t.type === target.type && t.uid === target.uid);
  if (!isLegal) return null;
  attacker.ready = false;
  const attackerCard = cardById(attacker.cardId);
  if (target.type === "hero") {
    const lost = damageHero(state, foeOf(side), attacker.attack, "attack");
    logEvent(state, `${attackerCard.name} strikes the lantern for ${attacker.attack}!`);
    if (attackerCard.keywords.includes("leech") && lost > 0) healHero(state, side, lost);
    return "face";
  }
  const defender = heroOf(state, foeOf(side)).board.find((c) => c.uid === target.uid);
  const defenderCard = cardById(defender.cardId);
  logEvent(state, `${attackerCard.name} (${attacker.attack}) clashes with ${defenderCard.name} (${defender.attack}).`);
  damageCreature(state, foeOf(side), defender.uid, attacker.attack);
  const survived = heroOf(state, side).board.some((c) => c.uid === attacker.uid);
  if (survived || attacker.health > defender.attack) damageCreature(state, side, attacker.uid, defender.attack);
  if (attackerCard.keywords.includes("leech")) healHero(state, side, attacker.attack);
  return "clash";
}

export function finalScore(state) {
  const s = state.stats;
  const base = s.damageDealt * 40 + s.combos * 120 + s.cardsPlayed * 15 + s.biggestHit * 60;
  const winBonus = state.phase === "won" ? 1000 + state.player.hp * 25 + state.difficulty.scoreBonus : 0;
  return base + winBonus;
}

// ---- The Warden AI: greedy plays, readable trades, skill-scaled mistakes ----
export function wardenTakeTurn(state, onStep) {
  const steps = [];
  const hero = state.warden;
  // Play cards: most expensive affordable first, preferring same-element chains.
  let guard = 0;
  while (state.phase === "playing" && guard++ < 8) {
    const playable = hero.hand.filter((c) => canPlayCard(state, "warden", c));
    if (playable.length === 0) break;
    playable.sort((a, b) => {
      const ca = cardById(a.cardId), cb = cardById(b.cardId);
      const chainA = ca.element === state.comboElement ? 3 : 0;
      const chainB = cb.element === state.comboElement ? 3 : 0;
      return cb.cost + chainB - (ca.cost + chainA);
    });
    const pick = state.rng() < state.difficulty.aiSkill ? playable[0] : playable[playable.length - 1];
    const tag = playCard(state, "warden", pick.uid);
    if (!tag) break;
    steps.push({ type: "play", tag, text: state.lastEvent });
  }
  // Attack: clear guards, take favourable trades, otherwise go for the lantern.
  for (const creature of [...hero.board]) {
    if (state.phase !== "playing") break;
    if (!creature.ready) continue;
    const targets = legalAttackTargets(state, "warden");
    const creatureTargets = targets.filter((t) => t.type === "creature");
    let chosen = targets.find((t) => t.type === "hero") ?? creatureTargets[0];
    const lethal = state.player.hp + state.player.shield <= creature.attack;
    if (!lethal && creatureTargets.length > 0) {
      const killable = creatureTargets
        .map((t) => state.player.board.find((c) => c.uid === t.uid))
        .filter((c) => c && c.health <= creature.attack)
        .sort((a, b) => b.attack - a.attack)[0];
      const mustClearGuard = !targets.some((t) => t.type === "hero");
      if (killable && (mustClearGuard || killable.attack >= 3 || state.rng() < state.difficulty.aiSkill)) {
        chosen = { type: "creature", uid: killable.uid };
      } else if (mustClearGuard) {
        chosen = creatureTargets[0];
      }
    }
    if (chosen) {
      const tag = attackWith(state, "warden", creature.uid, chosen);
      if (tag) steps.push({ type: "attack", tag, text: state.lastEvent });
    }
  }
  for (const step of steps) onStep?.(step);
  return steps;
}

export const elementLabel = (element) => `${ELEMENTS[element].glyph} ${ELEMENTS[element].name}`;
