import type { Dataset, VisualDefinition } from '../domain/schemas';

export interface QualityWarning {
  ruleId: string;
  severity: 'info' | 'warning' | 'critical';
  confidence: number;
  title: string;
  explanation: string;
  evidence: string;
  affectedFields: string[];
  suggestedCorrection: string;
}

export function evaluateVisualQuality(
  dataset: Dataset,
  visual: VisualDefinition,
): QualityWarning[] {
  const warnings: QualityWarning[] = [];
  for (const measure of visual.measures) {
    const field = dataset.fields.find((candidate) => candidate.physicalName === measure.field);
    if (!field) continue;
    if (measure.aggregation === 'sum' && field.semanticType === 'percentage') {
      warnings.push({
        ruleId: 'non-additive-measure',
        severity: 'critical',
        confidence: 0.98,
        title: 'This percentage should not be summed',
        explanation: `${field.displayName} is a non-additive percentage. Summing row percentages produces a misleading result.`,
        evidence: `Semantic type: percentage; requested aggregation: SUM`,
        affectedFields: [field.physicalName],
        suggestedCorrection:
          'Use a ratio of aggregated numerator and denominator, or AVG when analytically appropriate.',
      });
    }
    if (
      measure.aggregation === 'sum' &&
      /(^|_)order_total$/.test(field.physicalName.toLowerCase())
    ) {
      const orderId = dataset.fields.find(
        (candidate) => candidate.physicalName.toLowerCase() === 'order_id',
      );
      if (orderId && orderId.distinctCount < dataset.rowCount)
        warnings.push({
          ruleId: 'repeated-value-double-counting',
          severity: 'critical',
          confidence: 0.96,
          title: 'Possible repeated order total',
          explanation: `${field.displayName} may repeat on each order line, so summing it can count an order more than once.`,
          evidence: `${orderId.displayName} has ${orderId.distinctCount.toLocaleString()} distinct values across ${dataset.rowCount.toLocaleString()} rows.`,
          affectedFields: [field.physicalName, orderId.physicalName],
          suggestedCorrection: 'Aggregate once per order, or sum line-level Revenue instead.',
        });
    }
    if (field.nullPercentage >= 0.2)
      warnings.push({
        ruleId: 'high-null-percentage',
        severity: 'warning',
        confidence: 1,
        title: 'Selected field has many missing values',
        explanation: `${field.displayName} is null in ${(field.nullPercentage * 100).toFixed(1)}% of rows.`,
        evidence: `${field.nullCount.toLocaleString()} nulls`,
        affectedFields: [field.physicalName],
        suggestedCorrection: 'Review missing-value handling or filter null records explicitly.',
      });
  }
  for (const dimensionName of visual.dimensions) {
    const field = dataset.fields.find((candidate) => candidate.physicalName === dimensionName);
    if (!field) continue;
    if (field.distinctCount > 50 && visual.chartType !== 'table')
      warnings.push({
        ruleId: 'high-category-cardinality',
        severity: 'warning',
        confidence: 1,
        title: 'Too many categories for a readable chart',
        explanation: `${field.displayName} has ${field.distinctCount.toLocaleString()} distinct values.`,
        evidence: `Chart limit: ${visual.limit}; distinct categories: ${field.distinctCount}`,
        affectedFields: [field.physicalName],
        suggestedCorrection: 'Apply a Top N limit or use a table.',
      });
    if (field.distinctCount <= 1)
      warnings.push({
        ruleId: 'constant-field',
        severity: 'info',
        confidence: 1,
        title: 'Selected field is constant',
        explanation: `${field.displayName} contains only one distinct non-null value.`,
        evidence: `Distinct values: ${field.distinctCount}`,
        affectedFields: [field.physicalName],
        suggestedCorrection: 'Choose a field that separates the data into useful groups.',
      });
  }
  return warnings;
}
