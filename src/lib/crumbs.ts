// Caminho de cada página ("Home › ..."): usado em components/Breadcrumbs.astro e nos dados estruturados (schema.ts).
import { albums, samplePages, songPages, videos } from '../data/navigation';

export interface Crumb {
	name: string;
	path: string;
}

const ALBUMS = '/enya-songs-albums/';
const SONGS = '/all-enya-songs/';
const VIDEOS = '/enya-video/';
const ABOUT = '/enya-biography/';

/** Nome curto e página acima. Sem a segunda, a página fica logo abaixo da inicial. */
const pages: Record<string, [name: string, parent?: string]> = {
	[ALBUMS]: ['Enya songs and albums'],
	[SONGS]: ['All Enya songs', ALBUMS],
	'/enya-other/': ['Other songs by Enya', ALBUMS],
	'/the-lord-of-the-rings/': ['The Lord of the Rings', ALBUMS],
	[VIDEOS]: ['Enya singles and videos'],
	'/enya-live-video/': ['Live performances', VIDEOS],
	'/enya-at-the-bbc/': ['Enya at the BBC', VIDEOS],
	'/enya-live-christmas/': ['Christmas Carols from Cork', VIDEOS],
	'/enya-interviews/': ['Interviews', VIDEOS],
	[ABOUT]: ['Enya biography'],
	'/roma-ryan-nicky/': ['Roma and Nicky Ryan', ABOUT],
	'/enya-clannad/': ['Clannad', ABOUT],
	'/enya-quotes/': ['Quotes', ABOUT],
	'/the-celts-documentary/': ['The Celts documentary', ABOUT],
	'/new-age-music/': ['Artists like Enya'],
	'/search/': ['Search'],
	'/about/': ['About this site'],
	'/sitemap/': ['Sitemap'],
	'/pp/': ['Privacy policy'],
	...Object.fromEntries([
		...albums.map(({ path, title }) => [path, [title, ALBUMS]]),
		...videos.map(({ path, title }) => [path, [title, VIDEOS]]),
		...songPages.map(({ path, title }) => [path, [title, SONGS]]),
		...samplePages.map(({ path, title }) => [path, [title, '/video-boadicea/']]),
	]),
};

/** Da página inicial até a atual. Vazio na inicial e na 404. */
export const crumbs = (path: string): Crumb[] => {
	if (path === '/' || path.startsWith('/404')) return [];
	const page = pages[path];
	if (!page) throw new Error(`Falta o caminho de ${path} em src/lib/crumbs.ts`);
	const [name, parent] = page;
	return [...(parent ? crumbs(parent) : [{ name: 'Home', path: '/' }]), { name, path }];
};
