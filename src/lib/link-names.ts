// Nomes dos links para leitores de tela, que podem listar os links da página sem o texto em volta.
// O que se vê na tela não muda.
import { albums, songPages } from '../data/navigation';

const albumPaths = new Set(albums.map(({ path }) => path));
const songPaths = new Set(songPages.map(({ path }) => path));

const kind = (href: string) => {
	if (href.startsWith('/video-')) return 'video';
	if (href === '/the-celts-documentary/') return 'documentary';
	if (songPaths.has(href)) return 'meaning';
	if (albumPaths.has(href)) return 'album';
	return href.includes('#') ? 'lyrics' : '';
};

const links = /<a ([^>]*)>([\s\S]*?)<\/a>/g;
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const attr = (attrs: string, name: string) => attrs.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];

export function nameLinks(html: string, path: string): string {
	const target = (attrs: string) => (attr(attrs, 'href') ?? '').replace(/^#/, `${path}#`);
	const key = (inner: string) => text(inner).replace(/["“”]|&quot;/g, '').toLowerCase();

	const targets = new Map<string, Set<string>>();
	for (const [, attrs, inner] of html.matchAll(links)) {
		if (/aria-(label|hidden)=/.test(attrs)) continue;
		targets.set(key(inner), (targets.get(key(inner)) ?? new Set()).add(target(attrs)));
	}

	return html.replace(links, (link, attrs: string, inner: string) => {
		if (/aria-(label|hidden)=/.test(attrs)) return link;
		const name = text(inner).replace(/"/g, '&quot;');
		const song = attr(attrs, 'data-song');
		// "See on Amazon" diz de qual disco é
		if (song && /Amazon/.test(name) && !name.includes(song)) return `<a ${attrs} aria-label="${name}: ${song}">${inner}</a>`;
		// O mesmo nome leva à letra, ao vídeo ou ao álbum
		const what = (targets.get(key(inner))?.size ?? 0) > 1 && kind(target(attrs));
		return what ? `<a ${attrs} aria-label="${name}, ${what}">${inner}</a>` : link;
	});
}
