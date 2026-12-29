// Confere as regras da checagem de links oficiais, sem usar a rede (scripts/official-links.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { announcement, officialLinks, verdict } from '../scripts/official-links.js';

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
