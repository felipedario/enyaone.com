// Confere o enya.com uma vez por dia neste Mac e abre uma janela se ele mudou.
// O GitHub não serve para isso: o enya.com responde 403 a ele.
//
//   node scripts/enya-watch.js install    instala e roda pela primeira vez
//   node scripts/enya-watch.js uninstall  remove tudo
//   node scripts/enya-watch.js            confere agora
//
// O macOS não deixa tarefas automáticas lerem a pasta Documentos. Por isso, o
// install copia os scripts para FOLDER; depois de mudá-los, instale de novo.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { compareEnyaCom, saveEnyaCom } from './official-links.js';

const LABEL = 'com.enyaone.enya-watch';
const HOUR = 10;
const FOLDER = join(homedir(), 'Library/Application Support/enyaone-watch');
const PLIST = join(homedir(), `Library/LaunchAgents/${LABEL}.plist`);
const DOMAIN = `gui/${process.getuid()}`;
const LAST_OK = new URL('./last-ok.txt', import.meta.url);
const SILENT_DAYS = 7;
const DAY = 86_400_000;

/** Mostra uma janela e diz se a pessoa clicou em "Abrir enya.com". Sem resposta, fecha sozinha. */
function alert(title, text) {
	const script = `on run argv
		set answer to display alert (item 1 of argv) message (item 2 of argv) buttons {"Depois", "Abrir enya.com"} default button 2 giving up after (item 3 of argv as integer)
		return button returned of answer
	end run`;
	const seconds = process.env.ENYA_WATCH_SECONDS ?? String(12 * 3600);
	return execFileSync('osascript', ['-e', script, title, text, seconds], { encoding: 'utf8' }).trim() === 'Abrir enya.com';
}

async function watch() {
	const log = (text) => console.log(`${new Date().toISOString()} ${text}`);
	let result, failure;
	// Logo depois de ligar o Mac, a internet pode demorar.
	for (let attempt = 0; attempt < 3 && !result; attempt++) {
		if (attempt) await sleep(30_000);
		result = await compareEnyaCom().catch((error) => { failure = error; });
	}
	if (!result) {
		log(`não deu para conferir: ${failure.message}`);
		if (!existsSync(LAST_OK)) writeFileSync(LAST_OK, new Date().toISOString());
		const days = Math.floor((Date.now() - Date.parse(readFileSync(LAST_OK, 'utf8'))) / DAY);
		if (days >= SILENT_DAYS && alert('O alarme do enya.com parou', `Faz ${days} dias que não consigo ler o site (${failure.message}).`)) {
			execFileSync('open', ['https://www.enya.com/']);
		}
		return;
	}
	writeFileSync(LAST_OK, new Date().toISOString());
	const { now, before, changed } = result;
	if (!changed.length) return log(`sem novidades: "${now.title}"`);
	log(`MUDOU (${changed.join(', ')}): ${JSON.stringify(now)}`);
	const text = `Pode ser um anúncio!\n\nAntes: ${before.title}\nAgora: ${now.title}\n\n${now.description}`;
	// Só guarda a versão nova quando a pessoa abre o site; senão, avisa de novo amanhã.
	if (alert('O enya.com mudou!', text)) {
		execFileSync('open', ['https://www.enya.com/']);
		saveEnyaCom(now);
	}
}

const unload = () => {
	try { execFileSync('launchctl', ['bootout', `${DOMAIN}/${LABEL}`], { stdio: 'ignore' }); } catch { /* não estava instalado */ }
};

function install() {
	unload();
	mkdirSync(FOLDER, { recursive: true });
	for (const file of ['enya-watch.js', 'official-links.js', 'enya-com.json']) {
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
