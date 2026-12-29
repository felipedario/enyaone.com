// Compara o Enya One com a lista de sites de references.json e mostra o que mudou:
//
//   npm run compare             mostra a lista e as novidades
//   npm run compare -- --seen   depois de ver, marca tudo como visto
//
// O vigia diário (enya-watch.js) faz a mesma comparação. "manual" são os sites
// que não aceitam leitura automática: abra no navegador.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

/** Pasta do vigia. O estado fica aqui para o comando e o vigia dividirem o que já foi visto. */
export const FOLDER = join(homedir(), 'Library/Application Support/enyaone-watch');
const STATE = join(FOLDER, 'watch-state.json');
export const references = JSON.parse(readFileSync(new URL('./references.json', import.meta.url), 'utf8'));

/** A Wikipédia muda quase todo dia: só conta quando o texto cresceu ou diminuiu isto, em bytes, desde a última vista. */
const BIG_EDIT = 500;
const WIKIPEDIA = 'https://en.wikipedia.org/w';
const RELEASES = 'https://musicbrainz.org/ws/2/release-group?artist=4967c0a1-b9f3-465e-8440-4598fd9fc33c&limit=100&fmt=json';

export const readState = () => {
	try { return JSON.parse(readFileSync(STATE, 'utf8')); } catch (error) {
		if (error.code === 'ENOENT') return {};
		throw error;
	}
};
export const writeState = (state) => {
	mkdirSync(FOLDER, { recursive: true });
	writeFileSync(STATE, `${JSON.stringify(state, null, '\t')}\n`);
};

const get = async (url, attempts = 3) => {
	const response = await fetch(url, { headers: { 'user-agent': 'link-check/1.0' }, signal: AbortSignal.timeout(12_000) });
	// O MusicBrainz responde 503 quando está ocupado e pede para tentar mais tarde.
	if (response.status === 503 && attempts > 1) {
		await sleep(3_000);
		return get(url, attempts - 1);
	}
	if (!response.ok) throw new Error(`resposta ${response.status}`);
	return response.text();
};

// Cada leitor recebe a marca anterior e devolve { mark, news }: a marca de agora e as novidades, com link.
const readers = {
	async wikipedia({ title, facts = [] }, before) {
		const query = `action=query&format=json&formatversion=2&redirects=1&prop=revisions%7Cextracts&rvprop=ids%7Csize&explaintext=1&titles=${encodeURIComponent(title)}`;
		const { revisions: [revision], extract } = JSON.parse(await get(`${WIKIPEDIA}/api.php?${query}`)).query.pages[0];
		return wikipediaNews(title, facts, { id: revision.revid, size: revision.size, missing: facts.filter((fact) => !extract.includes(fact)) }, before);
	},
	async musicbrainz({ url }, before) {
		const groups = JSON.parse(await get(RELEASES))['release-groups'];
		const fresh = before ? groups.filter(({ id }) => !before.includes(id)) : [];
		return {
			mark: groups.map(({ id }) => id),
			news: fresh.map((group) => ({ text: `lançamento cadastrado: ${group.title} (${group['first-release-date'] || 'sem data'})`, url: `https://musicbrainz.org/release-group/${group.id}` })),
		};
	},
	async feed({ url, feed }, before) {
		const post = (await get(feed)).match(/<(item|entry)\b[\s\S]*?<\/\1>/)?.[0];
		const title = post?.match(/<title[^>]*>(?:<!\[CDATA\[)?([^<\]]*)/)?.[1].trim();
		if (!title) throw new Error('sem posts no feed');
		return { mark: title, news: before && before !== title ? [{ text: `post novo: ${title}`, url }] : [] };
	},
};

export function wikipediaNews(title, facts, now, before) {
	const news = [];
	if (before && Math.abs(now.size - before.size) >= BIG_EDIT) {
		const change = now.size - before.size;
		news.push({ text: `texto mudou ${change > 0 ? '+' : ''}${change} bytes`, url: `${WIKIPEDIA}/index.php?title=${encodeURIComponent(title)}&diff=cur&oldid=${before.id}` });
	}
	// Um fato que também está no nosso site sumiu de lá: um dos dois pode estar errado.
	for (const fact of now.missing) {
		if (!before?.missing.includes(fact)) news.push({ text: `não diz mais "${fact}"`, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}` });
	}
	// Sem novidade, mantém a marca antiga: assim, várias edições pequenas se somam.
	return { mark: news.length || !before ? now : before, news };
}

/** Devolve as marcas novas, as novidades e as falhas. */
export async function compareReferences(marks = {}) {
	const result = { marks: { ...marks }, news: [], failures: [] };
	await Promise.all(references.filter(({ how }) => readers[how]).map(async (reference) => {
		const { name, how, page } = reference;
		try {
			const { mark, news } = await readers[how](reference, marks[name]);
			result.marks[name] = mark;
			result.news.push(...news.map((item) => ({ name, page, ...item })));
		} catch (error) {
			result.failures.push({ name, reason: error.message });
		}
	}));
	return result;
}

async function main() {
	const state = readState();
	const { marks, news, failures } = await compareReferences(state.references);
	for (const type of new Set(references.map((reference) => reference.type))) {
		console.log(`\n${type.toUpperCase()}`);
		for (const { name, how, url, title } of references.filter((reference) => reference.type === type)) {
			const found = news.filter((item) => item.name === name);
			const failure = failures.find((item) => item.name === name);
			const status = failure ? `não deu para ler: ${failure.reason}` : readers[how] ? (found.length ? 'NOVIDADE' : 'igual') : how;
			console.log(`  [${status}] ${name}  ${url ?? `https://en.wikipedia.org/wiki/${title.replaceAll(' ', '_')}`}`);
			for (const { text, url: link, page } of found) console.log(`      ${text}${page ? ` (confira ${page})` : ''}\n      ${link}`);
		}
	}
	// Na primeira vez, guarda o ponto de partida; depois, só com --seen.
	if (!state.references || process.argv.includes('--seen')) writeState({ ...state, references: marks });
	else if (news.length) console.log('\nDepois de ver: npm run compare -- --seen');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
