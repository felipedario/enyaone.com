// Dados do menu (MainMenu.astro), do rodapé (SiteNav.astro), do mapa do site e de PageNav.astro (anterior/próximo e "See also").

export interface PageLink {
	href: string;
	/** HTML permitido (títulos de álbuns em itálico). */
	label: string;
	/** Nome para leitores de tela, quando o texto repete o de outro link. */
	name?: string;
}

export interface Album {
	path: string;
	title: string;
	year: number;
	released: string; // AAAA-MM-DD
	kind: string;
	compilation?: boolean;
	/** HTML; o padrão é Enya (música) e Roma Ryan (letra). */
	writers?: string;
	label: string;
	peaks?: string;
	/** Ano do Grammy de Best New Age Album. */
	grammy?: number;
}

export interface Video {
	path: string;
	title: string;
	year: number;
	album: PageLink;
	lyrics: string;
	/** Texto do link da letra; o padrão é "título" lyrics. */
	lyricsLabel?: string;
	single?: Single;
	/** Situação das músicas que não saíram como single comercial. */
	release?: string;
}

/** Lançamento como single e posição mais alta nas paradas. */
export interface Single {
	year: number;
	uk?: number;
	ie?: number;
	us?: number;
	/** Destaque em outro país. */
	other?: string;
}

/** Em ordem de lançamento. */
export const albums: Album[] = [
	{ path: '/enya-album/', title: 'Enya', year: 1987,
		released: '1987-02-09', kind: 'Studio album',
		label: 'BBC Records (UK), Atlantic Records (US)', peaks: 'No. 8 in Ireland, No. 69 in the UK' },
	{ path: '/watermark/', title: 'Watermark', year: 1988,
		released: '1988-09-19', kind: 'Studio album',
		label: 'WEA (Europe), Geffen Records (US)', peaks: 'No. 5 in the UK, No. 25 in the US' },
	{ path: '/shepherd-moons/', title: 'Shepherd Moons', year: 1991,
		released: '1991-11-04', kind: 'Studio album',
		label: 'WEA (Europe), Reprise Records (US)', peaks: 'No. 1 in the UK, No. 17 in the US', grammy: 1993 },
	{ path: '/the-celts/', title: 'The Celts', year: 1992,
		released: '1992-11-16', kind: 'Reissue of the 1987 studio album <em>Enya</em>',
		label: 'WEA', peaks: 'No. 10 in the UK' },
	{ path: '/the-memory-of-trees/', title: 'The Memory of Trees', year: 1995,
		released: '1995-11-20', kind: 'Studio album',
		label: 'WEA (Europe), Reprise Records (US)', peaks: 'No. 5 in the UK, No. 9 in the US', grammy: 1997 },
	{ path: '/paint-the-sky-with-stars/', title: 'Paint the Sky with Stars', year: 1997,
		released: '1997-11-03', kind: 'Compilation album', compilation: true,
		label: 'WEA (Europe), Reprise Records (US)', peaks: 'No. 4 in the UK, No. 30 in the US' },
	{ path: '/a-day-without-rain/', title: 'A Day Without Rain', year: 2000,
		released: '2000-11-20', kind: 'Studio album',
		label: 'WEA (Europe), Reprise Records (US)', peaks: 'No. 6 in the UK, No. 2 in the US', grammy: 2002 },
	{ path: '/enya-amarantine/', title: 'Amarantine', year: 2005,
		released: '2005-11-21', kind: 'Studio album',
		label: 'Warner Bros. Records (Europe), Reprise Records (US)', peaks: 'No. 8 in the UK, No. 6 in the US', grammy: 2007 },
	{ path: '/and-winter-came/', title: 'And Winter Came...', year: 2008,
		released: '2008-11-07', kind: 'Studio album',
		label: 'Warner Bros. Records (Europe), Reprise Records (US)', peaks: 'No. 6 in the UK, No. 8 in the US' },
	{ path: '/very-best-enya/', title: 'The Very Best of Enya', year: 2009,
		released: '2009-11-23', kind: 'Compilation album', compilation: true,
		label: 'Warner Bros. Records (worldwide), Reprise Records (US)', peaks: 'No. 32 in the UK, No. 55 in the US' },
	{ path: '/enya-dark-sky-island/', title: 'Dark Sky Island', year: 2015,
		released: '2015-11-20', kind: 'Studio album',
		label: 'Warner Bros. Records', peaks: 'No. 4 in the UK, No. 8 in the US' },
	{ path: '/christmas-secrets/', title: 'Christmas Secrets', year: 2019,
		released: '2019-12-06', kind: 'Compilation album, digital only', compilation: true,
		label: 'Warner Music', writers: 'Enya and <a href="/roma-ryan-nicky/">Roma Ryan</a>, except the traditional carols' },
];

