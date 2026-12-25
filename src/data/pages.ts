// Data de atualização e fontes de cada página.
// Usado no rodapé editorial (components/PageInfo.astro), nos dados estruturados e no sitemap.xml.
// Ao mudar o conteúdo de uma página, atualize a data aqui.

export interface Source {
	name: string;
	href: string;
}

export interface PageMeta {
	updated: string; // AAAA-MM-DD
	sources?: Source[];
}

const REVIEW = '2026-12-23';
const LATEST = '2026-12-24';
const CURRENT = '2026-12-25';

const wiki = (article: string, name = article): Source => ({
	name: `Wikipedia: ${name}`,
	href: `https://en.wikipedia.org/wiki/${encodeURI(article.replace(/ /g, '_'))}`,
});

// Sites de fãs. O enya.sk não funciona em https.
const sk = (path: string, name: string): Source => ({ name: `Enya.sk: ${name}`, href: `http://enya.sk/${path}/` });
const fandom = (article: string): Source => ({
	name: `Enya Wiki (Fandom): ${article}`,
	href: `https://enya.fandom.com/wiki/${encodeURI(article.replace(/ /g, '_'))}`,
});

const enya = wiki('Enya');
const page = (...sources: Source[]): PageMeta => ({ updated: REVIEW, sources });
const latest = (...sources: Source[]): PageMeta => ({ updated: LATEST, sources });
const current = (...sources: Source[]): PageMeta => ({ updated: CURRENT, sources });

export const pages: Record<string, PageMeta> = {
	'/': latest(),
	'/enya-biography/': current(enya, wiki('Enya discography'), wiki('List of awards and nominations received by Enya'), wiki('Manderley Castle'), { name: "Enya's official website", href: 'https://enya.com' }, sk('enya/profile', 'Profile'), sk('enya/biography', 'Biography'), sk('enya/performances', 'Performances'), sk('faq', 'FAQ'), fandom('Enya')),
	'/enya-clannad/': page(wiki('Clannad'), wiki('Moya Brennan')),
	'/roma-ryan-nicky/': latest(wiki('Roma Ryan'), wiki('Nicky Ryan'), wiki('Loxian'), sk('nicky-ryan', 'Nicky Ryan'), sk('roma-ryan', 'Roma Ryan'), sk('roma-ryan/loxian', 'Loxian'), sk('nicky-ryan-very-best-of-enya', 'Nicky Ryan for The Very Best of Enya')),
	'/new-age-music/': latest(wiki('New-age music'), wiki('Celtic music'), wiki('Ambient music'), wiki('Ethereal wave'), wiki('Clannad'), wiki('Altan (band)'), wiki('Grammy Award for Best New Age, Ambient or Chant Album'), wiki('Titanic: Music from the Motion Picture')),
	'/the-lord-of-the-rings/': page(wiki('The Lord of the Rings'), wiki('May It Be')),
	'/the-celts-documentary/': page(wiki('Enya (album)')),
	'/enya-album/': page(wiki('Enya (album)')),
	'/watermark/': latest(wiki('Watermark (Enya album)'), wiki('Orinoco Flow'), sk('music/watermark', 'Watermark'), sk('faq', 'FAQ')),
	'/shepherd-moons/': current(wiki('Shepherd Moons'), wiki('Book of Days (song)'), sk('music/shepherd-moons', 'Shepherd Moons'), sk('shepherd-moons-liner-notes', 'Shepherd Moons liner notes')),
	'/the-celts/': current(wiki('Enya (album)'), wiki('The Celts (song)'), sk('music/enya-the-celts', 'ENYA/The Celts')),
	'/the-memory-of-trees/': current(wiki('The Memory of Trees'), wiki('On My Way Home (song)'), sk('music/the-memory-of-trees', 'The Memory of Trees'), sk('only-time-liner-notes', 'Only Time: The Collection liner notes')),
	'/paint-the-sky-with-stars/': current(wiki('Paint the Sky with Stars'), wiki('Only If...'), sk('music/paint-the-sky-with-stars', 'Paint the Sky with Stars'), sk('only-time-liner-notes', 'Only Time: The Collection liner notes')),
	'/a-day-without-rain/': current(wiki('A Day Without Rain'), wiki('Only Time'), sk('music/day-without-rain', 'A Day Without Rain')),
	'/enya-amarantine/': current(wiki('Amarantine (album)'), wiki('Loxian'), sk('music/amarantine', 'Amarantine'), fandom('The Comb Of The Winds')),
	'/and-winter-came/': current(wiki('And Winter Came...'), sk('music/and-winter-came', 'And Winter Came...'), fandom('Miraculum')),
	'/very-best-enya/': page(wiki('The Very Best of Enya')),
	'/enya-dark-sky-island/': current(wiki('Dark Sky Island'), sk('music/dark-sky-island', 'Dark Sky Island')),
	'/enya-other/': current(wiki('May It Be'), wiki('The Frog Prince (1985 film)'), wiki('Sounds of the Season: The Enya Collection'), enya, sk('b-sides', 'B-sides'), sk('discography', 'Discography'), fandom('Eclipse'), fandom('Touch Travel')),
	'/enya-songs-albums/': latest(wiki('Enya discography'), sk('discography', 'Discography'), sk('faq', 'FAQ'), fandom('The Video Collection'), fandom('A Box Of Dreams')),
	'/all-enya-songs/': current(wiki('Enya discography'), enya, sk('faq', 'FAQ')),
	'/video-only-time/': latest(wiki('Only Time'), wiki('A Day Without Rain'), sk('enya/performances', 'Performances'), sk('discography', 'Discography'), fandom('Only Time')),
	'/enya-video/': latest(sk('music/videos', 'Videos')),
	'/pp/': latest(),
	'/sitemap/': current(),
	'/enya-quotes/': page(),
	'/enya-live-video/': page(),
	'/enya-live-christmas/': page(),
};

export const updatedOf = (path: string): string | undefined =>
	pages[path]?.updated ?? (path.startsWith('/video-') ? REVIEW : undefined);
