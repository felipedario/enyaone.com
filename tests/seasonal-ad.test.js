// Confere a época do anúncio de álbuns (components/SeasonalAd.astro) em cada país e data.
// Roda o script da página pronta com data, fuso horário e página simulados.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const html = readFileSync('dist/pp/index.html', 'utf8');
const code = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('cyberMonday'));
const seasons = JSON.parse(code.match(/const seasons = (\{.*?\});\n/s)[1]);
const names = Object.fromEntries(Object.entries(seasons).map(([name, s]) => [s.short, name]));
const albums = [...html.matchAll(/\sdata-album="([^"]+)"/g)].map((m) => m[1]);
const script = new vm.Script(code);
// Um só para todos os dias: criar um contexto é a parte demorada
const context = vm.createContext({});

const ZONES = { us: 'America/New_York', ca: 'America/Toronto', uk: 'Europe/London', ie: 'Europe/Dublin', br: 'America/Sao_Paulo', fr: 'Europe/Paris', de: 'Europe/Berlin', es: 'Europe/Madrid', pl: 'Europe/Warsaw', se: 'Europe/Stockholm', pt: 'Europe/Lisbon', au: 'Australia/Sydney' };

const show = (country, year, month, day) => {
	const now = new Date(year, month - 1, day, 23, 30);
	class FakeDate extends Date {
		constructor(...args) {
			super(...(args.length ? args : [now]));
		}
	}
	const short = {};
	let grid = albums.map((album) => {
		const phrase = {};
		return { dataset: { album }, phrase, querySelector: () => phrase, remove() { grid = grid.filter((x) => x !== this); } };
	});
	const parts = {
		'.short': short,
		'.long': {},
		'.ad-grid': { get children() { return grid; }, append(item) { grid = [...grid.filter((x) => x !== item), item]; } },
	};
	const wrapper = {
		style: {},
		append() {},
		querySelector: () => ({ content: { cloneNode: () => ({ querySelector: (s) => parts[s] }) } }),
	};
	Object.assign(context, {
		Date: FakeDate,
		Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: ZONES[country] }) }) },
		document: { getElementById: () => wrapper, addEventListener() {} },
		matchMedia: () => ({ matches: false, addEventListener() {} }),
		location: { hostname: 'www.enyaone.com', search: '' },
		URLSearchParams,
	});
	script.runInContext(context);
	return { season: names[short.textContent], items: grid.filter((i) => i.phrase.textContent).length, visible: wrapper.style.display === 'block' };
};

// Datas conferidas no calendário: em 2027, Páscoa em 28 de março; em 2028, em 16 de abril.
const CASES = [
	['us', '2027-01-03', 'newyear'], ['us', '2027-01-20', 'winter'],
	['br', '2027-02-14', 'valentine'], ['us', '2027-02-15', 'winter'],
	['uk', '2027-02-15', 'mothersday'], ['uk', '2027-03-07', 'mothersday'], ['uk', '2027-03-08', 'stpatrick'],
	['uk', '2028-03-26', 'mothersday'], ['uk', '2028-03-27', 'spring'],
	['uk', '2028-03-10', 'mothersday'], ['ie', '2028-03-10', 'stpatrick'],
	['us', '2027-03-17', 'stpatrick'], ['us', '2027-03-18', 'spring'],
	['us', '2027-05-09', 'mothersday'], ['br', '2027-05-09', 'mothersday'], ['us', '2027-05-10', 'spring'],
	['uk', '2027-05-09', 'spring'], ['br', '2027-05-17', 'birthday'],
	['es', '2027-05-02', 'mothersday'], ['es', '2027-05-03', 'spring'], ['pt', '2027-05-02', 'mothersday'], ['pt', '2027-05-03', 'spring'], ['de', '2027-05-09', 'mothersday'],
	['pl', '2027-05-17', 'birthday'], ['pl', '2027-05-26', 'mothersday'], ['pl', '2027-05-27', 'spring'],
	['se', '2027-05-30', 'mothersday'], ['se', '2027-05-31', 'spring'],
	['fr', '2027-05-30', 'mothersday'], ['fr', '2027-05-31', 'spring'],
	// Em 2020, Pentecostes caiu no último domingo de maio
	['fr', '2020-06-07', 'mothersday'], ['fr', '2020-06-08', 'fathersday'],
	['fr', '2027-06-20', 'fathersday'], ['de', '2027-06-20', 'summer'],
	['us', '2027-06-20', 'fathersday'], ['br', '2027-06-20', 'winter'], ['us', '2027-06-21', 'summer'],
	['uk', '2027-09-15', 'autumn'],
	// Hemisfério sul: estações opostas
	['br', '2027-01-20', 'summer'], ['br', '2027-04-01', 'autumn'], ['br', '2027-09-15', 'spring'], ['br', '2027-12-10', 'christmas'],
	['au', '2027-01-20', 'summer'], ['au', '2027-07-15', 'winter'],
	['ca', '2027-10-11', 'thanksgiving'], ['ca', '2027-10-12', 'autumn'], ['uk', '2027-10-31', 'halloween'],
	['us', '2027-11-01', 'thanksgiving'], ['us', '2027-11-25', 'thanksgiving'], ['uk', '2027-11-01', 'christmas'],
	['us', '2027-11-26', 'blackfriday'], ['uk', '2027-11-29', 'blackfriday'], ['us', '2027-11-30', 'christmas'],
	['us', '2028-11-23', 'thanksgiving'], ['us', '2028-11-24', 'blackfriday'],
	['us', '2027-12-25', 'christmas'], ['us', '2027-12-26', 'newyear'],
];

test('cada data mostra a época certa', () => {
	const wrong = CASES
		.map(([country, date, expected]) => [country, date, expected, show(country, ...date.split('-').map(Number)).season])
		.filter(([, , expected, got]) => expected !== got)
		.map(([country, date, expected, got]) => `${country} ${date}: esperado ${expected}, veio ${got}`);
	assert.deepEqual(wrong, []);
});

test('todos os dias dos próximos quatro anos têm uma época com quatro álbuns', () => {
	const year = new Date().getFullYear();
	const wrong = [];
	const seen = new Set();
	for (const country of Object.keys(ZONES)) {
		for (let day = new Date(year, 0, 1); day.getFullYear() < year + 4; day.setDate(day.getDate() + 1)) {
			const { season, items, visible } = show(country, day.getFullYear(), day.getMonth() + 1, day.getDate());
			seen.add(season);
			if (!season || items !== 4 || !visible) wrong.push(`${country} ${day.toDateString()}: ${season}, ${items} álbuns`);
		}
	}
	assert.deepEqual(wrong.slice(0, 10), []);
	assert.deepEqual(Object.keys(seasons).filter((s) => !seen.has(s)), [], 'épocas que nunca aparecem');
});
