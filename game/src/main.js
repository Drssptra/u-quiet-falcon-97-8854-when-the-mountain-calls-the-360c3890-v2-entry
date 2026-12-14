// main.js — run state and the turn loop. One @, nine seeded regions, one
// quest. Outbound you climb east, gear gating each danger; settle the quest
// at the summit and the pass changes behind you for the walk home. Death
// ends the run, and the outcome is reported either way.

import { W, H, REGIONS, START_HP, START_STAMINA, START_RATIONS, START_WARMTH,
         GEAR, GEAR_ORDER, QUESTS, FOES } from "./config.js";
import { makeRng, seedFromUrl, shotFromUrl } from "./random.js";
import { buildPass, changePass, tileAt, setTile, isWall } from "./world.js";
import { rollIntent, resolveChoice } from "./encounters.js";
import { bindInput } from "./input.js";
import { render } from "./render.js";
import { stageShot } from "./shots.js";

export function newRun(seed) {
  const pass = buildPass(seed);
  const state = {
    pass, rng: makeRng(seed ^ 0x9e3779b9),
    region: 0, turn: 0, kills: 0, score: 0, momentum: 0,
    questDone: false, over: false, won: false, endText: "",
    gear: Object.fromEntries(GEAR_ORDER.map((g) => [g, false])),
    player: { x: 2, y: Math.floor(H / 2), hp: START_HP, maxHp: START_HP,
              stamina: START_STAMINA, maxStamina: START_STAMINA,
              warmth: START_WARMTH, maxWarmth: START_WARMTH, rations: START_RATIONS },
    encounter: null, log: [],
  };
  pass.regions[0].visited = true;
  const q = QUESTS[pass.questId];
  log(state, `Seed ${seed}. Quest (${pass.questId}): ${q.label}.`);
  log(state, `TRUE CLUE: ${q.clue}`);
  log(state, `Region 1/9 ${pass.regions[0].def.name}. East, always east — until it isn't.`);
  return state;
}

export function log(state, line) {
  state.log.push(`t${state.turn} ${line}`);
  if (state.log.length > 60) state.log.shift();
}

const regionOf = (s) => s.pass.regions[s.region];
const foeAt = (s, x, y) => regionOf(s).foes.find((f) => f.state !== "dead" && f.x === x && f.y === y);
const adjacentFoe = (s) => regionOf(s).foes.find((f) =>
  f.state !== "dead" && Math.abs(f.x - s.player.x) + Math.abs(f.y - s.player.y) <= 1);

function settleQuest(state) {
  state.questDone = true;
  state.score += 300;
  log(state, QUESTS[state.pass.questId].done);
  changePass(state.pass, state.rng);
  log(state, "The pass changes behind you: rockfall, storm wolves, the east way sealed.");
}

function endRun(state, won, text) {
  state.over = true; state.won = won; state.endText = text;
  if (won) state.score += state.player.hp * 10 + state.player.rations * 25;
  log(state, text);
}

// Stepping on a tile: pickups, hazard tolls, exits, the quest itself.
function stepOn(state, x, y) {
  const region = regionOf(state);
  const g = tileAt(region, x, y);
  const gearId = GEAR_ORDER.find((id) => GEAR[id].glyph === g);
  if (gearId && !state.gear[gearId]) {
    state.gear[gearId] = true;
    setTile(region, x, y, ",");
    state.score += 50;
    log(state, `Picked up ${GEAR[gearId].label} ${GEAR[gearId].glyph} — it answers ${GEAR[gearId].answers} and unlocks a gear trick.`);
    return;
  }
  if (g === "o") {
    state.player.rations += 1;
    setTile(region, x, y, ".");
    log(state, `Ration found (o×${state.player.rations}). Food is a tactic: eat it, or throw it.`);
    return;
  }
  if (g === "Q" && !state.questDone) { settleQuest(state); setTile(region, x, y, ","); return; }
  const toll = { ":": ["rope", 3, "chasm"], "~": ["crampons", 2, "ice"],
                 "░": ["lantern", 2, "dark"], "§": ["ward", 3, "curse-mist"],
                 "R": ["rope", 2, "rockfall"] }[g];
  if (toll && !state.gear[toll[0]]) {
    state.player.hp -= toll[1];
    log(state, `The ${toll[2]} takes its toll: -${toll[1]} HP without ${GEAR[toll[0]].label}. HP ${Math.max(0, state.player.hp)}.`);
  } else if (toll) {
    log(state, `${GEAR[toll[0]].label} answers the ${toll[2]} — you cross free.`);
  }
}

