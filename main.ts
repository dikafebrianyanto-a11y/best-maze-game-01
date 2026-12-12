// Senja Menara entrypoint: hands the finished game to the grader by
// copying game/ and screenshots/ into the output directory and writing
// the dossier the judge reads, built with the kit's own library.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The gate's caps for this bounty, as published in its rules.
const CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  cpSync(join(root, name), join(out, name), { recursive: true });
}

mkdirSync(out, { recursive: true });
copyTree("game");
copyTree("screenshots");

const dossier = buildDossier(out, CAPS);
writeFileSync(join(out, "dossier.json"), dossier);
console.log(`senja-menara: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${out}`);