const album = (path: string): PageLink => {
	const found = albums.find((a) => a.path === path)!;
	return { href: path, label: `<em>${found.title}</em>, ${found.year}` };
};

const lotr: PageLink = { href: '/the-lord-of-the-rings/', label: 'Enya and <em>The Lord of the Rings</em>' };
const video = (slug: string, title: string, year: number, albumLink: PageLink, lyrics: string, lyricsLabel?: string): Video => ({
	path: `/video-${slug}/`, title, year, album: albumLink, lyrics, lyricsLabel, ...releases[slug],
});

/** Paradas: Wikipedia, "Enya discography". */
const releases: Record<string, Pick<Video, 'single' | 'release'>> = {
	'i-want-tomorrow': { single: { year: 1987 } },
	aldebaran: { release: 'Album track, 1987' },
	boadicea: { release: 'Album track, 1987; B-side, 1995' },
	'orinoco-flow-sail-away': { single: { year: 1988, uk: 1, ie: 1, us: 24 } },
	watermark: { release: 'Album track, 1988; B-side, 1991' },
	'evening-falls': { single: { year: 1988, uk: 20, ie: 3 } },
	'storms-in-africa-english': { single: { year: 1989, uk: 41, ie: 12 } },
	'storms-in-africa-irish': { release: 'Album track, 1988; B-side, 1989' },
	'on-your-shore': { release: 'Album track, 1988; B-side, 1991' },
	'na-laetha-geal-moige': { release: 'Album track, 1988' },
	exile: { single: { year: 1991, uk: 79 } },
	'caribbean-blue': { single: { year: 1991, uk: 13, ie: 8, us: 79 } },
	'how-can-i-keep-from-singing': { single: { year: 1991, uk: 32, ie: 19 } },
	'marble-halls': { single: { year: 1994 } },
	'book-of-days': { single: { year: 1992, uk: 10, ie: 12 } },
	'the-celts': { single: { year: 1992, uk: 29 } },
	'anywhere-is': { single: { year: 1995, uk: 7, ie: 8 } },
	'on-my-way-home': { single: { year: 1996, uk: 26 } },
	'oiche-chiuin': { release: 'B-side, 1988' },
	'only-if': { single: { year: 1997, uk: 43, us: 88 } },
	'only-time': { single: { year: 2000, uk: 32, us: 10, other: 'No. 1 in Germany' } },
	'wild-child': { single: { year: 2001, uk: 72 } },
	'may-it-be': { single: { year: 2002, uk: 50, ie: 30, other: 'No. 1 in Germany' } },
	amarantine: { single: { year: 2005, uk: 53, ie: 50, other: 'No. 15 in France' } },
	'its-in-the-rain': { single: { year: 2006, uk: 195, other: 'No. 7 in Italy' } },
	'trains-and-winter-rains': { single: { year: 2008, other: 'No. 15 in Italy' } },
	'echoes-rain': { single: { year: 2015 } },
	'so-i-could-find-my-way': { release: 'Promotional single, 2015' },
	'the-humming': { release: 'Promotional single, 2015' },
	'even-in-the-shadows': { release: 'Promotional single, 2016' },
};

