import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const distribution = resolve(process.argv[2] ?? join(import.meta.dirname, '../../Fourier-VST/build/distribution'));
const assetPath = '/assets/downloads/fourier';
const destination = join(import.meta.dirname, '../public', assetPath);
const archivePattern = /^Fourier-(\d+\.\d+\.\d+)-Windows-x64\.zip$/;
const versionOrder = new Intl.Collator('en', { numeric: true });

try {
	const filename = readdirSync(distribution, { withFileTypes: true })
		.filter(entry => entry.isFile() && archivePattern.test(entry.name))
		.map(entry => entry.name)
		.sort((a, b) => versionOrder.compare(b, a))[0];
	if (!filename) throw new Error(`No Fourier Windows x64 release ZIP found in ${distribution}`);

	const [, version] = archivePattern.exec(filename);
	const release = {
		name: `Fourier VST ${version} (Windows x64)`,
		filename,
		url: `${assetPath}/${filename}`,
	};

	mkdirSync(destination, { recursive: true });
	const staging = mkdtempSync(join(destination, '.sync-'));
	const stagedArchive = join(staging, filename);
	const stagedManifest = join(staging, 'release.json');
	try {
		copyFileSync(join(distribution, filename), stagedArchive);
		writeFileSync(stagedManifest, `${JSON.stringify(release, null, '\t')}\n`);
		renameSync(stagedArchive, join(destination, filename));
		renameSync(stagedManifest, join(destination, 'release.json'));
	} finally {
		rmSync(stagedArchive, { force: true });
		rmSync(stagedManifest, { force: true });
		rmdirSync(staging);
	}
	console.log(`Synced ${release.name} to ${release.url}`);
} catch (error) {
	console.error(`Fourier release sync failed: ${error.message}`);
	process.exitCode = 1;
}
