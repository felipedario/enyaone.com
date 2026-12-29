// Confere os links oficiais da Enya e todos os vídeos do YouTube que estão no
// site montado (dist/). Roda no fim de cada `npm run build`.
//
//   npm run links             só avisa
//   npm run links -- --strict sai com erro se algum link morreu (GitHub)
//   npm run links -- --save   guarda como está o enya.com hoje
//
// O enya.com só muda quando há um anúncio importante. Por isso, a checagem
// também o compara com scripts/enya-com.json e avisa se mudou.
//
// O build só avisa: um vídeo fora do ar não pode impedir a publicação do site.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DIST = new URL('../dist/', import.meta.url);
const ENYA_COM = 'https://www.enya.com/';
const SNAPSHOT = new URL('./enya-com.json', import.meta.url);
const OFFICIAL_HOSTS = ['enya.com', 'warnermusic.ie', 'open.spotify.com'];
const AT_ONCE = 6;
const TIMEOUT = 8_000;
// Se a rede estiver ruim, o build não fica preso.
const TOTAL_TIMEOUT = 30_000;

const VIDEO =
	/(?:data-youtube-id="|youtube\.com\/watch\?v=|youtu\.be\/|youtube(?:-nocookie)?\.com\/embed\/)([\w-]{11})(?![\w-])/g;
// Links do texto e os perfis dos dados estruturados (sameAs).
const URLS = /"(https?:\/\/[^"\s]+)"/g;

const isOfficial = ({ hostname, pathname }) =>
	OFFICIAL_HOSTS.includes(hostname.replace(/^www\./, '')) ||
	(/(^|\.)youtube\.com$/.test(hostname) && /^\/(@|channel\/)/.test(pathname));

/** Endereço que o visitante abre → endereço que diz se ele existe. */
export function officialLinks(html) {
	const links = new Map();
	for (const [, id] of html.matchAll(VIDEO)) {
		const video = `https://www.youtube.com/watch?v=${id}`;
		// A página do vídeo responde 200 mesmo sem o vídeo; o oEmbed não.
		links.set(video, `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(video)}`);
	}
	for (const [, raw] of html.matchAll(URLS)) {
		const href = raw.replaceAll('&#38;', '&').replaceAll('&amp;', '&');
		if (URL.canParse(href) && isOfficial(new URL(href))) links.set(href, href);
	}
	return links;
}

/** ok, broken (sumiu mesmo) ou unknown (bloqueio, lentidão ou erro do outro lado). */
export function verdict(status, isVideo) {
	if (status >= 200 && status < 300) return 'ok';
	if (status === 404 || status === 410) return 'broken';
	// No oEmbed: 400 é código inválido; 401 e 403, vídeo privado ou sem incorporação.
	if (isVideo && [400, 401, 403].includes(status)) return 'broken';
	return 'unknown';
}

/** O que muda num anúncio: título, descrição, imagem e links de lançamento. O resto (cookies, rodapé) fica de fora. */
export function announcement(html) {
	const meta = (name) => html.match(new RegExp(`<meta property="og:${name}" content="([^"]*)"`))?.[1] ?? '';
	const links = [...html.matchAll(/href="(https?:\/\/[^"/]*\blnk\.to\/[^"]+)"/gi)].map(([, href]) => href);
	return { title: meta('title'), description: meta('description'), image: meta('image'), links: [...new Set(links)].sort() };
}

export const saveEnyaCom = (now) => writeFileSync(SNAPSHOT, `${JSON.stringify(now, null, '\t')}\n`);

/** Compara o enya.com de agora com o guardado. */
export async function compareEnyaCom() {
	const response = await fetch(ENYA_COM, {
		headers: { 'user-agent': 'Mozilla/5.0 (link-check)' },
		signal: AbortSignal.timeout(TIMEOUT),
	});
	const now = announcement(await response.text());
	if (!response.ok || !now.title) throw new Error(`resposta ${response.status}, sem título`);
	const before = JSON.parse(readFileSync(SNAPSHOT, 'utf8'));
	const changed = Object.keys(now).filter((key) => JSON.stringify(now[key]) !== JSON.stringify(before[key]));
	return { now, before, changed };
}

