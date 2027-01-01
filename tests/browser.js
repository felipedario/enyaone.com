// Servidor de dist/ e Chrome sem janela, só com o que o Node já traz (usado pelos testes que abrem páginas).
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const TYPES = {
	'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
	'.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};

/** Todas as páginas de dist/. */
export const paths = readdirSync('dist', { recursive: true })
	.map((f) => f.replaceAll('\\', '/'))
	.filter((f) => f.endsWith('.html'))
	.map((f) => `/${f.replace(/index\.html$/, '')}`);

/** O país é o que a Cloudflare informaria em /cdn-cgi/trace. Um servidor para cada um: assim, os testes rodam juntos. */
const serve = async (country) => {
	const server = createServer(async (request, response) => {
		const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
		if (path === '/cdn-cgi/trace') return response.end(`loc=${country}\n`);
		try {
			const file = join('dist', path.endsWith('/') ? `${path}index.html` : path);
			const body = await readFile(file);
			response.writeHead(200, {
				'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
				// As páginas dividem fontes, imagens e scripts
				...(!file.endsWith('.html') && { 'cache-control': 'max-age=3600' }),
			}).end(body);
		} catch {
			response.writeHead(404).end();
		}
	});
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
	return { url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
};

const CHROME = [
	process.env.CHROME_PATH,
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	'/usr/bin/google-chrome',
	'/usr/bin/chromium',
].find((path) => path && existsSync(path));

/** O quanto o Chrome pode demorar para responder a um comando. */
const ANSWER = 30_000;
/** E para abrir. */
const OPEN = 20_000;

const launch = async () => {
	if (!CHROME) throw new Error('Chrome não encontrado. Indique o caminho na variável CHROME_PATH.');
	const profile = mkdtempSync(join(tmpdir(), 'enyaone-test-'));
	const chrome = spawn(CHROME, [
		'--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
		// Abas em segundo plano na mesma velocidade, e nada do Chrome além das páginas
		'--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
		'--disable-extensions', '--disable-component-update', '--disable-background-networking', '--disable-sync',
		// Nada sai do computador: sem YouTube, anúncios ou Analytics
		'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
		// Nas máquinas do GitHub, a sandbox do Chrome nem sempre está disponível. Só abrimos as nossas páginas.
		...(process.env.CI ? ['--no-sandbox'] : []),
		'about:blank',
	], { stdio: ['ignore', 'ignore', 'pipe'] });
	const exited = new Promise((resolve) => chrome.once('exit', resolve));
	// Se o teste parar no meio, o Chrome não fica aberto
	process.once('exit', () => chrome.kill());

	const endpoint = await new Promise((resolve, reject) => {
		let log = '';
		const timer = setTimeout(() => {
			chrome.kill('SIGKILL');
			chrome.stderr.destroy();
			rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
			reject(new Error(`O Chrome não abriu em ${OPEN / 1000} s:\n${log}`));
		}, OPEN);
		chrome.stderr.on('data', (chunk) => {
			log += chunk;
			const found = log.match(/DevTools listening on (ws:\S+)/);
			if (found) { clearTimeout(timer); resolve(found[1]); }
		});
	});
	const socket = new WebSocket(endpoint);
	await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });

	let id = 0;
	const pending = new Map();
	const listeners = new Set();
	socket.onmessage = ({ data }) => {
		const message = JSON.parse(data);
		if (!message.id) return listeners.forEach((listener) => listener(message));
		const command = pending.get(message.id);
		if (!command) return; // respondeu depois do prazo
		if (message.error) command.reject(new Error(message.error.message));
		else command.resolve(message.result);
	};
	// Se o Chrome cair ou parar de responder, o teste falha em vez de esperar para sempre
	let closed = false;
	socket.onclose = () => {
		closed = true;
		for (const { reject } of pending.values()) reject(new Error('O Chrome fechou no meio do teste'));
	};
	const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
		if (closed) return reject(new Error('O Chrome já fechou'));
		const own = ++id;
		const settle = (finish) => (value) => { clearTimeout(timer); pending.delete(own); finish(value); };
		const timer = setTimeout(() => pending.get(own).reject(new Error(`O Chrome não respondeu a ${method} em ${ANSWER / 1000} s`)), ANSWER);
		pending.set(own, { resolve: settle(resolve), reject: settle(reject) });
		socket.send(JSON.stringify({ id: own, method, params, sessionId }));
	});

	/** Uma aba com cookies próprios. `errors` guarda os erros de JavaScript da página aberta. */
	const newTab = async () => {
		const { browserContextId } = await send('Target.createBrowserContext');
		const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
		const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
		const command = (method, params) => send(method, params, sessionId);
		const tab = {
			errors: [],
			resize: (width) => command('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 800 }),
			colorScheme: (value) => command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] }),
			timezone: (timezoneId) => command('Emulation.setTimezoneOverride', { timezoneId }),
			async open(url) {
				tab.errors = [];
				let listener;
				const loaded = new Promise((resolve, reject) => {
					const timer = setTimeout(() => reject(new Error(`${url} não terminou de carregar`)), 15000);
					listener = (m) => {
						if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { clearTimeout(timer); resolve(); }
					};
					listeners.add(listener);
				});
				try {
					await command('Page.navigate', { url });
					await loaded;
				} finally {
					listeners.delete(listener);
				}
			},
			async run(expression) {
				const { result, exceptionDetails } = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
				if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
				return result.value;
			},
			/** Aperta Tab ou Enter, como no teclado. */
			async press(key, { shift = false } = {}) {
				const event = { key, code: key, windowsVirtualKeyCode: key === 'Tab' ? 9 : 13, modifiers: shift ? 8 : 0 };
				await command('Input.dispatchKeyEvent', { type: 'keyDown', ...event, ...(key === 'Enter' && { text: '\r' }) });
				await command('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
			},
			/** Espera a condição valer, por até 5 segundos. */
			async until(expression) {
				for (let i = 0; i < 50; i++) {
					if (await tab.run(`Boolean(${expression})`)) return true;
					await new Promise((resolve) => setTimeout(resolve, 100));
				}
				return false;
			},
		};
		listeners.add((m) => {
			if (m.sessionId === sessionId && m.method === 'Runtime.exceptionThrown') {
				const { exceptionDetails: e } = m.params;
				tab.errors.push(e.exception?.description ?? e.text);
			}
		});
		await command('Page.enable');
		await command('Runtime.enable');
		return tab;
	};

	const close = async () => {
		await send('Browser.close').catch(() => {});
		const force = setTimeout(() => chrome.kill('SIGKILL'), 5000);
		await exited;
		clearTimeout(force);
		// O atualizador que o Chrome abre herda esta saída e prenderia o Node por minutos
		chrome.stderr.destroy();
		rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
	};
	return { newTab, close };
};

/** Abre o Chrome e um servidor para cada país: `urls.BR` é o site visto do Brasil. */
export const start = async (...countries) => {
	// Nas máquinas do GitHub, o Chrome às vezes não abre de primeira. Os servidores vêm depois: um que sobrasse prenderia o Node.
	const browser = await launch().catch(launch);
	const servers = await Promise.all(countries.map(serve));
	return {
		newTab: browser.newTab,
		urls: Object.fromEntries(countries.map((country, i) => [country, servers[i].url])),
		async close() {
			await browser.close();
			for (const server of servers) server.close();
		},
	};
};
