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

const wiki = (article: string, name = article): Source => ({
	name: `Wikipedia: ${name}`,
	href: `https://en.wikipedia.org/wiki/${encodeURI(article.replace(/ /g, '_'))}`,
});

const enya = wiki('Enya');
const page = (...sources: Source[]): PageMeta => ({ updated: REVIEW, sources });

export const pages: Record<string, PageMeta> = {
	'/': page(),
	'/enya-biography/': page(enya, wiki('Enya discography'), { name: "Enya's official website", href: 'https://enya.com' }),
	'/enya-clannad/': page(wiki('Clannad'), wiki('Moya Brennan')),
	'/roma-ryan-nicky/': page(wiki('Roma Ryan'), wiki('Nicky Ryan')),
	'/new-age-music/': page(wiki('New-age music'), wiki('Celtic music'), wiki('Ambient music')),
	'/the-lord-of-the-rings/': page(wiki('The Lord of the Rings'), wiki('May It Be')),
	'/the-celts-documentary/': page(wiki('Enya (album)')),
	'/enya-album/': page(wiki('Enya (album)')),
	'/watermark/': page(wiki('Watermark (Enya album)')),
	'/shepherd-moons/': page(wiki('Shepherd Moons')),
	'/the-celts/': page(wiki('Enya (album)')),
	'/the-memory-of-trees/': page(wiki('The Memory of Trees')),
	'/paint-the-sky-with-stars/': page(wiki('Paint the Sky with Stars')),
	'/a-day-without-rain/': page(wiki('A Day Without Rain')),
	'/enya-amarantine/': page(wiki('Amarantine (album)')),
	'/and-winter-came/': page(wiki('And Winter Came...')),
	'/very-best-enya/': page(wiki('The Very Best of Enya')),
	'/enya-dark-sky-island/': page(wiki('Dark Sky Island')),
	'/enya-other/': page(),
	'/enya-songs-albums/': page(wiki('Enya discography')),
	'/all-enya-songs/': page(),
	'/enya-video/': page(),
	'/enya-quotes/': page(),
	'/enya-live-video/': page(),
	'/enya-live-christmas/': page(),
};

export const updatedOf = (path: string): string | undefined =>
	pages[path]?.updated ?? (path.startsWith('/video-') ? REVIEW : undefined);