/** Avisa se o enya.com mudou. Não é erro: é notícia. */
async function watchEnyaCom(save) {
	const { now, before, changed } = await compareEnyaCom();
	if (save) {
		saveEnyaCom(now);
		console.log(`enya.com guardado: "${now.title}".`);
		return;
	}
	if (!changed.length) return console.log(`enya.com sem novidades: "${now.title}".`);
	const mark = process.env.GITHUB_ACTIONS ? '::warning title=O enya.com mudou::' : '*** O enya.com mudou! ';
	const details = changed.map((key) => `${key}: ${JSON.stringify(before[key])} → ${JSON.stringify(now[key])}`);
	console.log(`${mark}${details.join('; ')}. Pode ser um anúncio. Depois de ver: npm run links -- --save`);
}

async function check(link, address, deadline) {
	let answer;
	for (let attempt = 0; attempt < 2 && !deadline.aborted; attempt++) {
		try {
			const response = await fetch(address, {
				headers: { 'user-agent': 'Mozilla/5.0 (link-check)' },
				signal: AbortSignal.any([deadline, AbortSignal.timeout(TIMEOUT)]),
			});
			await response.body?.cancel();
			answer = response.status;
		} catch (error) {
			answer = error.cause?.code ?? error.name;
		}
		const result = verdict(answer, link !== address);
		if (result !== 'unknown') return { result, answer };
	}
	return { result: 'unknown', answer: answer ?? 'sem tempo' };
}

/** Recebe pares [página, html] e devolve cada link com { result, answer, pages }. */
export async function checkLinks(pages) {
	const found = new Map();
	for (const [page, html] of pages) {
		for (const [link, address] of officialLinks(html)) {
			if (!found.has(link)) found.set(link, { link, address, pages: [] });
			found.get(link).pages.push(page);
		}
	}
	if (!found.size) throw new Error('nenhum link oficial nas páginas');

	const deadline = AbortSignal.timeout(TOTAL_TIMEOUT);
	const queue = [...found.values()];
	await Promise.all(
		Array.from({ length: AT_ONCE }, async () => {
			for (let item; (item = queue.shift()); ) {
				Object.assign(item, await check(item.link, item.address, deadline));
			}
		})
	);
	return [...found.values()];
}

async function main() {
	const strict = process.argv.includes('--strict');
	const all = await checkLinks(
		readdirSync(DIST, { recursive: true })
			.filter((file) => file.endsWith('.html'))
			.map((file) => [`/${file.replaceAll('\\', '/').replace(/index\.html$/, '')}`, readFileSync(new URL(file, DIST), 'utf8')])
	);
	const report = (result, label, command) => {
		const items = all.filter((item) => item.result === result);
		for (const { link, answer, pages } of items) {
			const where = pages.slice(0, 3).join(', ') + (pages.length > 3 ? ` e mais ${pages.length - 3}` : '');
			const mark = process.env.GITHUB_ACTIONS ? `::${command}::` : '  ';
			console.log(`${mark}${label} (${answer}): ${link} em ${where}`);
		}
		return items.length;
	};
	const broken = report('broken', 'fora do ar', strict ? 'error' : 'warning');
	const unknown = report('unknown', 'não deu para conferir', 'warning');
	console.log(
		`Links oficiais e vídeos: ${all.length - broken - unknown} de ${all.length} no ar, ` +
			`${broken} fora do ar, ${unknown} sem resposta clara.`
	);
	if (broken && strict) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const strict = process.argv.includes('--strict');
	await watchEnyaCom(process.argv.includes('--save')).catch((error) => {
		console.log(`enya.com: não deu para comparar (${error.message}).`);
	});
	await main().catch((error) => {
		console.log(`Links oficiais: a checagem falhou (${error.message}).`);
		if (strict) process.exitCode = 1;
	});
}
