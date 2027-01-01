// Índice "On this page": lê os <h2> do HTML já renderizado e garante que todos tenham id.
export interface TocItem {
	id: string;
	label: string;
}

/** Com menos seções que isto, o índice só aparece na coluna da esquerda das telas largas. */
const MIN_HEADINGS = 5;

const slug = (text: string) =>
	text
		.normalize('NFD')
		.replace(/[\u0300-\u036f]|&[^;]+;/g, '')
		.replace(/[^A-Za-z0-9]+/g, '_')
		.replace(/^_|_$/g, '');

export function buildToc(html: string): { html: string; toc: TocItem[]; short: boolean } {
	const used = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
	const toc: TocItem[] = [];

	const result = html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (match, attrs: string, inner: string) => {
		const label = inner.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
		let id = attrs.match(/\sid="([^"]+)"/)?.[1];
		if (id) {
			toc.push({ id, label });
			return match;
		}
		const base = slug(label) || 'section';
		id = base;
		for (let n = 2; used.has(id); n++) id = `${base}_${n}`;
		used.add(id);
		toc.push({ id, label });
		return `<h2${attrs} id="${id}">${inner}</h2>`;
	});

	return { html: result, toc: toc.length > 1 ? toc : [], short: toc.length < MIN_HEADINGS };
}
