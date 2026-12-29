// Lê os dados do Google Search Console (só leitura), só com o que o Node já traz.
// As credenciais ficam fora do repositório, em ~/.config/gsc: oauth-client.json (baixado do Google Cloud) e token.json (criado no login).
//
//   node scripts/gsc.js login
//   node scripts/gsc.js sites
//   node scripts/gsc.js query --by query,page --days 28 --limit 50
//   node scripts/gsc.js query --by date --start 2026-11-01 --end 2026-11-30 --json
//   node scripts/gsc.js query --by query --filter "page contains /watermark/" --filter "country equals bra"
//
// --by: query, page, country, device, date, searchAppearance (sem --by, só o total). --type: web, image, video, news, discover, googleNews.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const DIR = join(homedir(), '.config', 'gsc');
const CLIENT_FILE = join(DIR, 'oauth-client.json');
const TOKEN_FILE = join(DIR, 'token.json');
const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://www.googleapis.com/webmasters/v3';
const DOMAIN = 'enyaone.com';
const PAGE_SIZE = 25000;
const LOGIN_TIMEOUT = 9 * 60 * 1000;

const readJson = (file, hint) => {
	try {
		return JSON.parse(readFileSync(file, 'utf8'));
	} catch {
		throw new Error(`Não consegui ler ${file}. ${hint}`);
	}
};

const readClient = () => readJson(CLIENT_FILE, 'Baixe o cliente OAuth (App para computador) no Google Cloud.').installed;

const requestToken = async (params) => {
	const { client_id, client_secret } = readClient();
	const response = await fetch(TOKEN_URL, { method: 'POST', body: new URLSearchParams({ client_id, client_secret, ...params }) });
	const data = await response.json();
	if (!response.ok) {
		const hint = data.error === 'invalid_grant' ? ' Refaça o login: node scripts/gsc.js login' : '';
		throw new Error(`O Google recusou o login: ${data.error_description ?? data.error}.${hint}`);
	}
	return data;
};

const login = async () => {
	const verifier = randomBytes(32).toString('base64url');
	const state = randomBytes(16).toString('base64url');
	const server = createServer();
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
	const redirect_uri = `http://127.0.0.1:${server.address().port}`;

	const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
		client_id: readClient().client_id, redirect_uri, state, scope: SCOPE, response_type: 'code', access_type: 'offline', prompt: 'consent',
		code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
	})}`;
	console.log(`Autorize no navegador. Se ele não abrir, use este endereço:\n${url}`);
	if (process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore' }).on('error', () => {});

	let timer;
	try {
		const code = await new Promise((resolve, reject) => {
			timer = setTimeout(() => reject(new Error('O tempo para autorizar acabou.')), LOGIN_TIMEOUT);
			server.on('request', (request, response) => {
				const params = new URL(request.url, redirect_uri).searchParams;
				if (params.get('state') !== state) return response.writeHead(404).end();
				response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
				if (params.has('code')) {
					response.end('Autorização recebida. Pode fechar esta aba.');
					resolve(params.get('code'));
				} else {
					response.end('Não autorizado. Pode fechar esta aba.');
					reject(new Error(`Autorização negada: ${params.get('error')}`));
				}
			});
		});
		const { refresh_token } = await requestToken({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri });
		writeFileSync(TOKEN_FILE, JSON.stringify({ refresh_token }), { mode: 0o600 });
		chmodSync(TOKEN_FILE, 0o600);
		console.log(`Login concluído. Token salvo em ${TOKEN_FILE}`);
	} finally {
		clearTimeout(timer);
		server.close();
		server.closeAllConnections();
	}
};

const connect = async () => {
	const { refresh_token } = readJson(TOKEN_FILE, 'Faça o login: node scripts/gsc.js login');
	const { access_token } = await requestToken({ grant_type: 'refresh_token', refresh_token });
	return async (path, body) => {
		const response = await fetch(`${API}${path}`, {
			method: body ? 'POST' : 'GET',
			headers: { authorization: `Bearer ${access_token}`, 'content-type': 'application/json' },
			body: body && JSON.stringify(body),
		});
		const data = await response.json();
		if (!response.ok) throw new Error(`Search Console (${response.status}): ${data.error?.message}`);
		return data;
	};
};

const listSites = async (api) => (await api('/sites')).siteEntry ?? [];

/** A propriedade de domínio soma www, http e https; por isso vem antes da de prefixo de URL. */
const findSite = async (api) => {
	const urls = (await listSites(api)).filter((site) => site.permissionLevel !== 'siteUnverifiedUser').map((site) => site.siteUrl);
	const site = [`sc-domain:${DOMAIN}`, `https://www.${DOMAIN}/`, `https://${DOMAIN}/`].find((url) => urls.includes(url));
	if (!site) throw new Error(`Esta conta não tem acesso a ${DOMAIN} no Search Console. Propriedades: ${urls.join(', ') || 'nenhuma'}`);
	return site;
};

