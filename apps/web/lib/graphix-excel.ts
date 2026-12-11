import ExcelJS from 'exceljs';

export type GraphixExcelColumnType =
  | 'text'
  | 'bold'
  | 'muted'
  | 'number'
  | 'currency'
  | 'percent'
  | 'textId'
  | 'badge'
  | 'stock';

export interface GraphixExcelColumn {
  key: string;
  header: string;
  width: number;
  type?: GraphixExcelColumnType;
  align?: 'left' | 'center' | 'right';
  sumInFooter?: boolean;
  highlightTotal?: boolean;
}

export interface GraphixExcelKpi {
  label: string;
  value: string | number;
  formulaSumColumnKey?: string;
  format?: 'currency' | 'number' | 'percent' | 'text';
  color?: string;
}

export interface GraphixExcelReportConfig {
  reportTitle: string;
  sheetName: string;
  sectionTitle?: string;
  scopeLabel: string;
  filterSummary: string;
  fileName: string;
  kpis?: GraphixExcelKpi[];
  columns: GraphixExcelColumn[];
  rows: Array<Record<string, unknown>>;
  footerLabel?: string;
}

const BRAND_DARK = 'FF5C0099';
const BRAND_MED = 'FF7E22CE';
const BRAND_TINT = 'FFF3E8FF';
const BRAND_BORDER = 'FFD8B4FE';
const ZEBRA_TINT = 'FFFAF5FF';
const BORDER_GRAY = 'FFE5E7EB';
const FOOTER_BG = 'FFEDE9FE';

