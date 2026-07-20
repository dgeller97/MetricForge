import {
  buildVegaLiteSpec,
  datasetSchema,
  evaluateVisualQuality,
  inferFieldSemantics,
  recommendChart,
  visualDefinitionSchema,
} from '../src';
import { dataset, visual } from './fixtures';

describe('analytics metadata', () => {
  it('infers semantic roles deterministically', () => {
    expect(inferFieldSemantics('order_date', 'DATE', 20, 100).role).toBe('date');
    expect(inferFieldSemantics('revenue', 'DOUBLE', 80, 100)).toMatchObject({
      role: 'measure',
      semanticType: 'currency',
      defaultAggregation: 'sum',
    });
    expect(inferFieldSemantics('order_id', 'VARCHAR', 100, 100).role).toBe('identifier');
    expect(inferFieldSemantics('margin_percentage', 'DOUBLE', 50, 100).semanticType).toBe(
      'percentage',
    );
  });

  it('validates versioned datasets and visual definitions', () => {
    expect(datasetSchema.parse(dataset).schemaVersion).toBe(1);
    expect(visualDefinitionSchema.parse(visual).chartType).toBe('bar');
    expect(() =>
      datasetSchema.parse({ ...dataset, internalTableName: 'uploaded_filename' }),
    ).toThrow();
    expect(() => visualDefinitionSchema.parse({ ...visual, limit: 50_000 })).toThrow();
  });

  it('detects sample double counting and non-additive sums', () => {
    const repeated = evaluateVisualQuality(dataset, {
      ...visual,
      measures: [{ field: 'order_total', aggregation: 'sum' }],
    });
    expect(repeated.map((warning) => warning.ruleId)).toContain('repeated-value-double-counting');
    const percent = evaluateVisualQuality(dataset, {
      ...visual,
      measures: [{ field: 'margin_percentage', aggregation: 'sum' }],
    });
    expect(percent.map((warning) => warning.ruleId)).toContain('non-additive-measure');
  });

  it('recommends charts with an explanation', () => {
    expect(
      recommendChart(dataset, { dimensions: ['order_date'], measures: visual.measures }),
    ).toMatchObject({ chartType: 'line' });
    expect(recommendChart(dataset, { dimensions: [], measures: visual.measures })).toMatchObject({
      chartType: 'kpi',
    });
    expect(
      recommendChart(dataset, { dimensions: ['region'], measures: visual.measures }).reason,
    ).toMatch(/categorical/);
  });

  it('builds an accessible Vega-Lite specification', () => {
    const spec = buildVegaLiteSpec(visual, dataset);
    expect(spec.$schema).toContain('vega-lite');
    expect(spec.description).toContain('Revenue by region');
    expect(spec.encoding).toMatchObject({ y: { scale: { zero: true } } });
  });
});