/** O Search Console conta os dias no horário da Califórnia. */
const daysAgo = (days) => new Date(Date.now() - days * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });

const shiftDate = (date, days) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10);

const parseFilter = (text) => {
	const [, dimension, operator, expression] = text.match(/^(\S+)\s+(\S+)\s+(.+)$/) ?? [];
	if (!expression) throw new Error(`Filtro inválido: "${text}". Exemplo: "page contains /watermark/"`);
	return { dimension, operator, expression };
};

const positiveInteger = (name, value) => {
	const number = Number(value);
	if (!Number.isInteger(number) || number < 1) throw new Error(`--${name} precisa ser um número inteiro maior que zero.`);
	return number;
};

const query = async (api, options) => {
	const limit = positiveInteger('limit', options.limit);
	const endDate = options.end ?? daysAgo(3);
	const startDate = options.start ?? shiftDate(endDate, 1 - positiveInteger('days', options.days));
	const dimensions = options.by?.split(',') ?? [];
	const siteUrl = options.site ?? await findSite(api);
	const request = { startDate, endDate, dimensions, type: options.type };
	if (options.filter) request.dimensionFilterGroups = [{ filters: options.filter.map(parseFilter) }];

	const rows = [];
	while (rows.length < limit) {
		const rowLimit = Math.min(PAGE_SIZE, limit - rows.length);
		const page = (await api(`/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`, { ...request, rowLimit, startRow: rows.length })).rows ?? [];
		rows.push(...page);
		if (page.length < rowLimit) break;
	}
	return {
		siteUrl, startDate, endDate,
		rows: rows.map(({ keys = [], clicks, impressions, ctr, position }) => ({
			...Object.fromEntries(dimensions.map((name, index) => [name, keys[index]])),
			clicks, impressions, ctr: `${(ctr * 100).toFixed(1)}%`, position: Number(position?.toFixed(1)),
		})),
	};
};

const main = async () => {
	const { positionals: [command], values } = parseArgs({
		allowPositionals: true,
		options: {
			by: { type: 'string' }, days: { type: 'string', default: '28' }, start: { type: 'string' }, end: { type: 'string' },
			limit: { type: 'string', default: '25' }, type: { type: 'string', default: 'web' }, site: { type: 'string' },
			filter: { type: 'string', multiple: true }, json: { type: 'boolean', default: false },
		},
	});
	if (command === 'login') return login();
	if (command === 'sites') return console.table(await listSites(await connect()));
	if (command !== 'query') throw new Error('Use: node scripts/gsc.js login | sites | query (exemplos no início do arquivo)');

	const result = await query(await connect(), values);
	if (values.json) return console.log(JSON.stringify(result, null, 2));
	console.log(`${result.siteUrl}, de ${result.startDate} a ${result.endDate}`);
	console.table(result.rows);
};

main().catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});
