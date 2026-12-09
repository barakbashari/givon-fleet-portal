export function downloadCsv(filename: string, headers: string[], rows: string[][]): void {
  const escapeCell = (cell: string) => `"${String(cell ?? '').replace(/"/g, '""')}"`;
  const csv =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCell).join(','))
      .join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
