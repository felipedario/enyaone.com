// Edições em CD e vinil, mostradas nas páginas dos álbuns (components/AlbumEditions.astro).
// Datas: Wikipedia e MusicBrainz. Os códigos da Amazon foram conferidos com o formato de cada edição.

export interface Edition {
	format: string;
	when: string;
	/** HTML permitido. */
	text: string;
	/** "See the {label} on Amazon". Sem asin, o link abre uma pesquisa. */
	amazon?: { label: string; asin?: string; search?: string };
}

export const editions: Record<string, Edition[]> = {
	'/watermark/': [
		{ format: 'First CD', when: '1988', text: 'The European CD has 11 tracks. The first one in the United States, from Geffen, followed in January 1989.' },
		{ format: 'CD with 12 tracks', when: 'from 1989', text: 'Later reissues add <a href="/enya-other/#Storms_In_Africa_Part_II">"Storms in Africa (Part II)"</a>, with English lyrics. In the United States this is the Reprise edition.', amazon: { label: '12-track CD', asin: 'B000002LRR' } },
		{ format: 'Japanese CD', when: '2009', text: 'Remastered, with 13 tracks: "Storms in Africa (Part II)" and the B-side "Morning Glory" are the extras.' },
		{ format: 'Vinyl', when: '1988 and 2016', text: 'An LP from the start. It came back on 21 October 2016.', amazon: { label: 'vinyl', asin: 'B00004WNB7' } },
	],
	'/shepherd-moons/': [
		{ format: 'First CD', when: '1991', text: '12 tracks, with <a href="#Book_Of_Days">"Book of Days"</a> only in Irish.' },
		{ format: 'CD', when: 'from 1992', text: 'The same 12 tracks, but on most copies "Book of Days" is the version in English and Irish. The two US pressings have the same barcode.', amazon: { label: 'CD', asin: 'B000002LRT' } },
		{ format: 'Japanese CD', when: '2009', text: 'Remastered, with 15 tracks: the Irish "Book of Days", "As Baile" and "Oriel Window" are the extras.' },
		{ format: 'Vinyl', when: '1991 and 2016', text: 'An LP from the start. It came back on 2 December 2016.', amazon: { label: 'vinyl', search: 'Enya Shepherd Moons vinyl' } },
	],
	'/the-memory-of-trees/': [
		{ format: 'CD', when: '1995', text: 'The standard edition, with 11 tracks.', amazon: { label: 'CD', asin: 'B000002N3N' } },
		{ format: 'Japanese CD', when: '1995', text: '12 tracks, with the piano piece "Oriel Window" as a bonus.' },
		{ format: 'Japanese CD', when: '2009', text: 'Remastered, with 14 tracks: "I May Not Awaken" and the single versions of "Anywhere Is" and "On My Way Home" are the extras.' },
		{ format: 'Vinyl', when: '2016', text: 'The first LP edition, released on 11 November 2016.', amazon: { label: 'vinyl', asin: 'B01DCVAE8G' } },
	],
	'/and-winter-came/': [
		{ format: 'CD', when: '2008', text: 'The standard edition, with 12 tracks.', amazon: { label: 'CD', asin: 'B001GQ2TGA' } },
		{ format: 'Vinyl', when: '2017', text: 'First pressed for the United States on 20 October 2017, and for Europe on 12 October 2018.', amazon: { label: 'vinyl', asin: 'B01M8NDQ34' } },
		{ format: 'Download', when: '2008', text: 'The only edition with <a href="#M">"Miraculum"</a>, a 13th track made for Amazon. It isn\'t on the CD or the vinyl.' },
	],
	'/enya-dark-sky-island/': [
		{ format: 'Deluxe CD', when: '2015', text: '14 tracks. It is the one with <a href="#Solace">"Solace"</a>, <a href="#Pale_Grass_Blue">"Pale Grass Blue"</a> and <a href="#Remember_Your_Smile">"Remember Your Smile"</a>.', amazon: { label: 'deluxe CD', asin: 'B0168KQSYM' } },
		{ format: 'Standard CD', when: '2015', text: 'The 11 main tracks, without the three bonus songs.', amazon: { label: 'standard CD', asin: 'B0168KQSNI' } },
		{ format: 'Vinyl', when: '2015', text: 'A 180-gram LP with the 11 main tracks, released on 18 December 2015. It was her first vinyl since the 1992 <a href="/the-celts/">reissue of her first album</a>.', amazon: { label: 'vinyl', asin: 'B0168KQT3C' } },
	],
};
