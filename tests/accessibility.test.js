// Acessibilidade (WCAG 2.2, AA e parte do AAA) no Chrome: foco do teclado, links, idioma das letras, tamanho dos alvos,
// inclusive os 44 px no celular, caminho no alto da página, aviso de nova aba e medidas do texto.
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

/** O nome do item em foco, se o elemento indicado cobrir qualquer parte dele ou se ele estiver fora da tela. */
const hiddenBehind = (selector) => `(() => {
	const el = document.activeElement;
	const cover = document.querySelector('${selector}');
	if (el === document.body || cover.contains(el)) return '';
	const [a, b] = [el.getBoundingClientRect(), cover.getBoundingClientRect()];
	const behind = b.height && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1;
	return behind || a.bottom <= 0 || a.top >= innerHeight ? el.textContent.trim().slice(0, 40) || el.id : '';
})()`;

test('o aviso de cookies nunca esconde o item em foco', async () => {
	// No Brasil, o aviso fica embaixo; no Reino Unido, em cima, por causa dos anúncios fixos
	// A página de álbum tem o índice lateral, que fica parado enquanto a página rola
	const cases = [['BR', 390], ['BR', 1280], ['GB', 390], ['GB', 1280]].flatMap((place) => ['/', '/watermark/', '/all-enya-songs/'].map((path) => [...place, path]));
	cases.push(['GB', 1440, '/watermark/']); // índice à esquerda
	for (const [code, width, path] of cases) {
		country.code = code;
		const tab = await browser.newTab();
		await tab.resize(width);
		await tab.open(`${server.url}${path}`);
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
		assert.deepEqual(problems, [], `${code} em ${width} px, ${path}`);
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
	country.code = 'BR';
	const tab = await browser.newTab();
	await tab.open(`${server.url}/`);
	assert.ok(await tab.until(shown));
	await tab.run("document.querySelector('[data-consent=denied]').focus()");
	await tab.press('Enter');
	assert.equal(await tab.run('document.activeElement.className'), 'logo');
});

test('a barra de letras não esconde o item em foco', async () => {
	country.code = 'US';
	const tab = await browser.newTab();
	for (const width of [390, 1280]) {
		await tab.resize(width);
		await tab.open(`${server.url}/all-enya-songs/`);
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
	for (const link of document.querySelectorAll('a[target=_blank]')) {
		if (document.getElementById(link.getAttribute('aria-describedby'))?.textContent !== 'Opens in a new tab') problems.push(`não avisa da nova aba: ${name(link)}`);
		const icon = link.querySelector('.cover-label') ?? link;
		if (!link.matches('.ad-item') && getComputedStyle(icon, '::after').maskImage === 'none') problems.push(`sem o ícone de nova aba: ${name(link)}`);
		if (!/amazon\./.test(link.href) && !/new tab/.test(link.textContent)) problems.push(`nova aba sem necessidade: ${name(link)}`);
	}
	if (location.pathname !== '/' && !location.pathname.startsWith('/404')) {
		const trail = [...document.querySelectorAll('nav[aria-label=Breadcrumb] li')].map((el) => el.textContent.trim());
		if (trail.length < 2 || trail[0] !== 'Home' || !document.querySelector('nav[aria-label=Breadcrumb] li:last-child [aria-current=page]')) problems.push('sem o caminho até a página');
		const data = [...document.querySelectorAll('script[type="application/ld+json"]')]
			.flatMap((el) => JSON.parse(el.textContent)['@graph'] ?? [])
			.find((item) => item.breadcrumb)?.breadcrumb.itemListElement.map((item) => item.name);
		if (data && data.join() !== trail.join()) problems.push(`o caminho difere dos dados estruturados: ${data}`);
	}
	const names = new Map();
	for (const link of document.querySelectorAll('a[href]:not([aria-hidden=true])')) {
		const label = (link.ariaLabel ?? (link.textContent.trim() || (link.querySelector('img')?.alt ?? ''))).replace(/\s+/g, ' ').trim().toLowerCase();
		const visible = link.textContent.replace(/\s+/g, ' ').trim().toLowerCase();
		if (!label) problems.push(`link sem nome: ${link.href}`);
		const href = link.href.replace(location.search, '');
		if (names.has(label) && names.get(label) !== href) problems.push(`"${label}" leva a ${names.get(label)} e a ${href}`);
		names.set(label, href);
		if (link.closest('main p, main td') && !label.replace(/["“”]/g, '').includes(visible.replace(/["“”]/g, ''))) problems.push(`o nome não tem o texto visível: ${label} / ${visible}`);
	}
	for (const abbr of ['WEA', 'RTÉ', 'EP', 'LP', 'BMI']) {
		const words = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
		const whole = new RegExp(`(?<![\\p{L}\\p{N}])${abbr}(?![\\p{L}\\p{N}])`, 'u');
		while (words.nextNode()) {
			const el = words.currentNode.parentElement;
			if (!whole.test(words.currentNode.data) || el.closest('a, h1, h2, h3, h4, script, style, button, summary, noscript')) continue;
			if (!el.closest('abbr[title]')) problems.push(`sigla sem explicação: ${abbr}`);
			break;
		}
	}
	const unnamed = [...document.querySelectorAll('[role=search]')].filter((el) => !el.ariaLabel).length;
	if (unnamed > 1) problems.push('duas buscas com o mesmo nome');
	return problems;
};

test('links se distinguem do texto e entre si, têm altura para o toque, e letras e siglas estão marcadas', async () => {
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
	country.code = 'US';
	const tab = await browser.newTab();
	for (const width of [1280, 2560]) {
		await tab.resize(width);
		await tab.open(`${server.url}/enya-biography/`);
		const { tight, lines, most } = await tab.run(`(${measure})()`);
		assert.ok(lines > 50, `só ${lines} linhas medidas`);
		assert.ok(most <= 80, `em ${width} px, as linhas chegam a ${most} letras`);
		assert.deepEqual(tight, []);
	}
});

test('o teclado segue a ordem da tela no cabeçalho e, no celular, na página toda', async () => {
	country.code = 'US';
	const tab = await browser.newTab();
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
		if (width === 1280) await tab.open(`${server.url}/watermark/?visitor=browse`);
		else await tab.run("document.querySelector('#menu-toggle').click()");
		assert.ok(await tab.until(`(${jumps('header', 0)}).length === 0`), `em ${width} px: ${await tab.run(jumps('header', 0))}`);
		const below = "Boolean(document.querySelector('#main').compareDocumentPosition(document.querySelector('#seasonal-ad')) & Node.DOCUMENT_POSITION_FOLLOWING)";
		assert.equal(await tab.run(below), width === 390, `em ${width} px: a faixa da Amazon está fora da ordem`);
	}
	await tab.resize(390);
	for (const path of ['/', '/watermark/', '/enya-songs-albums/', '/video-only-time/', '/all-enya-songs/']) {
		await tab.open(`${server.url}${path}?visitor=browse`);
		// A folga é para a capa do álbum, que fica ao lado do texto
		assert.deepEqual(await tab.run(jumps('body', 300)), [], path);
	}
});

test('em telas largas, o índice fica à esquerda do texto, na tela e no HTML', async () => {
	country.code = 'US';
	const tab = await browser.newTab();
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
		await tab.open(`${server.url}${path}`);
		assert.deepEqual(await tab.run(measure), { screen: 'toc main sidebar', html: 'toc main sidebar', text: 702 }, path);
		await tab.resize(1280);
		assert.ok(await tab.until(`(${measure}).html === 'main sidebar toc'`), `${path}: o índice não voltou para a barra lateral`);
		assert.equal(await tab.run("document.querySelector('.toc').checkVisibility()"), path === '/watermark/', path);
	}
	await tab.resize(1440);
	await tab.open(`${server.url}/search/`);
	assert.deepEqual(await tab.run(measure), { screen: 'main sidebar', html: 'main sidebar', text: 702 });
});

