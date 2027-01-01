// Imagens da pasta public/ não passam pelo otimizador do Astro. No fim do build, esta integração
// cria a versão WebP de cada JPG e PNG e aponta as páginas para ela.
// O arquivo original continua no ar, para links antigos e prévias em redes sociais.
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// Ícones e logo, que precisam ser PNG.
const SKIP = /(^|\/)(apple-|favicon|web-app-manifest|logo-square)/i;

const list = async (dir) =>
	(await readdir(dir, { recursive: true, withFileTypes: true }))
		.filter((entry) => entry.isFile())
		.map((entry) => join(entry.parentPath ?? entry.path, entry.name));

export default function publicWebp() {
	let publicDir;
	return {
		name: 'public-webp',
		hooks: {
			'astro:config:done': ({ config }) => {
				publicDir = fileURLToPath(config.publicDir);
			},
			'astro:build:done': async ({ dir, logger }) => {
				const dist = fileURLToPath(dir);
				const replacements = [];
				for (const file of await list(publicDir)) {
					const path = relative(publicDir, file).replaceAll('\\', '/');
					if (!/\.(jpe?g|png)$/i.test(path) || SKIP.test(path)) continue;
					const webp = await sharp(file).rotate().webp({ quality: 75 }).toBuffer();
					if (webp.length >= (await stat(file)).size) continue;
					// O nome mantém a extensão original: foto.jpg e foto.png não se sobrescrevem.
					await writeFile(join(dist, `${path}.webp`), webp);
					replacements.push([encodeURI(`/${path}`), encodeURI(`/${path}.webp`)]);
				}
				if (!replacements.length) return;

				for (const file of await list(dist)) {
					if (!['.html', '.css'].includes(extname(file))) continue;
					const before = await readFile(file, 'utf8');
					let after = before;
					// Só caminhos internos (src, href, url): og:image e dados estruturados usam URL completa.
					for (const [from, to] of replacements)
						for (const [open, close] of [['"', '"'], ["'", "'"], ['(', ')'], ['=', '>'], ['=', ' ']])
							after = after.replaceAll(open + from + close, open + to + close);
					if (after !== before) await writeFile(file, after);
				}
				logger.info(`${replacements.length} imagens de public/ convertidas para WebP`);
			},
		},
	};
}
