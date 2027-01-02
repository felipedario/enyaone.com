// Páginas de álbum: o botão "Lyrics" na lista de músicas e o link para a próxima letra no fim de cada uma.
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

export function linkLyrics(html: string): string {
	return html
		.replace(/<([ou])l class="song-list"[\s\S]*?<\/\1l>/g, (list) => list.replace(/<li\b[\s\S]*?<\/li>/g, (item) => {
			const [, attrs, title] = item.match(/<a ([^>]*data-song-action="lyrics"[^>]*)>([\s\S]*?)<\/a>/) ?? [];
			if (!attrs) return item;
			const song = text(title).replaceAll('"', '&quot;');
			const button = `<a class="song-video" ${attrs.replace(/data-source="[^"]*"/, 'data-source="album_button"')} aria-label="Lyrics of ${song}">Lyrics</a>`;
			// Junto de "Video" e "Meaning", para não se separarem na quebra de linha
			const others = item.match(/<a class="song-video"[\s\S]*?<\/a>/g) ?? [];
			const rest = others.reduce((html, other) => html.replace(other, ''), item);
			return `${rest.slice(0, rest.lastIndexOf('</li>')).trimEnd()} <span class="song-links">${[button, ...others].join(' ')}</span></li>`;
		}))
		// Só quando o próximo título da página é mesmo de uma letra
		.replace(/(<div class="btt"[^>]*>(?:(?!<\/div>)[\s\S])*)(<\/div>)(?=(?:(?!<h[1-6])[\s\S])*<h3([^>]*)>([\s\S]*?)<\/h3>)/g, (link, start: string, end: string, attrs: string, title: string) => {
			const id = attrs.match(/\sid="([^"]+)"/)?.[1];
			const name = text(title);
			if (!id || !/\blyrics\b/i.test(name)) return link;
			return `${start.trimEnd()} | <a href="#${id}">Next: ${name.replace(/ lyrics$/, '')}</a>${end}`;
		});
}
