// Acessibilidade (WCAG 2.2 AA) no Chrome: foco do teclado, links, idioma das letras e tamanho dos alvos.
// O contraste das cores é medido em theme.test.js.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { launch, serve } from './browser.js';

const TABS = 3;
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

const shown = "!document.querySelector('#cookie-consent').hidden";

/** O nome do item em foco, se ele estiver inteiro atrás do elemento indicado ou fora da tela. */
const hiddenBehind = (selector) => `(() => {
	const el = document.activeElement;
	const cover = document.querySelector('${selector}');
	if (el === document.body || cover.contains(el)) return '';
	const [a, b] = [el.getBoundingClientRect(), cover.getBoundingClientRect()];
	const behind = b.height && a.top >= b.top - 1 && a.bottom <= b.bottom + 1 && a.left >= b.left - 1 && a.right <= b.right + 1;
	return behind || a.bottom <= 0 || a.top >= innerHeight ? el.textContent.trim().slice(0, 40) || el.id : '';
})()`;

test('o aviso de cookies nunca esconde o item em foco', async () => {
	// No Brasil, o aviso fica embaixo; no Reino Unido, em cima, por causa dos anúncios fixos
	for (const [code, width] of [['BR', 390], ['BR', 1280], ['GB', 390], ['GB', 1280]]) {
		country.code = code;
		const tab = await browser.newTab();
		await tab.resize(width);
		await tab.open(`${server.url}/`);
		assert.ok(await tab.until(shown), `${code}: o aviso devia aparecer`);
		const problems = [];
		let stops = 0;
		for (; stops < 200; stops++) {
			await tab.press('Tab');
			if (stops === 1) assert.ok(await tab.run("document.querySelector('#cookie-consent').contains(document.activeElement)"), 'o aviso devia vir logo depois do link de pular');
			if (await tab.run('document.activeElement === document.body')) break;
			const name = await tab.run(hiddenBehind('#cookie-consent'));
			if (name) problems.push(name);
		}
		assert.ok(stops > 50, `só ${stops} itens`);
		assert.deepEqual(problems, [], `${code} em ${width} px`);
	}
});

test('depois da resposta pelo teclado, o foco volta para onde estava', async () => {
	country.code = 'BR';
	const tab = await browser.newTab();
	await tab.open(`${server.url}/`);
	assert.ok(await tab.until(shown));
	await tab.press('Tab');
	await tab.run("document.querySelector('[data-consent=denied]').focus()");
	await tab.press('Enter');
	assert.equal(await tab.run(shown), false);
	assert.equal(await tab.run('document.activeElement.textContent'), 'Jump to content');
	assert.equal(await tab.run("getComputedStyle(document.body).paddingBottom"), '0px', 'sobrou o espaço do aviso');

	await tab.run("document.querySelector('#cookie-settings').focus()");
	await tab.press('Enter');
	assert.ok(await tab.run("document.activeElement.id === 'cookie-consent'"));
	await tab.run("document.querySelector('[data-consent=denied]').focus()");
	await tab.press('Enter');
	assert.equal(await tab.run('document.activeElement.id'), 'cookie-settings');
});

test('a barra de letras não esconde o item em foco', async () => {
	country.code = 'US';
	const tab = await browser.newTab();
	for (const width of [390, 1280]) {
		await tab.resize(width);
		await tab.open(`${server.url}/all-enya-songs/`);
		await tab.run("document.querySelector('footer a').focus()");
		const problems = [];
		for (let i = 0; i < 150; i++) {
			await tab.press('Tab', { shift: true });
			const name = await tab.run(hiddenBehind('.letters'));
			if (name) problems.push(name);
		}
		assert.deepEqual(problems, [], `em ${width} px`);
		await tab.run("location.hash = 'letter-S'");
		const [bar, heading] = await tab.run("['.letters', '#letter-S'].map((s) => document.querySelector(s).getBoundingClientRect()).map((r, i) => (i ? r.top : r.bottom))");
		assert.ok(heading >= bar - 2 && heading < bar + 20, `em ${width} px, a letra escolhida parou em ${heading}, e a barra vai até ${bar}`);
	}
});

// Palavras das letras da Enya que não existem em inglês. Uma letra nova nessas línguas sem `lang` é acusada aqui.
const FOREIGN = [
	/\b(agus|chroí|chroíse|chóich|choích|oíche|laetha|uaigneas|stoirmeacha|deireadh|réaltóg|bhaile|ghealach|ndeor)\b/i,
	/\b(venite|adoremus|cupiunt|sapienti|perficio|aestas|miraculum|orientis|caelum|gaude|nascetur|sancta|tibi)\b/i,
	/\b(tawelwch|galwaf|seré|soñadora|hanakusa|murasaki|kanashii|undomiel|edhelharn|utúlië|alantië)\b/i,
];
const check = (foreign) => {
	const problems = [];
	const name = (el) => `${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 40)}"`;
	for (const link of document.querySelectorAll('main a')) {
		if (!link.checkVisibility() || getComputedStyle(link).display !== 'inline' || link.querySelector('img')) continue;
		// Solto em um texto, o link precisa de mais do que a cor
		const around = [...link.parentElement.childNodes].some((node) => node.nodeType === 3 && /\w/.test(node.data));
		if (around && !getComputedStyle(link).textDecorationLine.includes('underline') && getComputedStyle(link).borderStyle === 'none') problems.push(`sem sublinhado: ${name(link)}`);
		if (!around && !link.closest('p') && link.getClientRects()[0].height < 24) problems.push(`menos de 24 px: ${name(link)}`);
	}
	// Só trechos soltos: títulos de músicas são nomes próprios
	const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) {
		const el = walker.currentNode.parentElement;
		const lyric = [el, el.parentElement].some((box) => box.querySelector(':scope > br'));
		if (lyric && !el.closest('a, h1, h2, h3, h4, strong, script') && el.closest('[lang]').lang === 'en-GB' && foreign.some((words) => words.test(walker.currentNode.data)) && !/["“]|Arranged|Published/.test(walker.currentNode.data)) {
			problems.push(`sem idioma: "${walker.currentNode.data.trim().slice(0, 50)}"`);
		}
	}
	const unnamed = [...document.querySelectorAll('[role=search]')].filter((el) => !el.ariaLabel).length;
	if (unnamed > 1) problems.push('duas buscas com o mesmo nome');
	return problems;
};

test('links se distinguem do texto, têm altura para o toque e as letras têm idioma', async () => {
	country.code = 'US';
	const queue = [...paths];
	const problems = [];
	await Promise.all(Array.from({ length: TABS }, async () => {
		const tab = await browser.newTab();
		await tab.resize(1280);
		for (let path = queue.shift(); path; path = queue.shift()) {
			await tab.open(`${server.url}${path}?visitor=browse`);
			problems.push(...(await tab.run(`(${check})([${FOREIGN}])`)).map((problem) => `${path}: ${problem}`));
		}
	}));
	assert.deepEqual(problems, []);
});
