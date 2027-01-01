// Confere as regras da conferência de fatos, sem usar a rede nem a cópia das fontes (scripts/facts.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { confirms, factsIn, plain } from '../scripts/facts.js';

test('as datas das fontes ficam como as do site', () => {
	for (const source of ['September 19, 1988', '1988-09-19', '19th September 1988', 'Sept. 19, 1988', 'Sep 19, 1988', '19 settembre 1988', '19 settembre del 1988', '{{Start date|1988|9|19}}', '{{start date|df=yes|1988|9|19}}', '[[19 September]] 1988', '<td>19&nbsp;September 1988</td>']) {
		assert.match(plain(source), /19 September 1988/, source);
	}
	// Dia e mês que não existem ficam como estavam
	assert.equal(plain('1988-19-09'), '1988-19-09');
});

test('os links da Wikipedia viram texto', () => {
	assert.equal(plain("by [[Roma Ryan|Roma]] and [[Nicky Ryan]]"), 'by Roma and Nicky Ryan');
});

test('datas, anos e quantidades são reconhecidos', () => {
	assert.deepEqual(factsIn('Released on 19 September 1988, it sold 11 million copies, 35,812 copies in a week, and spent 99 weeks there from 1988. £91 million.'),
		['19 September 1988', '11 million', '35,812 copies', '99 weeks', '1988', '£91 million']);
});

test('um fato só é confirmado pelo mesmo número', () => {
	assert.ok(confirms('sold 4,000,000 units', '4 million'));
	assert.ok(confirms('four, or 4 million, sold', '4,000,000 copies'));
	assert.ok(!confirms('sold 14 million', '4 million'));
	assert.ok(!confirms('on 19 September 1988', '9 September 1988'));
	assert.ok(!confirms('sold 1,350,000 copies', '350,000 copies'));
	assert.ok(!confirms('sold 4.5 million', '5 million'));
});
