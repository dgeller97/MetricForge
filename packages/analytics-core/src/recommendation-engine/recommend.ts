import type { Dataset, VisualDefinition } from '../domain/schemas';

export function recommendChart(
  dataset: Dataset,
  visual: Pick<VisualDefinition, 'dimensions' | 'measures'>,
) {
  if (visual.dimensions.length === 0 && visual.measures.length === 1)
    return {
      chartType: 'kpi' as const,
      reason: 'KPI recommended because one measure is selected without a grouping field.',
    };
  if (visual.dimensions.length === 0 && visual.measures.length >= 2)
    return {
      chartType: 'scatter' as const,
      reason: 'Scatter plot recommended because multiple numeric measures are selected.',
    };
  const field = dataset.fields.find((candidate) => candidate.physicalName === visual.dimensions[0]);
  if (
    field?.role === 'date' ||
    field?.semanticType === 'date' ||
    field?.semanticType === 'datetime'
  )
    return {
      chartType: 'line' as const,
      reason: `Line chart recommended because ${field.displayName} is temporal.`,
    };
  if (field && field.distinctCount > 50)
    return {
      chartType: 'table' as const,
      reason: `Table recommended because ${field.displayName} has ${field.distinctCount.toLocaleString()} distinct values.`,
    };
  return {
    chartType: 'bar' as const,
    reason: `Bar chart recommended because ${field?.displayName ?? 'the selected field'} is categorical.`,
  };
}
