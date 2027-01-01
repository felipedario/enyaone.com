// Confere se a Cloudflare publicou exatamente o que está em dist/ e se os redirecionamentos funcionam lá:
//
//   npm run live                o site publicado, depois do merge (com a main montada aqui)
//   npm run live -- <endereço>  a prévia que a Cloudflare cria para cada pull request
//
// A publicação leva cerca de um minuto: o que ainda está diferente é conferido de novo, por até 4 minutos.
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const SITE = new URL(process.argv[2] ?? 'https://www.enyaone.com').origin;
const AT_ONCE = 12;
const WAIT = 10_000;
const LIMIT = 240_000;

const get = (path) => fetch(SITE + path, { redirect: 'manual', headers: { 'user-agent': 'link-check/1.0' }, signal: AbortSignal.timeout(20_000) });

/** Roda `check` em cada item, alguns por vez, e devolve os que têm problema. */
async function failing(items, check) {
	const queue = [...items];
	const found = [];
	await Promise.all(Array.from({ length: AT_ONCE }, async () => {
		for (let item; (item = queue.shift()); ) {
			const problem = await check(item).catch((error) => error.message);
			if (problem) found.push({ item, problem });
		}
	}));
	return found;
}

const all = readdirSync('dist', { recursive: true, withFileTypes: true })
	.filter((entry) => entry.isFile() && !['_headers', '_redirects'].includes(entry.name))
	.map((entry) => join(entry.parentPath, entry.name).replaceAll('\\', '/').slice('dist'.length));
// O Astro deixa em /_astro/ sobras que nenhuma página usa, com nomes que mudam de um computador para outro
const code = all.filter((file) => /\.(html|js|css)$/.test(file)).map((file) => readFileSync(`dist${file}`, 'utf8')).join('');
const files = all.filter((file) => !file.startsWith('/_astro/') || code.includes(basename(file)));

const sameFile = async (file) => {
	const missing = file === '/404.html';
	const response = await get(missing ? '/esta-pagina-nao-existe/' : encodeURI(file.replace(/\/index\.html$/, '/')));
	const body = Buffer.from(await response.arrayBuffer());
	if (response.status !== (missing ? 404 : 200)) return `resposta ${response.status}`;
	return body.equals(readFileSync(`dist${file}`)) ? '' : 'diferente de dist/';
};

const redirects = readFileSync('dist/_redirects', 'utf8').split('\n')
	.filter((line) => line.trim() && !line.startsWith('#')).map((line) => line.trim().split(/\s+/))
	.filter(([from]) => !/[*:]/.test(from));
const sameRedirect = async ([from, to, status = '302']) => {
	const response = await get(from);
	const location = response.headers.get('location');
	return response.status === Number(status) && new URL(location, SITE).href === new URL(to, SITE).href ? '' : `resposta ${response.status}, ${location}`;
};

const headers = [
	[files.find((file) => file.startsWith('/_astro/')), 'cache-control', /immutable/],
	['/lyrics-words.json', 'x-robots-tag', /noindex/],
	['/', 'cache-control', /max-age=0/],
];
const sameHeader = async ([path, name, expected]) => {
	const value = (await get(path)).headers.get(name);
	return expected.test(value) ? '' : `${name}: ${value}`;
};

const start = Date.now();
let pending = await failing(files, sameFile);
while (pending.length && Date.now() - start < LIMIT) {
	console.log(`${pending.length} arquivos ainda diferentes (${pending[0].item}: ${pending[0].problem}). Confiro de novo em ${WAIT / 1000} s.`);
	await sleep(WAIT);
	pending = await failing(pending.map(({ item }) => item), sameFile);
}
const problems = [...pending, ...await failing(redirects, sameRedirect), ...await failing(headers, sameHeader)];
for (const { item, problem } of problems) console.log(`  ${[item].flat()[0]}: ${problem}`);
console.log(`${SITE}: ${files.length} arquivos, ${redirects.length} redirecionamentos e ${headers.length} cabeçalhos conferidos, ${problems.length} problema(s), em ${Math.round((Date.now() - start) / 1000)} s.`);
if (problems.length) process.exitCode = 1;
