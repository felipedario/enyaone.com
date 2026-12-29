// Lê os relatórios do Google AdSense (só leitura). Antes do primeiro uso: node scripts/google.js login adsense
//
//   node scripts/adsense.js query --by DATE --days 28
//   node scripts/adsense.js query --by COUNTRY_NAME,PLATFORM_TYPE_NAME --limit 50
//   node scripts/adsense.js query --by AD_UNIT_NAME --filter "DOMAIN_NAME=@enyaone.com" --json
//
// --by: DATE, MONTH, DOMAIN_NAME, PAGE_URL, COUNTRY_NAME, PLATFORM_TYPE_NAME, AD_UNIT_NAME, AD_FORMAT_NAME... (sem --by, só o total).
// Sem --filter, os números são da conta inteira. Para só este site, use DOMAIN_NAME=@enyaone.com (contém), que inclui o www.
import { parseArgs } from 'node:util';
import { connect, daysAgo, positiveInteger, run, shiftDate } from './google.js';

const API = 'https://adsense.googleapis.com/v2';
const ACCOUNT = 'accounts/pub-6820018585261081'; // o mesmo de public/ads.txt
const METRICS = 'ESTIMATED_EARNINGS,PAGE_VIEWS,PAGE_VIEWS_RPM,IMPRESSIONS,CLICKS,IMPRESSIONS_CTR,ACTIVE_VIEW_VIEWABILITY';
const TEXT_TYPES = ['DIMENSION', 'HEADER_TYPE_UNSPECIFIED'];

const query = async (api, options) => {
	const { timeZone } = await api(`${API}/${ACCOUNT}`);
	const endDate = options.end ?? daysAgo(1, timeZone?.id);
	const startDate = options.start ?? shiftDate(endDate, 1 - positiveInteger('days', options.days));
	const dimensions = options.by?.split(',') ?? [];
	const metrics = options.metrics.split(',');

	const params = new URLSearchParams({ dateRange: 'CUSTOM', limit: positiveInteger('limit', options.limit) });
	for (const [name, date] of [['startDate', startDate], ['endDate', endDate]]) {
		const [year, month, day] = date.split('-').map(Number);
		params.set(`${name}.year`, year);
		params.set(`${name}.month`, month);
		params.set(`${name}.day`, day);
	}
	for (const name of dimensions) params.append('dimensions', name);
	for (const name of metrics) params.append('metrics', name);
	for (const filter of options.filter ?? []) params.append('filters', filter);
	if (dimensions.length) params.append('orderBy', ['DATE', 'WEEK', 'MONTH'].includes(dimensions[0]) ? `+${dimensions[0]}` : `-${metrics[0]}`);

	const report = await api(`${API}/${ACCOUNT}/reports:generate?${params}`);
	const toRow = ({ cells }) => Object.fromEntries(report.headers.map(({ name, type }, index) => {
		const value = cells[index]?.value ?? '';
		return [name, TEXT_TYPES.includes(type) || value === '' ? value : Number(value)];
	}));
	return {
		account: ACCOUNT, startDate, endDate, currency: report.headers.find((header) => header.currencyCode)?.currencyCode,
		totalRows: Number(report.totalMatchedRows ?? 0), warnings: report.warnings ?? [],
		rows: (report.rows ?? []).map(toRow), totals: report.totals && toRow(report.totals),
	};
};

run(async () => {
	const { positionals: [command], values } = parseArgs({
		allowPositionals: true,
		options: {
			by: { type: 'string' }, metrics: { type: 'string', default: METRICS },
			days: { type: 'string', default: '28' }, start: { type: 'string' }, end: { type: 'string' },
			limit: { type: 'string', default: '50' }, filter: { type: 'string', multiple: true }, json: { type: 'boolean', default: false },
		},
	});
	if (command !== 'query') throw new Error('Use: node scripts/adsense.js query (exemplos no início do arquivo)');

	const result = await query(await connect('adsense'), values);
	if (values.json) return console.log(JSON.stringify(result, null, 2));
	console.log(`${result.account}, de ${result.startDate} a ${result.endDate}, em ${result.currency} (${result.rows.length} de ${result.totalRows} linhas)`);
	for (const warning of result.warnings) console.log(`Aviso: ${warning}`);
	console.table(result.rows);
	if (values.by && result.totals) console.table([result.totals]);
});
