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

/** Blog em italiano. */
const sailAway = (path: string, name: string): Source => ({ name: `Sail Away (in Italian): ${name}`, href: `https://enya-sailaway.blogspot.com/${path}.html` });
const musicbrainz: Source = { name: 'MusicBrainz: Enya', href: 'https://musicbrainz.org/artist/4967c0a1-b9f3-465e-8440-4598fd9fc33c' };
const topic = (id: string): Source => ({ name: 'YouTube: official audio and credits', href: `https://www.youtube.com/watch?v=${id}` });

const enya = wiki('Enya');
const page = (...sources: Source[]): PageMeta => ({ updated: REVIEW, sources });
const latest = (...sources: Source[]): PageMeta => ({ updated: LATEST, sources });
const current = (...sources: Source[]): PageMeta => ({ updated: CURRENT, sources });

export const pages: Record<string, PageMeta> = {
	'/': { ...current(), updated: '2026-12-29' },
	'/enya-biography/': { ...current(enya, wiki('Enya discography'), wiki('List of awards and nominations received by Enya'), wiki('Manderley Castle'), { name: "Enya's official website", href: 'https://enya.com' }, sk('enya/profile', 'Profile'), sk('enya/biography', 'Biography'), sk('enya/performances', 'Performances'), sk('faq', 'FAQ'), fandom('Enya'), { name: 'Irish Examiner: Enya on the 2016 rich list', href: 'https://www.irishexaminer.com/world/arid-20394248.html' }, { name: 'Federal Reserve: pound to dollar rates', href: 'https://www.federalreserve.gov/releases/h10/hist/dat00_uk.htm' }), updated: '2027-01-01' },
	'/enya-clannad/': current(wiki('Clannad'), wiki('Moya Brennan'), wiki('Fuaim'), wiki("Theme from Harry's Game"), sk('enya/quotes', 'Quotes about Enya'), { name: 'Donegal Daily: Freedom of Donegal', href: 'https://www.donegaldaily.com/2024/05/17/clannad-thank-family-for-musical-and-artistic-playground-as-they-received-freedom-of-donegal' }),
	'/roma-ryan-nicky/': latest(wiki('Roma Ryan'), wiki('Nicky Ryan'), wiki('Loxian'), sk('nicky-ryan', 'Nicky Ryan'), sk('roma-ryan', 'Roma Ryan'), sk('roma-ryan/loxian', 'Loxian'), sk('nicky-ryan-very-best-of-enya', 'Nicky Ryan for The Very Best of Enya')),
	'/new-age-music/': latest(wiki('New-age music'), wiki('Celtic music'), wiki('Ambient music'), wiki('Ethereal wave'), wiki('Clannad'), wiki('Altan (band)'), wiki('Grammy Award for Best New Age, Ambient or Chant Album'), wiki('Titanic: Music from the Motion Picture')),
	'/the-lord-of-the-rings/': { ...current(wiki('May It Be'), enya, wiki('The Lord of the Rings: The Fellowship of the Ring (soundtrack)'), wiki('The Lord of the Rings'), sk('enya-the-very-best-of-enya', 'Enya for The Very Best of Enya'), sk('enya/performances', 'Performances'), { name: 'Gwaith-i-Phethdain: Elvish in the film soundtrack', href: 'https://elvish.org/gwaith/movie_soundtrack_fotr.htm' }), updated: '2026-12-29' },
	'/the-celts-documentary/': current(wiki('The Celts (1987 TV series)'), wiki('Enya (album)'), enya, wiki('Frank Delaney'), sk('music/enya-the-celts', 'ENYA/The Celts')),
	'/enya-album/': current(wiki('Enya (album)'), sk('music/enya-the-celts', 'ENYA/The Celts')),
	'/watermark/': { ...current(wiki('Watermark (Enya album)'), wiki('Orinoco Flow'), sk('music/watermark', 'Watermark'), sk('faq', 'FAQ'), musicbrainz), updated: '2026-12-29' },
	'/shepherd-moons/': { ...current(wiki('Shepherd Moons'), wiki('Book of Days (song)'), sk('music/shepherd-moons', 'Shepherd Moons'), sk('shepherd-moons-liner-notes', 'Shepherd Moons liner notes'), musicbrainz), updated: '2026-12-29' },
	'/the-celts/': { ...current(wiki('Enya (album)'), wiki('The Celts (song)'), sk('music/enya-the-celts', 'ENYA/The Celts')), updated: '2027-01-01' },
	'/the-memory-of-trees/': { ...current(wiki('The Memory of Trees'), wiki('On My Way Home (song)'), sk('music/the-memory-of-trees', 'The Memory of Trees'), sk('only-time-liner-notes', 'Only Time: The Collection liner notes'), musicbrainz, { name: "Billboard: Enya's Billboard 200 history", href: 'https://www.billboard.com/artist/enya/chart-history/TLP/' }), updated: '2026-12-29' },
	'/paint-the-sky-with-stars/': { ...current(wiki('Paint the Sky with Stars'), wiki('Only If...'), sk('music/paint-the-sky-with-stars', 'Paint the Sky with Stars'), sk('only-time-liner-notes', 'Only Time: The Collection liner notes')), updated: '2027-01-01' },
	'/a-day-without-rain/': { ...current(wiki('A Day Without Rain'), wiki('Only Time'), sk('music/day-without-rain', 'A Day Without Rain')), updated: '2027-01-01' },
	'/enya-amarantine/': current(wiki('Amarantine (album)'), wiki('Loxian'), sk('music/amarantine', 'Amarantine'), fandom('The Comb Of The Winds'), sailAway('2009/06/amarantine-2005', 'Amarantine')),
	'/and-winter-came/': { ...current(wiki('And Winter Came...'), sk('music/and-winter-came', 'And Winter Came...'), fandom('Miraculum'), musicbrainz, { name: 'Official Charts: UK albums, 16 November 2008', href: 'https://www.officialcharts.com/charts/albums-chart/20081116/7502/' }), updated: '2027-01-01' },
	'/very-best-enya/': { ...current(wiki('The Very Best of Enya'), sk('music/the-very-best-of-enya', 'The Very Best of Enya'), sk('enya-the-very-best-of-enya', 'Enya for The Very Best of Enya'), fandom('The Very Best Of Enya'), sailAway('2010/01/the-very-best-of-enya-2009', 'The Very Best of Enya'), { name: 'Billboard: New Age Albums, 27 December 2025', href: 'https://www.billboard.com/charts/new-age-albums/2025-12-27/' }), updated: '2027-01-01' },
	'/enya-dark-sky-island/': { ...current(wiki('Dark Sky Island'), sk('music/dark-sky-island', 'Dark Sky Island'), musicbrainz), updated: '2026-12-29' },
	'/enya-other/': { ...current(wiki('May It Be'), wiki('The Frog Prince (1985 film)'), wiki('Sounds of the Season: The Enya Collection'), enya, sk('b-sides', 'B-sides'), sk('discography', 'Discography'), fandom('Eclipse'), fandom('Touch Travel')), updated: '2026-12-29' },
	'/enya-songs-albums/': { ...current(wiki('Enya discography'), sk('discography', 'Discography'), sk('faq', 'FAQ'), fandom('The Video Collection'), fandom('A Box Of Dreams')), updated: '2026-12-29' },
	'/all-enya-songs/': { ...current(wiki('Enya discography'), enya, sk('faq', 'FAQ')), updated: '2026-12-29' },
	'/video-only-time/': { ...current(wiki('Only Time'), wiki('A Day Without Rain'), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), sk("enya-the-very-best-of-enya", "Enya for The Very Best of Enya"), { name: 'Hot Press: Song of the Decade, "Only Time"', href: 'https://www.hotpress.com/music/song-of-the-decade-enya-only-time-6300430' }, sk('enya/performances', 'Performances'), sk('discography', 'Discography'), fandom('Only Time')), updated: '2026-12-29' },
	'/enya-interviews/': current({ name: "Enya's YouTube channel", href: 'https://www.youtube.com/@enyatv' }, sk("2012/07/collecting-enya-video-documentaries", "Video documentaries"), sk("video-locations", "Video locations"), sk("music/videos", "Videos")),
	'/video-i-want-tomorrow/': current(wiki("Enya (album)"), sk("music/videos", "Videos"), fandom("I Want Tomorrow"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), sk("the-celts-liner-notes", "The Celts liner notes")),
	'/video-aldebaran/': current(wiki("Enya (album)"), sk("music/videos", "Videos"), fandom("Aldebaran"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), sk("the-celts-liner-notes", "The Celts liner notes")),
	'/video-boadicea/': current(wiki("Enya (album)"), sk("music/enya-the-celts/boadicea", "Boadicea"), sk("music/videos", "Videos"), wiki("Ready or Not (Fugees song)"), wiki("I Don't Wanna Know (Mario Winans song)"), wiki("Creepin' (Metro Boomin, the Weeknd and 21 Savage song)"), { name: 'Hypebot: Why Enya\'s "Boadicea" sample keeps coming back', href: 'https://www.hypebot.com/why-enyas-boadicea-sample-keeps-coming-back-in-rb-and-hip-hop/' }, sk("enya-the-very-best-of-enya", "Enya for The Very Best of Enya")),
	'/video-orinoco-flow-sail-away/': current(wiki("Orinoco Flow"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), sk("enya-the-very-best-of-enya", "Enya for The Very Best of Enya"), { name: 'The Ringer: Sail Away, 30 years of "Orinoco Flow"', href: 'https://www.theringer.com/music/2018/10/19/17996942/enya-orinoco-flow-sail-away-30-years' }, { name: 'Songfacts: Orinoco Flow', href: 'https://www.songfacts.com/facts/enya/orinoco-flow-sail-away/1000' }, wiki("Leporinus enyae"), sk("faq", "FAQ"), sk("music/videos", "Videos")),
	'/video-evening-falls/': current(wiki("Evening Falls..."), sk("music/videos", "Videos"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), wiki("Watermark (Enya album)")),
	'/video-storms-in-africa-english/': current(wiki("Storms in Africa"), sk("music/watermark/storms-in-africa", "Storms in Africa"), wiki("Watermark (Enya album)"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), wiki("Enya discography")),
	'/video-storms-in-africa-irish/': current(wiki("Storms in Africa"), sk("music/watermark/storms-in-africa", "Storms in Africa"), sk("music/videos", "Videos"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), sk("a-box-of-dreams-liner-notes", "A Box of Dreams liner notes")),
	'/video-on-your-shore/': current(sk("music/watermark/on-your-shore", "On Your Shore"), sk("music/videos", "Videos"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), wiki("Watermark (Enya album)")),
	'/video-na-laetha-geal-moige/': current(sk("music/watermark/na-laetha-geal-moige", "Na Laetha Geal M'Óige"), sk("music/videos", "Videos"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), wiki("Watermark (Enya album)")),
	'/video-exile/': current(wiki("Exile (Enya song)"), sk("music/videos", "Videos"), wiki("Watermark (Enya album)"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), sk("music/watermark", "Watermark"), wiki("Enya discography")),
	'/video-caribbean-blue/': current(wiki("Caribbean Blue"), sk("shepherd-moons-liner-notes", "Shepherd Moons liner notes"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), sk("music/videos", "Videos")),
	'/video-how-can-i-keep-from-singing/': current(wiki("How Can I Keep from Singing?"), sk("music/videos", "Videos"), sk("video-locations", "Video locations"), wiki("Shepherd Moons"), sk("shepherd-moons-liner-notes", "Shepherd Moons liner notes")),
	'/video-marble-halls/': current(sk("music/shepherd-moons/marble-halls", "Marble Halls"), wiki("The Bohemian Girl"), wiki("I Dreamt I Dwelt in Marble Halls"), sk("shepherd-moons-liner-notes", "Shepherd Moons liner notes")),
	'/video-book-of-days/': current(wiki("Book of Days (song)"), sk("music/videos", "Videos"), wiki("Shepherd Moons"), sk("shepherd-moons-liner-notes", "Shepherd Moons liner notes"), sk("only-time-liner-notes", "Only Time: The Collection liner notes")),
	'/video-the-celts/': current(wiki("The Celts (song)"), sk("music/videos", "Videos"), sk("video-locations", "Video locations"), sk("only-time-liner-notes", "Only Time: The Collection liner notes")),
	'/video-anywhere-is/': current(wiki("Anywhere Is"), sk("music/videos", "Videos"), sk("enya-the-very-best-of-enya", "Enya for The Very Best of Enya"), sk("only-time-liner-notes", "Only Time: The Collection liner notes")),
	'/video-on-my-way-home/': current(wiki("On My Way Home (song)"), sk("music/videos", "Videos"), fandom("On My Way Home"), wiki("Enya discography")),
	'/video-oiche-chiuin/': current(sk("music/videos", "Videos"), sk("video-locations", "Video locations"), sk("b-sides", "B-sides"), wiki("Silent Night")),
	'/video-only-if/': current(wiki("Only If..."), sk("music/videos", "Videos"), sk("video-locations", "Video locations"), sk("faq", "FAQ"), wiki("Enya discography")),
	'/video-wild-child/': current(wiki("Wild Child (Enya song)"), sk("music/videos", "Videos"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), wiki("Enya discography")),
	'/video-may-it-be/': current(wiki("May It Be"), sk("only-time-liner-notes", "Only Time: The Collection liner notes"), { name: 'Tolkien Gateway: Mornië', href: 'https://tolkiengateway.net/wiki/Morni%C3%AB' }, sk("music/videos", "Videos")),
	'/video-amarantine/': current(wiki("Amarantine (song)"), sk("music/videos", "Videos"), sk("amarantine-liner-notes", "Amarantine liner notes"), wiki("Enya discography")),
	'/video-its-in-the-rain/': current(wiki("It's in the Rain"), sk("music/videos", "Videos"), sk("amarantine-liner-notes", "Amarantine liner notes"), wiki("Enya discography")),
	'/video-trains-and-winter-rains/': current(wiki("Trains and Winter Rains"), sk("music/videos", "Videos"), sk("music/and-winter-came", "And Winter Came..."), wiki("Enya discography")),
	'/video-echoes-rain/': current(wiki("Echoes in Rain"), wiki("Dark Sky Island"), sk("music/dark-sky-island", "Dark Sky Island")),
	'/video-so-i-could-find-my-way/': current(wiki("Dark Sky Island"), fandom("So I Could Find My Way")),
	'/video-the-humming/': current(wiki("Dark Sky Island"), sk("music/dark-sky-island", "Dark Sky Island")),
	'/video-even-in-the-shadows/': current(wiki("Dark Sky Island"), sk("2016/02/even-in-the-shadows-interview", "Even in the Shadows interview")),
	'/cursum-perficio/': { ...current(sk('music/watermark/cursum-perficio', 'Cursum Perficio'), wiki('Watermark (Enya album)'), wiki('12305 Fifth Helena Drive'), sk('only-time-liner-notes', 'Only Time: The Collection liner notes'), topic('Rc78j1yICps')), updated: '2026-12-29' },
	'/afer-ventus/': { ...current(sk('music/shepherd-moons/afer-ventus', 'Afer Ventus'), wiki('Shepherd Moons'), wiki('Anemoi'), wiki('Ad astra (phrase)'), sk('shepherd-moons-liner-notes', 'Shepherd Moons liner notes'), topic('BNTdxTV9cOY')), updated: '2026-12-29' },
	'/pax-deorum/': { ...current(sk('music/the-memory-of-trees/pax-deorum', 'Pax Deorum'), wiki('The Memory of Trees'), { name: 'Poetry in Translation: Horace, Epistles I.4', href: 'https://www.poetryintranslation.com/PITBR/Latin/HoraceEpistlesBkIEpIV.php' }, topic('I5zyjP24pp8')), updated: '2026-12-29' },
	'/athair-ar-neamh/': { ...current(sk('music/the-memory-of-trees/athair-ar-neamh', 'Athair Ar Neamh'), wiki('A Box of Dreams'), { name: 'Pathname: translation and notes', href: 'https://www.pathname.com/enya/tmot.html' }, { name: 'Teanglann: Ó Dónaill’s dictionary, “dia”', href: 'https://www.teanglann.ie/en/fgb/dia' }, { name: 'Vicipéid: Ár nAthair', href: 'https://ga.wikipedia.org/wiki/%C3%81r_nAthair' }, topic('mkASV4hlVTg')), updated: '2026-12-29' },
	'/aniron/': { ...current({ name: 'Gwaith-i-Phethdain: Elvish in the film soundtrack', href: 'https://elvish.org/gwaith/movie_soundtrack_fotr.htm' }, wiki('The Lord of the Rings: The Fellowship of the Ring (soundtrack)'), wiki('Aragorn'), sk('enya-the-very-best-of-enya', 'Enya for The Very Best of Enya'), topic('6Qgk_8fEQhs')), updated: '2026-12-29' },
	'/video-watermark/': { ...current(sk('music/watermark/watermark', 'Watermark'), wiki('Watermark (Enya album)'), wiki('Green Card (film)'), sk('enya-the-very-best-of-enya', 'Enya for The Very Best of Enya'), { name: 'YouTube: official video', href: 'https://www.youtube.com/watch?v=bPCdsa7hS7M' }), updated: '2026-12-29' },
	'/fairytale/': { ...current(sk('music/enya-the-celts/fairytale', 'Fairytale'), wiki('Étaín'), topic('ulHsDBa3J2U')), updated: '2026-12-29' },
	'/the-longships/': { ...current(sk('music/watermark/the-longships', 'The Longships'), wiki('A Box of Dreams'), topic('-tyzEtCam74')), updated: '2026-12-29' },
	'/shepherd-moons-instrumental/': { ...current(sk('music/shepherd-moons/shepherd-moons', 'Shepherd Moons'), wiki('Prometheus (moon)'), wiki('Pandora (moon)'), topic('YP58ka8Knyg')), updated: '2026-12-29' },
	'/a-day-without-rain-instrumental/': { ...current(wiki('A Day Without Rain'), topic('81gfs4sd76E')), updated: '2026-12-29' },
	'/one-by-one/': { ...current(sk('only-time-liner-notes', 'Only Time: The Collection liner notes'), wiki('A Day Without Rain'), topic('vYihhTS6US8')), updated: '2026-12-29' },
	'/we-wish-you-a-merry-christmas/': { ...current(wiki('We Wish You a Merry Christmas'), wiki('Sounds of the Season: The Enya Collection'), { name: 'YouTube: official lyric video', href: 'https://www.youtube.com/watch?v=5I1rNuw8w9A' }), updated: '2026-12-29' },
	'/o-come-o-come-emmanuel/': { ...current(sk('music/and-winter-came/o-come-o-come-emmanuel', 'O Come O Come Emmanuel'), wiki('O Come, O Come, Emmanuel'), { name: 'YouTube: official lyric video', href: 'https://www.youtube.com/watch?v=01BcaggibDw' }), updated: '2026-12-29' },
	'/ready-or-not/': { ...current(wiki('Ready or Not (Fugees song)'), sk('music/samples', 'Samples'), { name: 'YouTube: official video', href: 'https://www.youtube.com/watch?v=aIXyKmElvv8' }), updated: '2026-12-29' },
	'/i-dont-wanna-know/': { ...current(wiki("I Don't Wanna Know"), sk('music/samples', 'Samples'), sk('enya-the-very-best-of-enya', 'Enya for The Very Best of Enya'), wiki('Enya discography')), updated: '2026-12-29' },
	'/creepin/': { ...current(wiki("Creepin' (Metro Boomin, the Weeknd and 21 Savage song)"), enya, { name: 'YouTube: official visualizer', href: 'https://www.youtube.com/watch?v=61ymOWwOwuk' }), updated: '2026-12-29' },
	'/christmas-secrets/': { ...current(wiki('Sounds of the Season: The Enya Collection'), { name: 'MusicBrainz: Christmas Secrets', href: 'https://musicbrainz.org/search?query=Enya+Christmas+Secrets&type=release' }, sk('b-sides', 'B-sides'), sk('discography', 'Discography')), updated: '2026-12-29' },
	'/enya-video/': { ...current(wiki('Enya discography'), sk('music/videos', 'Videos'), sk('video-locations', 'Video locations'), sk('2012/07/collecting-enya-music-videos', 'Collecting Enya: Music videos')), updated: '2026-12-29' },
	'/pp/': { ...current(), updated: '2027-01-01' },
	'/about/': { ...current(), updated: '2027-01-01' },
	'/sitemap/': { ...current(), updated: '2027-01-01' },
	'/enya-quotes/': current({ name: 'Wikiquote: Enya', href: 'https://en.wikiquote.org/wiki/Enya' }, sk('enya/quotes', 'Quotes about Enya')),
	'/enya-live-video/': { ...current(sk('enya/performances', 'Performances'), enya), updated: '2026-12-29' },
	'/enya-at-the-bbc/': { ...current({ name: 'BBC Two: Enya at the BBC', href: 'https://www.bbc.co.uk/programmes/m00293tm' }, sk('enya/performances', 'Performances'), enya), updated: '2026-12-29' },
	'/enya-live-christmas/': current(sk('2017/01/christmas-carols-cork', 'Christmas Carols from Cork'), { name: 'Irish Examiner: Enya in the Honan Chapel', href: 'https://www.irishexaminer.com/ireland/hark-the-herald-enya-sings-in-historic-cork-chapel-431919.html' }),
};

export const updatedOf = (path: string): string | undefined =>
	pages[path]?.updated ?? (path.startsWith('/video-') ? REVIEW : undefined);
