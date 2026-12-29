// Troca um vídeo do YouTube em todo o site:
//
//   npm run video -- <código ou link antigo> <código ou link novo>
//
// Atualiza o código, a miniatura, a duração, a data de publicação do vídeo e a
// data da página. O texto não muda sozinho: o comando mostra o que reler.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CHANNEL = 'https://www.youtube.com/@enyatv';
const PAGES = new URL('../src/pages/', import.meta.url);
const META = new URL('../src/data/video-meta.json', import.meta.url);
const DATES = new URL('../src/data/pages.ts', import.meta.url);

const get = (url, options) =>
	fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (link-check)', 'accept-language': 'en' }, signal: AbortSignal.timeout(10_000), ...options });

export const videoId = (text = '') => {
	const id = text.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|^)([\w-]{11})(?![\w-])/)?.[1];
	if (!id) throw new Error(`"${text}" não é um código nem um link do YouTube`);
	return id;
};

/** Título e canal. Dá erro se o vídeo não existe ou não pode ser incorporado. */
export async function videoInfo(id) {
	const response = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
	if (!response.ok) throw new Error(`o vídeo ${id} não existe ou não pode ser incorporado (resposta ${response.status})`);
	const { title, author_name: channel, author_url: url } = await response.json();
	return { title, channel, official: url === CHANNEL };
}

/** Os cerca de 30 vídeos mais novos do canal oficial, do mais novo ao mais antigo. */
export async function channelVideos() {
	const html = await (await get(`${CHANNEL}/videos`)).text();
	const ids = [...new Set([...html.matchAll(/"contentId":"([\w-]{11})"/g)].map(([, id]) => id))];
	if (!ids.length) throw new Error('a página do canal mudou de formato');
	return ids;
}

/** Só os que vêm antes do primeiro já conhecido: quando um vídeo é apagado, um antigo entra no fim da lista. */
export function newVideos(ids, known) {
	const first = ids.findIndex((id) => known.includes(id));
	return first < 0 ? ids : ids.slice(0, first);
}

/** Troca o código em uma página e ajusta a miniatura do player. */
export const swapVideo = (source, from, to, thumb) =>
	source
		.replace(new RegExp(`<YouTubeEmbed id="${from}"[^>]*?/>`, 'g'), (tag) => {
			const clean = tag.replace(/ thumb="\w+"/, '');
			return thumb === 'maxres' ? clean : clean.replace(/( lazy)? \/>$/, ` thumb="${thumb}"$1 />`);
		})
		.replaceAll(from, to);

/** Muda a data de atualização de uma página em pages.ts. */
export const touchPage = (source, path, date) =>
	source.replace(new RegExp(`^(\\t'${path}': )(.*),$`, 'm'), (_, start, value) =>
		value.startsWith('{')
			? `${start}${value.replace(/updated: '[\d-]+'/, `updated: '${date}'`)},`
			: `${start}{ ...${value}, updated: '${date}' },`);

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

async function largestThumb(id) {
	for (const [thumb, file] of [['maxres', 'maxresdefault'], ['sd', 'sddefault']]) {
		if ((await get(`https://i.ytimg.com/vi_webp/${id}/${file}.webp`, { method: 'HEAD' })).ok) return thumb;
	}
	return 'hq';
}

async function main([oldText, newText]) {
	if (!newText) throw new Error('uso: npm run video -- <antigo> <novo>');
	const [from, to] = [videoId(oldText), videoId(newText)];
	const [info, thumb, watch] = await Promise.all([
		videoInfo(to), largestThumb(to), get(`https://www.youtube.com/watch?v=${to}`).then((response) => response.text()),
	]);
	const uploadDate = watch.match(/itemprop="uploadDate" content="([^"]+)"|"uploadDate":"([^"]+)"/)?.slice(1).find(Boolean);
	const seconds = Number(watch.match(/"lengthSeconds":"(\d+)"/)?.[1]);
	if (!uploadDate || !seconds) throw new Error('o YouTube não informou a data ou a duração; nada foi mudado');

	const meta = JSON.parse(readFileSync(META, 'utf8'));
	let dates = readFileSync(DATES, 'utf8');
	const today = new Date().toLocaleDateString('sv-SE');
	const review = [];
	for (const file of readdirSync(PAGES).filter((name) => name.endsWith('.astro'))) {
		const source = readFileSync(new URL(file, PAGES), 'utf8');
		if (!source.includes(from)) continue;
		const path = `/${file.replace(/\.astro$/, '')}/`;
		let page = swapVideo(source, from, to, thumb);
		if (meta[path]?.id === from) {
			page = page.replace(`<dt>Length</dt><dd>${clock(meta[path].seconds)}</dd>`, `<dt>Length</dt><dd>${clock(seconds)}</dd>`);
			meta[path] = { ...meta[path], id: to, uploadDate, seconds };
		}
		writeFileSync(new URL(file, PAGES), page);
		dates = touchPage(dates, path, today);
		page.split('\n').forEach((line, i) => {
			if (line.includes(to) || /videoTitle = |uploaded|copy above|official(?:ly)? (?:music |lyric )?video/i.test(line)) review.push(`  src/pages/${file}:${i + 1} ${line.trim().slice(0, 160)}`);
		});
	}
	if (!review.length) throw new Error(`o vídeo ${from} não está em nenhuma página`);
	writeFileSync(META, `${JSON.stringify(meta, null, 2)}\n`);
	writeFileSync(DATES, dates);
	console.log(`Trocado por "${info.title}" (${clock(seconds)}), de ${info.channel}${info.official ? ', o canal oficial' : '. ATENÇÃO: não é o canal oficial'}.`);
	console.log(`Releia, porque o texto pode falar do vídeo antigo:\n${review.join('\n')}\nDepois: npm run check`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	await main(process.argv.slice(2)).catch((error) => {
		console.error(`Erro: ${error.message}.`);
		process.exitCode = 1;
	});
}
