// cards.js — the Emberfall Duel card pool: four elements, creatures and spells.
// Every name, glyph and rule here is original to this game.

export const ELEMENTS = {
  ember: { name: "Ember", glyph: "◆", color: "#ff7a3c", deep: "#8f2d12", combo: "burns the Warden for 2" },
  tide:  { name: "Tide",  glyph: "●", color: "#38c8e8", deep: "#0d4d73", combo: "mends your lantern for 3" },
  stone: { name: "Stone", glyph: "▲", color: "#ffc94d", deep: "#7a5510", combo: "raises a 4-point shield" },
  gale:  { name: "Gale",  glyph: "✦", color: "#7be495", deep: "#1d5c38", combo: "draws you a card" },
};

// kind: "creature" joins the board with attack/health; "spell" resolves at once.
// keywords: guard (must be attacked first), swift (attacks the turn it arrives),
// leech (heals its hero for the damage it deals), spark N (damage on arrival).
export const CARD_POOL = [
  // ---- Ember: aggression ----
  { id: "cinder-imp",     name: "Cinder Imp",     element: "ember", kind: "creature", cost: 1, attack: 2, health: 1, glyph: "♨", rarity: "common", text: "Swift", keywords: ["swift"] },
  { id: "ash-hound",      name: "Ash Hound",      element: "ember", kind: "creature", cost: 2, attack: 3, health: 2, glyph: "♞", rarity: "common", text: "", keywords: [] },
  { id: "magma-brute",    name: "Magma Brute",    element: "ember", kind: "creature", cost: 4, attack: 5, health: 4, glyph: "♜", rarity: "rare", text: "Spark 2 — deals 2 to the enemy hero on arrival", keywords: ["spark2"] },
  { id: "phoenix-herald", name: "Phoenix Herald", element: "ember", kind: "creature", cost: 6, attack: 6, health: 5, glyph: "♛", rarity: "epic", text: "Swift · Spark 3", keywords: ["swift", "spark3"] },
  { id: "kindle",         name: "Kindle",         element: "ember", kind: "spell", cost: 1, glyph: "✺", rarity: "common", text: "Deal 2 damage to the enemy hero", effect: "burn2" },
  { id: "wildfire",       name: "Wildfire",       element: "ember", kind: "spell", cost: 3, glyph: "☄", rarity: "rare", text: "Deal 2 damage to ALL enemy creatures", effect: "wildfire" },

  // ---- Tide: sustain and draw ----
  { id: "mist-sprite",    name: "Mist Sprite",    element: "tide", kind: "creature", cost: 1, attack: 1, health: 2, glyph: "♟", rarity: "common", text: "Draw a card on arrival", keywords: ["draw1"] },
  { id: "reef-guardian",  name: "Reef Guardian",  element: "tide", kind: "creature", cost: 3, attack: 2, health: 5, glyph: "♜", rarity: "common", text: "Guard", keywords: ["guard"] },
  { id: "deep-leviathan", name: "Deep Leviathan", element: "tide", kind: "creature", cost: 7, attack: 7, health: 8, glyph: "♚", rarity: "epic", text: "Guard · Leech", keywords: ["guard", "leech"] },
  { id: "second-wind",    name: "Second Wind",    element: "tide", kind: "spell", cost: 2, glyph: "≈", rarity: "common", text: "Mend your lantern for 5 and draw a card", effect: "mend5draw" },
  { id: "undertow",       name: "Undertow",       element: "tide", kind: "spell", cost: 3, glyph: "∿", rarity: "rare", text: "Deal 4 damage to the strongest enemy creature", effect: "snipe4" },

  // ---- Stone: shields and walls ----
  { id: "pebble-golem",   name: "Pebble Golem",   element: "stone", kind: "creature", cost: 2, attack: 1, health: 4, glyph: "♟", rarity: "common", text: "Guard", keywords: ["guard"] },
  { id: "rampart-knight", name: "Rampart Knight", element: "stone", kind: "creature", cost: 4, attack: 3, health: 6, glyph: "♞", rarity: "rare", text: "Guard · Leech", keywords: ["guard", "leech"] },
  { id: "mountain-heart", name: "Mountain Heart", element: "stone", kind: "creature", cost: 6, attack: 4, health: 9, glyph: "♜", rarity: "epic", text: "Guard", keywords: ["guard"] },
  { id: "bulwark",        name: "Bulwark",        element: "stone", kind: "spell", cost: 2, glyph: "⛨", rarity: "common", text: "Gain a 6-point shield and draw a card", effect: "shield6draw" },
  { id: "quake",          name: "Quake",          element: "stone", kind: "spell", cost: 4, glyph: "≋", rarity: "rare", text: "Deal 3 damage to ALL creatures, then gain 4 shield", effect: "quake" },

  // ---- Gale: tempo and tricks ----
  { id: "zephyr-fox",     name: "Zephyr Fox",     element: "gale", kind: "creature", cost: 2, attack: 2, health: 2, glyph: "♞", rarity: "common", text: "Swift · Draw a card on arrival", keywords: ["swift", "draw1"] },
  { id: "storm-dancer",   name: "Storm Dancer",   element: "gale", kind: "creature", cost: 3, attack: 4, health: 3, glyph: "♝", rarity: "rare", text: "Swift", keywords: ["swift"] },
  { id: "sky-serpent",    name: "Sky Serpent",    element: "gale", kind: "creature", cost: 5, attack: 5, health: 5, glyph: "♛", rarity: "epic", text: "Leech", keywords: ["leech"] },
  { id: "tailwind",       name: "Tailwind",       element: "gale", kind: "spell", cost: 1, glyph: "༄", rarity: "common", text: "Gain 2 Ember this turn and draw a card", effect: "surge2draw" },
  { id: "cyclone",        name: "Cyclone",        element: "gale", kind: "spell", cost: 3, glyph: "◎", rarity: "rare", text: "Return the strongest enemy creature to its hand", effect: "bounce" },
];

export const cardById = (id) => CARD_POOL.find((card) => card.id === id);

// A 24-card deck: two copies of most cards, one of each epic — shuffled by the engine.
export function buildDeckList() {
  // Curated 26-card curve across all four elements, so combos are always reachable.
  return [
    "cinder-imp", "cinder-imp", "ash-hound", "ash-hound", "kindle", "magma-brute", "wildfire", "phoenix-herald",
    "mist-sprite", "mist-sprite", "reef-guardian", "second-wind", "undertow", "deep-leviathan",
    "pebble-golem", "pebble-golem", "rampart-knight", "bulwark", "quake", "mountain-heart",
    "zephyr-fox", "zephyr-fox", "storm-dancer", "tailwind", "cyclone", "sky-serpent",
  ];
}

export const DIFFICULTIES = {
  apprentice: { label: "Apprentice", wardenHp: 24, wardenName: "Pell, the Lantern-Keeper", aiSkill: 0.55, scoreBonus: 0 },
  warden:     { label: "Warden",     wardenHp: 30, wardenName: "Vessa, Warden of the Ninth Tide", aiSkill: 0.85, scoreBonus: 250 },
  nightmare:  { label: "Nightmare",  wardenHp: 38, wardenName: "The Ashen Warden", aiSkill: 1, scoreBonus: 600 },
};
