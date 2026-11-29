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


export interface SalesBreakdownPdfOptions {
  title: string;
  branchLabel: string;
  periodLabel: string;
  totalRevenue: number;
  totalUnitsSold: number;
  totalTransactions: number;
  cashCount?: number;
  gcashCount?: number;
  inStoreCount?: number;
  onlineCount?: number;
  productsSold: Array<{
    rank?: number;
    name: string;
    variant?: string;
    quantitySold: number;
    avgUnitPrice: number;
    totalRevenue: number;
    percentageShare?: number;
    branches?: Array<{ branch: string; quantity: number }>;
  }>;
  monthlyAnalytics?: Array<{
    monthLabel: string;
    revenue: number;
    unitsSold: number;
    transactions: number;
  }>;
}

export interface RepairBreakdownPdfOptions {
  title: string;
  branchLabel: string;
  periodLabel: string;
  totalRevenue: number;
  completedCount: number;
  totalRequests: number;
  devicesRepaired: Array<{
    rank?: number;
    deviceName: string;
    jobCount: number;
    completedCount: number;
    avgCost: number;
    totalRevenue: number;
    percentageShare?: number;
    branches?: Array<{ branch: string; jobs: number }>;
  }>;
  monthlyAnalytics?: Array<{
    monthLabel: string;
    revenue: number;
    completed: number;
    requests: number;
  }>;
}