/** Em ordem cronológica. */
export const videos: Video[] = [
	video('i-want-tomorrow', 'I Want Tomorrow', 1987, album('/the-celts/'), '/the-celts/#I_Want_Tomorrow'),
	video('aldebaran', 'Aldebaran', 1987, album('/the-celts/'), '/the-celts/#Aldebaran'),
	video('boadicea', 'Boadicea', 1987, album('/the-celts/'), '/the-celts/#Boadicea', 'About "Boadicea"'),
	video('orinoco-flow-sail-away', 'Orinoco Flow', 1988, album('/watermark/'), '/watermark/#Orinoco_Flow'),
	video('watermark', 'Watermark', 1988, album('/watermark/'), '/watermark/', 'All the songs on <em>Watermark</em>'),
	video('evening-falls', 'Evening Falls...', 1988, album('/watermark/'), '/watermark/#Evening_Falls...'),
	video('storms-in-africa-english', 'Storms in Africa II', 1989, album('/watermark/'), '/enya-other/#Storms_In_Africa_Part_II'),
	video('storms-in-africa-irish', 'Storms in Africa (Irish version)', 1989, album('/watermark/'), '/watermark/#Storms_In_Africa'),
	video('on-your-shore', 'On Your Shore', 1989, album('/watermark/'), '/watermark/#On_Your_Shore'),
	video('na-laetha-geal-moige', "Na Laetha Geal M'Óige", 1989, album('/watermark/'), '/watermark/#Na_Laetha_Geal_MÓige'),
	video('exile', 'Exile', 1991, album('/watermark/'), '/watermark/#Exile'),
	video('caribbean-blue', 'Caribbean Blue', 1991, album('/shepherd-moons/'), '/shepherd-moons/#Caribbean_Blue'),
	video('how-can-i-keep-from-singing', 'How Can I Keep from Singing?', 1991, album('/shepherd-moons/'), '/shepherd-moons/#How_Can_I_Keep_From_Singing'),
	video('marble-halls', 'Marble Halls', 1992, album('/shepherd-moons/'), '/shepherd-moons/#Marble_Halls'),
	video('book-of-days', 'Book of Days', 1992, album('/shepherd-moons/'), '/shepherd-moons/#Book_Of_Days'),
	video('the-celts', 'The Celts', 1993, album('/the-celts/'), '/the-celts/#The_Celts'),
	video('anywhere-is', 'Anywhere Is', 1995, album('/the-memory-of-trees/'), '/the-memory-of-trees/#Anywhere_Is'),
	video('on-my-way-home', 'On My Way Home', 1996, album('/the-memory-of-trees/'), '/the-memory-of-trees/#On_My_Way_Home'),
	video('oiche-chiuin', 'Oíche Chiúin', 1996, { href: '/enya-other/', label: "Enya's other songs" }, '/enya-other/#Oiche_Chiun'),
	video('only-if', 'Only If...', 1997, album('/paint-the-sky-with-stars/'), '/paint-the-sky-with-stars/#Only_If...'),
	video('only-time', 'Only Time', 2000, album('/a-day-without-rain/'), '/a-day-without-rain/#Only_Time'),
	video('wild-child', 'Wild Child', 2001, album('/a-day-without-rain/'), '/a-day-without-rain/#Wild_Child'),
	video('may-it-be', 'May It Be', 2002, lotr, '/the-lord-of-the-rings/#May_It_Be'),
	video('amarantine', 'Amarantine', 2005, album('/enya-amarantine/'), '/enya-amarantine/#Amarantine'),
	video('its-in-the-rain', "It's in the Rain", 2006, album('/enya-amarantine/'), '/enya-amarantine/#Its_in_the_rain'),
	video('trains-and-winter-rains', 'Trains and Winter Rains', 2008, album('/and-winter-came/'), '/and-winter-came/#TWR'),
	video('echoes-rain', 'Echoes in Rain', 2015, album('/enya-dark-sky-island/'), '/enya-dark-sky-island/#Echoes_In_Rain'),
	video('so-i-could-find-my-way', 'So I Could Find My Way', 2015, album('/enya-dark-sky-island/'), '/enya-dark-sky-island/#So_I_Could_Find_My_Way'),
	video('the-humming', 'The Humming', 2015, album('/enya-dark-sky-island/'), '/enya-dark-sky-island/#The_Humming'),
	video('even-in-the-shadows', 'Even in the Shadows', 2015, album('/enya-dark-sky-island/'), '/enya-dark-sky-island/#Even_In_The_Shadows'),
];

