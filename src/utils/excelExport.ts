import * as XLSX from 'xlsx';

export interface ExcelSheetSpec {
  name: string;
  headers: string[];
  rows: (string | number)[][];
}

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[:\\/?*[\]]/g, ' ').trim();
  return (cleaned || 'גיליון').slice(0, 31);
}

export function downloadExcelWorkbook(filename: string, sheets: ExcelSheetSpec[]): void {
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const usedNames = new Set<string>();

  for (const sheet of sheets) {
    let sheetName = sanitizeSheetName(sheet.name);
    if (usedNames.has(sheetName)) {
      let idx = 2;
      while (usedNames.has(`${sheetName.slice(0, 28)} ${idx}`)) idx++;
      sheetName = `${sheetName.slice(0, 28)} ${idx}`;
    }
    usedNames.add(sheetName);

    const aoa: (string | number)[][] = [sheet.headers, ...sheet.rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!views'] = [{ rightToLeft: true }];

    const colWidths = sheet.headers.map((h, colIdx) => {
      let maxLen = String(h ?? '').length;
      for (const row of sheet.rows) {
        const cellLen = String(row[colIdx] ?? '').length;
        if (cellLen > maxLen) maxLen = cellLen;
      }
      return { wch: Math.min(42, Math.max(10, maxLen + 4)) };
    });
    ws['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

  const outName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, outName);
}
