const formulaPrefix = /^[=+\-@\t\r]/;

function safeCell(value: unknown): string {
  const normalized = value == null ? '' : String(value);
  const escaped = formulaPrefix.test(normalized) ? `'${normalized}` : normalized;
  return /[",\n]/.test(escaped) ? `"${escaped.replaceAll('"', '""')}"` : escaped;
}

export function rowsToCsv(rows: Array<Record<string, unknown>>): string {
  const columns = Object.keys(rows[0] ?? {});
  return [columns, ...rows.map((row) => columns.map((column) => row[column]))]
    .map((row) => row.map(safeCell).join(','))
    .join('\n');
}

export function downloadCsv(rows: Array<Record<string, unknown>>, filename: string): void {
  const url = URL.createObjectURL(new Blob([rowsToCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.replace(/[^a-z0-9_-]+/gi, '-').toLowerCase() + '.csv';
  link.click();
  URL.revokeObjectURL(url);
}
