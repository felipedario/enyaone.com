// Login no Google, comum a gsc.js, ga.js e adsense.js (só leitura), só com o que o Node já traz.
// As credenciais ficam fora do repositório, em ~/.config/gsc. O AdSense está em outra conta do Google, com projeto próprio
// no Google Cloud; por isso cada conta tem o seu cliente OAuth (baixado de lá) e o seu token (criado no login):
//
//   node scripts/google.js login site      (Search Console e Analytics)
//   node scripts/google.js login adsense
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';

const DIR = join(homedir(), '.config', 'gsc');
const SCOPE_PREFIX = 'https://www.googleapis.com/auth/';
const ACCOUNTS = {
	site: { clientFile: join(DIR, 'oauth-client.json'), tokenFile: join(DIR, 'token.json'), scopes: ['webmasters.readonly', 'analytics.readonly'] },
	adsense: { clientFile: join(DIR, 'oauth-client-adsense.json'), tokenFile: join(DIR, 'token-adsense.json'), scopes: ['adsense.readonly'] },
};
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const LOGIN_TIMEOUT = 9 * 60 * 1000;

const readJson = (file, hint) => {
	try {
		return JSON.parse(readFileSync(file, 'utf8'));
	} catch {
		throw new Error(`Não consegui ler ${file}. ${hint}`);
	}
};

const readClient = (account) => readJson(ACCOUNTS[account].clientFile, 'Baixe o cliente OAuth (App para computador) no Google Cloud.').installed;

const loginHint = (account) => `Faça o login: node scripts/google.js login ${account}`;

const requestToken = async (account, params) => {
	const { client_id, client_secret } = readClient(account);
	const response = await fetch(TOKEN_URL, { method: 'POST', body: new URLSearchParams({ client_id, client_secret, ...params }) });
	const data = await response.json();
	if (!response.ok) {
		const hint = ['invalid_grant', 'unauthorized_client'].includes(data.error) ? ` ${loginHint(account)}` : '';
		throw new Error(`O Google recusou o login: ${data.error_description ?? data.error}.${hint}`);
	}
	return data;
};

const login = async (account) => {
	const { tokenFile, scopes } = ACCOUNTS[account];
	const verifier = randomBytes(32).toString('base64url');
	const state = randomBytes(16).toString('base64url');
	const server = createServer();
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
	const redirect_uri = `http://127.0.0.1:${server.address().port}`;

	const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
		client_id: readClient(account).client_id, redirect_uri, state, scope: scopes.map((name) => SCOPE_PREFIX + name).join(' '), response_type: 'code', access_type: 'offline', prompt: 'select_account consent',
		code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
	})}`;
	console.log(`Login "${account}" (${scopes.join(', ')}). Autorize no navegador. Se ele não abrir, use este endereço:\n${url}`);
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
		const { refresh_token, scope } = await requestToken(account, { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri });
		const missing = scopes.filter((name) => !scope.split(' ').includes(SCOPE_PREFIX + name));
		if (missing.length) throw new Error(`Faltou marcar na tela do Google: ${missing.join(', ')}. Faça o login de novo e marque todas as permissões.`);
		writeFileSync(tokenFile, JSON.stringify({ refresh_token }), { mode: 0o600 });
		chmodSync(tokenFile, 0o600);
		console.log(`Login concluído. Token salvo em ${tokenFile}`);
	} finally {
		clearTimeout(timer);
		server.close();
		server.closeAllConnections();
	}
};

/** Devolve a função que chama as APIs do Google com a conta indicada (site ou adsense): GET sem corpo, POST com corpo. */
export const connect = async (account) => {
	const { refresh_token } = readJson(ACCOUNTS[account].tokenFile, loginHint(account));
	const { access_token } = await requestToken(account, { grant_type: 'refresh_token', refresh_token });
	return async (url, body) => {
		const response = await fetch(url, {
			method: body ? 'POST' : 'GET',
			headers: { authorization: `Bearer ${access_token}`, 'content-type': 'application/json' },
			body: body && JSON.stringify(body),
		});
		const data = await response.json();
		if (response.ok) return data;
		const noScope = data.error?.details?.some((detail) => detail.reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT');
		throw new Error(`${new URL(url).host} (${response.status}): ${data.error?.message}${noScope ? ` ${loginHint(account)}` : ''}`);
	};
};

export const positiveInteger = (name, value) => {
	const number = Number(value);
	if (!Number.isInteger(number) || number < 1) throw new Error(`--${name} precisa ser um número inteiro maior que zero.`);
	return number;
};

/** Data no formato AAAA-MM-DD, tantos dias antes de hoje no fuso indicado. */
export const daysAgo = (days, timeZone) => new Date(Date.now() - days * 864e5).toLocaleDateString('en-CA', { timeZone });

export const shiftDate = (date, days) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10);

export const run = (main) => main().catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});

if (import.meta.main) {
	run(async () => {
		const [command, account] = process.argv.slice(2);
		if (command !== 'login' || !Object.hasOwn(ACCOUNTS, account ?? '')) throw new Error('Use: node scripts/google.js login site | adsense');
		await login(account);
	});
}
