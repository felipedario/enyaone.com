// Abre o site pronto (dist/) no Chrome: menu, busca, aviso de cookies, estatísticas e anúncios.
// O que vale para todas as páginas fica em pages.test.js.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { setTimeout as pause } from 'node:timers/promises';
import { start } from './browser.js';

const listenSearches = "window.sent = []; document.addEventListener('track', (e) => { if (e.detail[0] === 'search') window.sent.push(e.detail[1]); })";

describe('comportamento', { concurrency: 5 }, () => {
	let site;
	before(async () => { site = await start('US', 'BR', 'GB'); });
	after(() => site?.close());

	test('o menu do celular abre e fecha', async () => {
		const tab = await site.newTab();
		await tab.resize(390);
		await tab.open(`${site.urls.US}/`);
		const shown = "document.querySelector('#menu').offsetHeight > 0";
		assert.equal(await tab.run(shown), false, 'devia começar fechado');
		await tab.run("document.querySelector('#menu-toggle').click()");
		assert.ok(await tab.until(shown), 'não abriu');
		await tab.run("document.querySelector('#menu-toggle').click()");
		assert.ok(await tab.until(`!(${shown})`), 'não fechou');
	});

	test('a busca encontra músicas pelo título e por palavras da letra', async () => {
		const tab = await site.newTab();
		const results = "[...document.querySelectorAll('#search-results li')].filter((li) => li.offsetHeight).map((li) => li.textContent)";
		const total = "document.querySelectorAll('#search-results li').length";
		for (const [query, expected] of [['orinoco', 'Orinoco Flow'], ['maze of moments', 'Anywhere Is']]) {
			await tab.open(`${site.urls.US}/search/?q=${encodeURIComponent(query)}`);
			assert.ok(await tab.until(`(${results}).length && (${results}).length < ${total} && (${results}).slice(0, 5).some((t) => t.includes(${JSON.stringify(expected)}))`), `"${query}" não encontrou ${expected}`);
		}
	});

	test('na lista de músicas, os anúncios têm espaço reservado e não atrapalham a busca', async () => {
		const tab = await site.newTab();
		const order = "[...document.querySelector('#song-list').children].map((el) => el.dataset.letter ?? 'anúncio').join(' ')";
		const type = (text) => `(() => {
			const input = document.querySelector('#song-search');
			input.value = ${JSON.stringify(text)};
			input.dispatchEvent(new Event('input', { bubbles: true }));
		})()`;
		for (const [width, height] of [[320, 250], [390, 280], [1280, 280]]) {
			await tab.resize(width);
			await tab.open(`${site.urls.US}/all-enya-songs/`);
			assert.deepEqual(await tab.run("[...document.querySelectorAll('.ad-slot ins')].map((ad) => ad.offsetHeight)"), [height, height], `em ${width} px`);
			const small = await tab.run("[...document.querySelectorAll('.song-title')].filter((a) => a.offsetHeight < 24).map((a) => a.textContent)");
			assert.deepEqual(small, [], `links baixos demais em ${width} px`);
		}
		const initial = await tab.run(order);
		assert.match(initial, /D anúncio E/);
		await tab.run("window.ad = document.querySelector('#song-list .ad-slot'); window.moved = 0; new MutationObserver((all) => all.forEach((m) => { if ([...m.removedNodes].includes(window.ad)) window.moved++; })).observe(document.querySelector('#song-list'), { childList: true })");
		await tab.run(type('watermark'));
		assert.equal(await tab.run('window.ad.offsetHeight'), 0, 'o anúncio continuou no meio dos resultados');
		await tab.run(type(''));
		assert.equal(await tab.run(order), initial, 'a ordem mudou depois da busca');
		assert.ok(await tab.run('window.ad.offsetHeight > 0'), 'o anúncio não voltou');
		assert.equal(await tab.run('window.moved'), 0, 'o anúncio saiu do lugar e recarregaria');
	});

	test('a busca avisa a estatística uma vez por pesquisa', async () => {
		const type = (text) => `(() => {
			const input = document.querySelector('#search-input');
			for (const end of [...Array(${text.length}).keys()]) {
				input.value = ${JSON.stringify(text)}.slice(0, end + 1);
				input.dispatchEvent(new Event('input', { bubbles: true }));
			}
		})()`;

		const tab = await site.newTab();
		await tab.open(`${site.urls.US}/search/?q=orinoco`);
		await tab.run(listenSearches);
		assert.ok(await tab.until('window.sent.length === 1'), 'a busca que veio do menu não foi contada');
		await tab.run(type('zzxxqq'));
		assert.ok(await tab.until('window.sent.length === 2'), 'a busca digitada na página não foi contada');
		await tab.run(type('watermark'));
		await tab.run("addEventListener('click', (e) => e.preventDefault()); document.querySelector('#search-results li:not([hidden]) a').click()");
		assert.equal(await tab.run('window.sent.length'), 3, 'a escolha de um resultado não contou a busca');
		await pause(2000);
		const [menu, none, chosen, ...rest] = await tab.run('window.sent');
		assert.deepEqual([menu.search_term, none.search_term, chosen.search_term], ['orinoco', 'zzxxqq', 'watermark']);
		assert.ok(menu.results > 0 && chosen.results > 0);
		assert.equal(none.results, 0);
		// No Analytics, `source` é a origem do tráfego
		assert.equal(menu.placement, 'search');
		assert.equal(menu.source, undefined);
		assert.equal(rest.length, 0, 'a mesma busca foi contada de novo');
	});

	test('sem o aceite, a busca não avisa a estatística', async () => {
		const undecided = await site.newTab();
		await undecided.open(`${site.urls.BR}/search/?q=orinoco`);
		await undecided.run(listenSearches);
		await pause(3000);
		assert.equal(await undecided.run('window.sent.length'), 0, 'a busca foi contada antes do aceite');
	});

	test('o aviso de cookies aparece só onde a lei pede e lembra a resposta', async () => {
		const shown = "!document.querySelector('#cookie-consent').hidden";
		const tracking = "Boolean(document.querySelector('script[src*=\"googletagmanager\"], script[src*=\"clarity.ms\"]'))";
		await Promise.all([['BR', true], ['GB', true], ['US', false]].map(async ([code, expected]) => {
			const tab = await site.newTab();
			await tab.open(`${site.urls[code]}/pp/`);
			if (!expected) {
				assert.ok(await tab.until(tracking), `${code}: o Analytics devia carregar`);
				assert.equal(await tab.run(shown), false, `${code}: o aviso não devia aparecer`);
				return;
			}
			assert.ok(await tab.until(shown), `${code}: o aviso devia aparecer`);
			assert.equal(await tab.run(tracking), false, `${code}: o Analytics carregou antes do aceite`);
			await tab.run("document.querySelector('[data-consent=denied]').click()");
			await tab.open(`${site.urls[code]}/`);
			await pause(1500);
			assert.equal(await tab.run(shown), false, `${code}: o aviso voltou depois da recusa`);
			assert.equal(await tab.run(tracking), false, `${code}: o Analytics carregou depois da recusa`);
		}));
	});

	test('o Clarity só grava quem aceitou as gravações', async () => {
		const shown = "!document.querySelector('#cookie-consent').hidden";
		const analytics = "Boolean(document.querySelector('script[src*=\"googletagmanager\"]'))";
		const clarity = "Boolean(document.querySelector('script[src*=\"clarity.ms\"]'))";
		const answer = (value) => `localStorage.setItem('cookie-consent', JSON.stringify({ ...${JSON.stringify(value)}, at: Date.now() }))`;
		const consent = "[...window.clarity.q].map((args) => [...args]).filter(([type]) => type === 'consentv2').map(([, value]) => value.analytics_Storage + ' ' + value.ad_Storage)";

		const free = await site.newTab();
		await free.open(`${site.urls.US}/`);
		assert.ok(await free.until(clarity), 'US: o Clarity devia carregar');

		await Promise.all(['BR', 'GB'].map(async (code) => {
			const tab = await site.newTab();
			await tab.open(`${site.urls[code]}/`);
			// Resposta de antes do Clarity: vale para o Analytics, não para as gravações
			await tab.run(answer({ granted: true, ads: code === 'BR' }));
			await tab.open(`${site.urls[code]}/`);
			assert.ok(await tab.until(`${analytics} && ${shown}`), `${code}: devia perguntar de novo`);
			assert.equal(await tab.run(clarity), false, `${code}: gravou sem o aceite`);
			await tab.run("document.querySelector('[data-consent=granted]').click()");
			assert.ok(await tab.run(clarity), `${code}: o Clarity não carregou depois do aceite`);
			assert.deepEqual(await tab.run(consent), ['granted denied']);
			await tab.open(`${site.urls[code]}/`);
			assert.ok(await tab.until(clarity), `${code}: esqueceu o aceite`);
			assert.equal(await tab.run(shown), false, `${code}: o aviso voltou depois do aceite`);

			await tab.run("document.cookie = '_clck=x; path=/'; document.cookie = '_clsk=x; path=/'; document.querySelector('#cookie-settings').click(); document.querySelector('[data-consent=denied]').click()");
			assert.ok(await tab.until(`document.readyState === 'complete' && !${clarity}`), `${code}: a página não recarregou`);
			await pause(1500);
			assert.equal(await tab.run(clarity), false, `${code}: gravou depois da recusa`);
			assert.doesNotMatch(await tab.run('document.cookie'), /_cl(ck|sk)/);

			await tab.run(answer({ granted: false, ads: code === 'BR' }));
			await tab.open(`${site.urls[code]}/`);
			await pause(1500);
			assert.equal(await tab.run(`${shown} || ${clarity}`), false, `${code}: não respeitou a recusa antiga`);
		}));
	});

	test('no Brasil, a capa, o botão e o banner abrem a Amazon brasileira', async () => {
		const tab = await site.newTab();
		await tab.timezone('America/Sao_Paulo');
		await tab.open(`${site.urls.US}/watermark/?visitor=buy`);
		const hrefs = await tab.run("['.cover-buy', '.album-amazon', '#seasonal-ad .ad-item'].map((s) => document.querySelector(s).href)");
		assert.deepEqual(hrefs.slice(0, 2), Array(2).fill('https://www.amazon.com.br/s?k=Enya+Watermark&tag=enylyrallen0a-20'));
		assert.ok(hrefs[2].startsWith('https://www.amazon.com.br/s?k='), hrefs[2]);
	});

	test('cada modo da página mostra só os links e anúncios certos', async () => {
		// O link da capa aparece em todos os modos (components/AlbumCover.astro)
		const cover = "Boolean(document.querySelector('.cover-buy')?.offsetHeight)";
		const links = "[...document.querySelectorAll('a[rel~=sponsored]:not(.cover-buy)')].filter((a) => a.offsetHeight).length";
		const google = "Boolean(document.querySelector('script[src*=\"adsbygoogle\"]'))";
		const analytics = "Boolean(document.querySelector('script[src*=\"googletagmanager\"]'))";
		for (const [mode, amazon, ads, button] of [['read', false, true, 'See this album on Amazon'], ['browse', true, true, 'See this album on Amazon'], ['buy', true, false, 'Buy this album on Amazon']]) {
			const tab = await site.newTab();
			await tab.open(`${site.urls.US}/watermark/?visitor=${mode}`);
			// O Analytics e os anúncios começam juntos
			assert.ok(await tab.until(analytics), `${mode}: o Analytics não carregou`);
			assert.equal(await tab.run(`${links} > 0`), amazon, `${mode}: links da Amazon`);
			assert.ok(await tab.run(cover), `${mode}: capa sem link`);
			assert.equal(await tab.run(google), ads, `${mode}: anúncios do Google`);
			assert.equal(await tab.run("document.querySelector('.album-amazon').textContent.trim()"), button, `${mode}: texto do botão`);
		}
	});

	test('no celular, os álbuns da Amazon vêm depois do conteúdo', async () => {
		const tab = await site.newTab();
		const below = "document.querySelector('#seasonal-ad').getBoundingClientRect().top > document.querySelector('#main').getBoundingClientRect().bottom";
		for (const [width, expected] of [[390, true], [1280, false]]) {
			await tab.resize(width);
			await tab.open(`${site.urls.US}/watermark/?visitor=browse`);
			assert.equal(await tab.run(below), expected, `em ${width} px`);
		}
	});

	test('o índice marca a seção certa também depois de um salto', async () => {
		const tab = await site.newTab();
		await tab.resize(1440);
		await tab.open(`${site.urls.US}/a-day-without-rain/`);
		const marked = "[...document.querySelectorAll('.toc [aria-current]')].map((a) => a.textContent).join()";
		const jump = (to) => tab.run(`scrollTo({ top: ${to}, behavior: 'instant' })`);
		const pilgrim = "document.getElementById('Pilgrim').getBoundingClientRect().top + scrollY";
		for (const [place, to, expected] of [['na letra', pilgrim, 'Lyrics'], ['no fim', 'document.body.scrollHeight', 'Credits'], ['no alto', 0, '']]) {
			await jump(to);
			assert.ok(await tab.until(`${marked} === '${expected}'`), `${place}, marcou "${await tab.run(marked)}"`);
		}
	});

	test('na lista de músicas, a barra marca a letra da vez e a mantém à vista', async () => {
		const tab = await site.newTab();
		await tab.resize(390);
		await tab.open(`${site.urls.US}/all-enya-songs/`);
		const marked = "[...document.querySelectorAll('.letters [aria-current]')].map((a) => a.textContent).join()";
		for (const letter of ['W', 'A', 'M']) {
			await tab.run(`document.querySelector('#letter-${letter}').scrollIntoView({ behavior: 'instant' })`);
			assert.ok(await tab.until(`${marked} === '${letter}'`), `em ${letter}, marcou "${await tab.run(marked)}"`);
			assert.ok(await tab.run("(() => { const { left, right } = document.querySelector('.letters [aria-current]').getBoundingClientRect(); return left >= 0 && right <= innerWidth; })()"), `${letter} ficou fora da tela`);
		}
		await tab.run("scrollTo({ top: 0, behavior: 'instant' })");
		assert.ok(await tab.until(`${marked} === ''`), 'no alto da página, nenhuma letra devia estar marcada');
	});

	test('na home, "Christmas songs" só aparece na época do Natal', async () => {
		const tab = await site.newTab();
		const shown = "document.querySelector('#christmas-songs').offsetHeight > 0";
		for (const [season, expected] of [['christmas', true], ['summer', false]]) {
			await tab.open(`${site.urls.US}/?season=${season}`);
			assert.equal(await tab.run(shown), expected, season);
		}
	});

	test('na biografia, o link de uma pergunta abre a resposta, e dela se volta ao alto', async () => {
		const tab = await site.newTab();
		await tab.resize(390);
		await tab.open(`${site.urls.US}/enya-biography/`);
		await tab.run("document.querySelector('.chips a[href=\"#husband\"]').click()");
		assert.ok(await tab.until("document.querySelector('#husband').open && Math.abs(document.querySelector('#husband').getBoundingClientRect().top) < 60"), 'a resposta não abriu na tela');
		await tab.run("document.querySelector('#husband .btt a').click()");
		assert.ok(await tab.until('scrollY === 0'), 'não voltou ao alto');
	});

	test('o botão da lupa no menu abre a busca', async () => {
		const tab = await site.newTab();
		await tab.open(`${site.urls.US}/`);
		await tab.run("document.querySelector('.site-search input').value = 'orinoco'; document.querySelector('.site-search button').click()");
		assert.ok(await tab.until("location.pathname === '/search/' && location.search === '?q=orinoco'"));
	});

	test('os cliques em links do site são contados pela parte da página', async () => {
		const tab = await site.newTab();
		await tab.resize(1280);
		await tab.open(`${site.urls.US}/watermark/?visitor=browse`);
		assert.ok(await tab.until("document.querySelector('script[src*=\"googletagmanager\"]')"));
		await tab.run(`(() => {
			addEventListener('click', (e) => e.preventDefault());
			for (const selector of ['.logo', '#menu .panel a', '.breadcrumb a', '.toc a', '.side-albums a', '.prev-next a', '.page-nav li a', '.site-nav a', '.footer-links a', '#main p a[href^="/"]', '.album-amazon']) document.querySelector(selector).click();
		})()`);
		const sent = await tab.run("dataLayer.map((args) => [...args]).filter(([type, name]) => type === 'event' && name === 'nav_click').map(([, , params]) => params.placement)");
		assert.deepEqual(sent, ['logo', 'menu', 'breadcrumb', 'toc', 'sidebar', 'prev_next', 'see_also', 'browse', 'footer', 'content']);
	});

	test('a volta rápida da Amazon é contada', async () => {
		const tab = await site.newTab();
		await tab.open(`${site.urls.US}/watermark/?visitor=browse`);
		assert.ok(await tab.until("document.querySelector('script[src*=\"googletagmanager\"]')"));
		await tab.run(`(() => {
			addEventListener('click', (e) => e.preventDefault());
			const visible = (hidden) => { Object.defineProperty(document, 'hidden', { value: hidden, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
			document.querySelector('.album-amazon').click();
			visible(true);
			visible(false);
		})()`);
		const sent = await tab.run("dataLayer.map((args) => [...args]).filter(([type, name]) => type === 'event' && name.startsWith('amazon')).map(([, name, params]) => [name, params.item, params.placement, params.stay ?? ''])");
		assert.deepEqual(sent, [['amazon_click', 'Watermark', 'album', ''], ['amazon_return', 'Watermark', 'album', 'under 10 s']]);
	});
});