function move(state, dx, dy) {
  if (state.over) return;
  const p = state.player;
  const nx = p.x + dx, ny = p.y + dy;
  const g = tileAt(regionOf(state), nx, ny);
  if (g === ">" && state.region < REGIONS - 1) {
    state.region += 1; p.x = 1; p.y = Math.floor(H / 2);
    regionOf(state).visited = true;
    state.score += 25;
    log(state, `Region ${state.region + 1}/9 ${regionOf(state).def.name}. Weather: ${regionOf(state).def.weather}.`);
    afterTurn(state); return;
  }
  if (g === "<") {
    if (state.region === 0 && state.questDone) {
      endRun(state, true, "You walk out of the pass under a clearing sky, quest settled, alive.");
    } else if (state.region > 0) {
      state.region -= 1; p.x = W - 2; p.y = Math.floor(H / 2);
      log(state, `Back into Region ${state.region + 1}/9 ${regionOf(state).def.name}${regionOf(state).changed ? " — changed: rockfall and wolves" : ""}.`);
    } else {
      log(state, "Home is west, but the quest is east. The mountain is still calling.");
    }
    afterTurn(state); return;
  }
  if (isWall(g)) { log(state, "Rock and pine say no. Find the trail."); return; }
  const foe = foeAt(state, nx, ny);
  if (foe) { state.encounter = foe; log(state, `${FOES[foe.kind].name} blocks the way — intent: ${foe.intent}. Choose.`); render(state); return; }
  p.x = nx; p.y = ny;
  stepOn(state, nx, ny);
  afterTurn(state);
}

// After every player turn: foes hunt, cold bites, intents re-roll, and the
// encounter panel refreshes against whoever now stands beside you.
function afterTurn(state) {
  if (state.over) { render(state); return; }
  state.turn += 1;
  const p = state.player;
  const weather = regionOf(state).def.weather;
  if (["storm", "blizzard", "snow"].includes(weather) && state.turn % 4 === 0) {
    p.warmth = Math.max(0, p.warmth - 1);
    if (p.warmth === 0) { p.hp -= 1; log(state, "The cold gets in: -1 HP. Eat, or get out of the storm."); }
  }
  p.stamina = Math.min(p.maxStamina, p.stamina + 1);
  for (const foe of regionOf(state).foes) {
    if (foe.state === "dead") continue;
    if (foe.stun > 0) { foe.stun -= 1; if (foe.stun === 0) foe.state = "hunting"; continue; }
    if (foe.fed > 0) { foe.fed -= 1; if (foe.fed === 0) foe.state = "hunting"; continue; }
    const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (dist > 1 && dist <= 9) {
      const dx = Math.sign(p.x - foe.x), dy = Math.sign(p.y - foe.y);
      const tries = Math.abs(p.x - foe.x) > Math.abs(p.y - foe.y) ? [[dx,0],[0,dy]] : [[0,dy],[dx,0]];
      for (const [mx, my] of tries) {
        const tx = foe.x + mx, ty = foe.y + my;
        if (!isWall(tileAt(regionOf(state), tx, ty)) && !foeAt(state, tx, ty) && !(tx === p.x && ty === p.y)) {
          foe.x = tx; foe.y = ty; break;
        }
      }
    }
    rollIntent(state.rng, foe);
  }
  if (p.hp <= 0) {
    endRun(state, false, `Dead in Region ${state.region + 1}/9 ${regionOf(state).def.name} on turn ${state.turn}. The pass keeps its quest.`);
  }
  state.encounter = adjacentFoe(state) ?? null;
  if (state.encounter) {
    const f = state.encounter;
    log(state, `${f.kind} ${FOES[f.kind].name} is beside you — intent: ${f.intent.toUpperCase()}. 1 fight · 2 gear · 3 retreat · 4 ration.`);
  }
  render(state);
}

export function act(state, action) {
  if (action.type === "move") move(state, action.dx, action.dy);
  else if (action.type === "wait") { log(state, "You wait, watching the weather."); afterTurn(state); }
  else if (action.type === "eat") {
    const p = state.player;
    if (p.rations > 0) {
      p.rations -= 1; p.hp = Math.min(p.maxHp, p.hp + 6);
      p.warmth = Math.min(p.maxWarmth, p.warmth + 4);
      log(state, `Ration eaten: +6 HP, +4 warmth (HP ${p.hp}, o×${p.rations} left).`);
    } else log(state, "No rations left to eat.");
    afterTurn(state);
  } else if (action.type === "choice" && state.encounter && !state.over) {
    for (const line of resolveChoice(state, state.encounter, action.n, state.rng)) log(state, line);
    if (state.encounter.kind === "B" && state.encounter.state === "dead" && !state.questDone) settleQuest(state);
    afterTurn(state);
  } else if (action.type === "retry") location.search = `?seed=${state.pass.seed}`;
  else if (action.type === "new") location.search = `?seed=${Math.floor(Math.random() * 90000) + 1000}`;
}

const state = newRun(seedFromUrl());
const shot = shotFromUrl();
if (shot) stageShot(state, shot, { log, settleQuest, endRun });
bindInput((action) => act(state, action));
render(state);
