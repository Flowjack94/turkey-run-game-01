// Turkey Run: the Great Thanksgiving Escape — entrypoint.
//
// The game itself is a static bundle in game/ (plain HTML + ES modules, no
// libraries, no network), and this script is only the courier: it stages the
// game and its screenshots into the grader's output directory and asks the
// vendored make.fun helper to write the dossier the judge reads.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Where the game lives on disk, and where the grader wants the entry.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps (from reference/gate.json). Only text_max_bytes changes
// the dossier bytes; the rest mirror the gates that would reject the entry
// outright: at most 4 screenshots of 256 KiB each, at most 993 files and
// 48 MiB under game/, and no game path longer than 1000 bytes.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Make sure the destination folder exists, then copy the whole source tree
// into it when the source is there at all. Creating the target first means
// the folder is present in the output even when the source is missing.
function copyTreeIfPresent(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  if (existsSync(sourceDir)) {
    cpSync(sourceDir, targetDir, { recursive: true });
  }
}

// Stage the deliverables: the whole game folder first, then the screenshots.
// The screenshots folder is created regardless, so an entry with no
// screenshots still ships the folder in place.
function stageEntryFiles(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  copyTreeIfPresent(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
}

// Ask the vendored helper to measure the staged files and write the dossier.
function writeEntryDossier(): void {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, dossierCaps));
}

stageEntryFiles();
writeEntryDossier();
