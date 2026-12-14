// world.js — builds the seeded pass: nine connected regions, each a 46x21
// ASCII map with a west and east exit, a signature danger band to cross, the
// gear that answers a later danger, cairns that mark the true clue, rations,
// and foes with names. When the quest is settled the pass changes behind
// you: rockfall seals old paths, storm wolves move in, the east way closes.

import { W, H, REGIONS, REGION_DEFS, GEAR, GEAR_ORDER, QUESTS, FOES } from "./config.js";
import { makeRng, rngInt, rngPick } from "./random.js";

const idx = (x, y) => y * W + x;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

function blankRegion(rng, def) {
  const tiles = new Array(W * H).fill(".");
  // Peak-and-rock border: the pass is a corridor carved through the mountain.
  for (let x = 0; x < W; x++) {
    tiles[idx(x, 0)] = rng() < 0.75 ? "^" : "#";
    tiles[idx(x, H - 1)] = rng() < 0.75 ? "^" : "#";
  }
  for (let y = 0; y < H; y++) {
    tiles[idx(0, y)] = rng() < 0.6 ? "^" : "#";
    tiles[idx(W - 1, y)] = rng() < 0.6 ? "^" : "#";
  }
  // Scattered cover: peaks and pines are walls you can fight beside
  // (high ground / choke points), snow and trail are open ground.
  for (let i = 0; i < 170; i++) {
    const x = rngInt(rng, 1, W - 2), y = rngInt(rng, 1, H - 2);
    const r = rng();
    tiles[idx(x, y)] = r < 0.34 ? "^" : r < 0.52 ? "T" : r < 0.66 ? "#" : r < 0.86 ? "," : ".";
  }
  return tiles;
}

// A danger band: a broken vertical wall of the region's hazard with two or
// three gaps. With the answering gear you walk the band itself; without it
// the gaps are the only way, and foes know it.
function carveDanger(rng, tiles, danger) {
  if (!danger) return;
  const glyph = { chasm: ":", ice: "~", dark: "░", mist: "§", rockfall: "R" }[danger];
  const cx = rngInt(rng, 20, 26);
  const gaps = new Set([rngInt(rng, 2, 6), rngInt(rng, 9, 12), rngInt(rng, 15, 18)]);
  for (let y = 1; y < H - 1; y++) {
    for (let dx = 0; dx < 3; dx++) {
      if (gaps.has(y) && dx === 1) tiles[idx(cx + dx, y)] = ",";
      else if (rng() < 0.92) tiles[idx(cx + dx, y)] = glyph;
    }
  }
  // A second, thinner hazard stain so the danger reads across the whole map.
  for (let i = 0; i < 44; i++) {
    const x = rngInt(rng, 4, W - 5), y = rngInt(rng, 1, H - 2);
    if (tiles[idx(x, y)] === "." || tiles[idx(x, y)] === ",") tiles[idx(x, y)] = glyph;
  }
}

function scatter(rng, tiles, glyph, count, avoid) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 400) {
    const x = rngInt(rng, 3, W - 4), y = rngInt(rng, 2, H - 3);
    const t = tiles[idx(x, y)];
    if ((t === "." || t === ",") && !avoid.has(idx(x, y))) {
      tiles[idx(x, y)] = glyph;
      avoid.add(idx(x, y));
      placed++;
    }
  }
}

export function buildPass(seed) {
  const rng = makeRng(seed);
  const questId = rngPick(rng, ["relic", "curse", "beast"]);
  const regions = [];
  for (let r = 0; r < REGIONS; r++) {
    const def = REGION_DEFS[r];
    const tiles = blankRegion(rng, def);
    carveDanger(rng, tiles, def.danger);
    const midY = Math.floor(H / 2);
    tiles[idx(0, midY)] = "<";            // west exit (home, eventually)
    tiles[idx(W - 1, midY)] = ">";        // east exit (deeper in)
    tiles[idx(1, midY)] = ",";
    tiles[idx(W - 2, midY)] = ",";
    const taken = new Set([idx(1, midY), idx(W - 2, midY)]);
    scatter(rng, tiles, "c", 3, taken);   // cairns: the clue made visible
    scatter(rng, tiles, "o", 2, taken);   // rations: food is a tactic
    // Gear placed a region or two before the danger it answers.
    const gearHere = GEAR_ORDER.filter((g) => GEAR[g].region === r + 1);
    for (const g of gearHere) scatter(rng, tiles, GEAR[g].glyph, 1, taken);
    // Foes: more, and worse, the higher you climb.
    const foes = [];
    const count = 2 + Math.floor(r / 2) + (r === REGIONS - 1 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      let x = 0, y = 0, guard = 0;
      do { x = rngInt(rng, 8, W - 4); y = rngInt(rng, 2, H - 3); }
      while ((tiles[idx(x, y)] === "^" || tiles[idx(x, y)] === "#") && guard++ < 200);
      const kind = r === REGIONS - 1 && i === 0 && questId === "beast" ? "B" : def.foe;
      foes.push({ kind, x, y, hp: FOES[kind].hp, maxHp: FOES[kind].hp,
                  state: "hunting", stun: 0, fed: 0, intent: "stalk" });
    }
    regions.push({ def, tiles, foes, visited: false, changed: false });
  }
  // The quest object waits at the summit shrine, east side of region 9.
  const summit = regions[REGIONS - 1];
  summit.tiles[idx(W - 4, Math.floor(H / 2))] = QUESTS[questId].glyph;
  summit.tiles[idx(W - 5, Math.floor(H / 2))] = ",";
  return { seed, questId, regions };
}

// The way back is not the way in. Called the moment the quest is settled:
// every region you already crossed is re-carved by weather and teeth.
export function changePass(pass, rng) {
  for (const region of pass.regions) {
    region.changed = true;
    const { tiles } = region;
    for (let i = 0; i < 34; i++) {                       // fresh rockfall
      const x = rngInt(rng, 2, W - 3), y = rngInt(rng, 1, H - 2);
      const t = tiles[idx(x, y)];
      if (t === "." || t === ",") tiles[idx(x, y)] = rng() < 0.6 ? "R" : "§";
    }
    region.def = { ...region.def, weather: "storm" };  // the storm arrives
    const wolves = 2;                                    // storm wolves move in
    for (let i = 0; i < wolves; i++) {
      const x = rngInt(rng, 10, W - 6), y = rngInt(rng, 3, H - 4);
      region.foes.push({ kind: "W", x, y, hp: FOES.W.hp, maxHp: FOES.W.hp,
                         state: "hunting", stun: 0, fed: 0, intent: "stalk" });
    }
  }
  // The east way seals: there is only home now.
  const summit = pass.regions[REGIONS - 1];
  summit.tiles[idx(W - 1, Math.floor(H / 2))] = "#";
}

export function tileAt(region, x, y) {
  return inBounds(x, y) ? region.tiles[idx(x, y)] : "^";
}
export function setTile(region, x, y, glyph) {
  if (inBounds(x, y)) region.tiles[idx(x, y)] = glyph;
}
export const isWall = (g) => g === "^" || g === "#" || g === "T";
