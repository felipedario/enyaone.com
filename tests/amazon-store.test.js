// Confere a loja da Amazon que cada país abre (components/AmazonStore.astro), em todos os links do site.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const decode = (text) => text.replace(/&#38;|&amp;/g, '&').replace(/&#34;|&quot;/g, '"').replace(/&#39;/g, "'");
const pages = readdirSync('dist', { recursive: true })
	.filter((file) => file.endsWith('index.html'))
	.map((file) => {
		const html = readFileSync(`dist/${file}`, 'utf8');
		const code = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('www.amazon.com.br'));
		const links = [...html.matchAll(/<a\s[^>]*href="(https:\/\/www\.amazon\.com\/[^"]*)"[^>]*sponsored[^>]*>/g)]
			.map(([tag, href]) => ({ href: decode(href), song: decode(tag.match(/data-song="([^"]*)"/)?.[1] ?? ''), artist: decode(tag.match(/data-artist="([^"]*)"/)?.[1] ?? '') }));
		return { path: `/${file.replace('index.html', '')}`, code, links };
	});

/** Todos os links do site, com o endereço de antes e o de depois do script. */
const visit = (timeZone) => pages.flatMap(({ path, code, links }) => {
	const anchors = links.map(({ href, song, artist }) => ({ href, dataset: { ...(song && { song }), ...(artist && { artist }) } }));
	vm.runInNewContext(code, {
		Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone }) }) },
		document: { querySelectorAll: () => anchors },
		URL,
		URLSearchParams,
	});
	return links.map(({ href, song }, i) => ({ path, song, before: href, after: anchors[i].href }));
});

test('Brasil, Irlanda e Austrália abrem a busca da própria loja, com o código dela', () => {
	for (const [zone, host, tag] of [['America/Sao_Paulo', 'www.amazon.com.br', 'enylyrallen0a-20'], ['America/Manaus', 'www.amazon.com.br', 'enylyrallen0a-20'], ['Europe/Dublin', 'www.amazon.ie', 'enylyrallenys-21'], ['Australia/Sydney', 'www.amazon.com.au', 'enyaone-22'], ['Australia/Perth', 'www.amazon.com.au', 'enyaone-22']]) {
		const links = visit(zone);
		assert.ok(links.length > 1000, `só ${links.length} links`);
		const wrong = links.filter(({ after }) => {
			const url = new URL(after);
			return url.host !== host || url.pathname !== '/s' || url.searchParams.get('tag') !== tag || !url.searchParams.get('k');
		});
		// Sem nome de disco, o link continua na amazon.com, como diz o texto dele
		assert.deepEqual([...new Set(wrong.map(({ path }) => path))], ['/and-winter-came/'], zone);
		assert.ok(wrong.length <= 3 && wrong.every(({ before, after }) => before === after), zone);
	}
});

test('a busca usa o nome do disco', () => {
	const links = visit('America/Sao_Paulo');
	const search = (path, song) => new URL(links.find((l) => l.path === path && l.song === song).after).searchParams.get('k');
	assert.equal(search('/watermark/', 'Watermark'), 'Enya Watermark');
	assert.equal(search('/watermark/', 'Watermark (vinyl)'), 'Enya Watermark vinyl');
	assert.equal(search('/and-winter-came/', 'And Winter Came...'), 'Enya And Winter Came');
	assert.equal(search('/afer-ventus/', 'Afer Ventus'), 'Enya Shepherd Moons');
	assert.equal(search('/very-best-enya/', 'The Very Best of Enya'), 'The Very Best of Enya');
	assert.equal(search('/enya-other/', 'Adiemus'), 'Adiemus');
	assert.equal(search('/new-age-music/', 'December'), 'George Winston December');
	assert.equal(search('/shepherd-moons/', 'Shepherd Moons (vinyl)'), 'Enya Shepherd Moons vinyl');
});

test('nos outros países, os links não mudam', () => {
	for (const zone of ['America/New_York', 'Europe/London', 'Europe/Lisbon', 'Asia/Singapore', 'Pacific/Auckland', '']) {
		assert.deepEqual(visit(zone).filter(({ before, after }) => before !== after), [], zone);
	}
});
