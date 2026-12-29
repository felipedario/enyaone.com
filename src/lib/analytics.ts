// Google Analytics: carregamento e eventos. Usado por components/CookieConsent.astro.
// Fica na thread principal: no Partytown, o tempo de leitura e os cliques de saída nunca eram enviados.
// Eventos do site: song_action, song_filter, search, video_play, amazon_click e amazon_return.
// Todos levam `visitor`, o modo da página (components/VisitorIntent.astro).

type Params = Record<string, string | number>;

let loaded = false;

export const analyticsLoaded = () => loaded;

export const loadAnalytics = () => {
	if (loaded) return;
	loaded = true;
	const script = document.createElement('script');
	script.async = true;
	script.src = 'https://www.googletagmanager.com/gtag/js?id=G-DGJ1308PT5';
	document.head.append(script);
};

/** Sem aceite, o evento é descartado, para não ser enviado depois. */
const send = (name: string, params: Params) => {
	if (loaded) (window as unknown as { gtag: (...args: unknown[]) => void }).gtag('event', name, params);
};

// Outras partes do site avisam com: document.dispatchEvent(new CustomEvent('track', { detail: [nome, parâmetros] }))
document.addEventListener('track', (event) => send(...((event as CustomEvent<[string, Params]>).detail)));

// Quem volta da Amazon em poucos segundos provavelmente clicou sem querer.
let clicked: { at: number; params: Params } | undefined;
document.addEventListener('visibilitychange', () => {
	if (!clicked) return;
	const seconds = (Date.now() - clicked.at) / 1000;
	if (document.hidden) {
		// A página só some logo depois do clique se a Amazon abriu na frente dela.
		if (seconds > 3) clicked = undefined;
		return;
	}
	send('amazon_return', { ...clicked.params, stay: seconds < 10 ? 'under 10 s' : '10 s or more' });
	clicked = undefined;
});

// O lugar do clique (data-source) vai como `placement`: no Analytics, `source` é a origem do tráfego.
document.addEventListener('click', (event) => {
	const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
	if (!link) return;
	const { songAction: action, song = '', source } = link.dataset;
	if (action) send('song_action', { action, song, placement: source ?? 'list' });
	if (/(^|\.)(amazon\.[a-z.]+|link\.amazon|amzn\.to)$/.test(link.hostname)) {
		const params = { item: (song || link.getAttribute('aria-label') || link.textContent || '').trim().slice(0, 100), placement: source ?? 'page' };
		send('amazon_click', params);
		clicked = { at: Date.now(), params };
	}
});
