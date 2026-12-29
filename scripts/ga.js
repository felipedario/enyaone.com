// Lê os dados do Google Analytics 4 (só leitura). Antes do primeiro uso: node scripts/google.js login site
//
//   node scripts/ga.js query --by pagePath --metrics screenPageViews,activeUsers --days 28 --limit 50
//   node scripts/ga.js query --by sessionDefaultChannelGroup --metrics sessions,engagementRate
//   node scripts/ga.js query --by eventName --metrics eventCount --filter "eventName contains amazon"
//   node scripts/ga.js fields placement
//
// fields lista as dimensões e métricas que existem na propriedade, incluindo as personalizadas (customEvent:...).
// --filter: "dimensão operador valor", com os operadores equals, contains, starts e regex. O resultado vem ordenado pela primeira métrica.
import { parseArgs } from 'node:util';
import { connect, positiveInteger, run } from './google.js';

const ADMIN = 'https://analyticsadmin.googleapis.com/v1beta';
const DATA = 'https://analyticsdata.googleapis.com/v1beta';
const MEASUREMENT_ID = 'G-DGJ1308PT5'; // o mesmo de src/lib/analytics.ts
const PAGE_SIZE = 100000;
const OPERATORS = { equals: 'EXACT', contains: 'CONTAINS', starts: 'BEGINS_WITH', regex: 'PARTIAL_REGEXP' };

const listAll = async (api, url, key) => {
	const items = [];
	let pageToken = '';
	do {
		const page = await api(`${url}?${new URLSearchParams({ pageSize: '200', pageToken })}`);
		items.push(...(page[key] ?? []));
		pageToken = page.nextPageToken ?? '';
	} while (pageToken);
	return items;
};

/** A propriedade do site é a que tem o fluxo com o ID de medição usado nas páginas. */
const findProperty = async (api) => {
	const accounts = await listAll(api, `${ADMIN}/accountSummaries`, 'accountSummaries');
	const properties = accounts.flatMap((account) => account.propertySummaries ?? []);
	const matches = await Promise.all(properties.map(async ({ property }) => {
		const streams = await listAll(api, `${ADMIN}/${property}/dataStreams`, 'dataStreams');
		return streams.some((stream) => stream.webStreamData?.measurementId === MEASUREMENT_ID);
	}));
	const found = properties[matches.indexOf(true)];
	if (!found) throw new Error(`Esta conta não tem acesso à propriedade ${MEASUREMENT_ID}. Propriedades: ${properties.map((item) => item.displayName).join(', ') || 'nenhuma'}`);
	return found;
};

const parseFilter = (text) => {
	const [, fieldName, operator, value] = text.match(/^(\S+)\s+(\S+)\s+(.+)$/) ?? [];
	if (!OPERATORS[operator]) throw new Error(`Filtro inválido: "${text}". Exemplo: "pagePath contains watermark". Operadores: ${Object.keys(OPERATORS).join(', ')}`);
	return { filter: { fieldName, stringFilter: { matchType: OPERATORS[operator], value } } };
};

const query = async (api, { property, displayName }, options) => {
	const limit = positiveInteger('limit', options.limit);
	const dimensions = options.by?.split(',') ?? [];
	const metrics = options.metrics.split(',');
	// "yesterday" e "NdaysAgo" seguem o fuso da propriedade.
	const range = { startDate: options.start ?? `${positiveInteger('days', options.days)}daysAgo`, endDate: options.end ?? 'yesterday' };
	const request = {
		dateRanges: [range],
		dimensions: dimensions.map((name) => ({ name })),
		metrics: metrics.map((name) => ({ name })),
		orderBys: [dimensions[0] === 'date' ? { dimension: { dimensionName: 'date' } } : { metric: { metricName: metrics[0] }, desc: true }],
	};
	if (options.filter) request.dimensionFilter = { andGroup: { expressions: options.filter.map(parseFilter) } };

	const rows = [];
	let report;
	do {
		report = await api(`${DATA}/${property}:runReport`, { ...request, limit: Math.min(PAGE_SIZE, limit - rows.length), offset: rows.length });
		rows.push(...(report.rows ?? []));
	} while (report.rows?.length && rows.length < Math.min(limit, report.rowCount));

	return {
		property: `${displayName} (${property})`, ...range, totalRows: report.rowCount ?? 0,
		// O Google oculta linhas com poucos usuários; sem este aviso, a soma pareceria completa.
		dataHidden: report.metadata?.subjectToThresholding ?? false,
		rows: rows.map(({ dimensionValues = [], metricValues }) => ({
			...Object.fromEntries(dimensions.map((name, index) => [name, dimensionValues[index].value])),
			...Object.fromEntries(metrics.map((name, index) => [name, Number(Number(metricValues[index].value).toFixed(4))])),
		})),
	};
};

run(async () => {
	const { positionals: [command, search = ''], values } = parseArgs({
		allowPositionals: true,
		options: {
			by: { type: 'string' }, metrics: { type: 'string', default: 'activeUsers,sessions,screenPageViews,engagementRate' },
			days: { type: 'string', default: '28' }, start: { type: 'string' }, end: { type: 'string' },
			limit: { type: 'string', default: '25' }, filter: { type: 'string', multiple: true }, json: { type: 'boolean', default: false },
		},
	});
	if (!['query', 'fields'].includes(command)) throw new Error('Use: node scripts/ga.js query | fields (exemplos no início do arquivo)');
	const api = await connect('site');
	const property = await findProperty(api);

	if (command === 'fields') {
		const { dimensions, metrics } = await api(`${DATA}/${property.property}/metadata`);
		const list = (items, kind) => items.map(({ apiName, uiName }) => ({ kind, apiName, uiName }));
		const fields = [...list(dimensions, 'dimensão'), ...list(metrics, 'métrica')];
		return console.table(fields.filter((field) => `${field.apiName} ${field.uiName}`.toLowerCase().includes(search.toLowerCase())));
	}

	const result = await query(api, property, values);
	if (values.json) return console.log(JSON.stringify(result, null, 2));
	console.log(`${result.property}, de ${result.startDate} a ${result.endDate} (${result.rows.length} de ${result.totalRows} linhas)`);
	if (result.dataHidden) console.log('Aviso: o Google ocultou linhas com poucos usuários.');
	console.table(result.rows);
});
