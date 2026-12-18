// render.js — draws the Emberfall Duel table: hero bars, boards, hands and end screens.
// All card art is CSS gradients + glyphs, so the game ships zero image files.

import { ELEMENTS, cardById } from "./cards.js";
import { MAX_BOARD, canPlayCard, finalScore, legalAttackTargets } from "./engine.js";

const $ = (id) => document.getElementById(id);
export const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function cardFaceHtml(card, { mini = false } = {}) {
  const element = ELEMENTS[card.element];
  const stats = card.kind === "creature"
    ? `<div class="card-stats"><span class="stat attack">⚔ ${card.attack}</span><span class="stat health">♥ ${card.health}</span></div>`
    : `<div class="card-stats spell-label">✦ SPELL ✦</div>`;
  return `
    <div class="card-cost" title="Costs ${card.cost} Ember">${card.cost}</div>
    <div class="card-element" style="color:${element.color}">${element.glyph} ${element.name.toUpperCase()}</div>
    <div class="card-art element-${card.element}"><span class="card-glyph">${card.glyph}</span></div>
    <div class="card-name">${escapeHtml(card.name)}</div>
    ${mini ? "" : `<div class="card-text">${escapeHtml(card.text || "A steady fighter.")}</div>`}
    ${stats}
    <div class="card-rarity rarity-${card.rarity}">${card.rarity.toUpperCase()}</div>`;
}

export function renderTitleFan(cards) {
  $("title-card-fan").innerHTML = cards.map((card, i) => `
    <div class="game-card fan-card element-border-${card.element}" style="--fan-index:${i}">${cardFaceHtml(card, { mini: true })}</div>`).join("");
}

function heroBarHtml(state, side, { targetable = false } = {}) {
  const hero = state[side];
  const hpPercent = Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100));
  const emberPips = Array.from({ length: Math.max(hero.maxEmber, 1) }, (_, i) =>
    `<span class="ember-pip ${i < hero.ember ? "lit" : ""}"></span>`).join("");
  const portrait = side === "warden" ? "♚" : "♜";
  return `
    <div class="hero-portrait ${side} ${targetable ? "targetable" : ""}" data-hero-target="${side}" title="${escapeHtml(hero.name)}">
      <span class="hero-glyph">${portrait}</span>
      <span class="hero-hp-badge">♥ ${hero.hp}</span>
      ${hero.shield > 0 ? `<span class="hero-shield-badge">⛨ ${hero.shield}</span>` : ""}
    </div>
    <div class="hero-info">
      <div class="hero-name">${escapeHtml(hero.name)} ${side === "warden" ? `<span class="hero-subtitle">· ${state.difficulty.label} · deck ${hero.deck.length}</span>` : `<span class="hero-subtitle">· deck ${hero.deck.length} · score ${finalScore(state)}</span>`}</div>
      <div class="hp-track"><div class="hp-fill ${side}" style="width:${hpPercent}%"></div>
        <span class="hp-label">LANTERN ${hero.hp} / ${hero.maxHp}${hero.shield ? ` · ⛨ ${hero.shield} shield` : ""}</span></div>
      <div class="ember-row"><span class="ember-label">EMBER ${hero.ember}/${hero.maxEmber}</span>${emberPips}</div>
    </div>`;
}

function creatureHtml(state, side, creature, ui) {
  const card = cardById(creature.cardId);
  const element = ELEMENTS[card.element];
  const isGuard = card.keywords.includes("guard");
  const selected = ui.selectedAttackerUid === creature.uid;
  const targetable = side === "warden" && ui.selectedAttackerUid != null &&
    legalAttackTargets(state, "player").some((t) => t.type === "creature" && t.uid === creature.uid);
  const ready = side === "player" && creature.ready && state.activeSide === "player";
  const hurt = creature.health < creature.maxHealth;
  return `
    <div class="creature element-border-${card.element} ${selected ? "selected" : ""} ${targetable ? "targetable" : ""} ${ready ? "ready" : ""}"
         data-creature-uid="${creature.uid}" data-side="${side}" title="${escapeHtml(card.name)} — ${escapeHtml(card.text)}">
      <div class="creature-art element-${card.element}"><span>${card.glyph}</span></div>
      <div class="creature-name">${escapeHtml(card.name)}</div>
      <div class="creature-keywords" style="color:${element.color}">${element.glyph}${isGuard ? " ⛨ GUARD" : ""}${card.keywords.includes("swift") ? " » SWIFT" : ""}${card.keywords.includes("leech") ? " ♥ LEECH" : ""}</div>
      <div class="creature-stats">
        <span class="stat attack">⚔ ${creature.attack}</span>
        <span class="stat health ${hurt ? "hurt" : ""}">♥ ${creature.health}</span>
      </div>
      ${ready ? '<div class="ready-badge">READY — click to attack</div>' : ""}
      ${creature.justPlayed && !creature.ready ? '<div class="sleep-badge">💤</div>' : ""}
    </div>`;
}

function boardHtml(state, side, ui) {
  const hero = state[side];
  const slots = hero.board.map((c) => creatureHtml(state, side, c, ui)).join("");
  const empty = Array.from({ length: MAX_BOARD - hero.board.length }, () =>
    `<div class="board-slot-empty">${side === "player" ? "summon here" : "·"}</div>`).join("");
  return slots + empty;
}

