// Confere datas e números das páginas montadas (dist/) com uma cópia local das fontes:
//
//   npm run facts -- --update  baixa ou atualiza as fontes (cerca de 2 minutos na primeira vez)
//   npm run facts              mostra o que nenhuma fonte confirma e ainda não foi visto
//   npm run facts -- --seen    depois de conferir, marca o que sobrou como visto
//
// Também serve para pesquisar sem internet: cada artigo é um arquivo de texto em LIBRARY.
// A cópia fica fora do repositório, que é público: os textos são dos autores de cada site.
// Ficam de fora o enya.com, o Fandom e o Discogs, que bloqueiam robôs.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export const LIBRARY = join(homedir(), 'Library/Application Support/enyaone-library');
const STATE = join(LIBRARY, 'state.json');
const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php?format=json&formatversion=2&action=query&';
const ENYA_SK = 'http://enya.sk/wp-json/wp/v2';
const SAIL_AWAY = 'https://enya-sailaway.blogspot.com/feeds/posts/default?alt=json&max-results=50';
const MUSICBRAINZ = 'https://musicbrainz.org/ws/2/release?artist=4967c0a1-b9f3-465e-8440-4598fd9fc33c&limit=50&inc=recordings+labels+media&fmt=json';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH = MONTHS.join('|');
/** Como os outros sites escrevem os meses, em inglês abreviado e em italiano. */
const SHORT = /\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b\.?(?= \d{1,2},? \d{4}|,? \d{4})/g;
const ITALIAN = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

const decode = (text) => text
	.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n))
	.replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
	.replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** HTML ou texto da Wikipedia → texto simples, com as datas como o site escreve: 19 September 1988. */
