// render.js — draws the whole screen as ASCII and panels: the map with the
// @, named foes and their state, a nine-region progress strip, vitals (HP,
// stamina, warmth, rations), the quest with its true clue, gear against the
// dangers it answers, the encounter panel with predicted outcomes, and the
// turn log. Everything the brief requires is on screen at a glance.

import { W, H, REGIONS, GEAR, GEAR_ORDER, QUESTS, DANGER_TEXT, FOES } from "./config.js";
import { tileAt } from "./world.js";
import { intentOf, previewChoices, groundBonus } from "./encounters.js";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const bar = (v, max, cls) =>
  `<span class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, (v / max) * 100))}%"></i></span>`;

function mapHtml(state) {
  const region = state.pass.regions[state.region];
  const foeAt = new Map();
  for (const f of region.foes) if (f.state !== "dead") foeAt.set(`${f.x},${f.y}`, f);
  let html = "";
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = state.player;
      if (x === p.x && y === p.y) { html += `<span class="t-you">@</span>`; continue; }
      const foe = foeAt.get(`${x},${y}`);
      if (foe) {
        const near = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y) <= 1;
        const cls = foe.state === "stunned" ? "t-foe-stun"
          : foe.state === "feeding" ? "t-foe-fed" : near ? "t-foe-near" : "t-foe";
        html += `<span class="${cls}">${foe.kind}</span>`;
        continue;
      }
      const g = tileAt(region, x, y);
      const cls = { "^": "t-peak", "#": "t-rock", "T": "t-pine", ".": "t-snow",
        ",": "t-trail", "~": "t-ice", ":": "t-chasm", "░": "t-dark", "§": "t-mist",
        "R": "t-rockfall", "c": "t-cairn", "o": "t-ration", "<": "t-exit", ">": "t-exit",
        "Q": "t-quest", "B": "t-quest", ")": "t-gear", "=": "t-gear", "*": "t-gear",
        "+": "t-gear" }[g] ?? "t-snow";
      html += `<span class="${cls}">${esc(g)}</span>`;
    }
    html += "\n";
  }
  return html;
}

function stripHtml(state) {
  let cells = "";
  for (let r = 0; r < REGIONS; r++) {
    const here = r === state.region;
    const quest = r === REGIONS - 1;
    const mark = here ? "@" : quest ? (state.questDone ? "✓" : "Q") : state.pass.regions[r].visited ? "·" : "";
    cells += `<span class="cell${here ? " here" : ""}${quest ? " quest" : ""}">${r + 1}${mark}</span>`;
    if (r < REGIONS - 1) cells += `<span class="link">${state.questDone ? "⇠" : "—"}</span>`;
  }
  return cells;
}

