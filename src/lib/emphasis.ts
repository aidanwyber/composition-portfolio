export const emphasisPattern = /<em>([^<>]*)<\/em>/g;

export function withoutEmphasis(text: string): string {
	return text.replace(emphasisPattern, '$1');
}
