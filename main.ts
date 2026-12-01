// NEON SWARM's hand-in program (Node 22, standard library only). It copies
// this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library, which is the
// summary the judge reads. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader's container MAKEFUN_OUTPUT_DIR is unset, so /output is used.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, so a local run refuses what the grader would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`wrote ${join(outDir, 'dossier.json')} (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(describeOutput(outDir));
  process.exitCode = 1;
}

/** A short inventory of what was copied, so a refusal is easy to diagnose. */
function describeOutput(dir: string): string {
  const lines: string[] = [];
  const walk = (path: string, label: string): void => {
    let entries;
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      lines.push(`${label}: cannot be read`);
      return;
    }
    for (const entry of entries) {
      const child = join(path, entry.name);
      if (entry.isDirectory()) {
        walk(child, `${label}${entry.name}/`);
      } else if (entry.isFile()) {
        lines.push(`${label}${entry.name} (${statSync(child).size} bytes)`);
      } else {
        lines.push(`${label}${entry.name} (not a plain file)`);
      }
    }
  };
  walk(join(dir, 'game'), 'game/');
  walk(join(dir, 'screenshots'), 'screenshots/');
  const shotCount = countShots(join(dir, 'screenshots'));
  lines.push(`screenshots: ${shotCount} image(s), max ${DOSSIER_MAX_IMAGES}, each max ${DOSSIER_MAX_BYTES} bytes`);
  return lines.join('\n');
}

function countShots(dir: string): number {
  try {
    return readdirSync(dir, { withFileTypes: true }).filter(
      (entry) => entry.isFile() && !entry.name.startsWith('.'),
    ).length;
  } catch {
    return 0;
  }
}
