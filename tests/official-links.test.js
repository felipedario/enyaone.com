// Confere as regras da checagem de links oficiais, sem usar a rede (scripts/official-links.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { announcement, officialLinks, verdict } from '../scripts/official-links.js';
import { wikipediaNews } from '../scripts/references.js';
import { newVideos, swapVideo, touchPage, videoId } from '../scripts/videos.js';

test('acha vídeos e sites oficiais, e ignora os outros links', () => {
	const links = officialLinks(`
		<button data-youtube-id="7wfYIMyS_dI"></button>
		<a href="https://www.youtube.com/watch?v=x74kTbUreQQ&#38;t=10">vídeo</a>
		<a href="https://www.youtube.com/@enyatv">canal</a>
		<a href="https://enya.com/">site</a>
		<a href="https://enya.com.example.org/">outro</a>
		<a href="https://en.wikipedia.org/wiki/Enya">outro</a>
		<script>{"sameAs":["https://open.spotify.com/artist/6uothxMWeLWIhsGeF7cyo4"]}</script>`);
	assert.deepEqual([...links.keys()].sort(), [
		'https://enya.com/',
		'https://open.spotify.com/artist/6uothxMWeLWIhsGeF7cyo4',
		'https://www.youtube.com/@enyatv',
		'https://www.youtube.com/watch?v=7wfYIMyS_dI',
		'https://www.youtube.com/watch?v=x74kTbUreQQ',
	]);
});

test('só acusa link morto quando a resposta é clara', () => {
	for (const status of [404, 410]) assert.equal(verdict(status, false), 'broken');
	for (const status of [400, 401, 403, 404]) assert.equal(verdict(status, true), 'broken');
	for (const status of [403, 429, 500, 'TimeoutError', 'ENOTFOUND']) assert.equal(verdict(status, false), 'unknown');
	for (const status of [429, 503]) assert.equal(verdict(status, true), 'unknown');
	assert.equal(verdict(200, true), 'ok');
});

test('percebe um anúncio no enya.com, mas não uma mudança no rodapé', () => {
	const page = (title, footer) => `<meta property="og:title" content="${title}" /><a href="https://Enya.lnk.to/Watermark">listen</a><p>${footer}</p>`;
	assert.deepEqual(announcement(page('Watermark', 'a')), announcement(page('Watermark', 'b')));
	assert.notDeepEqual(announcement(page('Watermark', 'a')), announcement(page('New album', 'a')));
	assert.deepEqual(announcement(page('Watermark', 'a')).links, ['https://Enya.lnk.to/Watermark']);
});

test('troca um vídeo sem estragar o resto da página', () => {
	const page = '<YouTubeEmbed id="aaaaaaaaaaa" title={t} thumb="hq" lazy />\n<YouTubeEmbed id="bbbbbbbbbbb" title={t} thumb="sd" />';
	assert.equal(swapVideo(page, 'aaaaaaaaaaa', 'ccccccccccc', 'maxres'), page.replace('id="aaaaaaaaaaa" title={t} thumb="hq"', 'id="ccccccccccc" title={t}'));
	assert.equal(swapVideo(page, 'aaaaaaaaaaa', 'ccccccccccc', 'sd'), page.replace('id="aaaaaaaaaaa" title={t} thumb="hq"', 'id="ccccccccccc" title={t} thumb="sd"'));
	assert.equal(touchPage("\t'/a/': current(wiki('A, b')),\n", '/a/', '2027-01-01'), "\t'/a/': { ...current(wiki('A, b')), updated: '2027-01-01' },\n");
	assert.equal(touchPage("\t'/a/': { ...current(), updated: '2026-12-29' },\n", '/a/', '2027-01-01'), "\t'/a/': { ...current(), updated: '2027-01-01' },\n");
	for (const text of ['7wfYIMyS_dI', 'https://youtu.be/7wfYIMyS_dI?t=1', 'https://www.youtube.com/watch?v=7wfYIMyS_dI&t=1']) assert.equal(videoId(text), '7wfYIMyS_dI');
	assert.throws(() => videoId('enya'));
});

test('só chama de novo o vídeo que apareceu no topo do canal', () => {
	assert.deepEqual(newVideos(['n', 'a', 'b'], ['a', 'b', 'c']), ['n']);
	assert.deepEqual(newVideos(['b', 'c', 'antigo'], ['a', 'b', 'c']), []);
});

test('na Wikipédia, só conta mudança grande ou fato que sumiu', () => {
	const before = { id: 1, size: 1000, missing: [] };
	const news = (now) => wikipediaNews('Enya', [], { id: 2, missing: [], ...now }, before);
	assert.deepEqual(news({ size: 1200 }), { mark: before, news: [] });
	assert.equal(news({ size: 1600 }).news.length, 1);
	assert.match(news({ size: 1000, missing: ['80 million'] }).news[0].text, /80 million/);
});
