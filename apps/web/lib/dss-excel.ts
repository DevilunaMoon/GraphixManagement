import ExcelJS from 'exceljs';

export interface DssExcelExportPayload {
  scopeBranch: string;
  minStock: number;
  salesWindowDays: number;
  diagnosticDays: number;
  repairingDays: number;
  summary: {
    transferCount: number;
    restockCount: number;
    overstockCount: number;
    totalAnalyzed: number;
    totalActiveRepairs: number;
    flaggedRepairsCount: number;
    partReadyCount: number;
  };
  branchSummary: Array<{
    branch: string;
    totalStock: number;
    salesWindow: number;
    reservations: number;
    lowStockCount: number;
    outOfStockCount: number;
    healthyCount: number;
  }>;
  dataset: Array<{
    productName: string;
    variationName: string;
    category: string;
    branch: string;
    currentStock: number;
    salesWindow: number;
    reservations: number;
    soldAllTime: number;
    status: string;
    recommendedAction: string;
  }>;
  transfers: Array<{
    priority: string;
    productName: string;
    variationName: string | null;
    fromBranch: string;
    toBranch: string;
    fromStock: number;
    toStock: number;
    recommendedQty: number;
    reason: string;
  }>;
  restocks: Array<{
    priority: string;
    productName: string;
    variationName: string | null;
    branch: string;
    currentStock: number;
    sales30d: number;
    recommendedQty: number;
    reason: string;
  }>;
  flaggedRepairs: Array<{
    deviceName: string;
    ownerName: string;
    branch: string;
    progress: string;
    technician: string;
    daysOpen: number;
    daysSinceUpdate: number;
    hasMatchingPartInStock: boolean;
    priority: string;
    flags: Array<{ label: string }>;
    recommendation: string;
  }>;
}

const BRAND_DARK = 'FF5C0099';
const BRAND_MED = 'FF7E22CE';
const BRAND_TINT = 'FFF3E8FF';
const ZEBRA_TINT = 'FFFAF5FF';
const BORDER_GRAY = 'FFE5E7EB';

function applyTitleBanner(ws: ExcelJS.Worksheet, colCount: number, title: string, subtitle: string) {
  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_DARK } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 30;

  ws.mergeCells(2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF4C1D95' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_TINT } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 20;
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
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
}

function styleDataRow(row: ExcelJS.Row, isEven: boolean) {
  row.height = 22;
  row.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1F2937' } };
    if (isEven) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_TINT } };
    }
    cell.alignment = { vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: BORDER_GRAY } },
      bottom: { style: 'thin', color: { argb: BORDER_GRAY } },
      left: { style: 'thin', color: { argb: BORDER_GRAY } },
      right: { style: 'thin', color: { argb: BORDER_GRAY } },
    };
  });
}

function applyBadgeStyle(cell: ExcelJS.Cell, value: string) {
  const upper = (value || '').toUpperCase();
  if (upper.includes('CRITICAL') || upper.includes('OUT OF STOCK') || upper === 'HIGH') {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } };
  } else if (upper.includes('LOW') || upper === 'MEDIUM' || upper.includes('RESTOCK')) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF92400E' } };
  } else if (upper.includes('HEALTHY') || upper.includes('SURPLUS') || upper === 'YES') {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF065F46' } };
  } else if (upper.includes('TRANSFER')) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3E8FF' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF6B21A8' } };
  }
  cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
}

