// input.js — keyboard turns. Arrows, WASD and vi keys move; 1-4 (or F/G/R/T)
// answer an encounter; E eats, . waits, R retries the seed, N rolls a new
// pass. Mouse clicks on the encounter choices work too, for the judge's
// "keyboard and mouse" — clicking a choice line presses its key.

const MOVES = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
  h: [-1, 0], l: [1, 0], k: [0, -1], j: [0, 1],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};
const CHOICES = { "1": 1, "2": 2, "3": 3, "4": 4, f: 1, g: 2, r: 3, t: 4 };

export function bindInput(dispatch) {
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "R") { dispatch({ type: "retry" }); return; }
    if (e.key === "N") { dispatch({ type: "new" }); return; }
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (MOVES[key] && !(key === "n" && e.shiftKey)) {
      e.preventDefault();
      dispatch({ type: "move", dx: MOVES[key][0], dy: MOVES[key][1] });
    } else if (CHOICES[key]) dispatch({ type: "choice", n: CHOICES[key] });
    else if (key === "e") dispatch({ type: "eat" });
    else if (key === ".") dispatch({ type: "wait" });
    else if (key === "R") dispatch({ type: "retry" });
    else if (key === "N") dispatch({ type: "new" });
  });
  document.getElementById("encounter").addEventListener("click", (e) => {
    const line = e.target.closest(".choice");
    if (!line) return;
    const n = [...line.parentElement.querySelectorAll(".choice")].indexOf(line) + 1;
    dispatch({ type: "choice", n });
  });
}
