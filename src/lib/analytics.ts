// Google Analytics: carregamento e eventos. Usado por components/CookieConsent.astro.
// Fica na thread principal: no Partytown, o tempo de leitura e os cliques de saída nunca eram enviados.
// Eventos do site: song_action, song_filter, search, video_play e amazon_click.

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

// O lugar do clique (data-source) vai como `placement`: no Analytics, `source` é a origem do tráfego.
document.addEventListener('click', (event) => {
	const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
	if (!link) return;
	const { songAction: action, song = '', source } = link.dataset;
	if (action) send('song_action', { action, song, placement: source ?? 'list' });
	if (/(^|\.)(amazon\.[a-z.]+|link\.amazon|amzn\.to)$/.test(link.hostname)) {
		send('amazon_click', { item: (song || link.getAttribute('aria-label') || link.textContent || '').trim().slice(0, 100), placement: source ?? 'page' });
	}
});
