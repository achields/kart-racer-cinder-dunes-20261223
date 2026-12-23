// Cinder Dunes Kart GP entrypoint: copies game/ and
// screenshots/ into the output directory and writes the
// dossier the scorer rebuilds and compares, using the kit's
// own library unchanged.
import {
  cpSync, existsSync, mkdirSync, readdirSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || join(here, 'out');

function copyTree(name: string): number {
  const from = join(here, name);
  const to = join(out, name);
  if (!existsSync(from)) {
    throw new Error(`missing ${name}/ beside main.ts`);
  }
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  return readdirSync(to, { recursive: true }).length;
}

mkdirSync(out, { recursive: true });
const gameFiles = copyTree('game');
const shots = copyTree('screenshots');
if (shots < 3 || shots > 4) {
  throw new Error(`screenshots/ holds ${shots} files, want 3 or 4`);
}
const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(
  `dossier.json written: ${dossier.length} bytes, ` +
  `${shots} screenshots, ${gameFiles} game entries`);
