// Fontes do sistema ajustadas às medidas da Lato e da Alegreya, para o texto não pular
// quando elas carregam (CLS). Medidas no Chrome, com um parágrafo de texto do site.
// Ficam embutidas pelo Layout.astro porque o Critters descarta @font-face sem arquivo.

/** Família, peso, estilo, fonte do sistema, size-adjust, ascent-override, descent-override (em %). */
const faces: [string, number, string, string, number, number, number][] = [
	['Lato Fallback', 400, 'normal', 'Arial', 96.13, 103.0, 21.8],
	['Lato Fallback', 400, 'italic', 'Arial Italic', 90.04, 110.0, 23.3],
	['Lato Fallback', 700, 'normal', 'Arial Bold', 92.08, 107.5, 22.8],
	['Lato Fallback', 700, 'italic', 'Arial Bold Italic', 86.22, 114.8, 24.4],
	['Lato Fallback Android', 400, 'normal', 'Roboto', 97.85, 101.2, 21.5],
	['Lato Fallback Android', 400, 'italic', 'Roboto Italic', 94.26, 105.0, 22.3],
	['Lato Fallback Android', 700, 'normal', 'Roboto Bold', 98.42, 100.6, 21.3],
	['Lato Fallback Android', 700, 'italic', 'Roboto Bold Italic', 94.81, 104.4, 22.1],
	['Alegreya Fallback', 400, 'normal', 'Times New Roman', 98.76, 103.3, 35.4],
	['Alegreya Fallback', 400, 'italic', 'Times New Roman Italic', 88.8, 114.9, 39.4],
	['Alegreya Fallback', 700, 'normal', 'Times New Roman Bold', 94.24, 108.2, 37.1],
	['Alegreya Fallback', 700, 'italic', 'Times New Roman Bold Italic', 90.16, 113.1, 38.8],
	['Alegreya Fallback Android', 400, 'normal', 'Noto Serif', 84.19, 121.2, 41.6],
	['Alegreya Fallback Android', 400, 'italic', 'Noto Serif Italic', 77.6, 131.4, 45.1],
	['Alegreya Fallback Android', 700, 'normal', 'Noto Serif Bold', 80.6, 126.6, 43.4],
	['Alegreya Fallback Android', 700, 'italic', 'Noto Serif Bold Italic', 73.61, 138.6, 47.5],
];

export const fallbackFonts = faces
	.map(
		([family, weight, style, local, size, ascent, descent]) =>
			`@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};src:local("${local}");` +
			`size-adjust:${size}%;ascent-override:${ascent}%;descent-override:${descent}%;line-gap-override:0%}`,
	)
	.join('');
