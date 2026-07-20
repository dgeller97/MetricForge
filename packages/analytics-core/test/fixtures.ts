import { datasetSchema, type Dataset, type Field, type VisualDefinition } from '../src';

function field(name: string, overrides: Partial<Field> = {}): Field {
  return {
    id: `field-${name}`,
    physicalName: name,
    displayName: name.replaceAll('_', ' '),
    physicalDataType: 'VARCHAR',
    semanticType: 'text',
    role: 'dimension',
    defaultAggregation: null,
    nullable: false,
    distinctCount: 6,
    nullCount: 0,
    nullPercentage: 0,
    minimum: null,
    maximum: null,
    average: null,
    standardDeviation: null,
    topValues: [],
    inferredIdentifierConfidence: 0,
    sampled: false,
    ...overrides,
  };
}

export const dataset: Dataset = datasetSchema.parse({
  schemaVersion: 1,
  id: 'dataset-1',
  name: 'Orders',
  sourceType: 'sample',
  internalTableName: 'mf_0123456789abcdef0123456789abcdef',
  fileFingerprint: 'deadbeefcafebabe',
  fileSize: 1024,
  rowCount: 100,
  columnCount: 6,
  loadedAt: '2026-01-01T00:00:00.000Z',
  declaredGrainFields: ['order_line_id'],
  profilingStatus: 'ready',
  fields: [
    field('region'),
    field('order_date', {
      physicalDataType: 'DATE',
      semanticType: 'date',
      role: 'date',
      distinctCount: 50,
    }),
    field('revenue', {
      physicalDataType: 'DOUBLE',
      semanticType: 'currency',
      role: 'measure',
      defaultAggregation: 'sum',
      average: 100,
    }),
    field('margin_percentage', {
      physicalDataType: 'DOUBLE',
      semanticType: 'percentage',
      role: 'measure',
      defaultAggregation: 'avg',
    }),
    field('order_total', {
      physicalDataType: 'DOUBLE',
      semanticType: 'currency',
      role: 'measure',
      defaultAggregation: 'sum',
    }),
    field('order_id', {
      role: 'identifier',
      distinctCount: 40,
      inferredIdentifierConfidence: 0.82,
    }),
  ],
});

export const visual: VisualDefinition = {
  schemaVersion: 1,
  id: 'visual-1',
  title: 'Revenue by region',
  chartType: 'bar',
  dimensions: ['region'],
  measures: [{ field: 'revenue', aggregation: 'sum' }],
  dateGrain: null,
  filters: [],
  sort: { field: 'revenue', direction: 'desc' },
  limit: 50,
  colorField: null,
  tooltipFields: [],
};
