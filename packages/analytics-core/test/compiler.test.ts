import {
  compileDateExpression,
  compileFilter,
  compileFilterValueOptionsQuery,
  compileMetricExpression,
  compileVisualQuery,
  quoteIdentifier,
} from '../src';
import { dataset, visual } from './fixtures';

describe('query compiler', () => {
  it('quotes identifiers including embedded quotes', () => {
    expect(quoteIdentifier('order "value"')).toBe('"order ""value"""');
    expect(() => quoteIdentifier('bad\0field')).toThrow(/null bytes/);
  });

  it('compiles stable grouped SQL and sorting', () => {
    const result = compileVisualQuery(visual, dataset);
    expect(result.sql).toContain('SUM("revenue") AS "measure_1"');
    expect(result.sql).toContain('GROUP BY 1');
    expect(result.sql).toContain('ORDER BY "measure_1" DESC');
    expect(result.requiredSourceFields).toEqual(['region', 'revenue']);
  });

  it.each([
    ['sum', 'SUM("revenue")'],
    ['avg', 'AVG("revenue")'],
    ['min', 'MIN("revenue")'],
    ['max', 'MAX("revenue")'],
    ['count', 'COUNT(*)'],
    ['countDistinct', 'COUNT(DISTINCT "revenue")'],
  ] as const)('supports %s', (aggregation, sql) => {
    expect(
      compileVisualQuery({ ...visual, measures: [{ field: 'revenue', aggregation }] }, dataset).sql,
    ).toContain(sql);
  });

  it('binds filter values instead of interpolating them', () => {
    const injection = "West'); DROP TABLE orders; --";
    const result = compileVisualQuery(
      { ...visual, filters: [{ field: 'region', operator: 'eq', value: injection }] },
      dataset,
    );
    expect(result.sql).toContain('"region" = ?');
    expect(result.sql).not.toContain(injection);
    expect(result.parameters).toEqual([injection]);
  });

  it('compiles a validated and bounded filter-value dropdown query', () => {
    const result = compileFilterValueOptionsQuery(dataset, 'region', 100);
    expect(result.sql).toContain('SELECT "region" AS "value", COUNT(*) AS "count"');
    expect(result.sql).toContain(`FROM "${dataset.internalTableName}"`);
    expect(result.sql).toContain('WHERE "region" IS NOT NULL');
    expect(result.sql).toContain('LIMIT 100');
    expect(result.parameters).toEqual([]);
    expect(() => compileFilterValueOptionsQuery(dataset, 'missing')).toThrow(/Unknown field/);
    expect(() => compileFilterValueOptionsQuery(dataset, 'region', 501)).toThrow(/between 1 and 500/);
  });

  it('compiles inclusion, ranges, and null filters', () => {
    const parameters: Array<string | number | boolean> = [];
    expect(
      compileFilter(
        { field: 'revenue', operator: 'between', value: [10, 20] },
        dataset,
        parameters,
      ),
    ).toBe('"revenue" BETWEEN ? AND ?');
    expect(
      compileFilter(
        { field: 'region', operator: 'in', value: ['West', 'East'] },
        dataset,
        parameters,
      ),
    ).toBe('"region" IN (?, ?)');
    expect(compileFilter({ field: 'region', operator: 'notNull' }, dataset, parameters)).toBe(
      '"region" IS NOT NULL',
    );
    expect(parameters).toEqual([10, 20, 'West', 'East']);
  });

  it('rejects unknown fields and invalid operators', () => {
    expect(() => compileVisualQuery({ ...visual, dimensions: ['missing'] }, dataset)).toThrow(
      /Unknown field/,
    );
    expect(() =>
      compileVisualQuery(
        { ...visual, filters: [{ field: 'region', operator: 'containsSql', value: 'x' }] },
        dataset,
      ),
    ).toThrow();
  });

  it('compiles date grains', () => {
    expect(compileDateExpression('order_date', 'quarter')).toBe(
      'date_trunc(\'quarter\', "order_date")',
    );
    expect(
      compileVisualQuery({ ...visual, dimensions: ['order_date'], dateGrain: 'month' }, dataset)
        .sql,
    ).toContain('date_trunc(\'month\', "order_date")');
  });

  it('compiles protected metric expressions and rejects raw division', () => {
    expect(
      compileMetricExpression(
        {
          type: 'safeDivide',
          numerator: {
            type: 'aggregate',
            aggregation: 'sum',
            expression: { type: 'field', field: 'revenue' },
          },
          denominator: { type: 'constant', value: 2 },
        },
        dataset,
      ),
    ).toBe('(SUM("revenue") / NULLIF(2, 0))');
    expect(() =>
      compileMetricExpression(
        {
          type: 'binary',
          operator: 'divide',
          left: { type: 'field', field: 'revenue' },
          right: { type: 'constant', value: 2 },
        },
        dataset,
      ),
    ).toThrow(/safeDivide/);
  });
});
