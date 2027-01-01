// Google Analytics e Microsoft Clarity (gravações e mapas de calor): carregamento e eventos. Usado por components/CookieConsent.astro.
// Fica na thread principal: no Partytown, o tempo de leitura e os cliques de saída nunca eram enviados.
// Eventos do site: song_action, song_filter, search, video_play, amazon_click, amazon_return e nav_click.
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

type Clarity = { (...args: unknown[]): void; q?: unknown[] };
const clarityWindow = window as unknown as { clarity?: Clarity };

export const loadClarity = () => {
	if (clarityWindow.clarity) return;
	// Fila do código oficial: o script do Clarity lê `q` quando chega.
	const clarity: Clarity = function () {
		(clarity.q ??= []).push(arguments);
	};
	clarityWindow.clarity = clarity;
	// Só chega aqui quem aceitou ou está onde o aceite não é exigido. Os cookies de publicidade da Microsoft ficam sempre fora.
	clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
	clarity('set', 'visitor', document.documentElement.dataset.visitor);
	const script = document.createElement('script');
	script.async = true;
	script.src = 'https://www.clarity.ms/tag/10209npj007';
	document.head.append(script);
};

/** Chamado antes de apagar os cookies: sem isso, o Clarity os criaria de novo. */
export const stopClarity = () => clarityWindow.clarity?.('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });

/** Sem aceite, o evento é descartado, para não ser enviado depois. */
const send = (name: string, params: Params) => {
	// No Clarity vai só o nome, para filtrar as gravações: os parâmetros incluem o texto das buscas.
	// Ele já grava os cliques: nav_click só encheria a lista.
	if (name !== 'nav_click') clarityWindow.clarity?.('event', params.stay === 'under 10 s' ? `${name}_under_10s` : name);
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

/** Partes da página, para comparar quanto cada uma é usada. Vale a primeira que contém o link. */
const AREAS = {
	'#logo': 'logo',
	'#menu': 'menu',
	'#breadcrumb': 'breadcrumb',
	'.toc, .toc-inline': 'toc',
	'#sidebar': 'sidebar',
	'.prev-next': 'prev_next',
	'.page-nav': 'see_also',
	'.site-nav': 'browse',
	footer: 'footer',
	main: 'content',
};

// O lugar do clique (data-source) vai como `placement`: no Analytics, `source` é a origem do tráfego.
document.addEventListener('click', (event) => {
	const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
	if (!link) return;
	const { songAction: action, song = '', source } = link.dataset;
	if (action) send('song_action', { action, song, placement: source ?? 'list' });
	if (link.origin === location.origin) {
		const area = Object.entries(AREAS).find(([selector]) => link.closest(selector))?.[1];
		if (area) send('nav_click', { item: link.pathname + link.hash, placement: area });
	}
	if (/(^|\.)(amazon\.[a-z.]+|link\.amazon|amzn\.to)$/.test(link.hostname)) {
		const params = { item: (song || link.getAttribute('aria-label') || link.textContent || '').trim().slice(0, 100), placement: source ?? 'page' };
		send('amazon_click', params);
		clicked = { at: Date.now(), params };
	}
});
