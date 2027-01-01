// Modo escuro (components/Theme.astro): escolha do modo e cores. O contraste de cada página é medido em pages.test.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { start } from './browser.js';

const theme = 'document.documentElement.dataset.theme';
const background = 'getComputedStyle(document.body).backgroundColor';
const press = "document.querySelector('#theme-toggle').click()";

describe('modo escuro', { concurrency: 3 }, () => {
	let site;
	before(async () => { site = await start('US'); });
	after(() => site?.close());

	test('o modo segue o aparelho até a pessoa escolher', async () => {
		const tab = await site.newTab();
		await tab.colorScheme('light');
		await tab.open(`${site.urls.US}/`);
		assert.equal(await tab.run(theme), 'light');
		const light = await tab.run(background);
		await tab.colorScheme('dark');
		assert.ok(await tab.until(`${theme} === 'dark'`), 'não acompanhou o aparelho com a página aberta');
		assert.notEqual(await tab.run(background), light);

		await tab.run(press);
		assert.equal(await tab.run(`${theme} + ' ' + document.querySelector('#theme-toggle').ariaPressed`), 'light false');
		await tab.open(`${site.urls.US}/watermark/`);
		assert.equal(await tab.run(theme), 'light', 'esqueceu a escolha na outra página');
		assert.equal(await tab.run(background), light);

		await tab.run(press);
		assert.equal(await tab.run("localStorage.getItem('theme')"), null, 'devia voltar a seguir o aparelho');
		await tab.colorScheme('light');
		assert.ok(await tab.until(`${theme} === 'light'`));
	});

	test('sem JavaScript, o modo escuro também segue o aparelho', async () => {
		const tab = await site.newTab();
		await tab.colorScheme('dark');
		await tab.open(`${site.urls.US}/`);
		const dark = await tab.run(background);
		await tab.run("document.documentElement.removeAttribute('data-theme')");
		assert.equal(await tab.run(background), dark);
	});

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
		const tab = await site.newTab();
		const problems = [];
		for (const mode of ['light', 'dark']) {
			await tab.colorScheme(mode);
			await tab.open(`${site.urls.US}/`);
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
});
