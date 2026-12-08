import type { PageLoad } from './$types';
import { loadFourierRelease } from '#data/fourier';

export const entries = () => [{ lang: 'nl' }, { lang: 'en' }];

export const load: PageLoad = async ({ fetch }) => ({ fourierRelease: await loadFourierRelease(fetch) });
