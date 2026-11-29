import { jsPDF } from 'jspdf';
import { GRAPHIX_LOGO_BASE64 } from './graphix-logo-base64';

export interface ProductAnalyticsPdfOptions {
  branchLabel: string;
  periodLabel: string;
  generatedBy?: string;
  thisPeriodSales: number;
  lastPeriodSales: number;
  allTimeSales: number;
  totalUsers: string | number;
  periodCardLabel: string;
  previousCardLabel: string;
  chartRows: Array<{ label: string; value: number }>;
  paymentBreakdown?: {
    cashAmount?: number;
    gcashAmount?: number;
    cashCount?: number;
    gcashCount?: number;
  };
}

export interface RepairAnalyticsPdfOptions {
  branchLabel: string;
  periodLabel: string;
  generatedBy?: string;
  summary: {
    totalRequests: number;
    pendingRepairs: number;
    acceptedRepairs: number;
    inProgressRepairs: number;
    completedRepairs: number;
    cancelledRepairs: number;
    repairRevenue: number;
  };
  revenue: {
    thisYear: number;
    lastYear: number;
    allTime: number;
    periodRevenue: number;
  };
  paymentMethods?: {
    cash?: { totalAmount: number; transactionCount: number };
    gcash?: { totalAmount: number; transactionCount: number };
  };
  monthlyActivity: number[];
  monthlyRevenue: number[];
}

export interface GeneratedPdfResult {
  doc: jsPDF;
  fileName: string;
  base64: string;
  fileSize: number;
}

const fmtPhp = (val: number) =>
  `PHP ${(val || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function addHeaderBanner(doc: jsPDF, title: string, branchLabel: string, periodLabel: string, generatedBy?: string) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Purple Brand Header Band
  doc.setFillColor(92, 0, 153);
  doc.rect(0, 0, pageWidth, 34, 'F');

  // Logo
  try {
    if (GRAPHIX_LOGO_BASE64) {
      doc.addImage(GRAPHIX_LOGO_BASE64, 'JPEG', 14, 6, 20, 20);
    }
  } catch {
    // ignore logo error
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('GRAPHIX MANAGEMENT SYSTEM', 39, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(233, 213, 255);
  doc.text(title, 39, 22);

  // Right metadata
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  const nowStr = new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Branch: ${branchLabel}`, pageWidth - 14, 13, { align: 'right' });
  doc.text(`Period: ${periodLabel}`, pageWidth - 14, 19, { align: 'right' });
  doc.text(`Generated: ${nowStr}`, pageWidth - 14, 25, { align: 'right' });
  if (generatedBy) {
    doc.text(`Prepared by: ${generatedBy}`, pageWidth - 14, 31, { align: 'right' });
  }
}

function addFooter(doc: jsPDF) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(229, 231, 235);
    doc.line(14, pageHeight - 14, pageWidth - 14, pageHeight - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text('Graphix Store — Official Analytics Report', 14, pageHeight - 8.5);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 14, pageHeight - 8.5, { align: 'right' });
  }
}

function finalizePdf(doc: jsPDF, fileName: string): GeneratedPdfResult {
  addFooter(doc);
  const dataUri = doc.output('datauristring');
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1] || '' : dataUri;
  const fileSize = Math.round((base64.length * 3) / 4);
  return { doc, fileName, base64, fileSize };
}