/** Músicas com página própria (pages/), sem single nem clipe: a página traz o áudio ou o lyric video oficial. Em ordem de lançamento. */
export const songPages: Video[] = [
	{ path: '/fairytale/', title: 'Fairytale', year: 1987, album: album('/the-celts/'), lyrics: '/the-celts/', lyricsLabel: 'All the songs on <em>The Celts</em>', release: 'Album track, 1987' },
	{ path: '/cursum-perficio/', title: 'Cursum Perficio', year: 1988, album: album('/watermark/'), lyrics: '/watermark/#Cursum_Perficio', release: 'Album track, 1988' },
	{ path: '/the-longships/', title: 'The Longships', year: 1988, album: album('/watermark/'), lyrics: '/watermark/#The_Longships', release: 'Album track, 1988' },
	{ path: '/shepherd-moons-instrumental/', title: 'Shepherd Moons', year: 1991, album: album('/shepherd-moons/'), lyrics: '/shepherd-moons/', lyricsLabel: 'All the songs on <em>Shepherd Moons</em>', release: 'Album track, 1991' },
	{ path: '/afer-ventus/', title: 'Afer Ventus', year: 1991, album: album('/shepherd-moons/'), lyrics: '/shepherd-moons/#Afer_Ventus', release: 'Album track, 1991' },
	{ path: '/pax-deorum/', title: 'Pax Deorum', year: 1995, album: album('/the-memory-of-trees/'), lyrics: '/the-memory-of-trees/#Pax_Deorum', release: 'Album track, 1995' },
	{ path: '/athair-ar-neamh/', title: 'Athair Ar Neamh', year: 1995, album: album('/the-memory-of-trees/'), lyrics: '/the-memory-of-trees/#Athair_Ar_Neamh', release: 'Album track, 1995' },
	{ path: '/a-day-without-rain-instrumental/', title: 'A Day Without Rain', year: 2000, album: album('/a-day-without-rain/'), lyrics: '/a-day-without-rain/', lyricsLabel: 'All the songs on <em>A Day Without Rain</em>', release: 'Album track, 2000' },
	{ path: '/one-by-one/', title: 'One by One', year: 2000, album: album('/a-day-without-rain/'), lyrics: '/a-day-without-rain/#One_By_One', release: 'Album track, 2000' },
	{ path: '/aniron/', title: 'Aníron', year: 2001, album: album('/very-best-enya/'), lyrics: '/the-lord-of-the-rings/#Aniron', release: 'Soundtrack song, 2001; longer version, 2009' },
	{ path: '/we-wish-you-a-merry-christmas/', title: 'We Wish You a Merry Christmas', year: 2006, album: album('/christmas-secrets/'), lyrics: '/enya-other/#We_Wish_You_A_Merry_Christmas', release: 'Christmas EP, 2006' },
	{ path: '/o-come-o-come-emmanuel/', title: 'O Come, O Come, Emmanuel', year: 2008, album: album('/and-winter-came/'), lyrics: '/and-winter-came/#OCOCE', release: 'Album track, 2008' },
];

export interface Sample extends Video {
	artists: string[];
}

const sample = (slug: string, title: string, year: number, ...artists: string[]): Sample => ({
	path: `/${slug}/`, title, year, artists, album: album('/the-celts/'), lyrics: '/video-boadicea/', lyricsLabel: '"Boadicea", the piece by Enya', release: '"Boadicea", 1987',
});

