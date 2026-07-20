import type {
  Aggregation,
  Dataset,
  Filter,
  MetricExpression,
  VisualDefinition,
} from '../domain/schemas';
import { visualDefinitionSchema } from '../domain/schemas';

const aggregationSql: Record<Aggregation, string> = {
  sum: 'SUM',
  avg: 'AVG',
  min: 'MIN',
  max: 'MAX',
  count: 'COUNT',
  countDistinct: 'COUNT',
};

export interface CompiledQuery {
  sql: string;
  displaySql: string;
  parameters: Array<string | number | boolean>;
  outputColumns: Array<{ alias: string; sourceField: string; role: 'dimension' | 'measure' }>;
  requiredSourceFields: string[];
  explanationSteps: string[];
  warnings: string[];
}

export interface CompiledFilterValueOptionsQuery {
  sql: string;
  parameters: [];
  field: string;
  limit: number;
}

export function quoteIdentifier(identifier: string): string {
  if (identifier.includes('\0')) throw new Error('Identifiers cannot contain null bytes.');
  return `"${identifier.replaceAll('"', '""')}"`;
}

function requireField(dataset: Dataset, name: string) {
  const field = dataset.fields.find((candidate) => candidate.physicalName === name);
  if (!field) throw new Error(`Unknown field: ${name}`);
  return field;
}

export function compileFilterValueOptionsQuery(
  dataset: Dataset,
  fieldName: string,
  limit = 250,
): CompiledFilterValueOptionsQuery {
  requireField(dataset, fieldName);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500)
    throw new Error('Filter value option limits must be an integer between 1 and 500.');
  const field = quoteIdentifier(fieldName);
  const table = quoteIdentifier(dataset.internalTableName);
  return {
    sql: `SELECT ${field} AS "value", COUNT(*) AS "count"
FROM ${table}
WHERE ${field} IS NOT NULL
GROUP BY 1
ORDER BY 2 DESC, 1 ASC
LIMIT ${limit}`,
    parameters: [],
    field: fieldName,
    limit,
  };
}

export function compileDateExpression(field: string, grain: VisualDefinition['dateGrain']): string {
  const quoted = quoteIdentifier(field);
  return grain ? `date_trunc('${grain}', ${quoted})` : quoted;
}

export function compileFilter(
  filter: Filter,
  dataset: Dataset,
  parameters: Array<string | number | boolean>,
): string {
  requireField(dataset, filter.field);
  const field = quoteIdentifier(filter.field);
  if (filter.operator === 'isNull') return `${field} IS NULL`;
  if (filter.operator === 'notNull') return `${field} IS NOT NULL`;
  if (filter.operator === 'between') {
    parameters.push(...filter.value);
    return `${field} BETWEEN ? AND ?`;
  }
  if (filter.operator === 'in') {
    parameters.push(...filter.value);
    return `${field} IN (${filter.value.map(() => '?').join(', ')})`;
  }
  const operators = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' } as const;
  if (!('value' in filter)) throw new Error(`Invalid filter operator: ${filter.operator}`);
  parameters.push(filter.value);
  return `${field} ${operators[filter.operator]} ?`;
}

export function compileMetricExpression(expression: MetricExpression, dataset: Dataset): string {
  switch (expression.type) {
    case 'field':
      requireField(dataset, expression.field);
      return quoteIdentifier(expression.field);
    case 'constant':
      if (!Number.isFinite(expression.value)) throw new Error('Metric constants must be finite.');
      return String(expression.value);
    case 'aggregate': {
      const inner = compileMetricExpression(expression.expression, dataset);
      if (expression.aggregation === 'countDistinct') return `COUNT(DISTINCT ${inner})`;
      return `${aggregationSql[expression.aggregation]}(${inner})`;
    }
    case 'binary': {
      if (expression.operator === 'divide')
        throw new Error('Unprotected division is not allowed; use safeDivide.');
      const operators = { add: '+', subtract: '-', multiply: '*' } as const;
      return `(${compileMetricExpression(expression.left, dataset)} ${operators[expression.operator]} ${compileMetricExpression(expression.right, dataset)})`;
    }
    case 'safeDivide':
      return `(${compileMetricExpression(expression.numerator, dataset)} / NULLIF(${compileMetricExpression(expression.denominator, dataset)}, 0))`;
  }
}

