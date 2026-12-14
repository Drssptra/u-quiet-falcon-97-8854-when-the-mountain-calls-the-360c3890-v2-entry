// shots.js — staged states for the dossier screenshots (?shot=cover|quest|
// return|end&seed=4176). Each shot is a real state of the real game — same
// seeded pass, same renderer, same panels — posed at the moment that shows
// the system best: a dense mid-action encounter, the gear gate, the changed
// pass on the way back, and the run's end with its outcome.

import { FOES } from "./config.js";
import { setTile } from "./world.js";

function place(state, regionIdx, x, y) {
  state.region = regionIdx;
  state.player.x = x;
  state.player.y = y;
  for (let r = 0; r <= regionIdx; r++) state.pass.regions[r].visited = true;
}

function foe(state, kind, x, y, opts = {}) {
  const f = { kind, x, y, hp: opts.hp ?? FOES[kind].hp, maxHp: FOES[kind].hp,
              state: opts.state ?? "hunting", stun: opts.stun ?? 0,
              fed: opts.fed ?? 0, intent: opts.intent ?? "stalk" };
  state.pass.regions[state.region].foes.push(f);
  return f;
}

function vitals(state, hp, stamina, warmth, rations, turn, kills, score, momentum) {
  Object.assign(state.player, { hp, stamina, warmth, rations });
  Object.assign(state, { turn, kills, score, momentum });
}

export function stageShot(state, shot, { log, settleQuest, endRun }) {
  const p = state.player;
  if (shot === "cover") {
    // Region 4, The Frozen Tarn: mid-action, goat lunging, wolves closing,
    // ice underfoot, gear answering the gate, exits both ways in frame.
    place(state, 3, 21, 10);
    state.gear.rope = true; state.gear.crampons = true;
    vitals(state, 17, 7, 6, 3, 87, 2, 340, 2);
    const region = state.pass.regions[3];
    region.foes.length = 0;
    setTile(region, 21, 10, "~");            // ice underfoot: crampon stance
    setTile(region, 20, 9, "^");             // high ground beside you
    setTile(region, 24, 6, "o");             // a ration worth detouring for
    setTile(region, 30, 14, "c");            // cairn: the clue, in the world
    state.encounter = foe(state, "g", 22, 10, { intent: "lunge" });
    foe(state, "w", 27, 7, { intent: "stalk" });
    foe(state, "W", 33, 13, { intent: "howl", hp: 8 });
    foe(state, "g", 14, 15, { state: "feeding", fed: 2, intent: "guard" });
    log(state, "Region 4/9 The Frozen Tarn. ICE GATE: bare boots slide. Crampons bite.");
    log(state, "Crag Goat paws the ice, head low. It WILL LUNGE.");
    log(state, "Ice underfoot — Crampons bite, no slide. High ground at your shoulder.");
    log(state, "Storm Wolf howls east; a fed goat ignores you west. Choose well.");
  } else if (shot === "quest") {
    // Region 6, Curse-Mist Hollow: the Ward in sight, mist tolling the
    // unwarded, a lynx stalking — gear gating danger, shown not told.
    place(state, 5, 18, 10);
    state.gear.rope = true; state.gear.crampons = true; state.gear.lantern = true;
    vitals(state, 19, 8, 8, 2, 132, 4, 610, 1);
    const region = state.pass.regions[5];
    region.foes.length = 0;
    setTile(region, 23, 10, "+");            // the Ward, just past the mist
    setTile(region, 19, 9, "§");
    setTile(region, 17, 11, "^");
    state.encounter = foe(state, "l", 19, 10, { intent: "stalk" });
    foe(state, "l", 30, 6, { intent: "guard" });
    foe(state, "W", 36, 14, { intent: "strike", hp: 6 });
    log(state, "Region 6/9 Curse-Mist Hollow. The mist whispers your name.");
    log(state, "The Ward + glints past the mist — cross, or pay the toll.");
    log(state, "Mist Lynx circles, IS STALKING. Strike first or be flanked.");
  } else if (shot === "return") {
    // The way back: quest settled, pass changed — rockfall, storm, wolves,
    // east sealed. Same region 3, unrecognisable.
    place(state, 2, 24, 10);
    state.gear.rope = true; state.gear.crampons = true;
    state.gear.lantern = true; state.gear.ward = true;
    vitals(state, 12, 5, 4, 1, 211, 7, 1180, 3);
    settleQuest(state);
    const region = state.pass.regions[2];
    region.foes.length = 0;
    setTile(region, 23, 9, "R"); setTile(region, 25, 11, "R");
    setTile(region, 24, 10, ",");
    state.encounter = foe(state, "W", 25, 10, { intent: "howl", hp: 9 });
    foe(state, "W", 18, 6, { intent: "stalk" });
    foe(state, "s", 31, 15, { intent: "lunge", hp: 5 });
    log(state, "Quest settled. The east way is sealed; home is west through the storm.");
    log(state, "Rockfall has re-carved Scree Steps. Storm Wolves own it now.");
    log(state, "Storm Wolf WILL HOWL — kill it, stun it, feed it, or run the choke.");
  } else if (shot === "end") {
    // Run end: home, alive, quest settled — outcome and score on the panel.
    place(state, 0, 2, 10);
    state.gear.rope = true; state.gear.crampons = true;
    state.gear.lantern = true; state.gear.ward = true;
    vitals(state, 9, 6, 7, 1, 248, 9, 0, 0);
    settleQuest(state);
    state.score = 1425;
    endRun(state, true, "You walk out of the pass under a clearing sky, quest settled, alive. The mountain called; you answered; it let you go.");
    state.encounter = null;
  }
  void p;
}