/** Sucessos de outros artistas com sample de "Boadicea", com página própria. O álbum e o link da Amazon são os da gravação da Enya. */
export const samplePages: Sample[] = [
	sample('ready-or-not', 'Ready or Not', 1996, 'Fugees'),
	sample('i-dont-wanna-know', "I Don't Wanna Know", 2004, 'Mario Winans'),
	sample('creepin', "Creepin'", 2022, 'Metro Boomin', 'The Weeknd', '21 Savage'),
];

/** As mais vistas no Google (Search Console, 2026). Aparecem no menu "Songs". */
export const popularSongs: Video[] = [
	'only-time', 'orinoco-flow-sail-away', 'may-it-be', 'storms-in-africa-english', 'echoes-rain',
	'the-humming', 'book-of-days', 'caribbean-blue', 'so-i-could-find-my-way', 'exile',
].map((slug) => videos.find((v) => v.path === `/video-${slug}/`)!);

/** Singles em ordem de lançamento. */
export const singles = videos
	.filter((v): v is Video & { single: Single } => Boolean(v.single))
	.sort((a, b) => a.single.year - b.single.year);

const biography: PageLink = { href: '/enya-biography/', label: 'Enya biography and FAQ' };
const ryans: PageLink = { href: '/roma-ryan-nicky/', label: "Roma and Nicky Ryan, Enya's creative partners" };
const clannad: PageLink = { href: '/enya-clannad/', label: "Clannad, Enya's family band" };
const celtsDoc: PageLink = { href: '/the-celts-documentary/', label: "The BBC's <em>The Celts</em> documentary" };
const quotes: PageLink = { href: '/enya-quotes/', label: 'Quotes by and about Enya' };
const artists: PageLink = { href: '/new-age-music/', label: 'Artists like Enya' };
export const allVideos: PageLink = { href: '/enya-video/', label: 'All Enya singles and videos' };
const live: PageLink = { href: '/enya-live-video/', label: 'Enya live performances' };
const interviews: PageLink = { href: '/enya-interviews/', label: 'Enya interviews on video' };
const carols: PageLink = { href: '/enya-live-christmas/', label: 'Enya in <em>Christmas Carols from Cork</em>, 2016' };
const atTheBbc: PageLink = { href: '/enya-at-the-bbc/', label: '<em>Enya at the BBC</em>, the 2025 clip show' };
const discography: PageLink = { href: '/enya-songs-albums/', label: 'All Enya albums' };
const soundtracks: PageLink = { href: '/enya-songs-albums/#esoundtrack', label: 'Enya on film and TV soundtracks' };
const allSongs: PageLink = { href: '/all-enya-songs/', label: 'Complete list of Enya songs' };
const otherSongs: PageLink = { href: '/enya-other/', label: 'B-sides, soundtrack songs and rarities' };
const christmasSongs: PageLink = { href: '/christmas-secrets/', label: '<em>Christmas Secrets</em>, all her Christmas songs in one album' };