export function validateVisualDefinition(input: unknown, dataset: Dataset): VisualDefinition {
  const visual = visualDefinitionSchema.parse(input);
  const referenced = [
    ...visual.dimensions,
    ...visual.measures.map((measure) => measure.field),
    ...visual.filters.map((filter) => filter.field),
    ...visual.tooltipFields,
    ...(visual.colorField ? [visual.colorField] : []),
    ...(visual.sort ? [visual.sort.field] : []),
  ];
  referenced.forEach((field) => requireField(dataset, field));
  if (
    visual.chartType === 'kpi' &&
    (visual.dimensions.length > 0 || visual.measures.length !== 1)
  ) {
    throw new Error('KPI charts require exactly one measure and no dimensions.');
  }
  if (visual.chartType !== 'table' && visual.measures.length === 0)
    throw new Error('Select at least one measure.');
  return visual;
}

export function compileSort(sort: VisualDefinition['sort'], aliases: Map<string, string>): string {
  if (!sort) return '';
  const alias = aliases.get(sort.field);
  if (!alias) throw new Error(`Sort field is not selected: ${sort.field}`);
  return `ORDER BY ${quoteIdentifier(alias)} ${sort.direction.toUpperCase()}`;
}

export function compileVisualQuery(input: unknown, dataset: Dataset): CompiledQuery {
  const visual = validateVisualDefinition(input, dataset);
  const outputColumns: CompiledQuery['outputColumns'] = [];
  const aliases = new Map<string, string>();
  const select: string[] = [];
  visual.dimensions.forEach((name, index) => {
    const field = requireField(dataset, name);
    const alias = `dimension_${index + 1}`;
    aliases.set(name, alias);
    const isDate =
      field.role === 'date' || field.semanticType === 'date' || field.semanticType === 'datetime';
    select.push(
      `${isDate ? compileDateExpression(name, visual.dateGrain) : quoteIdentifier(name)} AS ${quoteIdentifier(alias)}`,
    );
    outputColumns.push({ alias, sourceField: name, role: 'dimension' });
  });
  visual.measures.forEach((measure, index) => {
    requireField(dataset, measure.field);
    const alias = `measure_${index + 1}`;
    aliases.set(measure.field, alias);
    const source = quoteIdentifier(measure.field);
    const expression =
      measure.aggregation === 'countDistinct'
        ? `COUNT(DISTINCT ${source})`
        : `${aggregationSql[measure.aggregation]}(${measure.aggregation === 'count' ? '*' : source})`;
    select.push(`${expression} AS ${quoteIdentifier(alias)}`);
    outputColumns.push({ alias, sourceField: measure.field, role: 'measure' });
  });
  if (select.length === 0) throw new Error('Select at least one field.');
  const parameters: Array<string | number | boolean> = [];
  const filters = visual.filters.map((filter) => compileFilter(filter, dataset, parameters));
  const groupBy =
    visual.dimensions.length > 0 && visual.measures.length > 0
      ? `GROUP BY ${visual.dimensions.map((_, index) => index + 1).join(', ')}`
      : '';
  const sql = [
    `SELECT ${select.join(',\n       ')}`,
    `FROM ${quoteIdentifier(dataset.internalTableName)}`,
    filters.length > 0 ? `WHERE ${filters.join('\n  AND ')}` : '',
    groupBy,
    compileSort(visual.sort, aliases),
    `LIMIT ${visual.limit}`,
  ]
    .filter(Boolean)
    .join('\n');
  const requiredSourceFields = [
    ...new Set([
      ...visual.dimensions,
      ...visual.measures.map((measure) => measure.field),
      ...visual.filters.map((filter) => filter.field),
    ]),
  ];
  const explanations = [
    ...visual.measures.map(
      (measure) =>
        `${measure.aggregation === 'countDistinct' ? 'Count distinct' : measure.aggregation.toUpperCase()} ${requireField(dataset, measure.field).displayName}`,
    ),
    ...(visual.dimensions.length
      ? [
          `Group by ${visual.dimensions.map((name) => requireField(dataset, name).displayName).join(', ')}`,
        ]
      : []),
    ...(visual.filters.length
      ? [`Apply ${visual.filters.length} validated filter${visual.filters.length === 1 ? '' : 's'}`]
      : []),
    `Return at most ${visual.limit.toLocaleString()} rows`,
  ];
  return {
    sql,
    displaySql: `-- DuckDB SQL dialect\n${sql}`,
    parameters,
    outputColumns,
    requiredSourceFields,
    explanationSteps: explanations,
    warnings: [],
  };
}
