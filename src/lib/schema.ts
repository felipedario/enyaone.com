// Dados estruturados (schema.org) gerados a partir de src/data.
import { interviews } from '../data/interviews';
import { albums, samplePages, songPages, videos } from '../data/navigation';
import { updatedOf } from '../data/pages';
import albumsData from '../data/albums.json';
import tracksData from '../data/tracks.json';
import videoMeta from '../data/video-meta.json';

const SITE = 'https://www.enyaone.com';
const abs = (path: string) => new URL(path, SITE).href;

const covers = import.meta.glob<{ default: ImageMetadata }>('../assets/*.{jpg,png}', { eager: true });

type Schema = Record<string, unknown>;

const author: Schema = {
	'@type': 'Person',
	'@id': `${SITE}/sitemap/#aboutus`,
	name: 'Felipe Dário',
	url: 'https://felipedario.com/',
	jobTitle: ['Web developer', 'Advertising professional'],
	description: 'Brazilian Enya superfan since 2001, working on Enya One since 2007.',
};

export const publisher: Schema = {
	'@type': 'Organization',
	'@id': `${SITE}/#publisher`,
	name: 'Enya One',
	url: `${SITE}/`,
	logo: `${SITE}/apple-icon.png`,
	foundingDate: '2007',
	founder: author,
};

const ENYA_ID = `${SITE}/enya-biography/#enya`;
const enyaRef: Schema = { '@type': 'Person', '@id': ENYA_ID, name: 'Enya', url: `${SITE}/enya-biography/` };

const enya: Schema = {
	...enyaRef,
	alternateName: ['Eithne Pádraigín Ní Bhraonáin', 'Enya Patricia Brennan'],
	description: 'Irish singer, songwriter and musician, the best-selling Irish solo artist in history.',
	birthDate: '1961-05-17',
	birthPlace: { '@type': 'Place', name: 'Gweedore, County Donegal, Ireland' },
	nationality: { '@type': 'Country', name: 'Ireland' },
	jobTitle: ['Singer', 'Songwriter', 'Musician'],
	award: [
		'Grammy Award for Best New Age Album, 1993 (Shepherd Moons)',
		'Grammy Award for Best New Age Album, 1997 (The Memory of Trees)',
		'Grammy Award for Best New Age Album, 2002 (A Day Without Rain)',
		'Grammy Award for Best New Age Album, 2007 (Amarantine)',
	],
	sameAs: [
		'https://enya.com',
		'https://en.wikipedia.org/wiki/Enya',
		'https://www.wikidata.org/wiki/Q38257',
		'https://musicbrainz.org/artist/4967c0a1-b9f3-465e-8440-4598fd9fc33c',
		'https://www.youtube.com/channel/UCNIlkuT0DYEc8aFbv3YcvdQ',
		'https://open.spotify.com/artist/6uothxMWeLWIhsGeF7cyo4',
	],
};

const breadcrumb = (...items: [string, string][]): Schema => ({
	'@type': 'BreadcrumbList',
	itemListElement: items.map(([name, path], i) => ({
		'@type': 'ListItem',
		position: i + 1,
		name,
		item: abs(path),
	})),
});

const graph = (...nodes: Schema[]): Schema => ({ '@context': 'https://schema.org', '@graph': nodes });

const webPage = (path: string, name: string, description: string, type = 'WebPage'): Schema => {
	const updated = updatedOf(path);
	return {
		'@type': type,
		'@id': abs(path),
		url: abs(path),
		name,
		description,
		inLanguage: 'en-GB',
		isPartOf: { '@id': `${SITE}/#website` },
		author: { '@id': author['@id'] },
		publisher: { '@id': publisher['@id'] },
		// O Google exige data, hora e fuso no ProfilePage; só a data gera aviso.
		...(updated && { dateModified: `${updated}T00:00:00+00:00` }),
	};
};

/** Página comum sobre a Enya. */
export const pageSchema = (path: string, name: string, description: string, type?: string, crumbs?: [string, string][]) =>
	graph({ ...webPage(path, name, description, type), about: enyaRef, ...(crumbs && { breadcrumb: breadcrumb(...crumbs) }) }, publisher);

export const homeSchema = (name: string, description: string) =>
	graph(
		{
			'@type': 'WebSite',
			'@id': `${SITE}/#website`,
			name: 'Enya One',
			url: `${SITE}/`,
			description,
			inLanguage: 'en-GB',
			publisher: { '@id': publisher['@id'] },
		},
		{ ...webPage('/', name, description), about: enyaRef },
		publisher,
	);