export async function downloadDssExcelDataset(payload: DssExcelExportPayload): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Graphix Management System';
  wb.created = new Date();

  const generatedStr = new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const scopeLabel = payload.scopeBranch === 'all' ? 'All Branches' : `${payload.scopeBranch} Branch`;

  // =========================================================================
  // SHEET 1: EXECUTIVE SUMMARY
  // =========================================================================
  const wsSummary = wb.addWorksheet('Executive Summary', {
    views: [{ showGridLines: true }],
  });
  applyTitleBanner(
    wsSummary,
    6,
    'GRAPHIX DECISION SUPPORT SYSTEM (DSS) — EXECUTIVE SUMMARY',
    `Scope: ${scopeLabel}  |  Generated: ${generatedStr}  |  Min Stock: ${payload.minStock}  |  Sales Window: ${payload.salesWindowDays}d`
  );

  wsSummary.getRow(4).values = ['KPI Metric', 'Value', 'Rule / Description', '', '', ''];
  wsSummary.mergeCells('C4:F4');
  styleHeaderRow(wsSummary.getRow(4));

  const kpiRows: Array<[string, number | string, string]> = [
    ['Total SKUs Analyzed', payload.summary.totalAnalyzed, 'Distinct product/storage combinations across active branches'],
    ['Recommended Branch Transfers', payload.summary.transferCount, `Move surplus stock to branches at/below ${payload.minStock} units`],
    ['Supplier Restocks Needed', payload.summary.restockCount, 'Low/Out-of-stock SKUs with no safe branch surplus'],
    ['Slow-Moving / Overstock Items', payload.summary.overstockCount, `High stock (>= ${payload.minStock * 3}) with 0 sales in ${payload.salesWindowDays} days`],
    ['Active Repair Queue', payload.summary.totalActiveRepairs, 'Non-completed, non-cancelled repair requests'],
    ['Flagged / Stalled Repairs', payload.summary.flaggedRepairsCount, `Diagnostic >= ${payload.diagnosticDays}d, Repairing >= ${payload.repairingDays}d, or Unassigned (${payload.summary.partReadyCount} with part in stock)`],
  ];

  kpiRows.forEach(([metric, val, desc], idx) => {
    const rIdx = 5 + idx;
    const row = wsSummary.getRow(rIdx);
    row.values = [metric, val, desc];
    wsSummary.mergeCells(`C${rIdx}:F${rIdx}`);
    styleDataRow(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF111827' } };
    row.getCell(2).font = { name: 'Calibri', size: 11, bold: true, color: { argb: BRAND_DARK } };
    row.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };
  });

  // Branch Summary Table inside Executive Summary
  const branchHeaderIdx = 13;
  wsSummary.getRow(branchHeaderIdx).values = [
    'Branch',
    'Total Stock',
    `Sales (${payload.salesWindowDays}d)`,
    'Reservations',
    'Low Stock SKUs',
    'Out of Stock SKUs',
  ];
  styleHeaderRow(wsSummary.getRow(branchHeaderIdx));

  payload.branchSummary.forEach((b, idx) => {
    const row = wsSummary.getRow(branchHeaderIdx + 1 + idx);
    row.values = [
      `${b.branch} Branch`,
      b.totalStock,
      b.salesWindow,
      b.reservations,
      b.lowStockCount,
      b.outOfStockCount,
    ];
    styleDataRow(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: BRAND_DARK } };
    for (let c = 2; c <= 6; c++) {
      row.getCell(c).alignment = { vertical: 'middle', horizontal: 'center' };
    }
  });

  wsSummary.columns = [
    { width: 32 },
    { width: 16 },
    { width: 18 },
    { width: 16 },
    { width: 18 },
    { width: 20 },
  ];

  // =========================================================================
  // SHEET 2: BRANCH INVENTORY DATASET
  // =========================================================================
  const wsDataset = wb.addWorksheet('Branch Inventory Dataset', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  applyTitleBanner(
    wsDataset,
    10,
    'BRANCH INVENTORY & DEMAND DATASET',
    `Per-SKU stock, ${payload.salesWindowDays}-day sales velocity, reservations, and DSS status (${scopeLabel})`
  );

  wsDataset.getRow(4).values = [
    'Product Name',
    'Variant',
    'Category',
    'Branch',
    'Current Stock',
    `Sales (${payload.salesWindowDays}d)`,
    'Reservations',
    'All-Time Sold',
    'Stock Status',
    'DSS Action',
  ];
  styleHeaderRow(wsDataset.getRow(4));

  payload.dataset.forEach((item, idx) => {
    const row = wsDataset.getRow(5 + idx);
    row.values = [
      item.productName,
      item.variationName,
      item.category,
      item.branch,
      item.currentStock,
      item.salesWindow,
      item.reservations,
      item.soldAllTime,
      item.status,
      item.recommendedAction,
    ];
    styleDataRow(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF111827' } };
    for (let c = 5; c <= 8; c++) {
      row.getCell(c).alignment = { vertical: 'middle', horizontal: 'center' };
    }
    applyBadgeStyle(row.getCell(9), item.status);
    applyBadgeStyle(row.getCell(10), item.recommendedAction);
  });

  wsDataset.columns = [
    { width: 26 },
    { width: 14 },
    { width: 16 },
    { width: 15 },
    { width: 14 },
    { width: 13 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
    { width: 26 },
  ];

  // =========================================================================
  // SHEET 3: TRANSFER & RESTOCK PLAN
  // =========================================================================
  const wsPlan = wb.addWorksheet('Transfer & Restock Plan', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  applyTitleBanner(
    wsPlan,
    10,
    'ACTIONABLE BRANCH TRANSFER & RESTOCK PLAN',
    `Prioritized replenishment recommendations generated by Graphix DSS (${scopeLabel})`
  );

  wsPlan.getRow(4).values = [
    'Action Type',
    'Priority',
    'Product',
    'Variant',
    'From Branch',
    'To / Target Branch',
    'Source Stock',
    'Target Stock',
    'Recommended Qty',
    'Decision Reason',
  ];
  styleHeaderRow(wsPlan.getRow(4));

  let planRowIdx = 5;
  payload.transfers.forEach((tr) => {
    const row = wsPlan.getRow(planRowIdx);
    row.values = [
      'BRANCH TRANSFER',
      tr.priority,
      tr.productName,
      tr.variationName || 'Standard',
      tr.fromBranch,
      tr.toBranch,
      tr.fromStock,
      tr.toStock,
      tr.recommendedQty,
      tr.reason,
    ];
    styleDataRow(row, planRowIdx % 2 === 0);
    row.height = 30;
    applyBadgeStyle(row.getCell(1), 'TRANSFER');
    applyBadgeStyle(row.getCell(2), tr.priority);
    for (let c = 7; c <= 9; c++) {
      row.getCell(c).alignment = { vertical: 'middle', horizontal: 'center' };
    }
    row.getCell(9).font = { name: 'Calibri', size: 10, bold: true, color: { argb: BRAND_DARK } };
    planRowIdx++;
  });

  payload.restocks.forEach((rs) => {
    const row = wsPlan.getRow(planRowIdx);
    row.values = [
      'SUPPLIER RESTOCK',
      rs.priority,
      rs.productName,
      rs.variationName || 'Standard',
      'Supplier',
      rs.branch,
      '—',
      rs.currentStock,
      rs.recommendedQty,
      rs.reason,
    ];
    styleDataRow(row, planRowIdx % 2 === 0);
    row.height = 30;
    applyBadgeStyle(row.getCell(1), 'RESTOCK');
    applyBadgeStyle(row.getCell(2), rs.priority);
    for (let c = 7; c <= 9; c++) {
      row.getCell(c).alignment = { vertical: 'middle', horizontal: 'center' };
    }
    row.getCell(9).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF92400E' } };
    planRowIdx++;
  });

  wsPlan.columns = [
    { width: 20 },
    { width: 12 },
    { width: 24 },
    { width: 14 },
    { width: 15 },
    { width: 18 },
    { width: 13 },
    { width: 13 },
    { width: 17 },
    { width: 52 },
  ];

  // =========================================================================
  // SHEET 4: REPAIR WORKLOAD DATASET
  // =========================================================================
  const wsRepairs = wb.addWorksheet('Repair Workload Dataset', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  applyTitleBanner(
    wsRepairs,
    10,
    'REPAIR WORKLOAD & PRIORITY FLAGS DATASET',
    `Flagged repairs for human review — Diagnostic >= ${payload.diagnosticDays}d, Repairing >= ${payload.repairingDays}d (${scopeLabel})`
  );

  wsRepairs.getRow(4).values = [
    'Priority',
    'Device',
    'Customer',
    'Branch',
    'Stage',
    'Technician',
    'Days Open',
    'Days Idle',
    'Part In Stock',
    'Recommendation',
  ];
  styleHeaderRow(wsRepairs.getRow(4));

  payload.flaggedRepairs.forEach((rep, idx) => {
    const row = wsRepairs.getRow(5 + idx);
    row.values = [
      rep.priority,
      rep.deviceName,
      rep.ownerName,
      rep.branch,
      rep.progress,
      rep.technician,
      rep.daysOpen,
      rep.daysSinceUpdate,
      rep.hasMatchingPartInStock ? 'Yes' : 'No',
      rep.recommendation,
    ];
    styleDataRow(row, idx % 2 === 1);
    row.height = 28;
    applyBadgeStyle(row.getCell(1), rep.priority);
    for (let c = 7; c <= 8; c++) {
      row.getCell(c).alignment = { vertical: 'middle', horizontal: 'center' };
    }
    applyBadgeStyle(row.getCell(9), rep.hasMatchingPartInStock ? 'YES' : 'NO');
  });

  wsRepairs.columns = [
    { width: 12 },
    { width: 22 },
    { width: 22 },
    { width: 14 },
    { width: 14 },
    { width: 18 },
    { width: 12 },
    { width: 12 },
    { width: 14 },
    { width: 52 },
  ];

  // Trigger Browser Download
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const safeScope = scopeLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const dateTag = new Date().toISOString().split('T')[0];
  const link = document.createElement('a');
  link.href = url;
  link.download = `Graphix_DSS_Dataset_${safeScope}_${dateTag}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

