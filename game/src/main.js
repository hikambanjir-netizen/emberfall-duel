// main.js — Emberfall Duel glue: screens, mouse/keyboard input, turn flow, saved record.
// Rules live in engine.js, drawing in render.js, card data in cards.js, sound in audio.js.

import { CARD_POOL, DIFFICULTIES, ELEMENTS, cardById } from "./cards.js";
import {
  attackWith, canPlayCard, endTurn, finalScore, logEvent, newDuel, playCard, wardenTakeTurn,
} from "./engine.js";
import {
  floatText, renderBattle, renderEndScreen, renderTitleFan, showScreen, showToast,
} from "./render.js";
import {
  isMuted, playComboSound, playDefeatDirge, playDrawSound, playHitSound, playSpellSound,
  playSummonSound, playTurnSound, playVictoryFanfare, setMuted,
} from "./audio.js";

const $ = (id) => document.getElementById(id);
const RECORD_KEY = "emberfall-duel-record-v1";

let difficultyKey = "warden";
let state = null;
const ui = { selectedAttackerUid: null, intentText: "", busy: false };

function loadRecord() {
  try {
    return { wins: 0, losses: 0, bestScore: 0, ...JSON.parse(localStorage.getItem(RECORD_KEY) ?? "{}") };
  } catch {
    return { wins: 0, losses: 0, bestScore: 0 };
  }
}

function saveRecord(record) {
  try { localStorage.setItem(RECORD_KEY, JSON.stringify(record)); } catch { /* private mode: play on */ }
}

function refreshTitleRecord() {
  const record = loadRecord();
  $("title-record").textContent = record.wins + record.losses > 0
    ? `🏆 CAREER · ${record.wins} WINS · ${record.losses} LOSSES · BEST SCORE ${record.bestScore}`
    : "🏆 FIRST DUEL — THE WARDEN IS WAITING";
}

function startDuel() {
  state = newDuel({ difficulty: DIFFICULTIES[difficultyKey] });
  ui.selectedAttackerUid = null;
  ui.busy = false;
  ui.intentText = `♚ ${state.warden.name} watches your hand…`;
  logEvent(state, `The duel begins — ${state.warden.name} lights her lantern.`);
  showScreen("battle-screen");
  renderBattle(state, ui);
  playDrawSound();
}

function finishDuelIfOver() {
  if (!state || state.phase === "playing") return false;
  const record = loadRecord();
  if (state.phase === "won") { record.wins += 1; playVictoryFanfare(); }
  else { record.losses += 1; playDefeatDirge(); }
  record.bestScore = Math.max(record.bestScore, finalScore(state));
  saveRecord(record);
  renderBattle(state, ui);
  setTimeout(() => {
    renderEndScreen(state, record);
    showScreen("end-screen");
    refreshTitleRecord();
  }, 1500);
  return true;
}

function shakeTable() {
  const stage = $("stage");
  stage.classList.remove("shake");
  void stage.offsetWidth;
  stage.classList.add("shake");
}

function onPlayerPlaysCard(uid) {
  if (!state || ui.busy || state.activeSide !== "player") return;
  const instance = state.player.hand.find((c) => c.uid === uid);
  if (!instance) return;
  const card = cardById(instance.cardId);
  if (!canPlayCard(state, "player", instance)) {
    showToast(card.cost > state.player.ember
      ? `Not enough Ember — ${card.name} costs ${card.cost}, you have ${state.player.ember}`
      : "Your board is full (4 creatures max)");
    return;
  }
  const comboBefore = state.comboCount;
  const tag = playCard(state, "player", uid);
  if (!tag) return;
  ui.selectedAttackerUid = null;
  if (tag === "summon") playSummonSound(); else playSpellSound();
  if (state.comboCount > comboBefore && state.comboCount >= 2) {
    playComboSound();
    floatText(`${ELEMENTS[card.element].glyph} ${ELEMENTS[card.element].name.toUpperCase()} COMBO!`, 50, 38, "combo");
  }
  renderBattle(state, ui);
  finishDuelIfOver();
}

function onPlayerSelectsCreature(uid) {
  if (!state || ui.busy || state.activeSide !== "player") return;
  const creature = state.player.board.find((c) => c.uid === uid);
  if (!creature) return;
  if (!creature.ready) {
    showToast(creature.justPlayed ? "That creature just arrived — it attacks next turn (Swift aside)" : "That creature already attacked this turn");
    return;
  }
  ui.selectedAttackerUid = ui.selectedAttackerUid === uid ? null : uid;
  ui.intentText = ui.selectedAttackerUid
    ? `⚔ ${cardById(creature.cardId).name} ready — click a glowing target`
    : "";
  renderBattle(state, ui);
}