function playerHandHtml(state, ui) {
  return state.player.hand.map((instance, i) => {
    const card = cardById(instance.cardId);
    const playable = canPlayCard(state, "player", instance);
    const comboHint = state.comboElement === card.element && state.comboCount >= 1;
    return `
      <button class="game-card hand-card element-border-${card.element} ${playable ? "playable" : "unplayable"} ${comboHint ? "combo-glow" : ""}"
              data-hand-uid="${instance.uid}" style="--hand-index:${i};--hand-count:${state.player.hand.length}"
              title="${escapeHtml(card.name)} (${card.cost} Ember) — ${escapeHtml(card.text)}">
        ${cardFaceHtml(card)}
        <span class="hand-key">${i + 1}</span>
        ${comboHint && playable ? '<span class="combo-tag">COMBO!</span>' : ""}
      </button>`;
  }).join("");
}

function opponentHandHtml(state) {
  return state.warden.hand.map((_, i) => `
    <div class="card-back" style="--hand-index:${i};--hand-count:${state.warden.hand.length}"><span>◆</span></div>`).join("");
}

export function renderBattle(state, ui) {
  const heroTargetable = ui.selectedAttackerUid != null &&
    legalAttackTargets(state, "player").some((t) => t.type === "hero");
  $("opponent-bar").innerHTML = heroBarHtml(state, "warden", { targetable: heroTargetable });
  $("player-bar").innerHTML = heroBarHtml(state, "player");
  $("opponent-hand").innerHTML = opponentHandHtml(state);
  $("opponent-board").innerHTML = boardHtml(state, "warden", ui);
  $("player-board").innerHTML = boardHtml(state, "player", ui);
  $("player-hand").innerHTML = playerHandHtml(state, ui);

  const banner = $("turn-banner");
  if (state.phase === "won") banner.textContent = "🏆 THE WARDEN FALLS";
  else if (state.phase === "lost") banner.textContent = "🌑 YOUR LANTERN FADES";
  else banner.textContent = state.activeSide === "player" ? `⚔ YOUR TURN · ROUND ${state.turn}` : `♚ WARDEN'S TURN · ROUND ${state.turn}`;
  banner.className = state.activeSide === "player" ? "player-turn" : "warden-turn";

  const combo = $("combo-meter");
  if (state.comboElement && state.comboCount >= 1) {
    const element = ELEMENTS[state.comboElement];
    combo.innerHTML = `<span style="color:${element.color}">${element.glyph} ${element.name} chain ×${state.comboCount}</span>` +
      (state.comboCount === 1 ? `<small>play another ${element.name} card: ${element.combo}</small>` : `<small>combo active!</small>`);
    combo.classList.add("active");
  } else {
    combo.innerHTML = `<span>✦ Element combo</span><small>2 cards of one element in a turn trigger a bonus</small>`;
    combo.classList.remove("active");
  }

  $("battle-log").innerHTML = state.log.map((line, i) =>
    `<div class="log-line ${i === 0 ? "latest" : ""}">${escapeHtml(line)}</div>`).join("");
  $("intent-banner").textContent = ui.intentText ?? "";
  $("score-strip").innerHTML =
    `SCORE <b>${finalScore(state)}</b> · combos <b>${state.stats.combos}</b> · damage <b>${state.stats.damageDealt}</b> · cards played <b>${state.stats.cardsPlayed}</b>`;
  $("end-turn-button").disabled = state.activeSide !== "player" || state.phase !== "playing";
  $("end-turn-button").textContent = state.activeSide === "player" ? "END TURN ▸" : "WARDEN ACTS…";
}

export function renderEndScreen(state, record) {
  const won = state.phase === "won";
  $("end-emblem").textContent = won ? "🏆" : "🌑";
  $("end-title").textContent = won ? "VICTORY!" : "DEFEAT";
  $("end-title").className = won ? "victory" : "defeat";
  $("end-subtitle").innerHTML = won
    ? `The lantern of <b>${escapeHtml(state.warden.name)}</b> shatters into embers.<br>The Ninth Tide is yours — for now.`
    : `<b>${escapeHtml(state.warden.name)}</b> snuffs your lantern on round ${state.turn}.<br>Shuffle up, Ember-Bearer, and duel again.`;
  const rows = [
    ["Final score", finalScore(state)],
    ["Rounds", state.turn],
    ["Damage dealt", state.stats.damageDealt],
    ["Element combos", state.stats.combos],
    ["Cards played", state.stats.cardsPlayed],
    ["Biggest single hit", state.stats.biggestHit],
    ["Your lantern left", `${Math.max(0, state.player.hp)} / ${state.player.maxHp} HP`],
    ["Career record", `${record.wins} wins · ${record.losses} losses · best score ${record.bestScore}`],
  ];
  $("end-stats").innerHTML = rows.map(([label, value]) =>
    `<div class="end-stat"><span>${label}</span><b>${value}</b></div>`).join("");
  $("next-warden-button").style.display = won ? "" : "none";
}

export function showScreen(name) {
  for (const id of ["title-screen", "battle-screen", "end-screen"]) {
    $(id).classList.toggle("hidden", id !== name);
  }
}

export function floatText(text, xPercent, yPercent, className = "") {
  const layer = $("floating-layer");
  const element = document.createElement("div");
  element.className = `floating-text ${className}`;
  element.textContent = text;
  element.style.left = `${xPercent}%`;
  element.style.top = `${yPercent}%`;
  layer.appendChild(element);
  setTimeout(() => element.remove(), 1400);
}

export function showToast(text) {
  const toast = $("toast");
  toast.textContent = text;
  toast.classList.remove("hidden");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.add("hidden"), 2200);
}