/** "See also" por página. Nas páginas de vídeo, estes links vêm depois dos montados a partir de `videos`. */
export const related: Record<string, PageLink[]> = {
	'/enya-album/': [album('/the-celts/'), celtsDoc, clannad],
	'/the-celts/': [album('/enya-album/'), celtsDoc, soundtracks],
	'/watermark/': [{ href: '/enya-other/#Storms_In_Africa_Part_II', label: '"Storms in Africa II", with English lyrics' }, ryans, biography],
	'/shepherd-moons/': [{ href: '/enya-other/#Book_Of_Days_English_Lyric', label: '"Book of Days", with English lyrics' }, soundtracks, biography],
	'/the-memory-of-trees/': [ryans, quotes, otherSongs],
	'/paint-the-sky-with-stars/': [album('/very-best-enya/'), allSongs, allVideos],
	'/a-day-without-rain/': [biography, quotes, ryans],
	'/enya-amarantine/': [{ href: '/roma-ryan-nicky/', label: 'Roma Ryan, who created Loxian' }, christmasSongs, album('/and-winter-came/')],
	'/and-winter-came/': [christmasSongs, carols, album('/enya-amarantine/')],
	'/very-best-enya/': [album('/paint-the-sky-with-stars/'), lotr, allSongs],
	'/enya-dark-sky-island/': [{ href: '/roma-ryan-nicky/', label: 'Roma Ryan, who created Loxian' }, interviews, carols, biography],
	'/christmas-secrets/': [album('/and-winter-came/'), carols, { href: '/video-oiche-chiuin/', label: '"Oíche Chiúin": meaning, story and video' }, otherSongs],
	'/aniron/': [lotr, { href: '/video-may-it-be/', label: '"May It Be": meaning, story and video' }],
	'/enya-other/': [lotr, soundtracks, album('/and-winter-came/'), allSongs],
	'/enya-songs-albums/': [allSongs, otherSongs, allVideos, biography],
	'/all-enya-songs/': [discography, otherSongs, allVideos],
	'/enya-interviews/': [allVideos, quotes, ryans, album('/enya-dark-sky-island/')],
	'/enya-video/': [live, interviews, discography, biography],
	'/enya-live-video/': [atTheBbc, carols, interviews, allVideos, biography],
	'/enya-at-the-bbc/': [live, celtsDoc, interviews, allVideos],
	'/enya-live-christmas/': [live, album('/and-winter-came/'), christmasSongs, allVideos],
	'/video-only-time/': [live, biography],
	'/video-orinoco-flow-sail-away/': [biography],
	'/video-the-humming/': [interviews],
	'/video-so-i-could-find-my-way/': [interviews],
	'/enya-biography/': [clannad, ryans, quotes, discography],
	'/enya-clannad/': [biography, album('/enya-album/'), artists],
	'/roma-ryan-nicky/': [biography, album('/enya-amarantine/'), lotr],
	'/enya-quotes/': [biography, interviews, ryans, discography],
	'/new-age-music/': [clannad, biography, discography],
	'/the-lord-of-the-rings/': [
		{ href: '/video-may-it-be/', label: '"May It Be": meaning, story and video' },
		{ href: '/aniron/', label: '"Aníron": meaning and story' },
		album('/very-best-enya/'),
		soundtracks,
		ryans,
	],
	'/the-celts-documentary/': [album('/enya-album/'), album('/the-celts/'), clannad],
};

// Listas do menu e do rodapé
export const albumLinks: PageLink[] = albums.map(({ path }) => album(path));
export const videoLink = (v: Video): PageLink => ({ href: v.path, label: v.title, name: `${v.title}, video` });

export const songThemes: PageLink[] = [
	{ href: '/enya-other/#Holiday_Releases', label: 'Christmas songs' },
	{ href: '/the-lord-of-the-rings/', label: '<em>The Lord of the Rings</em>' },
	{ href: '/enya-songs-albums/#esoundtrack', label: 'Films and series' },
	{ href: '/enya-other/#b_sides', label: 'B-sides' },
	{ href: '/enya-other/', label: 'Other songs and rarities' },
	{ href: '/video-boadicea/#samples', label: 'Hits that sampled Enya' },
	{ href: '/enya-other/#wrong', label: 'Songs that are not by Enya' },
];

export const watchLinks: PageLink[] = [
	{ href: '/enya-video/', label: 'All singles and videos' },
	{ href: '/enya-live-video/', label: 'Live performances' },
	{ href: '/enya-at-the-bbc/', label: '<em>Enya at the BBC</em>' },
	{ href: '/enya-live-christmas/', label: '<em>Christmas Carols from Cork</em>' },
	{ href: '/enya-interviews/', label: 'Interviews' },
];

export const aboutLinks: PageLink[] = [
	{ href: '/enya-biography/', label: 'Biography' },
	{ href: '/enya-biography/#faq', label: 'FAQ' },
	{ href: '/roma-ryan-nicky/', label: 'Roma and Nicky Ryan' },
	{ href: '/enya-clannad/', label: 'Clannad, her family band' },
	{ href: '/enya-quotes/', label: 'Quotes' },
	{ href: '/the-celts-documentary/', label: '<em>The Celts</em> documentary' },
];