function colIndexToLetter(col: number): string {
  let temp = col;
  let letter = '';
  while (temp > 0) {
    const rem = (temp - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    temp = Math.floor((temp - 1) / 26);
  }
  return letter;
}

function safeMerge(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number
) {
  if (r2 > r1 || c2 > c1) {
    ws.mergeCells(r1, c1, r2, c2);
  }
}

function sanitizeSheetName(name: string): string {
  const cleaned = (name || 'Report').replace(/[\\/*?:[\]]/g, '').trim();
  return (cleaned || 'Report').slice(0, 31);
}

function applySemanticBadgeStyle(cell: ExcelJS.Cell, rawVal: string) {
  const lower = (rawVal || '').toLowerCase();
  if (
    lower.includes('out of stock') ||
    lower.includes('cancelled') ||
    lower.includes('declined') ||
    lower.includes('expired') ||
    lower.includes('critical') ||
    lower === 'high'
  ) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } };
  } else if (
    lower.includes('low stock') ||
    lower.includes('pending') ||
    lower.includes('downpayment') ||
    lower.includes('split') ||
    lower.includes('in progress') ||
    lower.includes('diagnostic') ||
    lower.includes('repairing')
  ) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF92400E' } };
  } else if (
    lower.includes('gcash') ||
    lower.includes('contacted') ||
    lower.includes('online') ||
    lower.includes('ready')
  ) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E40AF' } };
  } else if (
    lower.includes('pre-owned') ||
    lower.includes('skyro') ||
    lower.includes('home credit') ||
    lower.includes('homecredit') ||
    lower.includes('installment') ||
    lower.includes('pos') ||
    lower.includes('in-store')
  ) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_TINT } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF6B21A8' } };
  } else if (
    lower.includes('cash') ||
    lower === 'new' ||
    lower.includes('brand new') ||
    lower.includes('completed') ||
    lower.includes('approved') ||
    lower.includes('paid') ||
    lower.includes('picked up') ||
    lower.includes('claimed') ||
    lower.includes('healthy')
  ) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF065F46' } };
  } else {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF374151' } };
  }
  cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
}

function applyStockHealthStyle(cell: ExcelJS.Cell, qty: number) {
  cell.value = qty;
  cell.numFmt = '#,##0';
  cell.alignment = { vertical: 'middle', horizontal: 'center' };
  if (qty <= 0) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } };
  } else if (qty <= 3) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF92400E' } };
  } else {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF065F46' } };
  }
}

export async function downloadGraphixExcelReport(
  config: GraphixExcelReportConfig
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'GraphiX Management System';
  wb.created = new Date();

  const generatedStr = new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const colCount = Math.max(1, config.columns.length);
  const kpis = (config.kpis || []).slice(0, Math.min((config.kpis || []).length, colCount));
  const hasKpis = kpis.length > 0;

  const sectionRowIdx = hasKpis ? 7 : 4;
  const headerRowIdx = hasKpis ? 8 : 5;
  const firstDataRow = headerRowIdx + 1;
  const rowCount = config.rows.length;
  const lastDataRow = headerRowIdx + rowCount;

  const ws = wb.addWorksheet(sanitizeSheetName(config.sheetName), {
    views: [{ state: 'frozen', ySplit: headerRowIdx, showGridLines: true }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  ws.columns = config.columns.map((c) => ({ width: c.width }));

  // Row 1: Brand Banner
  safeMerge(ws, 1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `GRAPHIX MANAGEMENT SYSTEM — ${config.reportTitle.toUpperCase()}`;
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_DARK } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 34;

  // Row 2: Subtitle
  safeMerge(ws, 2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = `Scope: ${config.scopeLabel}  •  Generated: ${generatedStr}  •  ${config.filterSummary}`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF4C1D95' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_TINT } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 22;

  // Row 3: Spacer
  ws.getRow(3).height = 8;

  // Rows 4-5: Executive KPI Cards
  if (hasKpis) {
    ws.getRow(4).height = 18;
    ws.getRow(5).height = 26;

    const kCount = kpis.length;
    const baseSpan = Math.floor(colCount / kCount);
    let remainder = colCount % kCount;
    let cursor = 1;

    kpis.forEach((kpi) => {
      const span = baseSpan + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
      const startCol = cursor;
      const endCol = cursor + span - 1;
      cursor = endCol + 1;

      safeMerge(ws, 4, startCol, 4, endCol);
      safeMerge(ws, 5, startCol, 5, endCol);

      for (let c = startCol; c <= endCol; c++) {
        const topCell = ws.getCell(4, c);
        const valCell = ws.getCell(5, c);

        topCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_TINT } };
        valCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };

        topCell.border = {
          top: { style: 'thin', color: { argb: BRAND_BORDER } },
          bottom: { style: 'thin', color: { argb: BRAND_BORDER } },
          left: c === startCol ? { style: 'thin', color: { argb: BRAND_BORDER } } : undefined,
          right: c === endCol ? { style: 'thin', color: { argb: BRAND_BORDER } } : undefined,
        };
        valCell.border = {
          top: { style: 'thin', color: { argb: BRAND_BORDER } },
          bottom: { style: 'thin', color: { argb: BRAND_BORDER } },
          left: c === startCol ? { style: 'thin', color: { argb: BRAND_BORDER } } : undefined,
          right: c === endCol ? { style: 'thin', color: { argb: BRAND_BORDER } } : undefined,
        };
      }

      const labelCell = ws.getCell(4, startCol);
      labelCell.value = kpi.label;
      labelCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF6B21A8' } };
      labelCell.alignment = { vertical: 'middle', horizontal: 'center' };

      const valueCell = ws.getCell(5, startCol);
      let cellVal: ExcelJS.CellValue = kpi.value;
      if (kpi.formulaSumColumnKey && rowCount > 0) {
        const targetIdx = config.columns.findIndex((col) => col.key === kpi.formulaSumColumnKey);
        if (targetIdx >= 0) {
          const letter = colIndexToLetter(targetIdx + 1);
          cellVal = { formula: `SUM(${letter}${firstDataRow}:${letter}${lastDataRow})` };
        }
      }
      valueCell.value = cellVal;
      const valFontSize = kpi.format === 'currency' || kpi.format === 'number' ? 13 : 11;
      valueCell.font = {
        name: 'Calibri',
        size: valFontSize,
        bold: true,
        color: { argb: kpi.color || 'FF111827' },
      };
      valueCell.alignment = { vertical: 'middle', horizontal: 'center' };
      if (kpi.format === 'currency') {
        valueCell.numFmt = '"₱"#,##0.00';
      } else if (kpi.format === 'number') {
        valueCell.numFmt = '#,##0';
      } else if (kpi.format === 'percent' && typeof kpi.value === 'number') {
        valueCell.numFmt = '0.0"%"';
      }
    });

    // Row 6: Spacer
    ws.getRow(6).height = 10;
  }

  // Section Header Row
  safeMerge(ws, sectionRowIdx, 1, sectionRowIdx, colCount);
  ws.getRow(sectionRowIdx).height = 20;
  for (let c = 1; c <= colCount; c++) {
    ws.getCell(sectionRowIdx, c).border = {
      bottom: { style: 'medium', color: { argb: BRAND_DARK } },
    };
  }
  const sectionCell = ws.getCell(sectionRowIdx, 1);
  sectionCell.value = (config.sectionTitle || 'REPORT DATA').toUpperCase();
  sectionCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: BRAND_DARK } };
  sectionCell.alignment = { vertical: 'middle', horizontal: 'left' };

  // Table Header Row
  const headerRow = ws.getRow(headerRowIdx);
  headerRow.values = config.columns.map((c) => c.header);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_MED } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: BRAND_DARK } },
      bottom: { style: 'medium', color: { argb: BRAND_DARK } },
      left: { style: 'thin', color: { argb: 'FF9333EA' } },
      right: { style: 'thin', color: { argb: 'FF9333EA' } },
    };
  });

  if (rowCount > 0) {
    ws.autoFilter = {
      from: { row: headerRowIdx, column: 1 },
      to: { row: lastDataRow, column: colCount },
    };
  }

  // Data Rows
  config.rows.forEach((rowObj, rIdx) => {
    const rowNum = firstDataRow + rIdx;
    const isEven = rIdx % 2 === 1;
    const row = ws.getRow(rowNum);
    row.height = 23;

    config.columns.forEach((col, cIdx) => {
      const colNum = cIdx + 1;
      const cell = row.getCell(colNum);
      const rawVal = rowObj[col.key];
      const colType = col.type || 'text';

      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isEven ? ZEBRA_TINT : 'FFFFFFFF' },
      };
      cell.border = {
        top: { style: 'thin', color: { argb: BORDER_GRAY } },
        bottom: { style: 'thin', color: { argb: BORDER_GRAY } },
        left: { style: 'thin', color: { argb: BORDER_GRAY } },
        right: { style: 'thin', color: { argb: BORDER_GRAY } },
      };

      const defaultAlign: 'left' | 'center' | 'right' =
        col.align ||
        (colType === 'currency'
          ? 'right'
          : colType === 'number' || colType === 'percent' || colType === 'stock' || colType === 'badge' || colType === 'textId'
            ? 'center'
            : 'left');

      cell.alignment = { vertical: 'middle', horizontal: defaultAlign, wrapText: true };

      if (colType === 'currency') {
        const num = Number(rawVal ?? 0);
        cell.value = Number.isFinite(num) ? num : 0;
        cell.numFmt = '"₱"#,##0.00';
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF6B21A8' } };
      } else if (colType === 'number') {
        const num = Number(rawVal ?? 0);
        cell.value = Number.isFinite(num) ? num : 0;
        cell.numFmt = '#,##0';
        cell.font = { name: 'Calibri', size: 10, bold: false, color: { argb: 'FF1F2937' } };
      } else if (colType === 'percent') {
        if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
          cell.value = rawVal;
          cell.numFmt = '0.0"%"';
        } else {
          cell.value = String(rawVal ?? '0%');
        }
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF374151' } };
      } else if (colType === 'textId') {
        cell.value = String(rawVal ?? '—');
        cell.numFmt = '@';
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4C1D95' } };
      } else if (colType === 'badge') {
        const strVal = String(rawVal ?? '—');
        cell.value = strVal;
        applySemanticBadgeStyle(cell, strVal);
      } else if (colType === 'stock') {
        const qty = Number(rawVal ?? 0);
        applyStockHealthStyle(cell, Number.isFinite(qty) ? qty : 0);
      } else if (colType === 'bold') {
        cell.value = String(rawVal ?? '—');
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF111827' } };
      } else if (colType === 'muted') {
        cell.value = String(rawVal ?? '—');
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF4B5563' } };
      } else {
        cell.value = String(rawVal ?? '—');
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1F2937' } };
      }
    });
  });

  // Grand Total Footer Row
  const hasFooterSum = config.columns.some((c) => c.sumInFooter);
  if (rowCount > 0 && hasFooterSum) {
    const footerRowNum = lastDataRow + 1;
    const footerRow = ws.getRow(footerRowNum);
    footerRow.height = 28;

    for (let c = 1; c <= colCount; c++) {
      const cell = footerRow.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOOTER_BG } };
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4C1D95' } };
      cell.border = {
        top: { style: 'medium', color: { argb: BRAND_DARK } },
        bottom: { style: 'double', color: { argb: BRAND_DARK } },
        left: { style: 'thin', color: { argb: BRAND_BORDER } },
        right: { style: 'thin', color: { argb: BRAND_BORDER } },
      };
    }

    const firstSumIdx = config.columns.findIndex((c) => c.sumInFooter) + 1;
    if (firstSumIdx > 1) {
      safeMerge(ws, footerRowNum, 1, footerRowNum, firstSumIdx - 1);
      const footerTitleCell = footerRow.getCell(1);
      footerTitleCell.value = `${config.footerLabel || 'GRAND TOTAL'} (${rowCount} Records)`;
      footerTitleCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF4C1D95' } };
      footerTitleCell.alignment = { vertical: 'middle', horizontal: 'right' };
    }

    config.columns.forEach((col, cIdx) => {
      if (!col.sumInFooter) return;
      const colNum = cIdx + 1;
      const letter = colIndexToLetter(colNum);
      const cell = footerRow.getCell(colNum);
      cell.value = { formula: `SUM(${letter}${firstDataRow}:${letter}${lastDataRow})` };

      if (col.type === 'currency') {
        cell.numFmt = '"₱"#,##0.00';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        cell.numFmt = '#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      }

      if (col.highlightTotal) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_DARK } };
        cell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
      } else {
        cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF4C1D95' } };
      }
    });
  }

  // Trigger Download
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const finalName = config.fileName.toLowerCase().endsWith('.xlsx')
    ? config.fileName
    : `${config.fileName}.xlsx`;
  const link = document.createElement('a');
  link.href = url;
  link.download = finalName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

