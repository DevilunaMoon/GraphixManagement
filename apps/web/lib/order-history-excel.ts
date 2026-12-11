import ExcelJS from 'exceljs';

export interface OrderHistoryExcelRow {
  invoiceId: string;
  branch: string;
  customerName: string;
  customerEmail: string;
  deviceName: string;
  quantity: number;
  variations: string;
  imei: string;
  isImeiLinked: boolean;
  isImeiPending: boolean;
  paymentMethod: string;
  amount: number;
  date: string;
}

export interface OrderHistoryExcelPayload {
  reportTitle: string;
  sheetName?: string;
  scopeLabel: string;
  filterSummary: string;
  filePrefix: string;
  rows: OrderHistoryExcelRow[];
}

const BRAND_DARK = 'FF5C0099';
const BRAND_MED = 'FF7E22CE';
const BRAND_TINT = 'FFF3E8FF';
const BRAND_BORDER = 'FFD8B4FE';
const ZEBRA_TINT = 'FFFAF5FF';
const BORDER_GRAY = 'FFE5E7EB';
const FOOTER_BG = 'FFEDE9FE';

function applyPaymentBadgeStyle(cell: ExcelJS.Cell, paymentMethod: string) {
  const norm = (paymentMethod || '').toLowerCase();
  if (norm.includes('gcash')) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E40AF' } };
  } else if (
    norm.includes('skyro') ||
    norm.includes('home credit') ||
    norm.includes('homecredit') ||
    norm.includes('installment')
  ) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_TINT } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF6B21A8' } };
  } else if (norm.includes('downpayment') || norm.includes('split')) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF92400E' } };
  } else {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF065F46' } };
  }
  cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
}

