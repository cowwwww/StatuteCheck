// Load the measured release even after the interactive checker changes.
import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const revision = '65cf1017ba796b803a74b64524b26f9cc0b3b847';
const root = fileURLToPath(new URL('../', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'statutecheck-study-'));
const snapshot = path => execFileSync('git', ['show', revision + ':' + path], {
  cwd: root, maxBuffer: 32 * 1024 * 1024,
});
let engine;
try {
  for (const name of ['checker.mjs', 'regional.mjs']) {
    writeFileSync(join(directory, name), snapshot(name));
  }
  engine = await import(pathToFileURL(join(directory, 'checker.mjs')));
} finally {
  rmSync(directory, {force: true, recursive: true});
}
export const audit = engine.audit;
export const regions = JSON.parse(snapshot('data/regions.json'));
const uk = JSON.parse(snapshot('data/statutes.json'));
export const corpus = {...uk, acts: [...uk.acts, ...regions]};
