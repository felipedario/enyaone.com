// Abre o site pronto (dist/) no Chrome: layout, erros de JavaScript, menu, busca e aviso de cookies.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { launch, serve } from './browser.js';

const WIDTHS = [320, 390, 1024, 1280];
const TABS = 4;
const paths = readdirSync('dist', { recursive: true })
	.map((f) => f.replaceAll('\\', '/'))
	.filter((f) => f.endsWith('.html'))
	.map((f) => `/${f.replace(/index\.html$/, '')}`);

const country = { code: 'US' };
let server;
let browser;
before(async () => {
	server = await serve(country);
	browser = await launch();
});
after(async () => {
	await browser?.close();
	server?.close();
});

test(`as ${paths.length} páginas cabem na tela e não têm erros de JavaScript`, async () => {
	const queue = [...paths];
	const problems = [];
	await Promise.all(Array.from({ length: TABS }, async () => {
		const tab = await browser.newTab();
		for (let path = queue.shift(); path; path = queue.shift()) {
			await tab.resize(WIDTHS[0]);
			await tab.open(server.url + path);
			for (const width of WIDTHS) {
				await tab.resize(width);
				const { extra, heading } = await tab.run(`document.fonts.ready.then(() => new Promise((resolve) => requestAnimationFrame(() => resolve({
					extra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
					heading: document.querySelector('h1')?.offsetHeight ?? 0,
				}))))`);
				if (extra > 0) problems.push(`${path} em ${width} px: passa ${extra} px da tela`);
				if (!heading) problems.push(`${path} em ${width} px: título invisível`);
			}
			problems.push(...tab.errors.map((e) => `${path}: ${e.split('\n')[0]}`));
		}
	}));
	assert.deepEqual(problems, []);
});

test('o menu do celular abre e fecha', async () => {
	const tab = await browser.newTab();
	await tab.resize(390);
	await tab.open(`${server.url}/`);
	const shown = "document.querySelector('#menu').offsetHeight > 0";
	assert.equal(await tab.run(shown), false, 'devia começar fechado');
	await tab.run("document.querySelector('#menu-toggle').click()");
	assert.ok(await tab.until(shown), 'não abriu');
	await tab.run("document.querySelector('#menu-toggle').click()");
	assert.ok(await tab.until(`!(${shown})`), 'não fechou');
});

test('a busca encontra músicas pelo título e por palavras da letra', async () => {
	const tab = await browser.newTab();
	const results = "[...document.querySelectorAll('#search-results li')].filter((li) => li.offsetHeight).map((li) => li.textContent)";
	const total = "document.querySelectorAll('#search-results li').length";
	for (const [query, expected] of [['orinoco', 'Orinoco Flow'], ['maze of moments', 'Anywhere Is']]) {
		await tab.open(`${server.url}/search/?q=${encodeURIComponent(query)}`);
		assert.ok(await tab.until(`(${results}).length && (${results}).length < ${total} && (${results}).slice(0, 5).some((t) => t.includes(${JSON.stringify(expected)}))`), `"${query}" não encontrou ${expected}`);
	}
});

test('o aviso de cookies aparece só onde a lei pede e lembra a resposta', async () => {
	const shown = "!document.querySelector('#cookie-consent').hidden";
	const tracking = "Boolean(document.querySelector('script[src*=\"googletagmanager\"]'))";
	for (const [code, expected] of [['BR', true], ['GB', true], ['US', false]]) {
		country.code = code;
		const tab = await browser.newTab();
		await tab.open(`${server.url}/pp/`);
		if (!expected) {
			assert.ok(await tab.until(tracking), `${code}: o Analytics devia carregar`);
			assert.equal(await tab.run(shown), false, `${code}: o aviso não devia aparecer`);
			continue;
		}
		assert.ok(await tab.until(shown), `${code}: o aviso devia aparecer`);
		assert.equal(await tab.run(tracking), false, `${code}: o Analytics carregou antes do aceite`);
		await tab.run("document.querySelector('[data-consent=denied]').click()");
		await tab.open(`${server.url}/`);
		await new Promise((resolve) => setTimeout(resolve, 1500));
		assert.equal(await tab.run(shown), false, `${code}: o aviso voltou depois da recusa`);
		assert.equal(await tab.run(tracking), false, `${code}: o Analytics carregou depois da recusa`);
	}
});