export const plain = (text) => decode(text
	.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
	.replace(/<[^>]+>/g, (tag) => (/^<\/?(p|div|li|tr|h\d|br|table|ul|ol)\b/i.test(tag) ? '\n' : ' ')))
	.replace(/\{\{[^{}|]*date[^{}|]*((?:\|[^{}|]*)+)\}\}/gi, (whole, fields) => {
		const [year, month, day] = fields.split('|').filter((field) => /^\s*\d+\s*$/.test(field)).map(Number);
		return MONTHS[month - 1] && day ? `${day} ${MONTHS[month - 1]} ${year}` : whole;
	})
	.replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g, (whole, year, month, day) => (MONTHS[month - 1] ? `${Number(day)} ${MONTHS[month - 1]} ${year}` : whole))
	.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
	.replace(SHORT, (short) => MONTHS.find((month) => month.startsWith(short.slice(0, 3))))
	.replace(new RegExp(`\\b(${ITALIAN.join('|')})(?: del)? (?=\\d{4})`, 'gi'), (_, month) => `${MONTHS[ITALIAN.indexOf(month.toLowerCase())]} `)
	.replace(new RegExp(`\\b(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?,? (\\d{4})`, 'g'), '$2 $1 $3')
	.replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th) (?=${MONTH})`, 'g'), '$1 ')
	.replace(/[^\S\n]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

const FACT = new RegExp(`\\b\\d{1,2} (?:${MONTH}) \\d{4}|\\b(?:${MONTH}) \\d{4}|[£$€]?\\b\\d[\\d.,]* (?:million|copies|weeks)\\b|\\b(?:19|20)\\d\\d\\b`, 'g');
/** As datas, os anos e as quantidades de um texto. */
export const factsIn = (text) => [...new Set(text.match(FACT) ?? [])];

/** O texto confirma o fato? 4,000,000 e 4 million valem o mesmo. */
export const confirms = (text, fact) => {
	const forms = [fact];
	const millions = fact.match(/^([\d.]+) million$/)?.[1];
	const zeros = fact.match(/^([\d,]+),000,000\b/)?.[1];
	if (millions) forms.push(`${millions},000,000`);
	if (zeros) forms.push(`${zeros} million`, `${zeros},000,000`);
	return forms.some((form) => new RegExp(`(?<![\\d.,])${form.replace(/[.$]/g, '\\$&')}(?![\\d]|,\\d)`).test(text));
};

const readJson = (file, empty) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : empty);

/** A rede e os sites pequenos falham às vezes: tenta de novo, com calma. */
const get = async (url, attempts = 5) => {
	try {
		const response = await fetch(url, { headers: { 'user-agent': 'link-check/1.0' }, signal: AbortSignal.timeout(20_000) });
		if (!response.ok) throw new Error(`resposta ${response.status}`);
		return { data: await response.json(), pages: Number(response.headers.get('x-wp-totalpages')) };
	} catch (error) {
		if (attempts === 1) throw new Error(`${url}: ${error.message}`);
		await sleep(3_000);
		return get(url, attempts - 1);
	}
};

const save = (folder, name, url, text) => {
	const file = join(LIBRARY, folder, `${name.replace(/[/:]/g, '-')}.txt`);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, `${url}\n\n${text}\n`);
};

const wikiTitle = (href) => decodeURIComponent(href.split('/wiki/')[1].split('#')[0]).replaceAll('_', ' ');

const sources = {
	/** Os artigos citados em pages.ts e todos os de músicas e álbuns da Enya. */
	async wikipedia(state, pages) {
		const titles = pages.flatMap(({ sources: list = [] }) => list).filter(({ href }) => href.includes('en.wikipedia.org')).map(({ href }) => wikiTitle(href));
		for (const category of ['Category:Enya songs', 'Category:Enya albums']) {
			const { data } = await get(`${WIKIPEDIA}list=categorymembers&cmlimit=500&cmnamespace=0&cmtitle=${encodeURIComponent(category)}`);
			titles.push(...data.query.categorymembers.map(({ title }) => title));
		}
		const unique = [...new Set(titles)];
		state.redirects = {};
		const missing = [];
		for (let i = 0; i < unique.length; i += 40) {
			const { data: { query } } = await get(`${WIKIPEDIA}prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=${encodeURIComponent(unique.slice(i, i + 40).join('|'))}`);
			for (const { from, to } of [...query.normalized ?? [], ...query.redirects ?? []]) state.redirects[from] = to;
			for (const { title, revisions } of query.pages) {
				if (!revisions) { missing.push(title); continue; }
				save('wikipedia', title, `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`, plain(revisions[0].slots.main.content));
			}
		}
		return `${unique.length - missing.length} artigos${missing.length ? `; não existem: ${missing.join(', ')}` : ''}`;
	},
	/** Servidor pequeno e parado desde 2017: poucas páginas por vez, com pausas, e só de novo se a quantidade de textos mudar. */
	async 'enya.sk'(state) {
		const totals = [];
		for (const type of ['pages', 'posts']) totals.push((await get(`${ENYA_SK}/${type}?per_page=1&_fields=link`)).pages);
		if (String(state.enyaSk) === String(totals)) return 'sem textos novos';
		let count = 0;
		for (const type of ['pages', 'posts']) {
			for (let page = 1, total = 1; page <= total; page++) {
				const { data, pages } = await get(`${ENYA_SK}/${type}?per_page=20&_fields=link,title,content&page=${page}`);
				total = pages;
				for (const { link, title, content } of data) save('enya.sk', new URL(link).pathname.replace(/^\/|\/$/g, '') || 'home', link, `${plain(title.rendered)}\n${plain(content.rendered)}`);
				count += data.length;
				await sleep(500);
			}
		}
		state.enyaSk = totals;
		return `${count} textos`;
	},
	/** Em italiano: para pesquisar. */
	async 'sail-away'() {
		let count = 0;
		for (let total = 1; count < total; ) {
			const { data: { feed } } = await get(`${SAIL_AWAY}&start-index=${count + 1}`);
			total = Number(feed.openSearch$totalResults.$t);
			if (!feed.entry?.length) break;
			for (const { title, content, summary, published, link } of feed.entry) {
				const url = link.find(({ rel }) => rel === 'alternate').href;
				save('sail-away', new URL(url).pathname.slice(1).replace('.html', ''), url, `${title.$t}\n${published.$t.slice(0, 10)}\n${plain((content ?? summary).$t)}`);
			}
			count += feed.entry.length;
		}
		return `${count} posts`;
	},
	/** Cada edição, com data, país, gravadora, código de barras e faixas. */
	async musicbrainz() {
		let count = 0;
		for (let total = 1; count < total; ) {
			const { data } = await get(`${MUSICBRAINZ}&offset=${count}`);
			total = data['release-count'];
			if (!data.releases.length) break;
			for (const release of data.releases) {
				const labels = release['label-info'].map((info) => [info.label?.name, info['catalog-number']].filter(Boolean).join(' ')).join(', ');
				const tracks = release.media.flatMap((disc) => (disc.tracks ?? []).map((track) => {
					const seconds = Math.round(track.length / 1000);
					return `${disc.position}.${track.number} ${track.title}${seconds ? ` (${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')})` : ''}`;
				}));
				save('musicbrainz', `${release.title} ${release.date ?? ''} ${release.country ?? ''} ${release.id.slice(0, 8)}`, `https://musicbrainz.org/release/${release.id}`,
					plain([release.title, release.date, release.country, release.media.map(({ format }) => format).join(' + '), labels, release.barcode && `barcode ${release.barcode}`, ...tracks].filter(Boolean).join('\n')));
			}
			count += data.releases.length;
			await sleep(1_100);
		}
		return `${count} edições`;
	},
};