export const biographySchema = (path: string, name: string, description: string) =>
	graph({ ...webPage(path, name, description, 'ProfilePage'), mainEntity: enya }, publisher);

/** Capa do álbum, para dados estruturados e compartilhamento. */
export const albumCover = (path: string): string => {
	const cover = albumsData.find((a) => a.link === path)!.cover.replace(/^\//, '');
	return abs(covers[`../assets/${cover}`].default.src);
};

export const albumSchema = (path: string, name: string, description: string) => {
	const album = albums.find((a) => a.path === path)!;
	const tracks = (tracksData as Record<string, { name: string; url?: string }[]>)[path];
	return graph(
		{ ...webPage(path, name, description), mainEntity: { '@id': `${abs(path)}#album` } },
		{
			'@type': 'MusicAlbum',
			'@id': `${abs(path)}#album`,
			name: album.title,
			url: abs(path),
			image: albumCover(path),
			datePublished: album.released,
			albumProductionType: `https://schema.org/${album.compilation ? 'CompilationAlbum' : 'StudioAlbum'}`,
			byArtist: enyaRef,
			...(tracks && {
				numTracks: tracks.length,
				track: tracks.map((t, i) => ({
					'@type': 'MusicRecording',
					position: i + 1,
					name: t.name,
					byArtist: { '@id': ENYA_ID },
					...(t.url && { url: abs(t.url) }),
				})),
			}),
		},
		publisher,
	);
};

const isoDuration = (s: number) => `PT${Math.floor(s / 60)}M${s % 60}S`;

/** Miniatura do YouTube que existe para qualquer vídeo. */
export const videoThumbnail = (path: string): string =>
	`https://i.ytimg.com/vi/${(videoMeta as Record<string, { id: string }>)[path].id}/hqdefault.jpg`;

export const videoSchema = (path: string, name: string, description: string, videoName = name) => {
	const meta = (videoMeta as Record<string, { id: string; uploadDate: string; seconds: number }>)[path];
	const video = videos.find((v) => v.path === path);
	const label = name.split(' | ')[0];
	return graph(
		{
			...webPage(path, name, description),
			mainEntity: { '@id': `${abs(path)}#video` },
			breadcrumb: breadcrumb(['Home', '/'], ['Enya singles and videos', '/enya-video/'], [video?.title ?? label, path]),
		},
		{
			'@type': 'VideoObject',
			'@id': `${abs(path)}#video`,
			name: videoName.split(' | ')[0],
			description,
			thumbnailUrl: [videoThumbnail(path)],
			uploadDate: meta.uploadDate,
			duration: isoDuration(meta.seconds),
			embedUrl: `https://www.youtube.com/embed/${meta.id}`,
			about: enyaRef,
		},
		publisher,
	);
};

/** Página de uma música sem clipe, com o áudio oficial do YouTube. */
export const songSchema = (path: string, name: string, description: string, videoName: string) => {
	const song = songPages.find((s) => s.path === path)!;
	const meta = (videoMeta as Record<string, { id: string; uploadDate: string; seconds: number }>)[path];
	return graph(
		{
			...webPage(path, name, description),
			mainEntity: { '@id': `${abs(path)}#song` },
			breadcrumb: breadcrumb(['Home', '/'], ['All Enya songs', '/all-enya-songs/'], [song.title, path]),
		},
		{
			'@type': 'MusicRecording',
			'@id': `${abs(path)}#song`,
			name: song.title,
			url: abs(path),
			byArtist: enyaRef,
			inAlbum: { '@type': 'MusicAlbum', '@id': `${abs(song.album.href)}#album`, name: albums.find((a) => a.path === song.album.href)!.title, url: abs(song.album.href) },
			duration: isoDuration(meta.seconds),
		},
		{
			'@type': 'VideoObject',
			'@id': `${abs(path)}#video`,
			name: videoName,
			description,
			thumbnailUrl: [videoThumbnail(path)],
			uploadDate: meta.uploadDate,
			duration: isoDuration(meta.seconds),
			embedUrl: `https://www.youtube.com/embed/${meta.id}`,
			about: enyaRef,
		},
		publisher,
	);
};

/** Página de um sucesso de outros artistas com sample de "Boadicea". */
export const sampleSchema = (path: string, name: string, description: string, videoName: string) => {
	const song = samplePages.find((s) => s.path === path)!;
	const meta = (videoMeta as Record<string, { id: string; uploadDate: string; seconds: number }>)[path];
	return graph(
		{
			...webPage(path, name, description),
			about: enyaRef,
			mainEntity: { '@id': `${abs(path)}#song` },
			breadcrumb: breadcrumb(['Home', '/'], ['"Boadicea" by Enya', '/video-boadicea/'], [song.title, path]),
		},
		{
			'@type': 'MusicRecording',
			'@id': `${abs(path)}#song`,
			name: song.title,
			url: abs(path),
			byArtist: song.artists.map((artist) => ({ '@type': artist === 'Fugees' ? 'MusicGroup' : 'Person', name: artist })),
			isBasedOn: { '@type': 'MusicRecording', name: 'Boadicea', url: abs('/video-boadicea/'), byArtist: enyaRef },
		},
		{
			'@type': 'VideoObject',
			'@id': `${abs(path)}#video`,
			name: videoName,
			description,
			thumbnailUrl: [videoThumbnail(path)],
			uploadDate: meta.uploadDate,
			duration: isoDuration(meta.seconds),
			embedUrl: `https://www.youtube.com/embed/${meta.id}`,
		},
		publisher,
	);
};

/** Trilha sonora de "A Sociedade do Anel": o disco é do Howard Shore, com duas músicas da Enya. */
export const soundtrackSchema = (path: string, name: string, description: string, album: { title: string; released: string; image: string; tracks: string[] }) =>
	graph(
		{
			...webPage(path, name, description),
			about: enyaRef,
			mainEntity: { '@id': `${abs(path)}#album` },
			breadcrumb: breadcrumb(['Home', '/'], ['Enya songs and albums', '/enya-songs-albums/'], ['The Lord of the Rings', path]),
		},
		{
			'@type': 'MusicAlbum',
			'@id': `${abs(path)}#album`,
			name: album.title,
			url: abs(path),
			image: abs(album.image),
			datePublished: album.released,
			albumProductionType: 'https://schema.org/SoundtrackAlbum',
			byArtist: { '@type': 'Person', name: 'Howard Shore' },
			contributor: enyaRef,
			numTracks: album.tracks.length,
			track: album.tracks.map((track, i) => ({ '@type': 'MusicRecording', position: i + 1, name: track })),
		},
		publisher,
	);

export const interviewsSchema = (path: string, name: string, description: string) =>
	graph(
		{
			...webPage(path, name, description, 'CollectionPage'),
			about: enyaRef,
			breadcrumb: breadcrumb(['Home', '/'], ['Enya singles and videos', '/enya-video/'], ['Interviews', path]),
			mainEntity: {
				'@type': 'ItemList',
				numberOfItems: interviews.length,
				itemListElement: interviews.map((video, i) => ({
					'@type': 'ListItem',
					position: i + 1,
					item: {
						'@type': 'VideoObject',
						'@id': `${abs(path)}#${video.anchor}`,
						url: `${abs(path)}#${video.anchor}`,
						name: video.name,
						description: `Video interview: ${video.name}`,
						thumbnailUrl: [`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`],
						uploadDate: video.uploadDate,
						duration: isoDuration(video.seconds),
						embedUrl: `https://www.youtube.com/embed/${video.id}`,
						about: enyaRef,
					},
				})),
			},
		},
		publisher,
	);

export const videoListSchema = (path: string, name: string, description: string) =>
	graph(
		{
			...webPage(path, name, description, 'CollectionPage'),
			about: enyaRef,
			mainEntity: {
				'@type': 'ItemList',
				numberOfItems: videos.length,
				itemListElement: videos.map((v, i) => ({
					'@type': 'ListItem',
					position: i + 1,
					name: `${v.title} (${v.year})`,
					url: abs(v.path),
				})),
			},
		},
		publisher,
	);

export const discographySchema = (path: string, name: string, description: string) =>
	graph(
		{
			...webPage(path, name, description, 'CollectionPage'),
			about: enyaRef,
			mainEntity: {
				'@type': 'ItemList',
				numberOfItems: albums.length,
				itemListElement: albums.map((a, i) => ({
					'@type': 'ListItem',
					position: i + 1,
					item: {
						'@type': 'MusicAlbum',
						'@id': `${abs(a.path)}#album`,
						name: a.title,
						url: abs(a.path),
						datePublished: a.released,
						byArtist: enyaRef,
					},
				})),
			},
		},
		publisher,
	);
