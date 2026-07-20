import type { Aggregation, Field } from '../domain/schemas';

const numericTypes =
  /^(TINYINT|SMALLINT|INTEGER|BIGINT|HUGEINT|UTINYINT|USMALLINT|UINTEGER|UBIGINT|FLOAT|DOUBLE|DECIMAL)/i;

export function inferFieldSemantics(
  name: string,
  physicalType: string,
  distinctCount: number,
  rowCount: number,
) {
  const lower = name.toLowerCase();
  const isNumeric = numericTypes.test(physicalType);
  const isDate = /DATE|TIMESTAMP/i.test(physicalType) || /(^|_)date$/.test(lower);
  const identifierConfidence =
    rowCount > 0 && distinctCount === rowCount ? 0.98 : /(^|_)id$/.test(lower) ? 0.82 : 0;
  if (isDate)
    return {
      semanticType: 'date' as const,
      role: 'date' as const,
      defaultAggregation: null,
      identifierConfidence: 0,
    };
  if (identifierConfidence > 0.8)
    return {
      semanticType: isNumeric ? ('number' as const) : ('text' as const),
      role: 'identifier' as const,
      defaultAggregation: null,
      identifierConfidence,
    };
  if (/percent|percentage|margin|rate/.test(lower))
    return {
      semanticType: 'percentage' as const,
      role: 'measure' as const,
      defaultAggregation: 'avg' as Aggregation,
      identifierConfidence: 0,
    };
  if (/price|revenue|cost|profit|amount|total/.test(lower) && isNumeric)
    return {
      semanticType: 'currency' as const,
      role: 'measure' as const,
      defaultAggregation: 'sum' as Aggregation,
      identifierConfidence: 0,
    };
  if (/days|duration/.test(lower) && isNumeric)
    return {
      semanticType: 'duration' as const,
      role: 'measure' as const,
      defaultAggregation: 'avg' as Aggregation,
      identifierConfidence: 0,
    };
  if (isNumeric)
    return {
      semanticType: 'number' as const,
      role: 'measure' as const,
      defaultAggregation: 'sum' as Aggregation,
      identifierConfidence: 0,
    };
  if (/BOOL/i.test(physicalType))
    return {
      semanticType: 'boolean' as const,
      role: 'dimension' as const,
      defaultAggregation: null,
      identifierConfidence: 0,
    };
  return {
    semanticType: 'text' as const,
    role: 'dimension' as const,
    defaultAggregation: null,
    identifierConfidence: 0,
  };
}

export function profileFlags(field: Field, rowCount: number) {
  return {
    isConstant: field.distinctCount <= 1,
    isHighCardinality:
      field.role === 'dimension' && field.distinctCount > Math.max(50, rowCount * 0.2),
    hasHighNullRate: field.nullPercentage >= 0.2,
    isCandidateIdentifier: field.inferredIdentifierConfidence >= 0.8,
  };
}
