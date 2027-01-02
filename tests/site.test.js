// Confere o site pronto (dist/): links, títulos, dados estruturados, imagens e anúncios.
// Uso: npm run build && npm test
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const DIST = 'dist';
const SITE = 'https://www.enyaone.com';
const AMAZON_TAG = 'enylyrallenys-20';
/** Páginas que ficam fora do Google e do sitemap de propósito. */
const HIDDEN = ['/404.html', '/search/'];

assert.ok(existsSync(join(DIST, 'index.html')), 'Não há site em dist/. Rode "npm run build" antes.');

const decode = (s) =>
	s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n))
		.replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
		.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const all = (html, re) => [...html.matchAll(re)].map((m) => m[1]);
const attr = (tag, name) => {
	const found = tag.match(new RegExp(`\\s${name}(?:="([^"]*)")?(?=[\\s>/])`));
	return found ? decode(found[1] ?? '') : undefined;
};
const repeated = (list) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];

const pages = new Map(
	readdirSync(DIST, { recursive: true })
		.map((f) => f.replaceAll('\\', '/'))
		.filter((f) => f.endsWith('.html'))
		.map((f) => {
			const html = readFileSync(join(DIST, f), 'utf8');
			return [`/${f.replace(/index\.html$/, '')}`, {
				html,
				// O conteúdo, sem scripts e estilos
				main: (html.match(/<main[\s\S]*?<\/main>/)?.[0] ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/g, ''),
				ids: all(html, /\sid="([^"]+)"/g).map(decode),
				anchors: html.match(/<a\s[^>]*>/g) ?? [],
			}];
		}),
);
const visible = [...pages].filter(([path]) => !HIDDEN.includes(path));

/** Junta todos os problemas em uma só mensagem, em vez de parar no primeiro. */
const none = (problems) => assert.equal(problems.length, 0, `${problems.length} problema(s):\n  ${problems.slice(0, 40).join('\n  ')}`);

test('links internos levam a páginas, arquivos e seções que existem', () => {
	const problems = [];
	for (const [from, { anchors }] of pages) {
		for (const href of new Set(anchors.map((a) => attr(a, 'href')).filter((h) => h !== undefined))) {
			const url = new URL(href, SITE + from);
			if (url.origin !== SITE) continue;
			const path = decodeURIComponent(url.pathname);
			const target = pages.get(path);
			if (!target) {
				if (path.endsWith('/') || !existsSync(DIST + path)) problems.push(`${from} → ${href}: não existe`);
			} else if (url.hash.length > 1 && !target.ids.includes(decodeURIComponent(url.hash.slice(1)))) {
				problems.push(`${from} → ${href}: a seção não existe`);
			}
		}
	}
	none(problems);
});

