// Modo escuro (components/Theme.astro): escolha do modo e contraste das cores, no Chrome.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { launch, serve } from './browser.js';

const TABS = 4;
const paths = readdirSync('dist', { recursive: true })
	.map((f) => f.replaceAll('\\', '/'))
	.filter((f) => f.endsWith('.html'))
	.map((f) => `/${f.replace(/index\.html$/, '')}`);

let server;
let browser;
before(async () => {
	server = await serve({ code: 'US' });
	browser = await launch();
});
after(async () => {
	await browser?.close();
	server?.close();
});

const theme = 'document.documentElement.dataset.theme';
const background = 'getComputedStyle(document.body).backgroundColor';
const press = "document.querySelector('#theme-toggle').click()";

test('o modo segue o aparelho até a pessoa escolher', async () => {
	const tab = await browser.newTab();
	await tab.colorScheme('light');
	await tab.open(`${server.url}/`);
	assert.equal(await tab.run(theme), 'light');
	const light = await tab.run(background);
	await tab.colorScheme('dark');
	assert.ok(await tab.until(`${theme} === 'dark'`), 'não acompanhou o aparelho com a página aberta');
	assert.notEqual(await tab.run(background), light);

	await tab.run(press);
	assert.equal(await tab.run(`${theme} + ' ' + document.querySelector('#theme-toggle').ariaPressed`), 'light false');
	await tab.open(`${server.url}/watermark/`);
	assert.equal(await tab.run(theme), 'light', 'esqueceu a escolha na outra página');
	assert.equal(await tab.run(background), light);

	await tab.run(press);
	assert.equal(await tab.run("localStorage.getItem('theme')"), null, 'devia voltar a seguir o aparelho');
	await tab.colorScheme('light');
	assert.ok(await tab.until(`${theme} === 'light'`));
});

test('sem JavaScript, o modo escuro também segue o aparelho', async () => {
	const tab = await browser.newTab();
	await tab.colorScheme('dark');
	await tab.open(`${server.url}/`);
	const dark = await tab.run(background);
	await tab.run("document.documentElement.removeAttribute('data-theme')");
	assert.equal(await tab.run(background), dark);
});

// Roda na página. Mede cada texto contra o fundo que aparece atrás dele, incluindo o degradê no alto (140 px).
const audit = () => {
	const parse = (color) => color.match(/[\d.]+/g).map(Number);
	const light = (color) => {
		const [r, g, b] = parse(color).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const variable = (name) => {
		document.body.style.outlineColor = `var(${name})`;
		return parse(getComputedStyle(document.body).outlineColor);
	};
	const [top, page] = [variable('--bg-top'), variable('--bg-color')];
	const gradient = (y) => `rgb(${top.map((v, i) => v + (page[i] - v) * Math.min(Math.max(y, 0) / 140, 1))})`;
	const problems = new Set();
	const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) {
		const el = walker.currentNode.parentElement;
		if (!walker.currentNode.data.trim() || !el.checkVisibility({ visibilityProperty: true }) || el.closest('.sr, #logo, script, style, noscript')) continue;
		let box = el;
		while (box !== document.body && (parse(getComputedStyle(box).backgroundColor)[3] ?? 1) < 1) box = box.parentElement;
		const behind = box === document.body ? gradient(el.getBoundingClientRect().top + scrollY) : getComputedStyle(box).backgroundColor;
		const [a, b] = [light(getComputedStyle(el).color), light(behind)].sort((x, y) => y - x);
		const ratio = (a + 0.05) / (b + 0.05);
		const { fontSize, fontWeight } = getComputedStyle(el);
		const large = parseFloat(fontSize) >= 24 || (parseFloat(fontSize) >= 18.66 && Number(fontWeight) >= 700);
		if (ratio < (large ? 4.5 : 7)) problems.add(`${el.tagName.toLowerCase()}.${el.className} "${walker.currentNode.data.trim().slice(0, 30)}": ${ratio.toFixed(2)}`);
	}
	return [...problems];
};

for (const mode of ['dark', 'light']) {
	test(`no modo ${mode === 'dark' ? 'escuro' : 'claro'}, o contraste é de pelo menos 7 (4,5 em letras grandes)`, async () => {
		const queue = [...paths];
		const problems = [];
		await Promise.all(Array.from({ length: TABS }, async () => {
			const tab = await browser.newTab();
			await tab.colorScheme(mode);
			await tab.resize(1280);
			for (let path = queue.shift(); path; path = queue.shift()) {
				await tab.open(server.url + path);
				// As cores dos links mudam aos poucos: sem isto, a medida poderia pegar o meio do caminho
				await tab.run("document.head.insertAdjacentHTML('beforeend', '<style>* { transition: none !important }</style>')");
				problems.push(...(await tab.run(`(${audit})()`)).map((problem) => `${path}: ${problem}`));
			}
		}));
		assert.deepEqual(problems, []);
	});
}

test('as cores que dependem do estado também têm contraste, nos dois modos', async () => {
	// Links visitados, efeitos do mouse e exemplos dos campos não aparecem na medição das páginas
	const pairs = [
		...['--bg-color', '--bg-color-alt', '--bg-inset', '--bg-raised', '--bg-raised-hover', '--bg-quote'].flatMap((surface) =>
			['--text-primary', '--link-color', '--link-hover'].map((text) => [text, surface, 7])),
		...['--link-on-top', '--link-on-top-hover', '--text-on-top'].map((text) => [text, '--bg-top', 7]),
		['--text-muted', '--bg-color-alt', 7],
		...['--bg-color', '--bg-color-alt', '--bg-inset'].map((surface) => ['--link-visited', surface, 7]),
		['--btn-text', '--btn-border', 7], ['--btn-text', '--btn-border-hover', 7],
		['--bg-color-alt', '--link-hover', 7], ['--bg-color-alt', '--brand-hover', 7],
		['--brand-primary', '--bg-color-alt', 4.5], ['--brand-primary', '--bg-inset', 4.5],
		['--field-border', '--bg-color-alt', 3],
	];
	const light = (hex) => {
		const [r, g, b] = hex.match(/\w\w/g).map((v) => parseInt(v, 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const tab = await browser.newTab();
	const problems = [];
	for (const mode of ['light', 'dark']) {
		await tab.colorScheme(mode);
		await tab.open(`${server.url}/`);
		for (const [text, surface, minimum] of pairs) {
			const colors = await tab.run(`['${text}', '${surface}'].map((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3'))`);
			const [a, b] = colors.map(light).sort((x, y) => y - x);
			const ratio = (a + 0.05) / (b + 0.05);
			if (ratio < minimum) problems.push(`${mode}: ${text} em ${surface}: ${ratio.toFixed(2)}`);
		}
	}
	assert.deepEqual(problems, []);
});

test('toda cor do modo claro tem a do escuro', () => {
	const names = (text) => [...text.matchAll(/^\s*(--[\w-]+):/gm)].map(([, name]) => name);
	const css = readFileSync('src/styles/style-enya-lyrics.css', 'utf8');
	const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
	const dark = new Set(names(readFileSync('src/components/Theme.astro', 'utf8')));
	assert.deepEqual(names(root).filter((name) => !/^--(font|radius)/.test(name) && !dark.has(name)), []);
});