async function update(state, pages) {
	await Promise.all(Object.entries(sources).map(async ([name, run]) => {
		try {
			console.log(`${name}: ${await run(state, Object.values(pages))}`);
		} catch (error) {
			console.log(`${name}: falhou (${error.message}). O que já foi baixado continua valendo.`);
		}
	}));
	state.updated = new Date().toISOString().slice(0, 10);
}

/** Endereço da fonte → texto. */
function readLibrary(redirects) {
	const byUrl = new Map();
	for (const file of readdirSync(LIBRARY, { recursive: true }).filter((name) => name.endsWith('.txt'))) {
		const content = readFileSync(join(LIBRARY, file), 'utf8');
		const end = content.indexOf('\n');
		byUrl.set(content.slice(0, end), plain(content.slice(end)));
	}
	const article = (title) => byUrl.get(`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`);
	const find = (href) => {
		if (!href.includes('en.wikipedia.org')) return byUrl.get(href);
		const title = wikiTitle(href);
		return article(title) ?? article(redirects[title] ?? '');
	};
	return { find, everything: [...byUrl.values()].join('\n') };
}

function check(state, pages) {
	const { find, everything } = readLibrary(state.redirects);
	const counts = { all: 0, cited: 0, elsewhere: 0 };
	const open = [];
	for (const [path, { sources: list = [] }] of Object.entries(pages)) {
		const file = `dist${path}index.html`;
		if (!existsSync(file)) continue;
		// Sem a data de atualização, que não é um fato sobre a Enya
		const main = readFileSync(file, 'utf8').match(/<main[\s\S]*?<\/main>/)[0].replace(/<[^>]*class="[^"]*page-info[\s\S]*/, '');
		const text = plain(main);
		const cited = list.map(({ href }) => find(href) ?? '').join('\n');
		for (const fact of factsIn(text)) {
			counts.all++;
			if (confirms(cited, fact)) counts.cited++;
			else if (confirms(everything, fact)) counts.elsewhere++;
			else {
				const at = text.indexOf(fact);
				open.push({ key: `${path} ${fact}`, path, fact, around: text.slice(Math.max(0, at - 70), at + fact.length + 30).replace(/\s+/g, ' ') });
			}
		}
	}
	return { counts, open };
}

async function main() {
	const { pages } = await import('../src/data/pages.ts');
	const state = readJson(STATE, { seen: [] });
	const store = () => { mkdirSync(LIBRARY, { recursive: true }); writeFileSync(STATE, `${JSON.stringify(state, null, '\t')}\n`); };
	if (process.argv.includes('--update')) {
		await update(state, pages);
		store();
	}
	if (!state.updated) throw new Error('Ainda não há cópia das fontes. Rode: npm run facts -- --update');
	const { counts, open } = check(state, pages);
	const fresh = open.filter(({ key }) => !state.seen.includes(key));
	for (const path of new Set(fresh.map((item) => item.path))) {
		console.log(`\n${path}`);
		for (const { fact, around } of fresh.filter((item) => item.path === path)) console.log(`  ${fact}: … ${around} …`);
	}
	console.log(`\n${counts.all} datas e números: ${counts.cited} confirmados pelas fontes da página, ${counts.elsewhere} por outra fonte, ${open.length} sem confirmação (${fresh.length} ainda não vistos). Fontes de ${state.updated}, em ${LIBRARY}`);
	if (process.argv.includes('--seen')) {
		state.seen = open.map(({ key }) => key);
		store();
		console.log('Marcados como vistos.');
	} else if (fresh.length) console.log('Não quer dizer que estão errados: confira na fonte original. Depois: npm run facts -- --seen');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
