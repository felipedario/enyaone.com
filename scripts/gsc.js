// Lê os dados do Google Search Console (só leitura). Antes do primeiro uso: node scripts/google.js login site
//
//   node scripts/gsc.js sites
//   node scripts/gsc.js query --by query,page --days 28 --limit 50
//   node scripts/gsc.js query --by date --start 2026-11-01 --end 2026-11-30 --json
//   node scripts/gsc.js query --by query --filter "page contains /watermark/" --filter "country equals bra"
//
// --by: query, page, country, device, date, searchAppearance (sem --by, só o total). --type: web, image, video, news, discover, googleNews.
import { parseArgs } from 'node:util';
import { connect, daysAgo, positiveInteger, run, shiftDate } from './google.js';

const API = 'https://www.googleapis.com/webmasters/v3';
const DOMAIN = 'enyaone.com';
const PAGE_SIZE = 25000;

const listSites = async (api) => (await api(`${API}/sites`)).siteEntry ?? [];

/** A propriedade com www vem primeiro: a de domínio só tem dados desde 23/12/2026, e as sem www ou sem https não recebem visitas. */
const findSite = async (api) => {
	const urls = (await listSites(api)).filter((site) => site.permissionLevel !== 'siteUnverifiedUser').map((site) => site.siteUrl);
	const site = [`https://www.${DOMAIN}/`, `sc-domain:${DOMAIN}`].find((url) => urls.includes(url));
	if (!site) throw new Error(`Esta conta não tem acesso a ${DOMAIN} no Search Console. Propriedades: ${urls.join(', ') || 'nenhuma'}`);
	return site;
};

const parseFilter = (text) => {
	const [, dimension, operator, expression] = text.match(/^(\S+)\s+(\S+)\s+(.+)$/) ?? [];
	if (!expression) throw new Error(`Filtro inválido: "${text}". Exemplo: "page contains /watermark/"`);
	return { dimension, operator, expression };
};

const query = async (api, options) => {
	const limit = positiveInteger('limit', options.limit);
	const endDate = options.end ?? daysAgo(3, 'America/Los_Angeles'); // o Search Console conta os dias no horário da Califórnia
	const startDate = options.start ?? shiftDate(endDate, 1 - positiveInteger('days', options.days));
	const dimensions = options.by?.split(',') ?? [];
	const siteUrl = options.site ?? await findSite(api);
	const request = { startDate, endDate, dimensions, type: options.type };
	if (options.filter) request.dimensionFilterGroups = [{ filters: options.filter.map(parseFilter) }];

	const rows = [];
	while (rows.length < limit) {
		const rowLimit = Math.min(PAGE_SIZE, limit - rows.length);
		const page = (await api(`${API}/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`, { ...request, rowLimit, startRow: rows.length })).rows ?? [];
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
	if (command === 'sites') return console.table(await listSites(await connect('site')));
	if (command !== 'query') throw new Error('Use: node scripts/gsc.js sites | query (exemplos no início do arquivo)');

	const result = await query(await connect('site'), values);
	if (values.json) return console.log(JSON.stringify(result, null, 2));
	console.log(`${result.siteUrl}, de ${result.startDate} a ${result.endDate}`);
	console.table(result.rows);
};

run(main);