export function generateProductAnalyticsPDF(options: ProductAnalyticsPdfOptions): GeneratedPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  addHeaderBanner(
    doc,
    'Product Purchase Analytics Report',
    options.branchLabel,
    options.periodLabel,
    options.generatedBy
  );

  let y = 44;

  // Section 1: KPI Summary Cards
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text('1. Executive Sales Summary', 14, y);
  y += 5;

  const cards = [
    { label: options.periodCardLabel, value: fmtPhp(options.thisPeriodSales) },
    { label: options.previousCardLabel, value: fmtPhp(options.lastPeriodSales) },
    { label: 'ALL-TIME SALES', value: fmtPhp(options.allTimeSales) },
    { label: 'TOTAL USERS (ALL-TIME)', value: String(options.totalUsers) },
  ];

  const cardW = (pageWidth - 28 - 9) / 4;
  cards.forEach((c, idx) => {
    const x = 14 + idx * (cardW + 3);
    doc.setFillColor(250, 245, 255);
    doc.setDrawColor(233, 213, 255);
    doc.roundedRect(x, y, cardW, 20, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(107, 114, 128);
    doc.text(c.label.toUpperCase().slice(0, 24), x + 3, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(92, 0, 153);
    doc.text(c.value, x + 3, y + 14.5);
  });

  y += 29;

  // Section 2: Sales Trend Breakdown Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text(`2. Sales Performance Breakdown (${options.periodLabel})`, 14, y);
  y += 5;

  // Table header
  doc.setFillColor(92, 0, 153);
  doc.rect(14, y, pageWidth - 28, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('TIMEFRAME', 18, y + 5.3);
  doc.text('SALES AMOUNT (PHP)', pageWidth - 18, y + 5.3, { align: 'right' });
  y += 8;

  const rows = options.chartRows.length > 0 ? options.chartRows : [{ label: 'No sales recorded', value: 0 }];
  let totalTrend = 0;

  rows.forEach((row, idx) => {
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    totalTrend += row.value || 0;
    if (idx % 2 === 0) {
      doc.setFillColor(249, 250, 251);
      doc.rect(14, y, pageWidth - 28, 7.5, 'F');
    }
    doc.setDrawColor(229, 231, 235);
    doc.line(14, y + 7.5, pageWidth - 14, y + 7.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(31, 41, 55);
    doc.text(String(row.label), 18, y + 5);

    doc.setFont('helvetica', 'bold');
    doc.text(fmtPhp(row.value), pageWidth - 18, y + 5, { align: 'right' });
    y += 7.5;
  });

  // Total row
  doc.setFillColor(243, 232, 255);
  doc.rect(14, y, pageWidth - 28, 8.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(92, 0, 153);
  doc.text('TOTAL RECORDED IN BREAKDOWN', 18, y + 5.6);
  doc.text(fmtPhp(totalTrend), pageWidth - 18, y + 5.6, { align: 'right' });
  y += 16;

  // Section 3: Payment Method Summary (if available)
  if (options.paymentBreakdown) {
    if (y > 245) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(31, 41, 55);
    doc.text('3. Payment Method Summary', 14, y);
    y += 5;

    const cashAmt = options.paymentBreakdown.cashAmount || 0;
    const gcashAmt = options.paymentBreakdown.gcashAmount || 0;
    const cashCnt = options.paymentBreakdown.cashCount || 0;
    const gcashCnt = options.paymentBreakdown.gcashCount || 0;

    doc.setFillColor(249, 250, 251);
    doc.setDrawColor(229, 231, 235);
    doc.roundedRect(14, y, pageWidth - 28, 18, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(31, 41, 55);
    doc.text(`Cash Payments: ${fmtPhp(cashAmt)} (${cashCnt} orders)`, 18, y + 7);
    doc.text(`GCash Payments: ${fmtPhp(gcashAmt)} (${gcashCnt} orders)`, 18, y + 13.5);
  }

  const safeBranch = options.branchLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const safePeriod = options.periodLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const fileName = `Graphix_Product_Analytics_${safeBranch}_${safePeriod}.pdf`;
  return finalizePdf(doc, fileName);
}

export function generateRepairAnalyticsPDF(options: RepairAnalyticsPdfOptions): GeneratedPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  addHeaderBanner(
    doc,
    'Gadget Repair Analytics Report',
    options.branchLabel,
    options.periodLabel,
    options.generatedBy
  );

  let y = 44;

  // Section 1: KPI Summary Cards
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text('1. Executive Repair Summary', 14, y);
  y += 5;

  const completionRate =
    options.summary.totalRequests > 0
      ? Math.round((options.summary.completedRepairs / options.summary.totalRequests) * 100)
      : 0;

  const cards = [
    { label: 'PERIOD REPAIR REVENUE', value: fmtPhp(options.summary.repairRevenue || options.revenue.periodRevenue) },
    { label: 'COMPLETED REPAIRS', value: `${options.summary.completedRepairs} (${completionRate}%)` },
    { label: 'TOTAL REQUESTS', value: `${options.summary.totalRequests} records` },
    { label: 'ALL-TIME REPAIR SALES', value: fmtPhp(options.revenue.allTime) },
  ];

  const cardW = (pageWidth - 28 - 9) / 4;
  cards.forEach((c, idx) => {
    const x = 14 + idx * (cardW + 3);
    doc.setFillColor(250, 245, 255);
    doc.setDrawColor(233, 213, 255);
    doc.roundedRect(x, y, cardW, 20, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(107, 114, 128);
    doc.text(c.label, x + 3, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(92, 0, 153);
    doc.text(c.value, x + 3, y + 14.5);
  });

  y += 28;

  // Section 2: Status Distribution
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text('2. Repair Status Distribution', 14, y);
  y += 5;

  const statusRows = [
    { label: 'Pending Approval', count: options.summary.pendingRepairs },
    { label: 'Accepted', count: options.summary.acceptedRepairs },
    { label: 'In Progress (Diagnostic / Repairing)', count: options.summary.inProgressRepairs },
    { label: 'Completed', count: options.summary.completedRepairs },
    { label: 'Cancelled', count: options.summary.cancelledRepairs },
  ];

  doc.setFillColor(92, 0, 153);
  doc.rect(14, y, pageWidth - 28, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('STATUS', 18, y + 5);
  doc.text('COUNT', pageWidth - 18, y + 5, { align: 'right' });
  y += 7.5;

  statusRows.forEach((r, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(249, 250, 251);
      doc.rect(14, y, pageWidth - 28, 7, 'F');
    }
    doc.setDrawColor(229, 231, 235);
    doc.line(14, y + 7, pageWidth - 14, y + 7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(31, 41, 55);
    doc.text(r.label, 18, y + 4.8);
    doc.setFont('helvetica', 'bold');
    doc.text(`${r.count}`, pageWidth - 18, y + 4.8, { align: 'right' });
    y += 7;
  });

  y += 10;

  // Section 3: Monthly Repair Activity & Revenue
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text('3. Monthly Repair Activity & Revenue', 14, y);
  y += 5;

  doc.setFillColor(92, 0, 153);
  doc.rect(14, y, pageWidth - 28, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('MONTH', 18, y + 5);
  doc.text('REPAIR JOBS', pageWidth / 2, y + 5, { align: 'center' });
  doc.text('REVENUE (PHP)', pageWidth - 18, y + 5, { align: 'right' });
  y += 7.5;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  months.forEach((m, idx) => {
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    if (idx % 2 === 0) {
      doc.setFillColor(249, 250, 251);
      doc.rect(14, y, pageWidth - 28, 6.8, 'F');
    }
    doc.setDrawColor(229, 231, 235);
    doc.line(14, y + 6.8, pageWidth - 14, y + 6.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(31, 41, 55);
    doc.text(m, 18, y + 4.7);
    doc.text(`${options.monthlyActivity[idx] || 0}`, pageWidth / 2, y + 4.7, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(fmtPhp(options.monthlyRevenue[idx] || 0), pageWidth - 18, y + 4.7, { align: 'right' });
    y += 6.8;
  });

  const safeBranch = options.branchLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const safePeriod = options.periodLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const fileName = `Graphix_Repair_Analytics_${safeBranch}_${safePeriod}.pdf`;
  return finalizePdf(doc, fileName);
}

