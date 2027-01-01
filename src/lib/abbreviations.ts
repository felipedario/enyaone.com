// Siglas pouco conhecidas: a primeira de cada página ganha o nome por extenso (<abbr>).
// Ficam de fora as de uso comum, como CD, DVD, TV, UK e BBC.
const names: Record<string, string> = {
	ABC: 'American Broadcasting Company',
	ARIA: 'Australian Recording Industry Association',
	BAFTA: 'British Academy of Film and Television Arts',
	BMI: 'Broadcast Music, Inc.',
	CNN: 'Cable News Network',
	EP: 'extended play',
	GDPR: 'General Data Protection Regulation',
	IRMA: 'Irish Recorded Music Association',
	ITV: 'Independent Television',
	LGPD: 'Lei Geral de Proteção de Dados, the Brazilian data protection law',
	LP: 'long-playing record',
	NBC: 'National Broadcasting Company',
	OST: 'original soundtrack',
	RTÉ: 'Raidió Teilifís Éireann, the Irish public broadcaster',
	'SHM-CD': 'Super High Material CD',
	VHS: 'Video Home System',
	WEA: 'Warner-Elektra-Atlantic, now Warner Music',
	WOMAD: 'World of Music, Arts and Dance',
};

const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${Object.keys(names).join('|')})(?![\\p{L}\\p{N}])`, 'gu');
// Em títulos e links, a marca atrapalharia a leitura; ela vai para a próxima vez que a sigla aparece.
const skipped = /^(a|abbr|button|h[1-6]|noscript|script|style|summary|svg)$/;

export function markAbbreviations(html: string): string {
	const seen = new Set<string>();
	let inside = 0;
	return html.replace(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>|[^<]+/gi, (part, closing?: string, tag?: string) => {
		if (tag) {
			if (skipped.test(tag.toLowerCase()) && !part.endsWith('/>')) inside += closing ? -1 : 1;
			return part;
		}
		if (inside > 0) return part;
		return part.replace(pattern, (abbr) => {
			if (seen.has(abbr)) return abbr;
			seen.add(abbr);
			return `<abbr title="${names[abbr]}">${abbr}</abbr>`;
		});
	});
}
