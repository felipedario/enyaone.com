// Resumo do site para ferramentas de IA (https://llmstxt.org/), gerado no build.
// As descrições vêm das próprias páginas.
import { albums, samplePages, songPages, videos } from '../data/navigation';

export const prerender = true;

const SITE = 'https://www.enyaone.com';
const sources = import.meta.glob('./*.astro', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const descriptionOf = (path: string) => {
	const literal = sources[`./${path.replaceAll('/', '')}.astro`]?.match(/^const description = (".*");$/m)?.[1];
	if (!literal) throw new Error(`llms.txt: descrição não encontrada em ${path}`);
	return JSON.parse(literal) as string;
};

const link = (title: string, path: string) => `- [${title}](${SITE}${path}): ${descriptionOf(path)}`;

const guides: [string, string][] = [
	['Enya biography and FAQ', '/enya-biography/'],
	['Enya songs and albums in order', '/enya-songs-albums/'],
	['List of all Enya songs', '/all-enya-songs/'],
	['Roma and Nicky Ryan', '/roma-ryan-nicky/'],
	["Clannad, Enya's family band", '/enya-clannad/'],
	['Enya and The Lord of the Rings', '/the-lord-of-the-rings/'],
	['The Celts documentary', '/the-celts-documentary/'],
	['Soundtracks, B-sides and Christmas songs', '/enya-other/'],
	['Enya quotes', '/enya-quotes/'],
	['Artists like Enya', '/new-age-music/'],
];

export function GET() {
	const text = `# Enya One

> Independent fan site about the Irish singer and songwriter Enya, online since 2007 and written by Felipe Dário. It covers her biography, albums, songs, lyrics with translations, and music videos. It is not an official Enya website.

Pages are in British English. Most articles list their sources and the date of the last update at the end.

## Guides

${guides.map(([title, path]) => link(title, path)).join('\n')}

## Albums

${albums.map((a) => link(`${a.title} (${a.year})`, a.path)).join('\n')}

## Singles and videos

${link('All Enya singles and videos', '/enya-video/')}
${link('Live performances', '/enya-live-video/')}
${link('Enya at the BBC (2025 clip show)', '/enya-at-the-bbc/')}
${link('Christmas Carols from Cork (2016)', '/enya-live-christmas/')}
${link('Interviews on video', '/enya-interviews/')}

## Meaning of other songs

${songPages.map((s) => link(`${s.title} (${s.year})`, s.path)).join('\n')}

## Hits that sampled Enya

${samplePages.map((s) => link(`${s.title}, by ${s.artists.join(', ')} (${s.year})`, s.path)).join('\n')}

## Optional

${videos.map((v) => `- [${v.title} (${v.year})](${SITE}${v.path})`).join('\n')}
${link('About this site, sources and contact', '/about/')}
- [Sitemap](${SITE}/sitemap/)
`;

	return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
