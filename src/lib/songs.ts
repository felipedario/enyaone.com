// Dados das páginas de singles e vídeos: situação do lançamento e link da Amazon.
import albumsData from '../data/albums.json';
import allSongs from '../data/all-songs.json';
import { samplePages, songPages, type Video } from '../data/navigation';

/** O link da Amazon é o mesmo da lista de músicas (data/all-songs.json). As músicas sem clipe usam o do álbum. */
export const amazonLink = (path: string): string | undefined =>
	(allSongs as { videoLink?: string; streamLink?: string }[]).find((s) => s.videoLink === path && s.streamLink)?.streamLink
	?? albumsData.find((a) => a.link === [...songPages, ...samplePages].find((s) => s.path === path)?.album.href)?.buyLink;

/** Ex.: "Single, 1988" ou "Album track, 1987". */
export const releaseLabel = ({ single, release }: Video): string => (single ? `Single, ${single.year}` : release!);

/** Ex.: "No. 20 in the UK, No. 3 in Ireland". */
export const peaksLabel = ({ single }: Video): string =>
	[
		single?.uk && `No. ${single.uk} in the UK`,
		single?.ie && `No. ${single.ie} in Ireland`,
		single?.us && `No. ${single.us} in the US`,
		single?.other,
	].filter(Boolean).join(', ');
