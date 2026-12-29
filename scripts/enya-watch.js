// Uma vez por dia, neste Mac, abre uma janela se:
// - o enya.com mudou (o GitHub não serve para isso: recebe 403);
// - um vídeo ou link oficial do site publicado saiu do ar;
// - o canal oficial, enyatv, publicou um vídeo;
// - um site da lista references.json tem novidade.
// Para trocar um vídeo no site: npm run video -- <antigo> <novo>
//
//   node scripts/enya-watch.js install    instala e roda pela primeira vez
//   node scripts/enya-watch.js uninstall  remove tudo
//   node scripts/enya-watch.js            confere agora
//
// O macOS não deixa tarefas automáticas lerem a pasta Documentos. Por isso, o
// install copia os scripts para FOLDER; depois de mudá-los, instale de novo.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { checkLinks, compareEnyaCom, saveEnyaCom } from './official-links.js';
import { compareReferences, FOLDER, readState, writeState } from './references.js';
import { channelVideos, newVideos, videoInfo } from './videos.js';

const LABEL = 'com.enyaone.enya-watch';
const HOUR = 10;
const PLIST = join(homedir(), `Library/LaunchAgents/${LABEL}.plist`);
const DOMAIN = `gui/${process.getuid()}`;
const SITE = 'https://www.enyaone.com';
const REPORT = join(FOLDER, 'novidades.html');
const SILENT_DAYS = 7;
const DAY = 86_400_000;

/** Mostra uma janela com "Depois" e outro botão, que abre url. Devolve true se a pessoa abriu. Sem resposta, fecha sozinha. */
function alert(title, text, button, url) {
	const script = `on run argv
		set answer to display alert (item 1 of argv) message (item 2 of argv) buttons {"Depois", item 3 of argv} default button 2 giving up after (item 4 of argv as integer)
		return button returned of answer
	end run`;
	const seconds = process.env.ENYA_WATCH_SECONDS ?? String(4 * 3600);
	const opened = execFileSync('osascript', ['-e', script, title, text, button, seconds], { encoding: 'utf8' }).trim() === button;
	if (opened) execFileSync('open', [url]);
	return opened;
}

const getText = async (url) => {
	const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
	if (!response.ok) throw new Error(`${url}: resposta ${response.status}`);
	return response.text();
};

