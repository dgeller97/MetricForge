import type { Dataset, VisualDefinition } from '../domain/schemas';

export interface VegaLiteSpec {
  [key: string]: unknown;
}

export function buildVegaLiteSpec(visual: VisualDefinition, dataset: Dataset): VegaLiteSpec {
  if (!['bar', 'line', 'scatter'].includes(visual.chartType))
    throw new Error(`${visual.chartType} uses a dedicated renderer.`);
  const dimension = visual.dimensions[0];
  const measure = visual.measures[0];
  if (!measure) throw new Error('A measure is required for chart rendering.');
  const dimensionField = dimension
    ? dataset.fields.find((field) => field.physicalName === dimension)
    : undefined;
  const measureField = dataset.fields.find((field) => field.physicalName === measure.field);
  const mark =
    visual.chartType === 'line'
      ? { type: 'line', point: true }
      : visual.chartType === 'scatter'
        ? { type: 'point', filled: true, size: 90 }
        : { type: 'bar', cornerRadiusEnd: 4 };
  const x =
    visual.chartType === 'scatter'
      ? { field: 'measure_1', type: 'quantitative', title: measureField?.displayName }
      : {
          field: 'dimension_1',
          type: dimensionField?.role === 'date' ? 'temporal' : 'nominal',
          title: dimensionField?.displayName,
          sort: null,
        };
  const yMeasureIndex = visual.chartType === 'scatter' && visual.measures.length > 1 ? 2 : 1;
  const ySource = visual.measures[yMeasureIndex - 1];
  const yField = ySource
    ? dataset.fields.find((field) => field.physicalName === ySource.field)
    : measureField;
  return {
    $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
    width: 'container',
    height: 360,
    background: 'transparent',
    title: { text: visual.title, subtitle: `Generated from ${dataset.name}`, anchor: 'start' },
    data: { name: 'table' },
    mark,
    encoding: {
      x,
      y: {
        field: `measure_${yMeasureIndex}`,
        type: 'quantitative',
        title: yField?.displayName,
        scale: visual.chartType === 'line' ? { zero: false } : { zero: true, domainMin: 0 },
      },
      tooltip: [
        ...(dimension
          ? [
              {
                field: 'dimension_1',
                type: dimensionField?.role === 'date' ? 'temporal' : 'nominal',
                title: dimensionField?.displayName,
              },
            ]
          : []),
        ...visual.measures.map((item, index) => ({
          field: `measure_${index + 1}`,
          type: 'quantitative',
          title: dataset.fields.find((field) => field.physicalName === item.field)?.displayName,
        })),
      ],
    },
    config: {
      view: { stroke: null },
      axis: { labelColor: '#52606d', titleColor: '#243b53', gridColor: '#e8edf2' },
      style: {
        'guide-label': { font: 'Inter, system-ui, sans-serif' },
        'guide-title': { font: 'Inter, system-ui, sans-serif' },
      },
      range: { category: ['#14b8a6', '#2563eb', '#8b5cf6', '#f59e0b', '#ef4444'] },
    },
    description: `${visual.title}. ${visual.chartType} chart generated from ${dataset.name}.`,
  };
}
