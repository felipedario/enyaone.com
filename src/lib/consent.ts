// Aceite de cookies do Google Analytics, do Microsoft Clarity e do AdSense (components/CookieConsent.astro).

/**
 * Espaço Econômico Europeu, Reino Unido e Suíça: a mensagem do próprio AdSense, certificada
 * pelo Google, cuida dos anúncios. O nosso aviso só controla o Analytics.
 */
const GOOGLE_CMP_COUNTRIES = new Set([
	'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
	'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
	'IS', 'LI', 'NO', 'GB', 'CH',
]);

/** A lei pede aceite prévio e o Google não faz a intermediação: o nosso aviso controla tudo. */
const CONSENT_COUNTRIES = new Set([
	// Brasil (LGPD)
	'BR',
	// Canadá: a exigência é do Quebec (Lei 25), mas só sabemos o país
	'CA',
	// Territórios da UE e do Reino Unido com código próprio
	'AX', 'GF', 'GP', 'MF', 'MQ', 'RE', 'YT', 'GG', 'GI', 'IM', 'JE',
	// Outras leis em vigor baseadas em consentimento. A da Índia só se aplica a partir de maio de 2027.
	'CN', 'KR', 'NG', 'SA', 'TH', 'TR',
]);

/** google: anúncios pela mensagem do AdSense; consent: tudo pelo nosso aviso; free: sem aceite prévio.
 * Só em "consent" o nosso aviso bloqueia anúncios. */
export type Region = 'google' | 'consent' | 'free';

const KEY = 'cookie-consent';
/** Depois desse prazo, perguntamos de novo. */
const MAX_AGE = 180 * 24 * 60 * 60 * 1000;

export interface Choice {
	granted: boolean;
	/** Se a pergunta também incluía os anúncios. */
	ads: boolean;
	/** Se a pergunta também incluía as gravações do Clarity. Falta nas respostas de antes de janeiro de 2027. */
	recordings: boolean;
}

export const readChoice = (): Choice | undefined => {
	try {
		const { granted, ads, recordings, at } = JSON.parse(localStorage.getItem(KEY) ?? '{}');
		if (typeof granted === 'boolean' && Date.now() - at < MAX_AGE) return { granted, ads: ads === true, recordings: recordings === true };
	} catch {}
};

export const saveChoice = (choice: Choice) => {
	try {
		localStorage.setItem(KEY, JSON.stringify({ ...choice, at: Date.now() }));
	} catch {}
};

/** Usa o país informado pela Cloudflare no próprio domínio. Sem resposta, pedimos o aceite. */
export const getRegion = async (): Promise<Region> => {
	try {
		const response = await fetch('/cdn-cgi/trace', { signal: AbortSignal.timeout(3000) });
		const country = response.ok && (await response.text()).match(/^loc=([A-Z]{2})$/m)?.[1];
		if (!country || country === 'XX' || CONSENT_COUNTRIES.has(country)) return 'consent';
		return GOOGLE_CMP_COUNTRIES.has(country) ? 'google' : 'free';
	} catch {
		return 'consent';
	}
};

/** Apaga os cookies que o Analytics, o Clarity e, se pedido, o AdSense criaram neste domínio. */
export const clearCookies = (ads: boolean) => {
	const pattern = ads ? /^(_ga(_|$)|_clck$|_clsk$|__gads$|__gpi$|__eoi$)/ : /^(_ga(_|$)|_clck$|_clsk$)/;
	const domain = location.hostname.replace(/^www\./, '');
	for (const cookie of document.cookie.split('; ')) {
		const name = cookie.split('=')[0];
		if (!pattern.test(name)) continue;
		for (const attr of ['', `; domain=${location.hostname}`, `; domain=.${domain}`]) {
			document.cookie = `${name}=; max-age=0; path=/${attr}`;
		}
	}
};
