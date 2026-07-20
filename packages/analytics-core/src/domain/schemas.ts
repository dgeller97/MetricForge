import { z } from 'zod';

export const semanticTypeSchema = z.enum([
  'text',
  'number',
  'currency',
  'percentage',
  'date',
  'datetime',
  'boolean',
  'duration',
  'count',
]);
export const fieldRoleSchema = z.enum(['dimension', 'measure', 'identifier', 'date', 'hidden']);
export const aggregationSchema = z.enum(['sum', 'avg', 'min', 'max', 'count', 'countDistinct']);
export const chartTypeSchema = z.enum(['bar', 'line', 'scatter', 'kpi', 'table']);
export const dateGrainSchema = z.enum(['day', 'week', 'month', 'quarter', 'year']);

export const topValueSchema = z.object({
  value: z.string(),
  count: z.number().int().nonnegative(),
});

export const fieldSchema = z.object({
  id: z.string().min(1),
  physicalName: z.string().min(1),
  displayName: z.string().min(1),
  physicalDataType: z.string().min(1),
  semanticType: semanticTypeSchema,
  role: fieldRoleSchema,
  defaultAggregation: aggregationSchema.nullable(),
  nullable: z.boolean(),
  distinctCount: z.number().int().nonnegative(),
  nullCount: z.number().int().nonnegative(),
  nullPercentage: z.number().min(0).max(1),
  minimum: z.union([z.string(), z.number()]).nullable(),
  maximum: z.union([z.string(), z.number()]).nullable(),
  average: z.number().nullable(),
  standardDeviation: z.number().nullable(),
  topValues: z.array(topValueSchema),
  inferredIdentifierConfidence: z.number().min(0).max(1),
  sampled: z.boolean().default(false),
});

export const datasetSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  name: z.string().min(1).max(160),
  sourceType: z.enum(['sample', 'csv', 'parquet']),
  internalTableName: z.string().regex(/^mf_[a-f0-9]{32}$/),
  fileFingerprint: z.string().min(8),
  fileSize: z.number().int().nonnegative(),
  rowCount: z.number().int().nonnegative(),
  columnCount: z.number().int().nonnegative(),
  loadedAt: z.string().datetime(),
  fields: z.array(fieldSchema),
  declaredGrainFields: z.array(z.string()),
  profilingStatus: z.enum(['pending', 'profiling', 'ready', 'error']),
});

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);
export const filterSchema = z.discriminatedUnion('operator', [
  z.object({
    field: z.string(),
    operator: z.enum(['eq', 'neq', 'gt', 'gte', 'lt', 'lte']),
    value: scalarSchema,
  }),
  z.object({
    field: z.string(),
    operator: z.literal('between'),
    value: z.tuple([scalarSchema, scalarSchema]),
  }),
  z.object({
    field: z.string(),
    operator: z.literal('in'),
    value: z.array(scalarSchema).min(1).max(100),
  }),
  z.object({ field: z.string(), operator: z.enum(['isNull', 'notNull']) }),
]);

export const visualMeasureSchema = z.object({
  field: z.string().min(1),
  aggregation: aggregationSchema,
});

export const visualDefinitionSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  title: z.string().min(1).max(160),
  chartType: chartTypeSchema,
  dimensions: z.array(z.string()).max(2),
  measures: z.array(visualMeasureSchema).max(4),
  dateGrain: dateGrainSchema.nullable(),
  filters: z.array(filterSchema).max(20),
  sort: z.object({ field: z.string(), direction: z.enum(['asc', 'desc']) }).nullable(),
  limit: z.number().int().min(1).max(10_000),
  colorField: z.string().nullable(),
  tooltipFields: z.array(z.string()).max(12),
});

export const expressionSchema: z.ZodType<MetricExpression> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('field'), field: z.string() }),
    z.object({ type: z.literal('constant'), value: z.number() }),
    z.object({
      type: z.literal('aggregate'),
      aggregation: aggregationSchema,
      expression: expressionSchema,
    }),
    z.object({
      type: z.literal('binary'),
      operator: z.enum(['add', 'subtract', 'multiply', 'divide']),
      left: expressionSchema,
      right: expressionSchema,
    }),
    z.object({
      type: z.literal('safeDivide'),
      numerator: expressionSchema,
      denominator: expressionSchema,
    }),
  ]),
);

export type MetricExpression =
  | { type: 'field'; field: string }
  | { type: 'constant'; value: number }
  | {
      type: 'aggregate';
      aggregation: z.infer<typeof aggregationSchema>;
      expression: MetricExpression;
    }
  | {
      type: 'binary';
      operator: 'add' | 'subtract' | 'multiply' | 'divide';
      left: MetricExpression;
      right: MetricExpression;
    }
  | { type: 'safeDivide'; numerator: MetricExpression; denominator: MetricExpression };

export type Field = z.infer<typeof fieldSchema>;
export type Dataset = z.infer<typeof datasetSchema>;
export type Filter = z.infer<typeof filterSchema>;
export type VisualDefinition = z.infer<typeof visualDefinitionSchema>;
export type Aggregation = z.infer<typeof aggregationSchema>;
export type ChartType = z.infer<typeof chartTypeSchema>;
