// Exports the Godot 3.5 project as an HTML5 build into public/godot/,
// then writes the engine config the client loader needs (godot-config.json),
// plus pre-gzipped copies of the big files (index.wasm.gz, index.pck.gz) that
// the loader fetches and unpacks with DecompressionStream.
//
// Usage: npm run export:godot
//        npm run export:godot -- --gzip-only   (re-gzip an existing export)
// Set GODOT3 to the Godot 3.5 executable if it isn't at the default path.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { constants, gzipSync } from 'node:zlib';

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, '..');
const godotProject = path.resolve(appRoot, '..', '..');
const outDir = path.join(appRoot, 'public', 'godot');
const outHtml = path.join(outDir, 'index.html');
const configPath = path.join(outDir, 'godot-config.json');

/** Files the loader downloads itself, so they get a .gz twin. */
const GZIP_FILES = ['index.wasm', 'index.pck'];

function exportProject() {
  const godotExe =
    process.env.GODOT3 ??
    path.join(
      homedir(),
      'Downloads',
      'Godot_v3.5-stable_win64.exe',
      'Godot_v3.5-stable_win64.exe'
    );

  if (!existsSync(godotExe)) {
    console.error(`Godot 3.5 not found at ${godotExe}. Set GODOT3 to its path.`);
    process.exit(1);
  }
  if (!existsSync(path.join(godotProject, 'project.godot'))) {
    console.error(`No project.godot found at ${godotProject}.`);
    process.exit(1);
  }

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  console.log(`Exporting ${godotProject} -> ${outDir}`);
  execFileSync(
    godotExe,
    ['--no-window', '--path', godotProject, '--export', 'HTML5', outHtml],
    { stdio: ['ignore', 'ignore', 'inherit'] }
  );

  if (!existsSync(outHtml)) {
    console.error('Godot export failed: no index.html was written.');
    process.exit(1);
  }

  // The custom shell (web_shell/shell.html) stores the engine config in a
  // data attribute; pull it out so the Devvit client can load it as JSON.
  const html = readFileSync(outHtml, 'utf8');
  const match = html.match(/data-godot-config='([^']*)'/);
  if (!match) {
    console.error('Could not find data-godot-config in the exported HTML.');
    process.exit(1);
  }
  const config = JSON.parse(match[1]);
  writeFileSync(configPath, JSON.stringify(config, null, 2));

  // The page itself is served by src/client/index.html, not Godot's shell.
  rmSync(outHtml);
  rmSync(path.join(outDir, 'index.png'), { force: true });

  console.log('Godot export done:', Object.keys(config.fileSizes).join(', '));
}

/** Writes <file>.gz (zlib level 9) next to each big file and records sizes. */
function gzipExport() {
  if (!existsSync(configPath)) {
    console.error(`No ${configPath}; export first.`);
    process.exit(1);
  }
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  const gzFileSizes = {};
  for (const name of GZIP_FILES) {
    const src = path.join(outDir, name);
    if (!existsSync(src)) {
      console.warn(`Skipping ${name}: not in the export.`);
      continue;
    }
    const raw = readFileSync(src);
    const gz = gzipSync(raw, { level: constants.Z_BEST_COMPRESSION });
    writeFileSync(`${src}.gz`, gz);
    gzFileSizes[`${name}.gz`] = gz.length;
    // Keep fileSizes in step with what is on disk.
    config.fileSizes[name] = raw.length;
    const pct = ((gz.length / raw.length) * 100).toFixed(1);
    console.log(`  ${name}: ${raw.length} -> ${gz.length} bytes gzipped (${pct}%)`);
  }
  config.gzFileSizes = gzFileSizes;
  writeFileSync(configPath, JSON.stringify(config, null, 2));
}

if (!process.argv.includes('--gzip-only')) exportProject();
gzipExport();