function onPlayerAttacks(target) {
  if (!state || ui.busy || ui.selectedAttackerUid == null) return;
  const wardenHpBefore = state.warden.hp + state.warden.shield;
  const tag = attackWith(state, "player", ui.selectedAttackerUid, target);
  if (!tag) {
    showToast("A Guard creature blocks the way — attack it first ⛨");
    return;
  }
  ui.selectedAttackerUid = null;
  ui.intentText = "";
  playHitSound();
  shakeTable();
  const dealt = wardenHpBefore - (state.warden.hp + state.warden.shield);
  if (dealt > 0) floatText(`-${dealt}`, 50, 13);
  renderBattle(state, ui);
  finishDuelIfOver();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function onPlayerEndsTurn() {
  if (!state || ui.busy || state.activeSide !== "player" || state.phase !== "playing") return;
  ui.busy = true;
  ui.selectedAttackerUid = null;
  for (const creature of state.player.board) creature.justPlayed = false;
  endTurn(state); // -> warden
  ui.intentText = `♚ ${state.warden.name} is plotting…`;
  renderBattle(state, ui);
  await sleep(750);

  const steps = [];
  wardenTakeTurn(state, (step) => steps.push(step));
  // Replay the Warden's decisions one beat at a time so they can be read and countered.
  for (const step of steps) {
    ui.intentText = `♚ ${step.text}`;
    if (step.type === "attack") { playHitSound(); shakeTable(); floatText("💥", 50, 78); }
    else if (step.tag === "summon") playSummonSound();
    else playSpellSound();
    renderBattle(state, ui);
    await sleep(620);
    if (state.phase !== "playing") break;
  }
  ui.busy = false;
  if (finishDuelIfOver()) return;
  endTurn(state); // -> player
  for (const creature of state.warden.board) creature.justPlayed = false;
  ui.intentText = "⚔ Your move, Ember-Bearer.";
  playTurnSound();
  renderBattle(state, ui);
  finishDuelIfOver();
}

// ---- input wiring: mouse ----
function wireInput() {
  $("player-hand").addEventListener("click", (event) => {
    const cardElement = event.target.closest("[data-hand-uid]");
    if (cardElement) onPlayerPlaysCard(Number(cardElement.dataset.handUid));
  });
  $("player-board").addEventListener("click", (event) => {
    const creatureElement = event.target.closest("[data-creature-uid]");
    if (creatureElement) onPlayerSelectsCreature(Number(creatureElement.dataset.creatureUid));
  });
  $("opponent-board").addEventListener("click", (event) => {
    const creatureElement = event.target.closest("[data-creature-uid]");
    if (creatureElement) onPlayerAttacks({ type: "creature", uid: Number(creatureElement.dataset.creatureUid) });
  });
  $("opponent-bar").addEventListener("click", (event) => {
    if (event.target.closest("[data-hero-target]")) onPlayerAttacks({ type: "hero" });
  });
  $("end-turn-button").addEventListener("click", onPlayerEndsTurn);
  $("concede-button").addEventListener("click", () => {
    if (!state || state.phase !== "playing" || ui.busy) return;
    state.phase = "lost";
    logEvent(state, "You lower your lantern and concede.");
    finishDuelIfOver();
  });
  $("help-button").addEventListener("click", toggleHelp);
  $("close-help-button").addEventListener("click", toggleHelp);
  $("sound-button").addEventListener("click", toggleSound);
  $("start-duel-button").addEventListener("click", startDuel);
  $("rematch-button").addEventListener("click", startDuel);
  $("back-to-title-button").addEventListener("click", () => { refreshTitleRecord(); showScreen("title-screen"); });
  $("next-warden-button").addEventListener("click", () => {
    const order = ["apprentice", "warden", "nightmare"];
    difficultyKey = order[Math.min(order.length - 1, order.indexOf(difficultyKey) + 1)];
    syncDifficultyButtons();
    showToast(`Next opponent: ${DIFFICULTIES[difficultyKey].wardenName}`);
    startDuel();
  });
  document.querySelectorAll(".difficulty-button").forEach((button) => {
    button.addEventListener("click", () => {
      difficultyKey = button.dataset.difficulty;
      syncDifficultyButtons();
      playDrawSound();
    });
  });
}

function syncDifficultyButtons() {
  document.querySelectorAll(".difficulty-button").forEach((button) => {
    button.classList.toggle("selected", button.dataset.difficulty === difficultyKey);
  });
}

function toggleHelp() {
  $("help-overlay").classList.toggle("hidden");
}

function toggleSound() {
  setMuted(!isMuted());
  $("sound-button").textContent = isMuted() ? "♪ MUTED" : "♪ SOUND";
  if (!isMuted()) playDrawSound();
}

// ---- input wiring: keyboard (1-7 play a card, E end turn, H help, M sound, Esc cancel) ----
function wireKeyboard() {
  document.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (key === "h") { toggleHelp(); return; }
    if (key === "m") { toggleSound(); return; }
    if (key === "escape") {
      if (!$("help-overlay").classList.contains("hidden")) toggleHelp();
      else { ui.selectedAttackerUid = null; ui.intentText = ""; if (state) renderBattle(state, ui); }
      return;
    }
    if (!$("title-screen").classList.contains("hidden") && (key === "enter" || key === " ")) {
      event.preventDefault(); startDuel(); return;
    }
    if (!state || state.phase !== "playing") return;
    if (key === "e") { onPlayerEndsTurn(); return; }
    const handIndex = Number(key) - 1;
    if (handIndex >= 0 && handIndex < state.player.hand.length) {
      onPlayerPlaysCard(state.player.hand[handIndex].uid);
    }
  });
}

