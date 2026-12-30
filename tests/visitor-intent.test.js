// Confere quem vê links da Amazon, anúncios do Google ou os dois (components/VisitorIntent.astro).
// Roda o script das páginas prontas com fuso horário e página anterior simulados.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const SITE = 'https://www.enyaone.com';

const visitor = (path, timeZone, referrer) => {
	const html = readFileSync(`dist${path}index.html`, 'utf8');
	const code = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('dataset.visitor ='));
	const dataset = {};
	vm.runInNewContext(code, {
		Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone }) }) },
		document: { referrer, documentElement: { dataset }, addEventListener() {} },
		location: { hostname: 'www.enyaone.com', origin: SITE, search: '?visitor=buy' },
		URLSearchParams,
	});
	return dataset.visitor;
};

const GOOGLE = 'https://www.google.com/';
const INSIDE = `${SITE}/enya-songs-albums/`;
const CASES = [
	// Álbum, vindo de outra página do site: parece querer comprar
	['/watermark/', 'America/New_York', INSIDE, 'buy'], ['/watermark/', 'Europe/London', INSIDE, 'buy'],
	['/watermark/', 'Australia/Sydney', INSIDE, 'buy'], ['/watermark/', 'America/Toronto', INSIDE, 'buy'],
	...['Europe/Paris', 'Europe/Berlin', 'Europe/Rome', 'Europe/Amsterdam', 'Europe/Warsaw', 'Europe/Madrid', 'Atlantic/Canary', 'Europe/Stockholm', 'Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores', 'America/Sao_Paulo', 'America/Manaus', 'Asia/Singapore']
		.map((zone) => ['/watermark/', zone, INSIDE, 'buy']),
	// Álbum ou música, vindo de fora: ainda explora
	['/watermark/', 'America/New_York', GOOGLE, 'browse'], ['/watermark/', 'America/New_York', '', 'browse'],
	['/all-enya-songs/', 'America/Chicago', GOOGLE, 'browse'], ['/video-only-time/', 'Europe/Dublin', INSIDE, 'browse'],
	['/enya-biography/', 'America/New_York', INSIDE, 'browse'],
	// Página que não é de música, vinda de fora: só lê
	['/enya-biography/', 'America/New_York', GOOGLE, 'read'], ['/', 'Europe/London', '', 'read'],
	// Fora dos países da lista
	['/watermark/', 'Africa/Lagos', INSIDE, 'read'], ['/watermark/', 'Asia/Tokyo', INSIDE, 'read'],
	['/watermark/', 'Europe/Vienna', INSIDE, 'read'], ['/all-enya-songs/', 'America/Argentina/Buenos_Aires', INSIDE, 'read'], ['/watermark/', '', INSIDE, 'read'],
	// Endereço parecido com o do site
	['/watermark/', 'America/New_York', `${SITE}.example.org/`, 'browse'],
];

test('cada visitante vê o modo certo', () => {
	assert.deepEqual(CASES.map(([path, zone, from]) => [path, zone, from, visitor(path, zone, from)]), CASES);
});