export function generateSalesBreakdownPDF(options: SalesBreakdownPdfOptions): GeneratedPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  addHeaderBanner(
    doc,
    `${options.title} — Detailed Sales Breakdown`,
    options.branchLabel,
    options.periodLabel
  );

  let y = 44;

  // Section 1: Summary KPIs
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text('1. Detailed Sales Summary', 14, y);
  y += 5;

  const cards = [
    { label: 'TOTAL SALES', value: fmtPhp(options.totalRevenue) },
    { label: 'TOTAL QUANTITIES SOLD', value: `${options.totalUnitsSold} units` },
    {
      label: 'TRANSACTIONS',
      value: `${options.totalTransactions} records`,
      sub:
        options.cashCount !== undefined || options.gcashCount !== undefined
          ? `Cash: ${options.cashCount || 0} | GCash: ${options.gcashCount || 0}`
          : undefined,
    },
    {
      label: 'BRANCH / CHANNEL',
      value: options.branchLabel.replace(/\s*Branch$/i, ''),
      sub:
        options.inStoreCount !== undefined || options.onlineCount !== undefined
          ? `In-Store: ${options.inStoreCount || 0} | Online: ${options.onlineCount || 0}`
          : undefined,
    },
  ];

  const cardW = (pageWidth - 28 - 9) / 4;
  cards.forEach((c, idx) => {
    const x = 14 + idx * (cardW + 3);
    doc.setFillColor(250, 245, 255);
    doc.setDrawColor(233, 213, 255);
    doc.roundedRect(x, y, cardW, 22, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(107, 114, 128);
    doc.text(c.label.slice(0, 24), x + 2.5, y + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(92, 0, 153);
    doc.text(String(c.value).slice(0, 20), x + 2.5, y + 13);

    if (c.sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(107, 114, 128);
      doc.text(c.sub.slice(0, 26), x + 2.5, y + 18.5);
    }
  });

  y += 30;

  // Section 2: Products Sold Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text(`2. Products Sold (${options.productsSold.length} items)`, 14, y);
  y += 5;

  const drawProductsHeader = () => {
    doc.setFillColor(92, 0, 153);
    doc.rect(14, y, pageWidth - 28, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text('#', 16.5, y + 5);
    doc.text('PRODUCT & VARIANT', 24, y + 5);
    doc.text('BRANCH', 96, y + 5);
    doc.text('QTY', 128, y + 5, { align: 'right' });
    doc.text('AVG PRICE', 154, y + 5, { align: 'right' });
    doc.text('TOTAL SALES', 182, y + 5, { align: 'right' });
    doc.text('SHARE', pageWidth - 15.5, y + 5, { align: 'right' });
    y += 7.5;
  };

  drawProductsHeader();

  const rows = options.productsSold;
  if (rows.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(107, 114, 128);
    doc.text('No products sold in this period.', 18, y + 6);
    y += 12;
  } else {
    rows.forEach((p, idx) => {
      if (y > 268) {
        doc.addPage();
        y = 20;
        drawProductsHeader();
      }
      if (idx % 2 === 0) {
        doc.setFillColor(249, 250, 251);
        doc.rect(14, y, pageWidth - 28, 8, 'F');
      }
      doc.setDrawColor(229, 231, 235);
      doc.line(14, y + 8, pageWidth - 14, y + 8);

      const prodLabel = `${p.name || 'Product'}${p.variant ? ` (${p.variant})` : ''}`;
      const branchSummary = (p.branches || []).map((b) => `${b.branch}:${b.quantity}`).join(', ') || options.branchLabel;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(107, 114, 128);
      doc.text(String(p.rank ?? idx + 1), 16.5, y + 5.2);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(31, 41, 55);
      doc.text(prodLabel.slice(0, 38), 24, y + 5.2);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(75, 85, 99);
      doc.text(branchSummary.slice(0, 18), 96, y + 5.2);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(31, 41, 55);
      doc.text(String(p.quantitySold || 0), 128, y + 5.2, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.text(fmtPhp(p.avgUnitPrice || 0), 154, y + 5.2, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(92, 0, 153);
      doc.text(fmtPhp(p.totalRevenue || 0), 182, y + 5.2, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(75, 85, 99);
      doc.text(`${p.percentageShare ?? 0}%`, pageWidth - 15.5, y + 5.2, { align: 'right' });
      y += 8;
    });
  }

  // Section 3: Monthly Analytics (if available)
  if (options.monthlyAnalytics && options.monthlyAnalytics.length > 0) {
    y += 8;
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(31, 41, 55);
    doc.text('3. Monthly Sales Summary', 14, y);
    y += 5;

    doc.setFillColor(92, 0, 153);
    doc.rect(14, y, pageWidth - 28, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('MONTH', 18, y + 5);
    doc.text('UNITS SOLD', 105, y + 5, { align: 'right' });
    doc.text('TRANSACTIONS', 142, y + 5, { align: 'right' });
    doc.text('REVENUE (PHP)', pageWidth - 18, y + 5, { align: 'right' });
    y += 7.5;

    options.monthlyAnalytics.forEach((m, idx) => {
      if (y > 268) {
        doc.addPage();
        y = 20;
      }
      if (idx % 2 === 0) {
        doc.setFillColor(249, 250, 251);
        doc.rect(14, y, pageWidth - 28, 7, 'F');
      }
      doc.setDrawColor(229, 231, 235);
      doc.line(14, y + 7, pageWidth - 14, y + 7);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(31, 41, 55);
      doc.text(String(m.monthLabel), 18, y + 4.8);
      doc.text(String(m.unitsSold || 0), 105, y + 4.8, { align: 'right' });
      doc.text(String(m.transactions || 0), 142, y + 4.8, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(fmtPhp(m.revenue || 0), pageWidth - 18, y + 4.8, { align: 'right' });
      y += 7;
    });
  }

  const safeTitle = options.title.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const safeBranch = options.branchLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const fileName = `Graphix_${safeTitle}_Breakdown_${safeBranch}.pdf`;
  return finalizePdf(doc, fileName);
}

export function generateRepairBreakdownPDF(options: RepairBreakdownPdfOptions): GeneratedPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  addHeaderBanner(
    doc,
    `${options.title} — Detailed Repair Breakdown`,
    options.branchLabel,
    options.periodLabel
  );

  let y = 44;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text('1. Detailed Repair Summary', 14, y);
  y += 5;

  const rate = options.totalRequests > 0 ? Math.round((options.completedCount / options.totalRequests) * 100) : 0;
  const cards = [
    { label: 'TOTAL REPAIR REVENUE', value: fmtPhp(options.totalRevenue) },
    { label: 'COMPLETED JOBS', value: `${options.completedCount} (${rate}%)` },
    { label: 'TOTAL REQUESTS', value: `${options.totalRequests} records` },
    { label: 'BRANCH SCOPE', value: options.branchLabel.replace(/\s*Branch$/i, '') },
  ];

  const cardW = (pageWidth - 28 - 9) / 4;
  cards.forEach((c, idx) => {
    const x = 14 + idx * (cardW + 3);
    doc.setFillColor(250, 245, 255);
    doc.setDrawColor(233, 213, 255);
    doc.roundedRect(x, y, cardW, 20, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(107, 114, 128);
    doc.text(c.label.slice(0, 24), x + 2.5, y + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(92, 0, 153);
    doc.text(String(c.value).slice(0, 20), x + 2.5, y + 14);
  });

  y += 28;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text(`2. Repaired Devices & Services (${options.devicesRepaired.length} items)`, 14, y);
  y += 5;

  const drawDevicesHeader = () => {
    doc.setFillColor(92, 0, 153);
    doc.rect(14, y, pageWidth - 28, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text('#', 16.5, y + 5);
    doc.text('DEVICE / SERVICE', 24, y + 5);
    doc.text('JOBS', 112, y + 5, { align: 'right' });
    doc.text('COMPLETED', 136, y + 5, { align: 'right' });
    doc.text('AVG COST', 162, y + 5, { align: 'right' });
    doc.text('REVENUE', pageWidth - 16, y + 5, { align: 'right' });
    y += 7.5;
  };

  drawDevicesHeader();

  if (options.devicesRepaired.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(107, 114, 128);
    doc.text('No repair records in this period.', 18, y + 6);
    y += 12;
  } else {
    options.devicesRepaired.forEach((d, idx) => {
      if (y > 268) {
        doc.addPage();
        y = 20;
        drawDevicesHeader();
      }
      if (idx % 2 === 0) {
        doc.setFillColor(249, 250, 251);
        doc.rect(14, y, pageWidth - 28, 7.5, 'F');
      }
      doc.setDrawColor(229, 231, 235);
      doc.line(14, y + 7.5, pageWidth - 14, y + 7.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(107, 114, 128);
      doc.text(String(d.rank ?? idx + 1), 16.5, y + 5);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(31, 41, 55);
      doc.text((d.deviceName || 'Device').slice(0, 44), 24, y + 5);

      doc.setFont('helvetica', 'normal');
      doc.text(String(d.jobCount || 0), 112, y + 5, { align: 'right' });
      doc.text(String(d.completedCount || 0), 136, y + 5, { align: 'right' });
      doc.text(fmtPhp(d.avgCost || 0), 162, y + 5, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(92, 0, 153);
      doc.text(fmtPhp(d.totalRevenue || 0), pageWidth - 16, y + 5, { align: 'right' });
      y += 7.5;
    });
  }

  const safeTitle = options.title.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const safeBranch = options.branchLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const fileName = `Graphix_Repair_${safeTitle}_Breakdown_${safeBranch}.pdf`;
  return finalizePdf(doc, fileName);
}
