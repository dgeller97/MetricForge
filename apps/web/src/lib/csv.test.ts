import { rowsToCsv } from './csv';

describe('CSV export', () => {
  it('escapes spreadsheet formulas and CSV delimiters', () => {
    const result = rowsToCsv([{ label: '=SUM(A1:A2)', note: 'hello, world', value: 3 }]);
    expect(result).toContain("'=SUM(A1:A2)");
    expect(result).toContain('"hello, world"');
  });
});
