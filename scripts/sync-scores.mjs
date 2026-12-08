import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const ifAvailable = args[0] === '--if-available';
const configuredSource = (ifAvailable ? args[1] : args[0]) ?? process.env.MUSESCORE_SOURCE;
const defaultSource = 'G:/My Drive/2 Areas/Sheet Music/MuseScore/Build to aidanwyber.xyz';
const source = resolve(configuredSource ?? defaultSource);

if (ifAvailable && !configuredSource && (process.platform !== 'win32' || !existsSync(source))) {
	console.log('MuseScore export folder unavailable. Building with the committed score catalogue.');
} else if (!existsSync(source)) {
	console.error(`MuseScore export folder not found: ${source}`);
	process.exitCode = 1;
} else {
	const python = process.env.MUSESCORE_PYTHON ?? 'python';
	const script = resolve(import.meta.dirname, 'sync-scores.py');
	const result = spawnSync(python, [script, source], { stdio: 'inherit' });
	if (result.error) console.error(`Could not run ${python}: ${result.error.message}`);
	process.exitCode = result.status ?? 1;
}
