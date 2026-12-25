// Serviço de imagens do Astro com qualidade padrão: toda imagem de src/assets usada com <Image>
// sai em WebP, já leve, sem precisar configurar nada em cada página.
import type { LocalImageService } from 'astro';
import sharp from 'astro/assets/services/sharp';

const base = sharp as LocalImageService;

/** Bom equilíbrio entre peso e nitidez. AVIF pesa só ~14% menos e demora 10 vezes mais para gerar. */
const QUALITY = 70;

const service: LocalImageService = {
	...base,
	async validateOptions(options, config) {
		const valid = base.validateOptions ? await base.validateOptions(options, config) : options;
		return { ...valid, quality: valid.quality ?? QUALITY };
	},
};

export default service;
