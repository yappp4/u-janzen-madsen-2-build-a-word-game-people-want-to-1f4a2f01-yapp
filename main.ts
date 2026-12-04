// SPDX-License-Identifier: MIT
// CHAINFALL — the entry program: it hands the game in. It copies game/
// and screenshots/ from beside this file to the output directory and
// writes /output/dossier.json with the vendored make.fun library, the
// summary the judge reads.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The grader collects the output as another user than the one this
// program runs as, so every file handed in must be readable by everyone
// (files 0644, folders 0755) whatever mode the repository's files
// arrived with. The output directory itself is never re-chmodded —
// only the entries inside it are.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chmodSync, closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

// The repository root is where this file lives; the grader runs with
// cwd / and the repo at /bot, so nothing here trusts process.cwd().
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// Every entry under the output directory becomes world-readable.
function makeWorldReadable(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(path, 0o755);
      makeWorldReadable(path);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}
makeWorldReadable(outDir);

// The scorer's own caps: only text_max_bytes shapes the bytes; the
// others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or
// 48 MiB of game files in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  chmodSync(join(outDir, 'dossier.json'), 0o644);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one found by
  // the walk below, each with the cap it is over, and exit 1. The
  // grader keeps a run's output from you, so a local run is where you
  // read this before submit.
  console.error(refusalReport(outDir, caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: every refusal buildDossier would make, listed ----

/**
 * Every refusal buildDossier would make of the output directory, one
 * line each, where buildDossier itself stops at the first: a cap with
 * the path over it and what was measured, or another rule a file
 * breaks. It reads only directory listings and each screenshot's first
 * 8 bytes.
 */
function dossierRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const num = (value: number): string => value.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');

  // game/: plain files and directories only, within the caps.
  let gameEntries = 0;
  let gameBytes = 0;
  let indexBytes: number | undefined;
  const walk = (path: string, rel: string) => {
    let entries;
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${rel} cannot be read`);
      return;
    }
    for (const entry of entries) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(childRel) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        found.push(`dossier cap: game/${childRel} is a path of ${num(Buffer.byteLength(childRel))} bytes (max ${num(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`);
      }
      gameEntries += 1;
      const childPath = join(path, entry.name);
      let stat;
      try {
        stat = lstatSync(childPath);
      } catch {
        found.push(`dossier: game/${childRel} cannot be read`);
        continue;
      }
      if (stat.isDirectory()) walk(childPath, childRel);
      else if (stat.isFile()) {
        gameBytes += stat.size;
        if (childRel === 'index.html') indexBytes = stat.size;
      } else {
        found.push(`dossier: game/${childRel} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  };
  try {
    if (!lstatSync(gameDir).isDirectory()) throw new Error('not a directory');
    walk(gameDir, '');
  } catch {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  }
  if (gameEntries > (caps.game_max_files ?? 993)) {
    found.push(`dossier cap: game/ has ${num(gameEntries)} files and directories (max ${num(caps.game_max_files ?? 993)})`);
  }
  if (gameBytes > (caps.game_max_bytes ?? 50331648)) {
    found.push(`dossier cap: game/'s files come to ${num(gameBytes)} bytes (max ${num(caps.game_max_bytes ?? 50331648)})`);
  }
  if (indexBytes === undefined) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (indexBytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${num(indexBytes)} bytes (max ${num(INDEX_HTML_MAX_BYTES)})`);

  // screenshots/: 1 to 4 images, each a whole PNG or JPEG under the cap.
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  let shotNames: string[] = [];
  try {
    if (!lstatSync(shotsDir).isDirectory()) throw new Error('not a directory');
    shotNames = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  }
  if (shotNames.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shotNames.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${num(shotNames.length)} files (max ${num(maxShots)}): ${shotNames.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shotNames) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const path = join(shotsDir, name);
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${num(bytes)} bytes (max ${num(maxShotBytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses. */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below
    // still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
