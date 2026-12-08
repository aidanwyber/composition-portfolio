export const fourier = {
	slug: 'fourier',
	title: 'Fourier VST',
	image: 'tools/fourier.png',
	width: 1183,
	height: 807,
};

export interface FourierRelease {
	name: string;
	filename: string;
	url: string;
}

export async function loadFourierRelease(fetch: typeof globalThis.fetch): Promise<FourierRelease | null> {
	const response = await fetch('/assets/downloads/fourier/release.json');
	return response.ok ? response.json() : null;
}
