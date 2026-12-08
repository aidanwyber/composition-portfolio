import type { Language } from '#locales';
import manifest from './score-projects.json';

type Localized = Record<Language, string>;

interface ScoreProject {
	slug: string;
	kind: 'independent' | 'commissioned';
	year?: number;
	title: Localized;
	instrumentation: Localized;
	description: Localized;
	credits: { name: string; role: Localized }[];
	links: { name: Localized; url: string }[];
	image: string;
	scores: {
		file: string;
		title: Localized;
		composer: string;
		part: 'all' | 'part';
		instrument?: Localized;
		pages: number;
		recording?: string;
	}[];
}

export const scoreProjects = manifest as ScoreProject[];

export interface ScoreFile {
	file: string;
	title: string;
	composer: string;
	part: 'all' | 'part';
	instrument?: string;
	pages: number;
	recording?: string;
}
