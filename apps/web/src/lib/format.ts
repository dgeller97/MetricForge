export function formatValue(value: unknown, semanticType?: string): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'bigint') return value.toLocaleString();
  if (
    (semanticType === 'date' || semanticType === 'datetime') &&
    (typeof value === 'number' || typeof value === 'string')
  ) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime()))
      return semanticType === 'date' ? date.toLocaleDateString() : date.toLocaleString();
  }
  if (typeof value === 'number') {
    if (semanticType === 'currency')
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }).format(value);
    if (semanticType === 'percentage')
      return new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 }).format(
        value,
      );
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
  }
  return String(value);
}

export function titleCase(value: string): string {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function normalizeValue(value: unknown): unknown {
  if (typeof value === 'bigint') return Number(value);
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === 'object' && 'toString' in value) return String(value);
  return value;
}