export async function downloadOrderHistoryExcel(payload: OrderHistoryExcelPayload): Promise<void> {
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

  const colCount = 11;
  const ws = wb.addWorksheet(payload.sheetName || 'Order History', {
    views: [{ state: 'frozen', ySplit: 8, showGridLines: true }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  ws.columns = [
    { width: 17 }, // 1: Invoice ID
    { width: 15 }, // 2: Branch
    { width: 24 }, // 3: Customer Name
    { width: 28 }, // 4: Customer Email
    { width: 25 }, // 5: Device / Product
    { width: 8 },  // 6: Qty
    { width: 22 }, // 7: Variations
    { width: 23 }, // 8: IMEI / Serial
    { width: 18 }, // 9: Payment Method
    { width: 18 }, // 10: Amount (PHP)
    { width: 17 }, // 11: Purchase Date
  ];

  // Row 1: Brand Title Banner
  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `GRAPHIX MANAGEMENT SYSTEM — ${payload.reportTitle.toUpperCase()}`;
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_DARK } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 34;

  // Row 2: Subtitle / Scope / Filters
  ws.mergeCells(2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = `Scope: ${payload.scopeLabel}  •  Generated: ${generatedStr}  •  Filters: ${payload.filterSummary}`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF4C1D95' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_TINT } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 22;

  // Row 3: Spacer
  ws.getRow(3).height = 8;

  // Compute KPI Metrics
  const rows = payload.rows;
  const totalOrders = rows.length;
  const cashCount = rows.filter((r) => {
    const norm = (r.paymentMethod || '').toLowerCase().trim();
    return !norm || (norm.includes('cash') && !norm.includes('gcash'));
  }).length;
  const digitalCount = Math.max(0, totalOrders - cashCount);
  const linkedImeiCount = rows.filter((r) => r.isImeiLinked).length;
  const pendingImeiCount = rows.filter((r) => r.isImeiPending).length;

  const firstDataRow = 9;
  const lastDataRow = 8 + totalOrders;

  // Rows 4-5: 4 Executive KPI Cards
  ws.getRow(4).height = 18;
  ws.getRow(5).height = 26;

  const renderKpiCard = (
    startCol: number,
    endCol: number,
    label: string,
    value: ExcelJS.CellValue,
    options: { fontSize: number; color: string; numFmt?: string }
  ) => {
    ws.mergeCells(4, startCol, 4, endCol);
    ws.mergeCells(5, startCol, 5, endCol);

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
    labelCell.value = label;
    labelCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF6B21A8' } };
    labelCell.alignment = { vertical: 'middle', horizontal: 'center' };

    const valueCell = ws.getCell(5, startCol);
    valueCell.value = value;
    valueCell.font = {
      name: 'Calibri',
      size: options.fontSize,
      bold: true,
      color: { argb: options.color },
    };
    valueCell.alignment = { vertical: 'middle', horizontal: 'center' };
    if (options.numFmt) {
      valueCell.numFmt = options.numFmt;
    }
  };

  renderKpiCard(
    1,
    3,
    'TOTAL SALES REVENUE',
    totalOrders > 0 ? { formula: `SUM(J${firstDataRow}:J${lastDataRow})` } : 0,
    { fontSize: 14, color: 'FF6B21A8', numFmt: '"₱"#,##0.00' }
  );
  renderKpiCard(4, 5, 'ORDERS EXPORTED', totalOrders, {
    fontSize: 14,
    color: 'FF111827',
    numFmt: '#,##0',
  });
  renderKpiCard(
    6,
    8,
    'PAYMENT BREAKDOWN',
    `${cashCount} Cash  •  ${digitalCount} Digital / Installment`,
    { fontSize: 11, color: 'FF1F2937' }
  );
  renderKpiCard(
    9,
    11,
    'IMEI TRACKING',
    `${linkedImeiCount} Linked  •  ${pendingImeiCount} Pending Pickup`,
    { fontSize: 11, color: pendingImeiCount > 0 ? 'FFB45309' : 'FF047857' }
  );

  // Row 6: Spacer
  ws.getRow(6).height = 10;

  // Row 7: Ledger Section Divider
  ws.mergeCells(7, 1, 7, colCount);
  ws.getRow(7).height = 20;
  for (let c = 1; c <= colCount; c++) {
    ws.getCell(7, c).border = {
      bottom: { style: 'medium', color: { argb: BRAND_DARK } },
    };
  }
  const sectionCell = ws.getCell(7, 1);
  sectionCell.value = 'TRANSACTION LEDGER';
  sectionCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: BRAND_DARK } };
  sectionCell.alignment = { vertical: 'middle', horizontal: 'left' };

  // Row 8: Table Header
  const headers = [
    'Invoice ID',
    'Branch',
    'Customer Name',
    'Customer Email',
    'Device / Product',
    'Qty',
    'Variations',
    'IMEI / Serial',
    'Payment Method',
    'Amount (PHP)',
    'Purchase Date',
  ];
  const headerRow = ws.getRow(8);
  headerRow.values = headers;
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

  if (totalOrders > 0) {
    ws.autoFilter = {
      from: { row: 8, column: 1 },
      to: { row: lastDataRow, column: colCount },
    };
  }

  // Rows 9+: Data Rows
  rows.forEach((item, index) => {
    const rowIdx = firstDataRow + index;
    const isEven = index % 2 === 1;
    const dataRow = ws.getRow(rowIdx);

    dataRow.values = [
      item.invoiceId,
      item.branch,
      item.customerName,
      item.customerEmail || '—',
      item.deviceName,
      item.quantity,
      item.variations || '—',
      String(item.imei || '—'),
      item.paymentMethod || 'Cash',
      item.amount,
      item.date,
    ];
    dataRow.height = 23;

    dataRow.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1F2937' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isEven ? ZEBRA_TINT : 'FFFFFFFF' },
      };
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: BORDER_GRAY } },
        bottom: { style: 'thin', color: { argb: BORDER_GRAY } },
        left: { style: 'thin', color: { argb: BORDER_GRAY } },
        right: { style: 'thin', color: { argb: BORDER_GRAY } },
      };
    });

    // Col 1: Invoice ID
    const cInvoice = dataRow.getCell(1);
    cInvoice.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF111827' } };
    cInvoice.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

    // Col 2: Branch
    const cBranch = dataRow.getCell(2);
    cBranch.font = { name: 'Calibri', size: 10, bold: true, color: { argb: BRAND_DARK } };
    cBranch.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

    // Col 3: Customer Name
    const cCust = dataRow.getCell(3);
    cCust.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF111827' } };
    cCust.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

    // Col 4: Customer Email
    const cEmail = dataRow.getCell(4);
    cEmail.font = { name: 'Calibri', size: 10, color: { argb: 'FF4B5563' } };
    cEmail.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

    // Col 5: Device
    const cDevice = dataRow.getCell(5);
    cDevice.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF111827' } };
    cDevice.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

    // Col 6: Qty
    const cQty = dataRow.getCell(6);
    cQty.alignment = { vertical: 'middle', horizontal: 'center' };
    cQty.numFmt = '#,##0';

    // Col 7: Variations
    const cVar = dataRow.getCell(7);
    cVar.font = { name: 'Calibri', size: 10, color: { argb: 'FF374151' } };
    cVar.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

    // Col 8: IMEI / Serial (force text format '@' so 15-16 digits never turn into scientific notation)
    const cImei = dataRow.getCell(8);
    cImei.value = String(item.imei || '—');
    cImei.numFmt = '@';
    cImei.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    if (item.isImeiLinked) {
      cImei.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4C1D95' } };
    } else if (item.isImeiPending) {
      cImei.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF92400E' } };
      cImei.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    } else {
      cImei.font = { name: 'Calibri', size: 10, color: { argb: 'FF9CA3AF' } };
    }

    // Col 9: Payment Method badge
    applyPaymentBadgeStyle(dataRow.getCell(9), item.paymentMethod || 'Cash');

    // Col 10: Amount (PHP)
    const cAmount = dataRow.getCell(10);
    cAmount.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF6B21A8' } };
    cAmount.alignment = { vertical: 'middle', horizontal: 'right' };
    cAmount.numFmt = '"₱"#,##0.00';

    // Col 11: Purchase Date
    const cDate = dataRow.getCell(11);
    cDate.font = { name: 'Calibri', size: 10, color: { argb: 'FF374151' } };
    cDate.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  // Totals Footer Row
  if (totalOrders > 0) {
    const footerRowNum = lastDataRow + 1;
    const footerRow = ws.getRow(footerRowNum);
    footerRow.height = 28;

    ws.mergeCells(footerRowNum, 1, footerRowNum, 5);
    ws.mergeCells(footerRowNum, 7, footerRowNum, 9);

    for (let c = 1; c <= colCount; c++) {
      const cell = footerRow.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOOTER_BG } };
      cell.border = {
        top: { style: 'medium', color: { argb: BRAND_DARK } },
        bottom: { style: 'double', color: { argb: BRAND_DARK } },
        left: { style: 'thin', color: { argb: BRAND_BORDER } },
        right: { style: 'thin', color: { argb: BRAND_BORDER } },
      };
    }

    const labelTotalOrders = footerRow.getCell(1);
    labelTotalOrders.value = `GRAND TOTAL (${totalOrders} Orders)`;
    labelTotalOrders.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF4C1D95' } };
    labelTotalOrders.alignment = { vertical: 'middle', horizontal: 'right' };

    const qtySumCell = footerRow.getCell(6);
    qtySumCell.value = { formula: `SUM(F${firstDataRow}:F${lastDataRow})` };
    qtySumCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF4C1D95' } };
    qtySumCell.alignment = { vertical: 'middle', horizontal: 'center' };
    qtySumCell.numFmt = '#,##0';

    const labelTotalRev = footerRow.getCell(7);
    labelTotalRev.value = 'TOTAL VERIFIED REVENUE';
    labelTotalRev.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4C1D95' } };
    labelTotalRev.alignment = { vertical: 'middle', horizontal: 'right' };

    const amountSumCell = footerRow.getCell(10);
    amountSumCell.value = { formula: `SUM(J${firstDataRow}:J${lastDataRow})` };
    amountSumCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_DARK } };
    amountSumCell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
    amountSumCell.alignment = { vertical: 'middle', horizontal: 'right' };
    amountSumCell.numFmt = '"₱"#,##0.00';
  }

  // Trigger Download
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const safeScope = payload.scopeLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const dateTag = new Date().toISOString().split('T')[0];
  const link = document.createElement('a');
  link.href = url;
  link.download = `${payload.filePrefix}_${safeScope}_${dateTag}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

