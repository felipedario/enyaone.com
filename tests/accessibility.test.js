// Acessibilidade (WCAG 2.2, AA e parte do AAA) no Chrome: foco do teclado, ordem dos itens, menu e medidas do texto.
// Links, letras, siglas, tamanho dos alvos e contraste são conferidos em todas as páginas por pages.test.js.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { start } from './browser.js';

const shown = "!document.querySelector('#cookie-consent').hidden";
/** A página abre espaço para o aviso um quadro depois de mostrá-lo (ResizeObserver). */
const reserved = "['--covered-top', '--covered-bottom'].some((name) => parseFloat(document.documentElement.style.getPropertyValue(name)) > 0)";

/** O nome do item em foco, se o elemento indicado cobrir qualquer parte dele ou se ele estiver fora da tela. */
const hiddenBehind = (selector) => `(() => {
	const el = document.activeElement;
	const cover = document.querySelector('${selector}');
	if (el === document.body || cover.contains(el)) return '';
	const [a, b] = [el.getBoundingClientRect(), cover.getBoundingClientRect()];
	const behind = b.height && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1;
	return behind || a.bottom <= 0 || a.top >= innerHeight ? el.textContent.trim().slice(0, 40) || el.id : '';
})()`;

describe('acessibilidade', { concurrency: 4 }, () => {
	let site;
	before(async () => { site = await start('US', 'BR', 'GB'); });
	after(() => site?.close());

	test('o aviso de cookies nunca esconde o item em foco', async () => {
		// No Brasil, o aviso fica embaixo; no Reino Unido, em cima, por causa dos anúncios fixos
		// A página de álbum tem o índice lateral, que fica parado enquanto a página rola
		const cases = [['BR', 390], ['BR', 1280], ['GB', 390], ['GB', 1280]].flatMap((place) => ['/', '/watermark/', '/all-enya-songs/'].map((path) => [...place, path]));
		cases.push(['GB', 1440, '/watermark/']); // índice à esquerda
		await Promise.all(cases.map(async ([code, width, path]) => {
			const tab = await site.newTab();
			await tab.resize(width);
			await tab.open(`${site.urls[code]}${path}`);
			assert.ok(await tab.until(shown), `${code}: o aviso devia aparecer`);
			assert.ok(await tab.until(reserved), `${code}: a página devia abrir espaço para o aviso`);
			const problems = [];
			let stops = 0;
			for (; stops < 200; stops++) {
				await tab.press('Tab');
				if (stops === 1) assert.ok(await tab.run("document.querySelector('#cookie-consent').contains(document.activeElement)"), 'o aviso devia vir logo depois do link de pular');
				const name = await tab.run(`document.activeElement === document.body ? null : ${hiddenBehind('#cookie-consent')}`);
				if (name === null) break;
				if (name) problems.push(name);
			}
			assert.ok(stops > 50, `só ${stops} itens`);
			assert.deepEqual(problems, [], `${code} em ${width} px, ${path}`);
		}));
	});

	test('depois da resposta pelo teclado, o foco volta para onde estava', async () => {
		const tab = await site.newTab();
		await tab.open(`${site.urls.BR}/`);
		assert.ok(await tab.until(shown));
		await tab.press('Tab');
		await tab.run("document.querySelector('[data-consent=denied]').focus()");
		await tab.press('Enter');
		assert.equal(await tab.run(shown), false);
		assert.equal(await tab.run('document.activeElement.textContent'), 'Jump to content');
		// O espaço some no quadro seguinte (ResizeObserver)
		assert.ok(await tab.until("getComputedStyle(document.body).paddingBottom === '0px'"), 'sobrou o espaço do aviso');

		await tab.run("document.querySelector('#cookie-settings').focus()");
		await tab.press('Enter');
		assert.ok(await tab.run("document.activeElement.id === 'cookie-consent'"));
		await tab.run("document.querySelector('[data-consent=denied]').focus()");
		await tab.press('Enter');
		assert.equal(await tab.run('document.activeElement.id'), 'cookie-settings');
	});

	test('quem responde ao aviso de cookies logo ao chegar vai para o logo', async () => {
		const tab = await site.newTab();
		await tab.open(`${site.urls.BR}/`);
		assert.ok(await tab.until(shown));
		await tab.run("document.querySelector('[data-consent=denied]').focus()");
		await tab.press('Enter');
		assert.equal(await tab.run('document.activeElement.className'), 'logo');
	});

	test('a barra de letras não esconde o item em foco', async () => {
		const tab = await site.newTab();
		for (const width of [390, 1280]) {
			await tab.resize(width);
			await tab.open(`${site.urls.US}/all-enya-songs/`);
			if (width > 768) assert.ok(await tab.run("document.querySelector('.letters').scrollWidth <= document.querySelector('.letters').clientWidth"), 'as letras não cabem na barra');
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

	const measure = () => {
		const counts = [];
		const tight = [];
		for (const p of document.querySelectorAll('#main p')) {
			if (p.textContent.length < 300) continue;
			const { lineHeight, fontSize, marginBottom } = getComputedStyle(p);
			if (parseFloat(lineHeight) < parseFloat(fontSize) * 1.5) tight.push(`linhas: ${p.textContent.slice(0, 40)}`);
			if (p.nextElementSibling?.matches('p') && parseFloat(marginBottom) < parseFloat(lineHeight) * 1.49) tight.push(`parágrafos: ${p.textContent.slice(0, 40)}`);
			const lines = new Map();
			const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
			const range = document.createRange();
			while (walker.nextNode()) {
				for (let i = 0; i < walker.currentNode.length; i++) {
					range.setStart(walker.currentNode, i);
					range.setEnd(walker.currentNode, i + 1);
					const line = Math.round((range.getBoundingClientRect().top - p.getBoundingClientRect().top) / parseFloat(lineHeight));
					lines.set(line, (lines.get(line) ?? 0) + 1);
				}
			}
			counts.push(...[...lines.values()].slice(0, -1)); // a última linha costuma ser curta
		}
		counts.sort((a, b) => a - b);
		return { tight, lines: counts.length, most: counts[Math.floor(counts.length * 0.9)] };
	};

	test('o texto corrido tem linhas curtas e espaço entre os parágrafos', async () => {
		const tab = await site.newTab();
		for (const width of [1280, 2560]) {
			await tab.resize(width);
			await tab.open(`${site.urls.US}/enya-biography/`);
			const { tight, lines, most } = await tab.run(`(${measure})()`);
			assert.ok(lines > 50, `só ${lines} linhas medidas`);
			assert.ok(most <= 80, `em ${width} px, as linhas chegam a ${most} letras`);
			assert.deepEqual(tight, []);
		}
	});

	test('o teclado segue a ordem da tela no cabeçalho e, no celular, na página toda', async () => {
		const tab = await site.newTab();
		// Cada salto para cima, ou para a esquerda na mesma linha, é um item fora de ordem
		const jumps = (area, slack) => `(() => {
			const items = [...document.querySelectorAll('${area} :is(a[href], button, input, summary)')].filter((el) => el.checkVisibility() && !el.closest('.sr, .cookie-consent, .ad-grid'));
			const boxes = items.map((el) => el.getBoundingClientRect());
			return items.slice(1).filter((el, i) => {
				const [a, b] = [boxes[i], boxes[i + 1]];
				return b.bottom < a.top - ${slack} || ('${area}' === 'header' && b.top < a.bottom && b.bottom > a.top && b.left < a.left);
			}).map((el) => el.getAttribute('aria-label') ?? el.textContent.trim().slice(0, 30));
		})()`;
		for (const width of [1280, 390, 1280]) { // a ordem também muda com a janela aberta
			await tab.resize(width);
			if (width === 1280) await tab.open(`${site.urls.US}/watermark/?visitor=browse`);
			else await tab.run("document.querySelector('#menu-toggle').click()");
			assert.ok(await tab.until(`(${jumps('header', 0)}).length === 0`), `em ${width} px: ${await tab.run(jumps('header', 0))}`);
			const below = "Boolean(document.querySelector('#main').compareDocumentPosition(document.querySelector('#seasonal-ad')) & Node.DOCUMENT_POSITION_FOLLOWING)";
			assert.equal(await tab.run(below), width === 390, `em ${width} px: a faixa da Amazon está fora da ordem`);
		}
		await tab.resize(390);
		for (const path of ['/', '/watermark/', '/enya-songs-albums/', '/video-only-time/', '/all-enya-songs/']) {
			await tab.open(`${site.urls.US}${path}?visitor=browse`);
			// A folga é para a capa do álbum, que fica ao lado do texto
			assert.deepEqual(await tab.run(jumps('body', 300)), [], path);
		}
	});

	test('em telas largas, o índice fica à esquerda do texto, na tela e no HTML', async () => {
		const tab = await site.newTab();
		const measure = `(() => {
			const parts = ['.toc', '#main', '.sidebar'].map((s) => document.querySelector(s));
			const shown = parts.filter((el) => el?.checkVisibility());
			const left = (el) => el.getBoundingClientRect().left;
			return {
				screen: [...shown].sort((a, b) => left(a) - left(b)).map((el) => el.id || el.classList[0]).join(' '),
				html: parts.filter(Boolean).sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)).map((el) => el.id || el.classList[0]).join(' '),
				text: Math.round(document.querySelector('#main').getBoundingClientRect().width),
			};
		})()`;
		// /fairytale/ tem poucas seções: fora das telas largas, fica sem índice
		for (const path of ['/watermark/', '/fairytale/', '/']) {
			await tab.resize(1440);
			await tab.open(`${site.urls.US}${path}`);
			assert.deepEqual(await tab.run(measure), { screen: 'toc main sidebar', html: 'toc main sidebar', text: 702 }, path);
			await tab.resize(1280);
			assert.ok(await tab.until(`(${measure}).html === 'main sidebar toc'`), `${path}: o índice não voltou para a barra lateral`);
			assert.equal(await tab.run("document.querySelector('.toc').checkVisibility()"), path === '/watermark/', path);
		}
		await tab.resize(1440);
		await tab.open(`${site.urls.US}/search/`);
		assert.deepEqual(await tab.run(measure), { screen: 'main sidebar', html: 'main sidebar', text: 702 });
	});

	test('os painéis do menu cabem na tela e não cobrem o logo', async () => {
		const tab = await site.newTab();
		for (const width of [1080, 1280, 1920]) {
			await tab.resize(width);
			await tab.open(`${site.urls.US}/`);
			const problems = await tab.run(`(() => {
				document.body.style.marginRight = innerWidth - document.documentElement.clientWidth ? '' : '15px'; // no Mac, a barra de rolagem não ocupa espaço
				const logo = document.querySelector('.logo').getBoundingClientRect();
				return [...document.querySelectorAll('.drop > button')].flatMap((button) => {
					button.click();
					const panel = button.nextElementSibling.getBoundingClientRect();
					const header = button.parentElement.getBoundingClientRect();
					const found = [panel.left < logo.right && 'cobre o logo', panel.right > document.body.getBoundingClientRect().right && 'sai da tela', panel.top > header.bottom + 1 && 'fecharia no caminho do mouse'];
					return found.filter(Boolean).map((problem) => button.ariaLabel + ' ' + problem);
				});
			})()`);
			assert.deepEqual(problems, [], `em ${width} px`);
		}
	});

	test('o menu do alto fica em uma linha', async () => {
		const tab = await site.newTab();
		for (const width of [1160, 1220, 1280, 1920]) {
			await tab.resize(width);
			await tab.open(`${site.urls.US}/`);
			const heights = await tab.run("[...document.querySelectorAll('#menu .menu-groups > li > a')].map((el) => el.offsetHeight)");
			assert.ok(heights.length > 3 && new Set(heights).size === 1, `em ${width} px: ${heights}`);
		}
	});
});
