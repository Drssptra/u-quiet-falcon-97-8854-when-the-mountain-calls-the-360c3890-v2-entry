// encounters.js — the heart of the game: an ordinary encounter is a real
// tactical choice. The foe's intent is telegraphed, the ground matters
// (high ground, ice, a choke point at your back), and four answers each cost
// something different: stamina and blood, a gear trick, ground, or food.
// Every option prints its predicted outcome before you commit.

import { FOES, GEAR, GEAR_ORDER, INTENTS } from "./config.js";
import { rngPick } from "./random.js";
import { tileAt, isWall } from "./world.js";

export function rollIntent(rng, foe) {
  foe.intent = foe.hp <= foe.maxHp / 3 && rng() < 0.4
    ? "guard" : rngPick(rng, INTENTS).id;
  return foe.intent;
}
export const intentOf = (foe) => INTENTS.find((i) => i.id === foe.intent);

// Ground truth: what the tiles around the fight do to the maths.
export function groundBonus(state, foe) {
  const region = state.pass.regions[state.region];
  const p = state.player;
  let atk = 0, notes = [];
  const beside = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy]) => tileAt(region, p.x+dx, p.y+dy));
  if (beside.some((t) => t === "^")) { atk += 1; notes.push("high ground +1 dmg"); }
  if (tileAt(region, p.x, p.y) === "~" && state.gear.crampons) {
    atk += 1; notes.push("crampon stance on ice +1 dmg");
  }
  if (beside.filter(isWall).length >= 2) notes.push("choke point at your back: retreat is safe");
  return { atk, notes };
}

// The gear trick available right now: the answering gear for this region's
// danger if carried, else any carried gear (a trick is a trick).
export function trickGear(state) {
  const danger = state.pass.regions[state.region].def.danger;
  const answering = GEAR_ORDER.find((g) => GEAR[g].answers === danger && state.gear[g]);
  return answering ?? GEAR_ORDER.find((g) => state.gear[g]) ?? null;
}

// Predicted outcomes, shown on the panel before the player commits. This is
// what makes the choice tactical instead of a guess.
export function previewChoices(state, foe) {
  const p = state.player;
  const intent = intentOf(foe);
  const ground = groundBonus(state, foe);
  let fightDmg = 5 + ground.atk;
  if (intent.id === "lunge") fightDmg += 2;
  if (intent.id === "guard") fightDmg = Math.ceil(fightDmg / 2);
  if (intent.id === "stalk") fightDmg += 1;
  const taken = intent.id === "guard" || intent.id === "howl" ? 0
    : FOES[foe.kind].dmg + (intent.id === "lunge" ? 2 : 0);
  const trick = trickGear(state);
  return [
    { key: "1/F", name: "FIGHT",
      text: `deal ${fightDmg} (${intent.fightNote}), cost 2 stamina, take ${taken} — foe HP ${foe.hp}→${Math.max(0, foe.hp - fightDmg)}, you ${p.hp}→${p.hp - taken}` },
    { key: "2/G", name: trick ? `GEAR: ${GEAR[trick].label.toUpperCase()}` : "GEAR: NONE CARRIED",
      text: trick ? `${GEAR[trick].trick} — foe HP ${foe.hp}→${Math.max(0, foe.hp - 3)}, you stay ${p.hp}`
                  : "find gear in the pass to unlock a free stun" },
    { key: "3/R", name: "RETREAT TO CHOKE POINT",
      text: `step back west, +3 stamina, foe advances — lose ground, keep blood (you stay ${p.hp})` },
    { key: "4/T", name: "THROW A RATION",
      text: p.rations > 0
        ? `spend 1 of ${p.rations} rations: foe feeds 3 turns, walk past free (you stay ${p.hp})`
        : "no rations left — food was a tactic, and it is spent" },
  ];
}

// Resolve one choice. Returns log lines; mutates state. Death is checked by
// the caller so the run-end panel can report the outcome either way.
export function resolveChoice(state, foe, choice, rng) {
  const p = state.player;
  const name = FOES[foe.kind].name;
  const intent = intentOf(foe);
  const lines = [];
  if (choice === 1) {                                   // FIGHT
    const ground = groundBonus(state, foe);
    let dmg = 5 + ground.atk + (intent.id === "lunge" ? 2 : intent.id === "stalk" ? 1 : 0);
    if (intent.id === "guard") dmg = Math.ceil(dmg / 2);
    foe.hp -= dmg;
    p.stamina = Math.max(0, p.stamina - 2);
    state.momentum += 1;
    lines.push(`You strike the ${name} for ${dmg}${ground.notes.length ? ` (${ground.notes.join(", ")})` : ""}. Momentum x${state.momentum}.`);
    if (foe.hp > 0 && intent.id !== "guard" && intent.id !== "howl") {
      const taken = FOES[foe.kind].dmg + (intent.id === "lunge" ? 2 : 0);
      p.hp -= taken;
      lines.push(`Its ${intent.id} lands for ${taken}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
    }
    if (intent.id === "howl" && foe.hp > 0) lines.push(`The ${name} howls — something answers from the rocks.`);
  } else if (choice === 2) {                            // GEAR TRICK
    const trick = trickGear(state);
    if (!trick) { lines.push("No gear carried — the trick needs a tool."); return lines; }
    foe.hp -= 3; foe.stun = 2; foe.state = "stunned";
    state.momentum += 1;
    lines.push(`${GEAR[trick].label} trick: the ${name} is stunned 2 turns and takes 3. You take nothing.`);
  } else if (choice === 3) {                            // RETREAT
    p.x = Math.max(1, p.x - 2);
    p.stamina = Math.min(p.maxStamina, p.stamina + 3);
    state.momentum = 0;
    lines.push(`You give ground to the choke point, breath back (+3 stamina). The ${name} advances.`);
  } else if (choice === 4) {                            // THROW RATION
    if (p.rations <= 0) { lines.push("No rations to throw."); return lines; }
    p.rations -= 1; foe.fed = 3; foe.state = "feeding";
    lines.push(`The ${name} falls on the ration. Three free turns — walk past.`);
  }
  if (foe.hp <= 0) {
    foe.state = "dead";
    state.kills += 1;
    state.score += 40 + state.momentum * 10;
    lines.push(`The ${name} is down. +${40 + state.momentum * 10} score. The way east is open.`);
  } else {
    rollIntent(rng, foe);
  }
  return lines;
}
