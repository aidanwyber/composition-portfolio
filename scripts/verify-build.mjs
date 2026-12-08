import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const xml = readFileSync('docs/sitemap.xml', 'utf8');
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(
	match => new URL(match[1]),
);
const scoreProjects = JSON.parse(readFileSync('src/data/score-projects.json', 'utf8'));
assert.ok(urls.length >= 8 + 2 * scoreProjects.length, 'Two portfolios and both languages of all albums and imported scores must exist');
for (const project of scoreProjects) {
	assert.ok(existsSync(`src/data/score-metadata/${project.slug}.yaml`), 'The score project metadata was copied');
	for (const asset of [project.image, ...project.scores.flatMap(score => [score.file, score.recording]).filter(Boolean)]) {
		assert.ok(existsSync(`docs/assets/scores/${asset}`), `Missing built score asset: ${asset}`);
	}
	for (const [lang, section] of [['nl', 'werk'], ['en', 'work']]) {
		const route = `/${lang}/${section}/${project.slug}/`;
		assert.ok(urls.some(url => url.pathname === route), `Missing score project route: ${route}`);
		const html = readFileSync(`docs${route}index.html`, 'utf8');
		for (const score of project.scores) {
			const pdf = `/assets/scores/${score.file}`.replaceAll('&', '&amp;');
			assert.ok(html.includes(`href="${pdf}"`), `Missing score PDF link: ${score.file}`);
			if (score.recording) {
				const recording = `/assets/scores/${score.recording}`.replaceAll('&', '&amp;');
				assert.ok(html.includes(`href="${recording}"`), `Missing recording link: ${score.recording}`);
			}
		}
	}
}
assert.equal(
	new Set(urls.map(String)).size,
	urls.length,
	'Unique sitemap entries',
);
const entities = new Map();
const titles = new Set();
const contactEmail = readFileSync('src/data/site.ts', 'utf8').match(/email: '([^']+)'/)[1];
const fourierRelease = JSON.parse(readFileSync('docs/assets/downloads/fourier/release.json', 'utf8'));
assert.ok(existsSync(`docs${fourierRelease.url}`), 'The Fourier manifest points to a packaged ZIP');
const fourierDownload = `href="${fourierRelease.url}" download="${fourierRelease.filename}"`;
const fourierScreenshot = 'src="/assets/tools/fourier.png"';
for (const url of urls) {
	const html = readFileSync(`docs${url.pathname}index.html`, 'utf8');
	const lang = url.pathname.split('/')[1];
	assert.ok(html.includes(`<html lang="${lang}">`));
	assert.ok(html.includes(`<link rel="canonical" href="${url.href}"`));
	assert.ok(/<h1[\s>]/.test(html), 'Meaningful prerendered HTML');
	assert.ok(html.includes('name="description"'));
	assert.ok(html.includes('property="og:image"'));
	assert.ok(html.includes('index, follow'));
	const head = html.split('</head>')[0];
	assert.equal(
		[...head.matchAll(/hreflang="(?:nl|en|x-default)"/g)].length,
		3,
	);
	const title = html.match(/<title>(.*?)<\/title>/)[1];
	assert.ok(!titles.has(title), 'Each route has a unique title');
	titles.add(title);
	const json = [
		...html.matchAll(
			/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
		),
	];
	assert.equal(json.length, 1, 'Exactly one graph per page');
	const data = JSON.parse(json[0][1]);
	assert.equal(data['@context'], 'https://schema.org');
	const ids = data['@graph'].map(entity => entity['@id']);
	assert.equal(
		new Set(ids).size,
		ids.length,
		'No duplicate entities on a page',
	);
	const person = data['@graph'].find(entity => entity['@type'] === 'Person');
	assert.equal(person.name, 'Aidan Wyber');
	for (const entity of data['@graph']) {
		assert.ok(entity['@id'].startsWith(url.origin));
		assert.ok(!entity.aggregateRating && !entity.review && !entity.award);
		const old = entities.get(entity['@id']);
		if (old)
			assert.equal(
				old['@type'],
				entity['@type'],
				'Stable entity types across languages',
			);
		entities.set(entity['@id'], entity);
		if (entity['@type'] === 'MusicAlbum') {
			assert.match(
				entity.datePublished,
				/^\d{4}$/,
				'Preserve the supplied year precision',
			);
			assert.ok(entity.creator['@id'] === person['@id']);
			assert.ok(existsSync(`docs${new URL(entity.image).pathname}`));
			assert.ok(
				html.includes(entity.name),
				'Schema reflects visible content',
			);
			if (entity.track)
				assert.equal(
					entity.numTracks,
					entity.track.itemListElement.length,
				);
			if (entity.identifier) {
				assert.equal(entity.identifier.propertyID, 'UPC');
				assert.match(entity.identifier.value, /^\d+$/);
			}
		}
	}
	for (const match of html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g))
		assert.ok(existsSync(`docs${decodeURI(match[1]).replaceAll('&amp;', '&')}`), match[1]);
	assert.ok(!html.includes('react-dom'));
	assert.ok(!html.includes('your-email@example.com'), 'No placeholder enquiry address');
	if (url.pathname === `/${lang}/`) {
		const fourierPath = `/${lang}/${lang === 'nl' ? 'werk' : 'work'}/fourier/`;
		assert.ok(urls.some(entry => entry.pathname === fourierPath), 'Fourier has a project page in both languages');
		assert.ok(html.includes(`href="${fourierPath}"`) && html.includes(fourierScreenshot), 'The custom tools card links to its project page and shows the screenshot');
		assert.ok(html.includes(fourierDownload), 'The Fourier download matches the manifest');
		assert.ok(html.includes(fourierRelease.name), 'The Fourier download label is rendered');
		assert.deepEqual([...html.matchAll(/href="mailto:([^"]+)"/g)].map(match => match[1]), [contactEmail, contactEmail]);
		assert.ok(html.includes('id="work"') && html.includes('id="scores"'));
		assert.ok(!html.includes('id="showreel"') && !html.includes('Editable sample') && !html.includes('Bewerkbaar voorbeeld'));
		const faq = data['@graph'].filter(entity => entity['@type'] === 'FAQPage');
		assert.equal(faq.length, 1, 'One FAQ entity on each homepage');
		const footer = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)[1];
		assert.match(footer, /<details\b[^>]*\bid="faq"/, 'Q&A is in the footer');
		assert.ok(!/<details\b[^>]*\bid="faq"[^>]*\bopen/.test(footer), 'Q&A starts collapsed');
		assert.ok(faq[0].mainEntity.length > 0);
		const escapeText = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
		for (const question of faq[0].mainEntity) {
			assert.equal(question['@type'], 'Question');
			assert.equal(question.acceptedAnswer['@type'], 'Answer');
			assert.ok(footer.includes(`id="${question['@id'].split('#')[1]}"`));
			assert.ok(footer.includes(escapeText(question.name)), 'Question exists in prerendered footer');
			assert.ok(footer.includes(escapeText(question.acceptedAnswer.text)), 'Structured answer matches visible HTML');
		}
	} else {
		assert.ok(!data['@graph'].some(entity => entity['@type'] === 'FAQPage'), 'Shared FAQ markup is limited to the homepages');
	}
	if (url.pathname.endsWith('/fourier/')) {
		assert.ok(html.includes(fourierDownload) && html.includes(fourierScreenshot), 'The Fourier page shows the current download and screenshot');
		assert.ok(data['@graph'].some(entity => entity['@type'] === 'SoftwareApplication' && entity.name === 'Fourier VST'));
	}
	if (/\/(etudes-voor-cello|de-toekomst-in)\/$/.test(url.pathname)) {
		assert.ok(!/<a\b[^>]*href="[^"]+\.pdf"[^>]*\sdownload(?:[=\s>])/.test(html), 'Score PDFs are viewed online');
		assert.match(html, /<a\b[^>]*href="\/assets\/scores\/[^\"]+\.mp3"[^>]*\sdownload(?:[=\s>])/, 'Demo can be downloaded');
		assert.match(html, /href="\/assets\/scores\/[^"]+\.pdf" target="_blank"/, 'PDF opens in a new tab');
		assert.ok(/href="\/assets\/scores\/[^\"]+\.pdf"/.test(html), 'Real score PDF is linked');
		assert.ok(!html.includes('Recording forthcoming') && !html.includes('Opname volgt'));
		assert.ok(data['@graph'].some(entity => entity['@type'] === 'MusicComposition'));
	}
}
assert.ok(
	readFileSync('docs/robots.txt', 'utf8').includes(
		`Sitemap: ${urls[0].origin}/sitemap.xml`,
	),
);
assert.ok(readFileSync('docs/404.html', 'utf8').includes('noindex'));
assert.ok(existsSync('docs/assets/social/portfolio.png'));
assert.ok(existsSync('docs/.nojekyll'), 'Static assets bypass Jekyll');
assert.equal(readFileSync('docs/CNAME', 'utf8').trim(), urls[0].hostname, 'Custom domain matches canonical origin');
assert.match(readFileSync('docs/index.html', 'utf8'), /http-equiv="refresh" content="0;url=\/nl\/"/, 'Pages root has a static redirect');
console.log(
	`Verified ${urls.length} prerendered routes, metadata, canonical/hreflang links, sitemap, assets and JSON-LD entity consistency.`,
);