test('os painéis do menu cabem na tela e não cobrem o logo', async () => {
	const tab = await browser.newTab();
	for (const width of [1080, 1280, 1920]) {
		await tab.resize(width);
		await tab.open(`${server.url}/`);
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
	const tab = await browser.newTab();
	for (const width of [1160, 1220, 1280, 1920]) {
		await tab.resize(width);
		await tab.open(`${server.url}/`);
		const heights = await tab.run("[...document.querySelectorAll('#menu .menu-groups > li > a')].map((el) => el.offsetHeight)");
		assert.ok(heights.length > 3 && new Set(heights).size === 1, `em ${width} px: ${heights}`);
	}
});

/** Alvos com menos de 44 px ou cobertos por outro. O meio de uma frase é exceção da WCAG (2.5.5). */
const smallTargets = () => {
	document.documentElement.style.scrollBehavior = 'auto';
	document.querySelector('#menu-toggle').click();
	for (const button of document.querySelectorAll('.drop > button[aria-expanded=false]')) button.click();
	for (const details of document.querySelectorAll('details')) details.open = true;
	const inSentence = (el) => {
		if (getComputedStyle(el).display !== 'inline' || el.querySelector('img')) return false;
		let block = el.parentElement;
		while (getComputedStyle(block).display === 'inline') block = block.parentElement;
		const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			if (!walker.currentNode.parentElement.closest('a, script, style') && /[\p{L}\p{N}]/u.test(walker.currentNode.data)) return true;
		}
		return false;
	};
	const problems = [];
	let count = 0;
	for (const el of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, summary, textarea')) {
		if (!el.checkVisibility({ visibilityProperty: true }) || el.matches('.sr') || inSentence(el)) continue;
		count++;
		el.scrollIntoView({ block: 'center', inline: 'center' });
		const { left, top, width, height } = el.getBoundingClientRect();
		const area = getComputedStyle(el, '::before'); // a área de toque pode ser maior que o desenho
		const tall = area.position === 'absolute' ? Math.max(height, parseFloat(area.height)) : height;
		const covered = [[-20, 0], [20, 0], [0, -20], [0, 20]].some(([x, y]) => !el.contains(document.elementFromPoint(left + width / 2 + x, top + height / 2 + y)));
		if (width < 43.5 || tall < 43.5 || covered) problems.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}" ${Math.round(width)}x${Math.round(tall)}${covered ? ', coberto' : ''}`);
	}
	return { count, problems };
};

test('no celular, todo alvo de toque fora de frases tem 44 px', async () => {
	country.code = 'US';
	for (const [width, mode] of [[360, 'buy'], [799, 'read']]) {
		const queue = [...paths];
		const problems = [];
		let total = 0;
		await Promise.all(Array.from({ length: TABS }, async () => {
			const tab = await browser.newTab();
			await tab.resize(width);
			for (let path = queue.shift(); path; path = queue.shift()) {
				await tab.open(`${server.url}${path}?visitor=${mode}`);
				const found = await tab.run(`(${smallTargets})()`);
				total += found.count;
				problems.push(...found.problems.map((problem) => `${path}: ${problem}`));
			}
		}));
		assert.ok(total > 3000, `só ${total} alvos medidos`);
		assert.deepEqual(problems, [], `em ${width} px`);
	}
});
