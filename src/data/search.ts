// Itens da busca do site (pages/search.astro).
import { albums, samplePages, songPages, videos } from './navigation';
import allSongs from './all-songs.json';

export interface SearchItem {
	title: string;
	href: string;
	type: 'Song' | 'Album' | 'Video' | 'Page';
	/** Texto extra pesquisado, mas só exibido quando ajuda. */
	info: string;
	/** Outros nomes, só para a pesquisa. */
	aka?: string;
}

const articles: [string, string, string][] = [
	['Enya biography', '/enya-biography/', 'life family age birthday parents childhood real name Eithne awards Grammy trivia favourites'],
	['Frequently asked questions about Enya', '/enya-biography/#faq', 'FAQ married husband children net worth castle Manderley Killiney cats tour concerts alive address religion'],
	['Is Enya married? Does she have children?', '/enya-biography/#husband', 'husband boyfriend wife kids single'],
	["Enya's net worth", '/enya-biography/#net_worth', 'rich fortune money millionaire'],
	["Enya's castle", '/enya-biography/#Manderley_Castle', 'Manderley Killiney house home cats address where does she live'],
	["Why doesn't Enya tour?", '/enya-biography/#tour', 'concerts concert tours tickets live shows'],
	["Clannad, Enya's family band", '/enya-clannad/', 'Moya Brennan Máire Ciarán Pól Noel Pádraig Duggan Gweedore Leo\'s Tavern'],
	['Roma and Nicky Ryan', '/roma-ryan-nicky/', 'lyricist producer Loxian Aigle collaborators'],
	['Quotes by and about Enya', '/enya-quotes/', 'interviews'],
	['Artists like Enya', '/new-age-music/', 'similar New Age Celtic ambient ethereal music Yanni Vangelis Loreena McKennitt Celtic Woman Enigma Secret Garden Adiemus Era Altan Capercaillie'],
	['Enya and The Lord of the Rings', '/the-lord-of-the-rings/', 'Tolkien soundtrack May It Be Aníron lyrics Elvish Quenya Sindarin Oscar Fellowship of the Ring'],
	['The Celts documentary', '/the-celts-documentary/', 'BBC series 1987 television'],
	['Enya songs and albums', '/enya-songs-albums/', 'discography list order'],
	['Film and TV soundtracks', '/enya-songs-albums/#esoundtrack', 'movies Far and Away Toys Green Card L.A. Story Sweet November'],
	['B-sides, soundtrack songs and rarities', '/enya-other/', 'other songs The Frog Prince'],
	['Christmas songs by Enya', '/christmas-secrets/', 'holiday carols Silent Night Sounds of the Season'],
	['Enya singles and videos', '/enya-video/', 'EnyaTube music videos hits charts number one list of singles'],
	['Songs that sampled "Boadicea"', '/video-boadicea/#samples', 'sample Fugees Ready or Not Mario Winans I Don\'t Wanna Know Creepin The Weeknd Metro Boomin'],
	['Enya live performances', '/enya-live-video/', 'concert live'],
	['Enya interviews on video', '/enya-interviews/', 'interview documentary making of Dark Sky Island And Winter Came Roma Nicky Ryan This Morning'],
	['Enya at the BBC, 2025', '/enya-at-the-bbc/', 'clip show compilation live Top of the Pops Wogan Pebble Mill Val Doonican Homeward Bound'],
	['Christmas Carols from Cork, 2016', '/enya-live-christmas/', 'live RTÉ Honan Chapel'],
	['About this site', '/about/', 'Felipe Dário author sources copyright licence ads'],
	['Contact us', '/about/#contact', 'contact form message email Felipe Dário'],
	['Privacy policy', '/pp/', 'cookies data ads AdSense Analytics Clarity Amazon GDPR'],
];

export const searchItems: SearchItem[] = [
	...articles.map(([title, href, info]): SearchItem => ({ title, href, type: 'Page', info })),
	...albums.map((a): SearchItem => ({ title: a.title, href: a.path, type: 'Album', info: String(a.year) })),
	...videos.map((v): SearchItem => ({ title: v.title, href: v.path, type: 'Video', info: String(v.year) })),
	...songPages.map((s): SearchItem => ({ title: `${s.title}: meaning and story`, href: s.path, type: 'Page', info: String(s.year) })),
	...samplePages.map((s): SearchItem => ({ title: `${s.title}: the Enya sample`, href: s.path, type: 'Page', info: `${s.artists.join(', ')}, ${s.year}` })),
	...(allSongs as { title: string; albumText: string; songLink?: string; aka?: string }[])
		.filter((s) => s.songLink)
		.map((s): SearchItem => ({ title: s.title, href: s.songLink!, type: 'Song', info: s.albumText, aka: s.aka })),
	// A lista de músicas aponta para a letra em gaélico; a versão em inglês fica em outra página.
	{ title: 'Book Of Days (English lyrics)', href: '/enya-other/#Book_Of_Days_English_Lyric', type: 'Song', info: 'Shepherd Moons, Paint the Sky with Stars' },
];
