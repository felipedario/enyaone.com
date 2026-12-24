/** Normaliza texto para a busca: sem acentos, apóstrofos nem maiúsculas. */
export const fold = (text: string) =>
	text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/æ/gi, 'ae').replace(/['’‘`]/g, '').toLowerCase();

/** Código de 3 caracteres para cada par de palavras vizinhas: permite reconhecer frases sem guardar o texto. */
export const pairCodes = (words: string[]) =>
	words.slice(1).map((word, i) => {
		let hash = 7;
		for (const char of `${words[i]} ${word}`) hash = (hash * 31 + char.codePointAt(0)!) % 46649;
		return hash.toString(36).padStart(3, '0');
	});
