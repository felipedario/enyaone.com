// Passa por todas as páginas de dist/ no Chrome: layout, erros de JavaScript, contraste, links, alvos de toque e modos da Amazon.
// Abrir a página é o mais demorado: por isso, cada uma abre só três vezes, uma por modo, e tudo é medido ali.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { paths, start } from './browser.js';

const WIDTHS = [320, 390, 1024, 1280, 1440];
const TABS = 3;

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
		if (!walker.currentNode.data.trim() || !el.checkVisibility({ visibilityProperty: true }) || el.closest('.sr, .logo, script, style, noscript')) continue;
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

// Palavras das letras da Enya que não existem em inglês. Uma letra nova nessas línguas sem `lang` é acusada aqui.
const FOREIGN = [
	/\b(agus|chroí|chroíse|chóich|choích|oíche|laetha|uaigneas|stoirmeacha|deireadh|réaltóg|bhaile|ghealach|ndeor)\b/i,
	/\b(venite|adoremus|cupiunt|sapienti|perficio|aestas|miraculum|orientis|caelum|gaude|nascetur|sancta|tibi)\b/i,
	/\b(tawelwch|galwaf|seré|soñadora|hanakusa|murasaki|kanashii|undomiel|edhelharn|utúlië|alantië)\b/i,
];
const checkLinks = (foreign) => {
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

const found = { layout: [], errors: [], dark: [], light: [], links: [], amazon: [], targets: [] };
const counted = {};

/** Abre todas as páginas em um modo e guarda os problemas que `inspect` devolve, separados por assunto. */
const sweep = async (site, mode, width, inspect) => {
	const queue = [...paths];
	await Promise.all(Array.from({ length: TABS }, async () => {
		const tab = await site.newTab();
		await tab.colorScheme('light');
		for (let path = queue.shift(); path; path = queue.shift()) {
			await tab.resize(width);
			await tab.open(`${site.urls.US}${path}?visitor=${mode}`);
			const problems = await inspect(tab);
			problems.errors = tab.errors.map((error) => error.split('\n')[0]);
			for (const [subject, list] of Object.entries(problems)) found[subject].push(...list.map((problem) => `${path} (${mode}): ${problem}`));
		}
	}));
};

/** Com os links da Amazon e os anúncios do Google: é o modo que mostra mais coisas. */
const browse = async (tab) => {
	const layout = [];
	for (const width of WIDTHS) {
		await tab.resize(width);
		const { extra, heading } = await tab.run(`document.fonts.ready.then(() => new Promise((resolve) => requestAnimationFrame(() => resolve({
			extra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			heading: document.querySelector('h1')?.offsetHeight ?? 0,
		}))))`);
		if (extra > 0) layout.push(`em ${width} px, passa ${extra} px da tela`);
		if (!heading) layout.push(`em ${width} px, título invisível`);
	}
	await tab.resize(1280);
	const links = await tab.run(`(${checkLinks})([${FOREIGN}])`);
	// As cores dos links mudam aos poucos: sem isto, a medida poderia pegar o meio do caminho
	await tab.run("document.head.insertAdjacentHTML('beforeend', '<style>* { transition: none !important }</style>')");
	const light = await tab.run(`(${audit})()`);
	await tab.colorScheme('dark');
	assert.ok(await tab.until("document.documentElement.dataset.theme === 'dark'"), 'o modo escuro não entrou');
	const dark = await tab.run(`(${audit})()`);
	await tab.colorScheme('light');
	return { layout, links, light, dark };
};

const touch = (mode) => async (tab) => {
	const amazon = [];
	if (mode === 'read') {
		const [visible, outside] = await tab.run(`(() => {
			const links = [...document.querySelectorAll('a[rel~=sponsored]:not(.cover-buy)')];
			return [links.filter((a) => a.offsetHeight).length, links.filter((a) => !a.closest('[data-amazon]')).length];
		})()`);
		if (visible || outside) amazon.push(`${visible} links visíveis, ${outside} fora de data-amazon`);
	}
	const { count, problems } = await tab.run(`(${smallTargets})()`);
	counted[mode] = (counted[mode] ?? 0) + count;
	return { amazon, targets: problems };
};

let site;
before(async () => {
	site = await start('US');
	await Promise.all([
		sweep(site, 'browse', WIDTHS[0], browse),
		sweep(site, 'buy', 360, touch('buy')),
		sweep(site, 'read', 799, touch('read')),
	]);
});
after(() => site?.close());

const none = (problems) => assert.equal(problems.length, 0, `${problems.length} problema(s):\n  ${problems.slice(0, 40).join('\n  ')}`);

test(`as ${paths.length} páginas cabem na tela`, () => none(found.layout));
test('nenhuma página tem erros de JavaScript', () => none(found.errors));
test('no modo claro, o contraste é de pelo menos 7 (4,5 em letras grandes)', () => none(found.light));
test('no modo escuro, o contraste é de pelo menos 7 (4,5 em letras grandes)', () => none(found.dark));
test('links se distinguem do texto e entre si, têm altura para o toque, e letras e siglas estão marcadas', () => none(found.links));
test('quem só lê não vê links da Amazon, fora a capa do álbum', () => none(found.amazon));
test('no celular, todo alvo de toque fora de frases tem 44 px', () => {
	for (const mode of ['buy', 'read']) assert.ok(counted[mode] > 3000, `só ${counted[mode]} alvos medidos no modo ${mode}`);
	none(found.targets);
});