export function render(state) {
  const region = state.pass.regions[state.region];
  const p = state.player;
  const quest = QUESTS[state.pass.questId];
  const dir = state.questDone ? "◀ RETURNING — WEST HOME, PASS CHANGED" : "▶ OUTBOUND — EAST TO REGION 9";
  document.getElementById("topbar").innerHTML =
    `SEED <b>${state.pass.seed}</b> · REGION <b>${state.region + 1}/9 ${esc(region.def.name)}</b>` +
    ` · TURN <b>${state.turn}</b> · WEATHER <b>${esc(region.def.weather)}</b>` +
    ` · SCORE <b>${state.score}</b> · <span class="dir">${dir}</span><br>` +
    `<span class="strip">${stripHtml(state)}</span>` +
    `<span class="strip-note">${state.questDone ? "east way sealed · rockfall & storm wolves on the way back" : "cairns lean east · gear gates the danger ahead"}</span>`;

  document.getElementById("map").innerHTML = mapHtml(state);
  document.getElementById("maplabel").textContent =
    `REGION ${state.region + 1}/9 — ${region.def.name}${region.changed ? " (CHANGED: rockfall, storm, wolves)" : ""} · < west exit · > east exit`;

  document.getElementById("vitals").innerHTML =
    `HP <b>${Math.max(0, p.hp)}/${p.maxHp}</b> ${bar(p.hp, p.maxHp, "hp")}` +
    ` STAMINA <b>${p.stamina}/${p.maxStamina}</b> ${bar(p.stamina, p.maxStamina, "st")}<br>` +
    `WARMTH <b>${p.warmth}/${p.maxWarmth}</b> ${bar(p.warmth, p.maxWarmth, "wm")}` +
    ` RATIONS <b>o×${p.rations}</b> · KILLS <b>${state.kills}</b> · MOMENTUM <b>×${state.momentum}</b>`;

  const danger = region.def.danger;
  document.getElementById("quest").innerHTML =
    `QUEST (${state.pass.questId}): <b>${esc(quest.label)}</b>${state.questDone ? " — <span class='done'>SETTLED ✓ get home</span>" : ""}<br>` +
    `<span class="clue">TRUE CLUE: ${esc(quest.clue)}</span><br>` +
    (danger ? `<span class="danger">${esc(DANGER_TEXT[danger])}</span>` : `<span class="clue">No gate here — breathe, eat, plan.</span>`);

  document.getElementById("gear").innerHTML =
    `<b>GEAR GATES DANGER:</b> ` + GEAR_ORDER.map((g) => {
      const have = state.gear[g];
      return `<span class="${have ? "have" : "lack"}">${GEAR[g].glyph} ${GEAR[g].label} ${have ? "✓" : "—"}</span>`;
    }).join(" · ") +
    `<br><span class="dim">chasm Rope · ice Crampons · dark Lantern · mist Ward · rockfall Rope/stamina</span>`;

  const foe = state.encounter;
  const panel = document.getElementById("encounter");
  if (state.over) {
    panel.className = "panel end";
    panel.innerHTML = `<b>${state.won ? "★ RUN COMPLETE — THE MOUNTAIN LETS YOU GO" : "✝ THE MOUNTAIN KEEPS YOU"}</b><br>` +
      `${esc(state.endText)}<br>` +
      `Seed ${state.pass.seed} · Quest: ${esc(quest.label)} ${state.questDone ? "settled ✓" : "unsettled"} · ` +
      `Turns ${state.turn} · Kills ${state.kills} · Score <b>${state.score}</b> · HP ${Math.max(0, p.hp)}/${p.maxHp}<br>` +
      `<span class="dim">R retry this seed · N new seed · share the seed number to share the pass</span>`;
  } else if (foe) {
    const intent = intentOf(foe);
    const ground = groundBonus(state, foe);
    panel.className = "panel fight";
    panel.innerHTML =
      `<b>⚔ ENCOUNTER: ${foe.kind} ${FOES[foe.kind].name} · HP ${foe.hp}/${foe.maxHp} · DMG ${FOES[foe.kind].dmg} · state: ${foe.state}${foe.stun ? ` ${foe.stun}t` : ""}</b><br>` +
      `<span class="intent">INTENT: ${esc(intent.text)}</span>` +
      (ground.notes.length ? `<br><span class="ground">GROUND: ${esc(ground.notes.join(" · "))}</span>` : "") +
      previewChoices(state, foe).map((c) =>
        `<div class="choice"><span class="key">[${c.key}] ${esc(c.name)}</span> — ${esc(c.text)}</div>`).join("") +
      `<span class="dim">…or move away (arrows/WASD/vi) and let it follow. Every choice costs something.</span>`;
  } else {
    panel.className = "panel calm";
    const near = region.foes.filter((f) => f.state !== "dead")
      .map((f) => `${f.kind} ${FOES[f.kind].name} (HP ${f.hp}, ${f.state}, intent: ${f.intent})`).join(" · ");
    panel.innerHTML = `<b>${state.questDone ? "THE WAY BACK" : "THE CLIMB"}</b> — ` +
      (state.questDone ? "west, through a pass that changed behind you. Reach Region 1's < exit to finish."
                       : `east to Region 9: ${esc(quest.verb)}. Step beside a foe to face its intent.`) +
      (near ? `<br><span class="dim">In this region: ${esc(near)}</span>` : "") +
      `<br><span class="dim">Move: arrows/WASD/vi · E eat ration (+6 HP, +warmth) · . wait · 1–4 encounter choice</span>`;
  }

  document.getElementById("log").innerHTML =
    state.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join("");
}
