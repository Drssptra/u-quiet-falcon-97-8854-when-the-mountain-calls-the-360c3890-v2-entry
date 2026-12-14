// When the Mountain Calls: The ASCII Roguelike — hand-in program (v2).
//
// The game is static files under game/ and its renders under screenshots/.
// This program is only the courier: it copies both trees into the output
// directory exactly as they are, then asks the vendored make.fun game
// library to build dossier.json from those same two trees and writes the
// bytes it returns, untouched. No network, no clock, no randomness — run
// it twice and every output byte is the same.

import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// The repository root is wherever this file sits, so the program works no
// matter which directory the harness launches it from.
const repoRoot = dirname(fileURLToPath(import.meta.url));

// The platform points MAKEFUN_OUTPUT_DIR at the hand-in folder; /output is
// the conventional fallback when it does not.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate's caps for this bounty, as the rules state them: the dossier's
// source text is capped at 160 KiB, there are at most 4 screenshots of at
// most 256 KiB each, and game/ holds at most 993 files and directories
// totalling 48 MiB with no path longer than 1,000 UTF-8 bytes. Passing the
// same caps the gate rebuilds with keeps the two dossiers byte-identical.
const DOSSIER_CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1_000,
};

// Code-unit order, the same on every machine; localeCompare is not.
function byName(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

interface CopyReport {
  files: number;
  bytes: number;
}

// Copy one tree of plain files into the output, preserving relative paths.
// Entries are visited in sorted order at every level so the walk — and the
// summary printed afterwards — never depends on filesystem listing order.
// Anything that is not a plain file or a directory (a symlink, a socket, a
// device) is refused loudly instead of being followed or silently dropped:
// the hand-in is plain files only.
function copyTree(sourceDir: string, targetDir: string, label: string): CopyReport {
  const report: CopyReport = { files: 0, bytes: 0 };
  mkdirSync(targetDir, { recursive: true });
  const entries = readdirSync(sourceDir, { withFileTypes: true }).sort((a, b) =>
    byName(a.name, b.name),
  );
  for (const entry of entries) {
    const from = join(sourceDir, entry.name);
    const to = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      const nested = copyTree(from, to, `${label}/${entry.name}`);
      report.files += nested.files;
      report.bytes += nested.bytes;
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      report.files += 1;
      report.bytes += statSync(from).size;
    } else {
      throw new Error(`${label}/${entry.name} is not a plain file or directory; refusing to hand it in`);
    }
  }
  return report;
}

function main(): void {
  // Create the output directory if needed. Its permissions are the
  // platform's business, so they are left exactly as found.
  mkdirSync(outputDir, { recursive: true });

  const game = copyTree(join(repoRoot, "game"), join(outputDir, "game"), "game");
  const shots = copyTree(
    join(repoRoot, "screenshots"),
    join(outputDir, "screenshots"),
    "screenshots",
  );

  // buildDossier reads game/ and screenshots/ under the directory it is
  // given and returns the dossier as canonical JSON bytes. Those bytes go
  // to dossier.json exactly as returned — no re-serialising, no trailing
  // newline — because the gate rebuilds them and compares byte for byte.
  const dossier = buildDossier(repoRoot, DOSSIER_CAPS);
  writeFileSync(join(outputDir, "dossier.json"), dossier);

  console.log(
    `handed in: game/ ${game.files} files (${game.bytes} bytes), screenshots/ ${shots.files} files (${shots.bytes} bytes), ` +
      `dossier.json ${dossier.length} bytes -> ${outputDir}`,
  );
}

main();