test('imagens, scripts e estilos do site existem', () => {
	const problems = [];
	for (const [path, { html }] of pages) {
		const files = [
			...all(html, /<(?:img|script|source)\s[^>]*?\ssrc="(\/[^"/][^"]*)"/g),
			...all(html, /<link\s[^>]*?href="(\/[^"/][^"]*\.\w+)"/g),
			...all(html, /\ssrcset="([^"]+)"/g).flatMap((s) => s.split(',').map((x) => x.trim().split(/\s+/)[0])).filter((s) => /^\/[^/]/.test(s)),
		];
		for (const file of new Set(files)) {
			if (!existsSync(DIST + decodeURIComponent(file.split(/[?#]/)[0]))) problems.push(`${path}: falta ${file}`);
		}
	}
	none(problems);
});

test('os ícones do site e do manifesto existem e têm o tamanho declarado', () => {
	const { html } = pages.get('/');
	const links = (html.match(/<link [^>]*rel="(?:icon|apple-touch-icon|manifest)"[^>]*>/g) ?? []).map((tag) => ({ src: attr(tag, 'href'), sizes: attr(tag, 'sizes') }));
	assert.equal(links.length, 5);
	const { name, icons } = JSON.parse(readFileSync(join(DIST, 'site.webmanifest'), 'utf8'));
	assert.equal(name, 'Enya One');
	const problems = [];
	for (const { src, sizes } of [...links, ...icons]) {
		if (!existsSync(join(DIST, src))) { problems.push(`${src} não existe`); continue; }
		if (!src.endsWith('.png')) continue;
		const png = readFileSync(join(DIST, src));
		if (`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}` !== sizes) problems.push(`${src} não tem ${sizes}`);
	}
	none(problems);
});

test('redirecionamentos levam a páginas que existem', () => {
	const rules = readFileSync(join(DIST, '_redirects'), 'utf8').split('\n')
		.filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.trim().split(/\s+/));
	assert.ok(rules.length > 0);
	none(rules
		.filter(([, to]) => to.startsWith('/') && !to.includes(':'))
		.filter(([, to]) => {
			const [path, hash] = to.split('#');
			const target = pages.get(path);
			return target ? hash && !target.ids.includes(decodeURIComponent(hash)) : !existsSync(DIST + path);
		})
		.map(([from, to]) => `${from} → ${to}`));
});

test('cada página tem título e descrição próprios', () => {
	const problems = [];
	const titles = [];
	const descriptions = [];
	for (const [path, { html }] of visible) {
		const title = decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').trim();
		const description = decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '').trim();
		titles.push(title);
		descriptions.push(description);
		if (title.length < 10 || title.length > 70) problems.push(`${path}: título com ${title.length} caracteres`);
		if (description.length < 50 || description.length > 165) problems.push(`${path}: descrição com ${description.length} caracteres`);
	}
	none([...problems, ...repeated([...titles, ...descriptions]).map((t) => `repetido: ${t}`)]);
});

test('o Google pode indexar as páginas, e só elas', () => {
	const problems = [];
	const sitemap = all(readFileSync(join(DIST, 'sitemap.xml'), 'utf8'), /<loc>([^<]+)<\/loc>/g);
	const noindex = (html) => /<meta[^>]*name="robots"[^>]*noindex/.test(html);
	for (const [path, { html }] of visible) {
		const canonical = (html.match(/<link[^>]*rel="canonical"[^>]*>/) ?? []).map((l) => attr(l, 'href'))[0];
		if (canonical !== SITE + path) problems.push(`${path}: canonical é ${canonical}`);
		if (noindex(html)) problems.push(`${path}: está com noindex`);
		if (!sitemap.includes(SITE + path)) problems.push(`${path}: falta no sitemap.xml`);
	}
	for (const url of sitemap) if (!pages.has(url.slice(SITE.length))) problems.push(`sitemap.xml: ${url} não existe`);
	for (const path of HIDDEN) {
		if (sitemap.includes(SITE + path)) problems.push(`${path}: não devia estar no sitemap.xml`);
		if (!noindex(pages.get(path).html)) problems.push(`${path}: devia ter noindex`);
	}
	none(problems);
});

test('dados estruturados são válidos', () => {
	const problems = [];
	for (const [path, { html }] of visible) {
		for (const json of all(html, /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
			try {
				const data = JSON.parse(json);
				if (!data['@context']) problems.push(`${path}: sem @context`);
				if (/undefined|\[object Object\]/.test(json)) problems.push(`${path}: valor vazio`);
				// O Google não busca em outra página o que um { "@id": ... } sozinho indica
				const [defined, used] = [new Set(), new Set()];
				JSON.stringify(data, (_, value) => {
					if (value?.['@id']) (Object.keys(value).length > 1 ? defined : used).add(value['@id']);
					return value;
				});
				for (const id of used) if (!defined.has(id)) problems.push(`${path}: falta definir ${id}`);
				// O Google pede um logo com pelo menos 112 px de lado
				const logo = data['@graph']?.find((node) => node['@type'] === 'Organization')?.logo;
				if (logo) {
					const png = readFileSync(join('dist', new URL(logo).pathname));
					if (png.readUInt32BE(16) < 112 || png.readUInt32BE(20) < 112) problems.push(`${path}: logo pequeno demais`);
				}
			} catch (error) {
				problems.push(`${path}: ${error.message}`);
			}
		}
	}
	none(problems);
});

test('estrutura das páginas: um h1, ids únicos e uma só seção "See also"', () => {
	const problems = [];
	for (const [path, { main, ids }] of pages) {
		const headings = all(main, /<h([1-6])[\s>]/g).map(Number);
		if (headings.filter((h) => h === 1).length !== 1) problems.push(`${path}: ${headings.filter((h) => h === 1).length} h1`);
		if (headings.some((h, i) => i && h > headings[i - 1] + 1)) problems.push(`${path}: pula um nível de título`);
		if (repeated(ids).length) problems.push(`${path}: id repetido: ${repeated(ids).join(', ')}`);
		if ((main.match(/>\s*see also\s*</gi) ?? []).length > 1) problems.push(`${path}: mais de uma seção "See also"`);
	}
	none(problems);
});

test('imagens têm alt e tamanho', () => {
	const problems = [];
	for (const [path, { html }] of pages) {
		for (const img of html.replace(/<script[\s\S]*?<\/script>/g, '').match(/<img\s[^>]*>/g) ?? []) {
			if (attr(img, 'alt') === undefined) problems.push(`${path}: sem alt: ${img.slice(0, 100)}`);
			if (!attr(img, 'width') || !attr(img, 'height')) problems.push(`${path}: sem tamanho: ${img.slice(0, 100)}`);
		}
	}
	none(problems);
});

test('links da Amazon têm o código de afiliado e são marcados como anúncio', () => {
	const problems = [];
	let count = 0;
	for (const [path, { anchors }] of pages) {
		for (const a of anchors) {
			const href = attr(a, 'href') ?? '';
			if (!/^https?:\/\/([^/]*\.)?(amazon\.|amzn\.)/.test(href)) continue;
			// A política de privacidade da Amazon não é um link de compra
			if (new URL(href).pathname === '/privacy') continue;
			count++;
			const rel = (attr(a, 'rel') ?? '').split(' ');
			if (new URL(href).searchParams.get('tag') !== AMAZON_TAG) problems.push(`${path}: sem o código: ${href}`);
			if (!rel.includes('nofollow') || !rel.includes('sponsored')) problems.push(`${path}: rel sem "nofollow sponsored": ${href}`);
		}
	}
	assert.ok(count > 100, `só ${count} links da Amazon`);
	none(problems);
});

test('cada link da Amazon diz que leva à Amazon, e só a capa do álbum pode ter foto', () => {
	const problems = [];
	for (const [path, { html }] of pages) {
		for (const [, tag, inner] of html.matchAll(/<a\s([^>]*sponsored[^>]*)>([\s\S]*?)<\/a>/g)) {
			// O bloco de álbuns tem o próprio aviso: "Ad · Amazon links"
			if (tag.includes('data-source="banner"')) continue;
			const text = inner.replace(/<[^>]+>/g, '').trim();
			if ((inner.includes('<img') && !tag.includes('class="cover-buy"')) || !/amazon/i.test(text)) problems.push(`${path}: ${text || 'foto'}`);
		}
	}
	none(problems);
});

test('páginas de músicas têm vídeo, álbum e botão da Amazon', () => {
	const explained = [
		'/cursum-perficio/', '/afer-ventus/', '/pax-deorum/', '/athair-ar-neamh/', '/aniron/', '/fairytale/', '/the-longships/', '/shepherd-moons-instrumental/',
		'/a-day-without-rain-instrumental/', '/one-by-one/', '/we-wish-you-a-merry-christmas/', '/o-come-o-come-emmanuel/', '/ready-or-not/', '/i-dont-wanna-know/', '/creepin/',
	];
	const songs = [...pages].filter(([path]) => path.startsWith('/video-') || explained.includes(path));
	assert.ok(songs.length >= 45, `só ${songs.length} páginas`);
	none(songs.flatMap(([path, { main }]) => [
		!main.includes('data-youtube-id="') && `${path}: sem vídeo`,
		!main.includes('class="song-box"') && `${path}: sem a caixa do álbum`,
		!/<a class="amazon"/.test(main) && `${path}: sem o botão da Amazon`,
	].filter(Boolean)));
});

test('a capa de cada álbum leva à Amazon, ao mesmo produto do botão da página', () => {
	const albums = ['/enya-album/', '/watermark/', '/shepherd-moons/', '/the-celts/', '/the-memory-of-trees/', '/paint-the-sky-with-stars/', '/a-day-without-rain/', '/enya-amarantine/', '/and-winter-came/', '/very-best-enya/', '/enya-dark-sky-island/', '/christmas-secrets/', '/the-lord-of-the-rings/'];
	none(albums.flatMap((path) => {
		const { main } = pages.get(path);
		const cover = main.match(/<a [^>]*class="cover-buy"[^>]*>/g) ?? [];
		const button = main.match(/<a [^>]*class="album-amazon"[^>]*data-source="album"[^>]*>/)?.[0] ?? '';
		return [
			cover.length !== 1 && `${path}: ${cover.length} capas com link`,
			cover.length === 1 && attr(cover[0], 'href') !== attr(button, 'href') && `${path}: a capa e o botão levam a produtos diferentes`,
		].filter(Boolean);
	}));
});

test('na lista de álbuns, a capa leva à mesma página que o título', () => {
	const rows = pages.get('/enya-songs-albums/').html.match(/<li(?:\s[^>]*)?>\s*(?:<a\s[^>]*>\s*)?<img(?:(?!<\/li>)[\s\S])*?<\/h3>/g) ?? [];
	assert.ok(rows.length > 15, `só ${rows.length} discos na lista`);
	none(rows.flatMap((row) => {
		const cover = row.match(/(<a\s[^>]*>)\s*<img/);
		const title = row.match(/<h3[^>]*>\s*(<a\s[^>]*>)/);
		const [from, to] = [cover, title].map((link) => link && attr(link[1], 'href'));
		return from === to ? [] : [`a capa leva a ${from}, o título a ${to}`];
	}));
});

test('as edições em CD e vinil têm link para a edição certa na Amazon', () => {
	const albums = ['/watermark/', '/shepherd-moons/', '/the-memory-of-trees/', '/and-winter-came/', '/enya-dark-sky-island/'];
	none(albums.flatMap((path) => {
		const { main } = pages.get(path);
		const links = main.match(/<a [^>]*data-source="editions"[^>]*>/g) ?? [];
		const products = links.map((a) => attr(a, 'href'));
		return [
			!main.includes('id="editions"') && `${path}: sem a seção de edições`,
			!links.some((a) => / CD\)|\(CD\)/.test(attr(a, 'data-song'))) && `${path}: sem CD`,
			!links.some((a) => attr(a, 'data-song').includes('(vinyl)')) && `${path}: sem vinil`,
			repeated(products).length && `${path}: duas edições com o mesmo link`,
		].filter(Boolean);
	}));
});

test('nos álbuns, cada música com letra tem o botão "Lyrics", e cada letra leva à próxima', () => {
	const problems = [];
	let buttons = 0;
	let nexts = 0;
	for (const [path, { main }] of pages) {
		for (const [list] of main.matchAll(/<([ou])l class="song-list"[\s\S]*?<\/\1l>/g)) {
			for (const [item] of list.matchAll(/<li\b[\s\S]*?<\/li>/g)) {
				const targets = (item.match(/<a [^>]*data-song-action="lyrics"[^>]*>/g) ?? []).map((tag) => attr(tag, 'href'));
				if (!targets.length) continue;
				buttons++;
				if (targets.length !== 2 || targets[0] !== targets[1]) problems.push(`${path}: ${item.replace(/<[^>]+>/g, '').trim()}`);
			}
		}
		const lyrics = all(main, /<h3[^>]*\sid="([^"]+)"[^>]*>(?:(?!<\/h3>)[\s\S])*\blyrics\b/g);
		const links = all(main, /<a href="#([^"]+)"[^>]*>Next: /g);
		nexts += links.length;
		if (main.includes('class="btt"') && links.join() !== lyrics.slice(1).join()) problems.push(`${path}: "Next" leva a ${links.join(', ')}`);
	}
	assert.ok(buttons > 100 && nexts > 80, `só ${buttons} botões e ${nexts} links`);
	none(problems);
});

test('o texto não tem sobras de código', () => {
	none([...pages].flatMap(([path, { main }]) => {
		const text = main.replace(/<[^>]+>/g, ' ');
		return all(text, /(\bundefined\b|\bNaN\b|\[object Object\]|&amp;(?:amp|quot|#\d+);|@@\w+|<\/?\w+>)/g).map((x) => `${path}: ${x}`);
	}));
});
