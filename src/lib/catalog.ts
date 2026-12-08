import { albums } from '#data/albums';
import { albumLinks, platformNames, platformOrder } from '#data/albumLinks';
import { projects } from '#data/projects';
import { fourier } from '#data/fourier';
import { scoreProjects, type ScoreFile } from '#data/scoreProjects';
import { site } from '#data/site';
import { locales, type Language } from '#locales';
import { externalLink } from './media';

export const workPath = (lang: Language, slug: string) =>
	`/${lang}/${lang === 'nl' ? 'werk' : 'work'}/${slug}/`;

const scoreAsset = (file: string) => `scores/${file}`;

export function workList(lang: Language) {
	const copy = locales[lang];
	return [
		...albums.map(album => ({
			slug: album.id,
			kind: 'album' as const,
			practice: 'independent' as const,
			title: album.title,
			year: album.year,
			image: album.artwork,
			tracks: album.tracks,
			audio: album.audio,
			video: album.video,
			UPC: album.UPC,
			score: undefined as string | undefined,
			scoreVersion: undefined as string | undefined,
			scorePages: undefined as number | undefined,
			scoreFiles: undefined as ScoreFile[] | undefined,
			credits: undefined as { name: string; role: string }[] | undefined,
			...copy.albums[album.id],
			links: platformOrder.flatMap(key => {
				const url = externalLink(albumLinks[album.id][key]);
				return url ?
						[{ name: platformNames[key], url, platform: key }]
					:	[];
			}),
		})),
		...scoreProjects.map(project => {
			const scoreFiles: ScoreFile[] = project.scores.map(score => ({
				...score,
				file: scoreAsset(score.file),
				title: score.title[lang],
				instrument: score.instrument?.[lang],
				recording: score.recording ? scoreAsset(score.recording) : undefined,
			}));
			const primary = scoreFiles.find(score => score.part === 'all') ?? scoreFiles[0];
			return {
				slug: project.slug,
				kind: 'composition' as const,
				practice: project.kind,
				title: project.title[lang],
				year: project.year,
				image: scoreAsset(project.image),
				tracks: undefined,
				audio: primary.recording,
				video: undefined,
				UPC: undefined,
				score: primary.file,
				scoreVersion: undefined,
				scorePages: scoreFiles.length === 1 ? primary.pages : undefined,
				scoreFiles,
				credits: project.credits.map(credit => ({ ...credit, role: credit.role[lang] })),
				genres: project.instrumentation[lang],
				description: project.description[lang],
				details: [] as string[],
				links: project.links.map(link => ({ name: link.name[lang], url: link.url, platform: undefined })),
			};
		}),
		...projects
			.filter(project => !project.sample && project.slug)
			.map(project => ({
				slug: project.slug!,
				kind: 'composition' as const,
				practice: project.kind,
				title: copy.projects[project.id].title,
				year: project.year,
				image: project.image,
				tracks: undefined,
				audio: project.audio,
				video: project.video,
				UPC: undefined,
				score: project.score,
				scoreVersion: project.scoreVersion,
				scorePages: project.scorePages,
				scoreFiles: undefined,
				credits: undefined,
				genres:
					copy.projects[project.id].instrumentation ||
					copy.projects[project.id].category,
				description: copy.projects[project.id].description,
				details: [] as string[],
				links:
					externalLink(project.externalUrl) ?
						[
							{
								name: copy.work.project,
								url: externalLink(project.externalUrl)!,
								platform: undefined,
							},
						]
					:	[],
			})),
		{
			...fourier,
			kind: 'software' as const,
			practice: 'independent' as const,
			year: undefined,
			tracks: undefined,
			audio: undefined,
			video: undefined,
			UPC: undefined,
			score: undefined,
			scoreVersion: undefined,
			scorePages: undefined,
			scoreFiles: undefined,
			credits: undefined,
			genres: copy.fourier.category,
			imageAlt: copy.fourier.imageAlt,
			description: copy.fourier.description,
			details: copy.fourier.details,
			links: [],
		},
	];
}
export type Work = ReturnType<typeof workList>[number];

export function workCreditNames(work: Work): string[] {
	return work.credits?.length
		? [...new Set(work.credits.map(credit => credit.name))]
		: [site.personName];
}

export const indexablePaths = () =>
	(['nl', 'en'] as const).flatMap(lang => [
		`/${lang}/`,
		...workList(lang).map(work => workPath(lang, work.slug)),
	]);