function renderHelpElements() {
  $("help-elements").innerHTML = Object.values(ELEMENTS).map((element) => `
    <div class="help-element"><b style="color:${element.color}">${element.glyph} ${element.name}</b>
    Combo (2nd+ card in a turn) ${element.combo}.</div>`).join("");
}

// ---- drifting ember particles behind the table ----
function startEmberParticles() {
  const canvas = $("ember-canvas");
  const ctx = canvas.getContext("2d");
  const motes = Array.from({ length: 70 }, () => ({
    x: Math.random() * 1280, y: Math.random() * 720,
    radius: 1 + Math.random() * 2.6, speed: 0.25 + Math.random() * 0.8,
    drift: Math.random() * Math.PI * 2, warm: Math.random() < 0.72,
  }));
  (function frame() {
    ctx.clearRect(0, 0, 1280, 720);
    for (const mote of motes) {
      mote.y -= mote.speed;
      mote.x += Math.sin(mote.drift += 0.012) * 0.35;
      if (mote.y < -6) { mote.y = 726; mote.x = Math.random() * 1280; }
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
      ctx.fillStyle = mote.warm ? "rgba(255,170,80,.55)" : "rgba(140,220,255,.4)";
      ctx.shadowColor = mote.warm ? "#ff8a2a" : "#38c8e8";
      ctx.shadowBlur = 9;
      ctx.fill();
    }
    requestAnimationFrame(frame);
  })();
}

// ---- staged scenes for the entry screenshots (?scene=title|battle|victory|defeat) ----
// Real renders of this same code with a seeded mid-duel position, so the cover shots
// show the table exactly as a player sees it.
function seededRng(seed) {
  let value = seed;
  return () => { value = (value * 1103515245 + 12345) % 2147483648; return value / 2147483648; };
}

function stageScreenshotScene(scene) {
  if (scene === "title") return;
  difficultyKey = "warden";
  state = newDuel({ difficulty: DIFFICULTIES.warden, rng: seededRng(20261218) });
  let stagedUid = 9000;
  const give = (side, cardIds) => cardIds.map((cardId) => ({ uid: stagedUid++, cardId }));
  const summon = (side, cardId, health, ready) => {
    const card = cardById(cardId);
    state[side].board.push({
      uid: stagedUid++, cardId, attack: card.attack,
      health: health ?? card.health, maxHealth: card.health, ready, justPlayed: false,
    });
  };
  state.turn = 6;
  state.player.hp = 21; state.player.shield = 4;
  state.player.maxEmber = 6; state.player.ember = 4;
  state.warden.hp = scene === "victory" ? 0 : 14; state.warden.shield = 0;
  state.warden.maxEmber = 6; state.warden.ember = 2;
  summon("player", "magma-brute", 3, true);
  summon("player", "reef-guardian", 5, true);
  summon("player", "storm-dancer", 2, false);
  summon("warden", "rampart-knight", 4, false);
  summon("warden", "ash-hound", 2, false);
  summon("warden", "zephyr-fox", 1, false);
  state.player.hand = give("player", ["phoenix-herald", "kindle", "second-wind", "pebble-golem", "tailwind"]);
  state.warden.hand = give("warden", ["wildfire", "cyclone", "bulwark", "cinder-imp"]);
  state.comboElement = "ember"; state.comboCount = 1;
  state.stats = { cardsPlayed: 11, damageDealt: 16, combos: 3, biggestHit: 6, turnsTaken: 6 };
  logEvent(state, "Magma Brute strikes the lantern for 5!");
  logEvent(state, "◆ Ember combo — 2 burn damage!");
  logEvent(state, "Vessa summons Rampart Knight (3/6).");
  ui.intentText = "⚔ Magma Brute ready — click a glowing target";
  ui.selectedAttackerUid = state.player.board[0].uid;
  showScreen("battle-screen");
  renderBattle(state, ui);
  if (scene === "victory" || scene === "defeat") {
    state.phase = scene === "victory" ? "won" : "lost";
    if (scene === "defeat") { state.player.hp = 0; state.warden.hp = 9; }
    renderEndScreen(state, { wins: 3, losses: 1, bestScore: 2410 });
    showScreen("end-screen");
  }
}

function init() {
  const fanCards = ["phoenix-herald", "deep-leviathan", "mountain-heart", "sky-serpent", "magma-brute"]
    .map((id) => CARD_POOL.find((card) => card.id === id));
  renderTitleFan(fanCards);
  renderHelpElements();
  refreshTitleRecord();
  wireInput();
  wireKeyboard();
  startEmberParticles();
  const scene = new URLSearchParams(location.search).get("scene");
  if (scene) {
    document.body.classList.add("still-scene");
    stageScreenshotScene(scene);
  }
}

init();
