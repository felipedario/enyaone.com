// Índice da busca nas letras, gerado no build: { link da música: [palavras únicas em ordem alfabética, códigos dos pares de palavras vizinhas] }.
// Não contém as letras em si. É carregado por pages/search.astro na primeira pesquisa.
import { fold, pairCodes } from '../lib/fold';
import { searchItems } from '../data/search';

export const prerender = true;

const sources = import.meta.glob('./*.astro', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const entities: Record<string, string> = { aelig: 'æ', euml: 'ë', rsquo: "'", lsquo: "'" };
const decode = (text: string) =>
	text
		.replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
		.replace(/&([a-z]+);/gi, (_, name: string) => entities[name] ?? ' ');

const entry = (html: string): [string, string] => {
	const text = decode(html
		.replace(/<!--[\s\S]*?-->/g, ' ')
		.replace(/<div class="video-s">[\s\S]*?<\/div>/g, ' ')
		.replace(/<a\s[\s\S]*?<\/a>/g, ' ')
		.replace(/<[^>]+>/g, ' '));
	const words = fold(text).match(/[\p{L}\p{N}]+/gu) ?? [];
	return [[...new Set(words)].sort().join(' '), [...new Set(pairCodes(words))].sort().join('')];
};

export function GET() {
	const songs = new Set(searchItems.filter((item) => item.type === 'Song').map((item) => item.href));
	const index: Record<string, [string, string]> = {};

	for (const [file, source] of Object.entries(sources)) {
		const start = source.indexOf('id="complyrics"');
		if (start < 0) continue;
		const page = file.slice(2, -'.astro'.length);
		const section = source.slice(start).split(/<h2/)[0];
		for (const [, id, body] of section.matchAll(/<h3[^>]*\sid="([^"]+)"[^>]*>[\s\S]*?<\/h3>([\s\S]*?)(?=<h3|$)/g)) {
			const href = `/${page}/#${decode(id)}`;
			// A mesma letra pode estar em mais de um álbum: vale a página para onde a lista de músicas aponta.
			if (songs.has(href)) index[href] = entry(body);
		}
	}

	return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } });
}
