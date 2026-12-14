// config.js — every constant the mountain is built from: the nine regions,
// the three quests a seed can set, the gear that gates the dangers, the foes
// and their telegraphed intents, and the weather that bites on the way home.
// No logic lives here; world.js, encounters.js and render.js read these tables.

export const W = 46;            // map columns per region
export const H = 23;            // map rows per region
export const REGIONS = 9;       // the pass is nine connected regions, west to east
export const START_HP = 26;
export const START_STAMINA = 10;
export const START_RATIONS = 3;
export const START_WARMTH = 10; // cold is a clock: storm regions drain it

// West to east. Each region has one signature danger; the gear that answers
// it is always found at least one region earlier, so a careful climber is
// never hard-blocked — only punished for rushing past a pickup.
export const REGION_DEFS = [
  { name: "Trailhead Pines",   danger: null,      weather: "clear",      foe: "w" },
  { name: "The Rope Bridge",   danger: "chasm",   weather: "wind",       foe: "g" },
  { name: "Scree Steps",       danger: "rockfall",weather: "clear",      foe: "s" },
  { name: "The Frozen Tarn",   danger: "ice",     weather: "snow",       foe: "g" },
  { name: "Lantern Dark",      danger: "dark",    weather: "still air",  foe: "W" },
  { name: "Curse-Mist Hollow", danger: "mist",    weather: "mist",       foe: "l" },
  { name: "The Howling Saddle",danger: "chasm",   weather: "storm",      foe: "W" },
  { name: "The White Stair",   danger: "ice",     weather: "blizzard",   foe: "s" },
  { name: "Summit Shrine",     danger: "mist",    weather: "thin air",   foe: "B" },
];

// Gear: glyph on the map, the danger it answers, and the trick it unlocks in
// an encounter. Finding gear is the game's real progression.
export const GEAR = {
  rope:     { glyph: ")", label: "Rope",     answers: "chasm",    region: 1,
              trick: "lasso the foe's legs: stun 2 turns, deal 3, take nothing" },
  crampons: { glyph: "=", label: "Crampons", answers: "ice",      region: 3,
              trick: "crampon-kick from a sure stance: stun 2 turns, deal 3, take nothing" },
  lantern:  { glyph: "*", label: "Lantern",  answers: "dark",     region: 4,
              trick: "flare the lantern in its eyes: stun 2 turns, deal 3, take nothing" },
  ward:     { glyph: "+", label: "Ward",     answers: "mist",     region: 5,
              trick: "raise the ward-charm: stun 2 turns, deal 3, take nothing" },
};
export const GEAR_ORDER = ["rope", "crampons", "lantern", "ward"];

// What each danger does to a climber who meets it without the answering gear.
export const DANGER_TEXT = {
  chasm:    "CHASM: bare hands slip. Rope holds.",
  ice:      "ICE GATE: bare boots slide. Crampons bite.",
  dark:     "DARK: unseen teeth. A Lantern shows them.",
  mist:     "CURSE-MIST: it whispers your name. A Ward silences it.",
  rockfall: "ROCKFALL: loose scree. Rope, or spend stamina scrambling.",
};

// One seed, one quest. The clue is always true: it names the summit, the
// dangers on the way, and what settles the quest.
export const QUESTS = {
  relic: { label: "Recover the Sun Relic", glyph: "Q", verb: "take the Sun Relic from the shrine",
           clue: "three cairns lean east — the Relic sleeps in Region 9, past ice, dark and curse-mist.",
           done: "The Sun Relic is warm in your pack. Now get home: the pass has changed behind you." },
  curse: { label: "Break the Hollow Curse", glyph: "Q", verb: "shatter the curse-stone at the shrine",
           clue: "the mist thickens eastward — the curse-stone stands in Region 9. A Ward keeps you yourself.",
           done: "The curse-stone splits with a sound like ice. The mist lets go. Now get home." },
  beast: { label: "Drive Out the Summit Beast", glyph: "B", verb: "face the Summit Beast at the shrine",
           clue: "claw-marks climb east — the Beast dens in Region 9. Bring gear, rations, and a plan.",
           done: "The Beast flees down the far slope, howling. The pass is yours — if it lets you back." },
};

// Foes. `intent` is telegraphed a turn ahead, so every ordinary encounter is
// a readable tactical choice, never a dice ambush.
export const FOES = {
  w: { name: "Pine Wolf",    hp: 7,  dmg: 2 },
  g: { name: "Crag Goat",    hp: 9,  dmg: 3 },
  s: { name: "Scree Serpent",hp: 8,  dmg: 3 },
  W: { name: "Storm Wolf",   hp: 11, dmg: 4 },
  l: { name: "Mist Lynx",    hp: 10, dmg: 4 },
  B: { name: "Summit Beast", hp: 18, dmg: 5 },
};

export const INTENTS = [
  { id: "strike", text: "WILL STRIKE — a plain, honest hit",
    fightNote: "trade blows evenly" },
  { id: "lunge",  text: "WILL LUNGE — heavy hit, but leaves it open",
    fightNote: "it lunges open: +2 damage from you" },
  { id: "guard",  text: "WILL GUARD — braced; your blows glance off",
    fightNote: "guarded: your damage is halved" },
  { id: "howl",   text: "WILL HOWL — calls a friend if you linger",
    fightNote: "kill it now or face two" },
  { id: "stalk",  text: "IS STALKING — circling for your back",
    fightNote: "strike first or be flanked for +2" },
];

// Terrain glyphs and how the renderer colours them.
export const TERRAIN = {
  "^": "peak", "#": "rock", ".": "snow", ",": "trail", "T": "pine",
  "~": "ice", ":": "chasm", "░": "dark", "§": "mist", "R": "rockfall",
  "c": "cairn", "o": "ration", "<": "exit", ">": "exit", "=": "bridge",
};