/** As páginas publicadas, não as do computador: é o que o visitante vê. */
async function livePages() {
	const urls = [...(await getText(`${SITE}/sitemap.xml`)).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
	const pages = [];
	await Promise.all(Array.from({ length: 4 }, async () => {
		for (let url; (url = urls.shift()); ) pages.push([new URL(url).pathname, await getText(url)]);
	}));
	return pages;
}

// Cada checagem devolve o que registrar. O estado só muda quando a pessoa abre o aviso; senão, ele volta amanhã.
const checks = {
	async 'enya.com'() {
		const { now, before, changed } = await compareEnyaCom();
		if (!changed.length) return `sem novidades: "${now.title}"`;
		const text = `Pode ser um anúncio!\n\nAntes: ${before.title}\nAgora: ${now.title}\n\n${now.description}`;
		if (alert('O enya.com mudou!', text, 'Abrir enya.com', 'https://www.enya.com/')) saveEnyaCom(now);
		return `MUDOU (${changed.join(', ')}): ${JSON.stringify(now)}`;
	},
	async 'links do site'() {
		const all = await checkLinks(await livePages());
		const broken = all.filter((item) => item.result === 'broken');
		// Muitos de uma vez é bloqueio do YouTube, não vídeo apagado.
		if (broken.length > all.length / 3) throw new Error(`${broken.length} de ${all.length} links falharam`);
		for (const { link, pages } of broken) {
			const song = pages[0].replace(/^\/video-|\//g, '').replaceAll('-', ' ');
			const text = `${link}\n\nEstá em: ${pages.join(', ')}`;
			if (link.includes('/watch?v=')) {
				alert('Um vídeo do site saiu do ar', `${text}\n\nAche outro e, na pasta do site, rode:\nnpm run video -- <antigo> <novo>`, 'Procurar no enyatv', `https://www.youtube.com/@enyatv/search?query=${encodeURIComponent(song)}`);
			} else {
				alert('Um link oficial saiu do ar', text, 'Abrir o link', link);
			}
		}
		return broken.length ? `FORA DO AR: ${broken.map((item) => item.link).join(' ')}` : `${all.length} conferidos`;
	},
	async 'canal enyatv'(state) {
		const ids = await channelVideos();
		const fresh = newVideos(ids, state.channel ?? ids);
		if (!fresh.length) {
			state.channel = ids;
			return `${ids.length} vídeos, nenhum novo`;
		}
		const titles = await Promise.all(fresh.map((id) => videoInfo(id).then(({ title }) => title, () => id)));
		if (alert('Vídeo novo no canal da Enya!', titles.join('\n'), 'Ver no YouTube', `https://www.youtube.com/watch?v=${fresh[0]}`)) state.channel = ids;
		return `NOVO: ${fresh.map((id, i) => `${id} ${titles[i]}`).join('; ')}`;
	},
	async 'sites de referência'(state) {
		const { marks, news, failures } = await compareReferences(state.references);
		const note = failures.length ? ` (não deu para ler: ${failures.map(({ name, reason }) => `${name}: ${reason}`).join('; ')})` : '';
		// Um site que para de responder não pode sumir em silêncio.
		const since = Object.fromEntries(failures.map(({ name }) => [name, state.failingSince?.[name] ?? new Date().toISOString()]));
		for (const { name, reason } of failures) {
			const days = Math.floor((Date.now() - Date.parse(since[name])) / DAY);
			if (days < SILENT_DAYS) continue;
			alert('Um site de referência parou de responder', `${name}: ${reason}, há ${days} dias. Se acabou, tire de scripts/references.json.`, 'Abrir o Enya One', SITE);
			since[name] = new Date().toISOString();
		}
		state.failingSince = since;
		if (!news.length) {
			state.references = marks;
			return `sem novidades${note}`;
		}
		const safe = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
		writeFileSync(REPORT, `<!doctype html><meta charset="utf-8"><title>Novidades sobre a Enya</title><body style="font:18px/1.6 sans-serif;max-width:40em;margin:2em auto"><h1>Novidades sobre a Enya</h1><ul>${news.map((item) =>
			`<li><strong>${safe(item.name)}</strong>: <a href="${safe(item.url)}">${safe(item.text)}</a>${item.page ? `. Confira <a href="${SITE}${item.page}">a sua página</a>` : ''}</li>`).join('')}</ul>`);
		if (alert('Novidades nos sites da Enya', news.map((item) => `${item.name}: ${item.text}`).join('\n'), 'Ver a lista', REPORT)) state.references = marks;
		return `NOVIDADES: ${news.map((item) => `${item.name}: ${item.text}`).join('; ')}${note}`;
	},
};

async function watch() {
	for (const [name, run] of Object.entries(checks)) {
		const state = readState();
		const original = structuredClone(state);
		state.lastOk ??= {};
		let result, failure;
		// Logo depois de ligar o Mac, a internet pode demorar.
		for (let attempt = 0; attempt < 3 && !result; attempt++) {
			if (attempt) await sleep(30_000);
			result = await run(state).catch((error) => { failure = error; });
		}
		console.log(`${new Date().toISOString()} ${name}: ${result ?? `não deu para conferir (${failure.message})`}`);
		state.lastOk[name] = result ? new Date().toISOString() : state.lastOk[name] ?? new Date().toISOString();
		const days = Math.floor((Date.now() - Date.parse(state.lastOk[name])) / DAY);
		if (days >= SILENT_DAYS) alert('Uma checagem da Enya parou', `"${name}" não funciona há ${days} dias: ${failure.message}`, 'Abrir o site', SITE);
		// Uma janela pode ficar horas aberta: grava só o que mudou aqui, sem apagar um "npm run compare -- --seen" feito nesse tempo.
		const changed = Object.entries(state).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(original[key]));
		writeState({ ...readState(), ...Object.fromEntries(changed) });
	}
}

const unload = () => {
	try { execFileSync('launchctl', ['bootout', `${DOMAIN}/${LABEL}`], { stdio: 'ignore' }); } catch { /* não estava instalado */ }
};

function install() {
	unload();
	mkdirSync(FOLDER, { recursive: true });
	for (const file of ['enya-watch.js', 'official-links.js', 'videos.js', 'references.js', 'references.json', 'enya-com.json']) {
		copyFileSync(new URL(file, import.meta.url), join(FOLDER, file));
	}
	writeFileSync(join(FOLDER, 'package.json'), '{ "type": "module" }\n');
	// O nvm guarda cada versão do Node em uma pasta: usa a de hoje ou, se ela sumir, a mais nova.
	writeFileSync(join(FOLDER, 'run.sh'), `#!/bin/sh
NODE="${process.execPath}"
[ -x "$NODE" ] || NODE=$(/bin/ls -t "$HOME"/.nvm/versions/node/*/bin/node /opt/homebrew/bin/node /usr/local/bin/node 2>/dev/null | head -1)
exec "$NODE" "${FOLDER}/enya-watch.js"
`);
	const log = join(FOLDER, 'log.txt');
	writeFileSync(PLIST, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key><string>${LABEL}</string>
	<key>ProgramArguments</key><array><string>/bin/sh</string><string>${join(FOLDER, 'run.sh')}</string></array>
	<key>StartCalendarInterval</key><dict><key>Hour</key><integer>${HOUR}</integer><key>Minute</key><integer>0</integer></dict>
	<key>RunAtLoad</key><true/>
	<key>StandardOutPath</key><string>${log}</string>
	<key>StandardErrorPath</key><string>${log}</string>
</dict>
</plist>
`);
	execFileSync('launchctl', ['bootstrap', DOMAIN, PLIST]);
	console.log(`Instalado: todo dia às ${HOUR}h e ao entrar no Mac. Registro em ${log}`);
}

function uninstall() {
	unload();
	rmSync(PLIST, { force: true });
	rmSync(FOLDER, { recursive: true, force: true });
	console.log('Removido.');
}

const command = process.argv[2] ?? 'watch';
const commands = { watch, install, uninstall };
if (!commands[command]) throw new Error(`Comando desconhecido: ${command}`);
await commands[command]();
