import { jsPDF } from 'jspdf';
import { GRAPHIX_LOGO_BASE64 } from './graphix-logo-base64';

export interface CompletedRepairPdfItem {
  receiptId: string;
  customerName: string;
  customerEmail?: string;
  deviceName: string;
  issue: string;
  branch: string;
  technician: string;
  totalCost: number;
  downpayment?: number;
  remainingBalance?: number;
  status?: string;
  date: string;
}

export interface CompletedRepairsPdfOptions {
  repairs: CompletedRepairPdfItem[];
  reportType: 'full' | 'downpayment';
  scopeLabel: string;
  userRole?: string;
  filterDate?: string;
  searchQuery?: string;
}

function formatPeso(amount: number): string {
  return Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function drawPriceWithPeso(
  doc: jsPDF,
  price: number,
  rightX: number,
  y: number,
  fontSize = 8
) {
  const numStr = formatPeso(price);
  const fullText = `P ${numStr}`;
  const totalWidth = doc.getTextWidth(fullText);
  const startX = rightX - totalWidth;

  doc.text(fullText, startX, y);

  const pWidth = doc.getTextWidth('P');
  const scale = fontSize / 8;
  const line1Y = y - 1.6 * scale;
  const line2Y = y - 1.1 * scale;

  const prevLineWidth = doc.getLineWidth();
  doc.setLineWidth(0.2 * scale);
  doc.line(startX - 0.2, line1Y, startX + pWidth + 0.2, line1Y);
  doc.line(startX - 0.2, line2Y, startX + pWidth + 0.2, line2Y);
  doc.setLineWidth(prevLineWidth);
}

function drawLeftAlignedPriceWithPeso(
  doc: jsPDF,
  amount: number,
  leftX: number,
  y: number,
  fontSize = 9.5
) {
  const numStr = formatPeso(amount);
  const fullText = `P ${numStr}`;
  doc.text(fullText, leftX, y);

  const pWidth = doc.getTextWidth('P');
  const scale = fontSize / 8;
  const line1Y = y - 1.6 * scale;
  const line2Y = y - 1.1 * scale;

  const prevLineWidth = doc.getLineWidth();
  doc.setLineWidth(0.2 * scale);
  doc.line(leftX - 0.2, line1Y, leftX + pWidth + 0.2, line1Y);
  doc.line(leftX - 0.2, line2Y, leftX + pWidth + 0.2, line2Y);
  doc.setLineWidth(prevLineWidth);
}

export async function generateCompletedRepairsPDF(
  options: CompletedRepairsPdfOptions
) {
  const {
    repairs,
    reportType,
    scopeLabel,
    userRole = 'Admin',
    filterDate,
    searchQuery,
  } = options;

  const isDownpayment = reportType === 'downpayment';
  const reportTitle = isDownpayment
    ? 'REPAIR DOWNPAYMENTS REPORT'
    : 'COMPLETED REPAIRS REPORT';

  const totalCount = repairs.length;
  const totalCostSum = repairs.reduce(
    (sum, r) => sum + Number(r.totalCost || 0),
    0
  );
  const avgCost = totalCount > 0 ? totalCostSum / totalCount : 0;
  const paidCount = repairs.filter((r) => Number(r.totalCost || 0) > 0).length;
  const freeCount = totalCount - paidCount;
  const totalDownpayment = repairs.reduce(
    (sum, r) => sum + Number(r.downpayment || 0),
    0
  );
  const totalBalance = repairs.reduce(
    (sum, r) => sum + Number(r.remainingBalance || 0),
    0
  );

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 297;
  const pageHeight = 210;
  const margin = 14;
  const printableWidth = pageWidth - margin * 2; // 269mm
  const bottomMargin = 18;
  const maxY = pageHeight - bottomMargin;

  // Column layouts (sum = 269mm)
  const fullCols = {
    receiptId: 30,
    customer: 42,
    device: 38,
    issue: 48,
    branch: 26,
    technician: 30,
    totalCost: 29,
    date: 26,
  };
  const fullPos = {
    receiptId: margin,
    customer: margin + fullCols.receiptId,
    device: margin + fullCols.receiptId + fullCols.customer,
    issue: margin + fullCols.receiptId + fullCols.customer + fullCols.device,
    branch:
      margin +
      fullCols.receiptId +
      fullCols.customer +
      fullCols.device +
      fullCols.issue,
    technician:
      margin +
      fullCols.receiptId +
      fullCols.customer +
      fullCols.device +
      fullCols.issue +
      fullCols.branch,
    totalCost:
      margin +
      fullCols.receiptId +
      fullCols.customer +
      fullCols.device +
      fullCols.issue +
      fullCols.branch +
      fullCols.technician,
    date:
      margin +
      fullCols.receiptId +
      fullCols.customer +
      fullCols.device +
      fullCols.issue +
      fullCols.branch +
      fullCols.technician +
      fullCols.totalCost,
  };

  const dpCols = {
    receiptId: 27,
    customer: 36,
    device: 44,
    branch: 24,
    technician: 27,
    downpayment: 29,
    balance: 29,
    totalCost: 29,
    date: 24,
  };
  const dpPos = {
    receiptId: margin,
    customer: margin + dpCols.receiptId,
    device: margin + dpCols.receiptId + dpCols.customer,
    branch: margin + dpCols.receiptId + dpCols.customer + dpCols.device,
    technician:
      margin + dpCols.receiptId + dpCols.customer + dpCols.device + dpCols.branch,
    downpayment:
      margin +
      dpCols.receiptId +
      dpCols.customer +
      dpCols.device +
      dpCols.branch +
      dpCols.technician,
    balance:
      margin +
      dpCols.receiptId +
      dpCols.customer +
      dpCols.device +
      dpCols.branch +
      dpCols.technician +
      dpCols.downpayment,
    totalCost:
      margin +
      dpCols.receiptId +
      dpCols.customer +
      dpCols.device +
      dpCols.branch +
      dpCols.technician +
      dpCols.downpayment +
      dpCols.balance,
    date:
      margin +
      dpCols.receiptId +
      dpCols.customer +
      dpCols.device +
      dpCols.branch +
      dpCols.technician +
      dpCols.downpayment +
      dpCols.balance +
      dpCols.totalCost,
  };

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const generatedMeta = `Generated: ${dateStr} | ${timeStr} | ${userRole}`;

  const activeFilters: string[] = [scopeLabel];
  if (filterDate) activeFilters.push(`Date: ${filterDate}`);
  if (searchQuery?.trim()) activeFilters.push(`Search: "${searchQuery.trim()}"`);

  function drawFirstPageHeader(): number {
    const logoX = margin;
    const logoY = 12.5;
    const logoSize = 16;

    if (GRAPHIX_LOGO_BASE64) {
      try {
        doc.addImage(GRAPHIX_LOGO_BASE64, 'JPEG', logoX, logoY, logoSize, logoSize);
      } catch (err) {
        console.warn('Could not render Graphix logo in PDF:', err);
      }
    }

    const titleX = logoX + logoSize + 4;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(92, 0, 153);
    doc.text('GRAPHIX MANAGEMENT', titleX, 17.5);

    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(reportTitle, titleX, 23);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(92, 0, 153);
    doc.text(activeFilters.join('  |  '), titleX, 28);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(generatedMeta, pageWidth - margin, 23, { align: 'right' });

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(margin, 31.5, pageWidth - margin, 31.5);

    // 4 Lavender Summary Cards
    const cardY = 34.5;
    const cardHeight = 15;
    const cardWidth = (printableWidth - 9) / 4;

    const summaryCards: Array<{
      label: string;
      textVal?: string;
      currencyVal?: number;
    }> = isDownpayment
      ? [
          { label: 'TOTAL REPAIRS', textVal: `${totalCount} records` },
          { label: 'DOWNPAYMENTS COLLECTED', currencyVal: totalDownpayment },
          { label: 'REMAINING BALANCE', currencyVal: totalBalance },
          { label: 'TOTAL CONTRACT VALUE', currencyVal: totalCostSum },
        ]
      : [
          { label: 'TOTAL REPAIRS', textVal: `${totalCount} records` },
          { label: 'TOTAL REPAIR REVENUE', currencyVal: totalCostSum },
          { label: 'AVERAGE REPAIR COST', currencyVal: avgCost },
          {
            label: 'REVENUE BREAKDOWN',
            textVal: `Paid: ${paidCount} | Free/Warranty: ${freeCount}`,
          },
        ];

    summaryCards.forEach((card, idx) => {
      const cardX = margin + idx * (cardWidth + 3);

      doc.setFillColor(250, 245, 255);
      doc.setDrawColor(233, 213, 255);
      doc.setLineWidth(0.3);
      doc.roundedRect(cardX, cardY, cardWidth, cardHeight, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(126, 34, 206);
      doc.text(card.label, cardX + 3.5, cardY + 4.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      if (card.currencyVal !== undefined) {
        drawLeftAlignedPriceWithPeso(
          doc,
          card.currencyVal,
          cardX + 3.5,
          cardY + 11,
          9.5
        );
      } else {
        doc.text(card.textVal || '', cardX + 3.5, cardY + 11);
      }
    });

    return cardY + cardHeight + 5;
  }

  function drawTableHeader(y: number): number {
    const headerHeight = 8;

    doc.setFillColor(92, 0, 153);
    doc.rect(margin, y, printableWidth, headerHeight, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);

    const textY = y + 5.2;

    if (isDownpayment) {
      doc.text('Receipt ID', dpPos.receiptId + 2.5, textY);
      doc.text('Customer', dpPos.customer + 2, textY);
      doc.text('Device & Issue', dpPos.device + 2, textY);
      doc.text('Branch', dpPos.branch + dpCols.branch / 2, textY, { align: 'center' });
      doc.text('Technician', dpPos.technician + 2, textY);
      doc.text('Downpayment', dpPos.downpayment + dpCols.downpayment - 2.5, textY, {
        align: 'right',
      });
      doc.text('Balance', dpPos.balance + dpCols.balance - 2.5, textY, {
        align: 'right',
      });
      doc.text('Total Cost', dpPos.totalCost + dpCols.totalCost - 2.5, textY, {
        align: 'right',
      });
      doc.text('Date', dpPos.date + dpCols.date / 2, textY, { align: 'center' });
    } else {
      doc.text('Receipt ID', fullPos.receiptId + 2.5, textY);
      doc.text('Customer', fullPos.customer + 2, textY);
      doc.text('Device Name', fullPos.device + 2, textY);
      doc.text('Issue / Service', fullPos.issue + 2, textY);
      doc.text('Branch', fullPos.branch + fullCols.branch / 2, textY, {
        align: 'center',
      });
      doc.text('Technician', fullPos.technician + 2, textY);
      doc.text('Total Cost', fullPos.totalCost + fullCols.totalCost - 2.5, textY, {
        align: 'right',
      });
      doc.text('Date', fullPos.date + fullCols.date / 2, textY, {
        align: 'center',
      });
    }

    return y + headerHeight;
  }

  function drawSubsequentPageHeader(): number {
    const miniLogoSize = 6;
    if (GRAPHIX_LOGO_BASE64) {
      try {
        doc.addImage(GRAPHIX_LOGO_BASE64, 'JPEG', margin, 9.5, miniLogoSize, miniLogoSize);
      } catch {}
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(92, 0, 153);
    doc.text(
      `GRAPHIX MANAGEMENT — ${reportTitle}`,
      margin + miniLogoSize + 2.5,
      14
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`${scopeLabel} | ${generatedMeta}`, pageWidth - margin, 14, {
      align: 'right',
    });

    return drawTableHeader(18);
  }

  let currentY = drawFirstPageHeader();
  currentY = drawTableHeader(currentY);

  repairs.forEach((row, index) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);

    const custWidth = (isDownpayment ? dpCols.customer : fullCols.customer) - 4;
    const devWidth = (isDownpayment ? dpCols.device : fullCols.device) - 4;
    const custLines = doc.splitTextToSize(row.customerName || 'Walk-in Customer', custWidth) as string[];
    const devLines = doc.splitTextToSize(
      isDownpayment
        ? `${row.deviceName} (${row.issue || 'General Issue'})`
        : row.deviceName || 'Device',
      devWidth
    ) as string[];
    const issueLines = isDownpayment
      ? []
      : (doc.splitTextToSize(row.issue || 'General Issue', fullCols.issue - 4) as string[]);

    const maxLines = Math.max(
      1,
      Math.min(2, custLines.length),
      Math.min(2, devLines.length),
      Math.min(2, issueLines.length)
    );
    const rowHeight = maxLines > 1 || (!isDownpayment && row.customerEmail) ? 11 : 8.5;

    if (currentY + rowHeight > maxY) {
      doc.addPage();
      currentY = drawSubsequentPageHeader();
    }

    if (index % 2 === 1) {
      doc.setFillColor(250, 245, 255);
      doc.rect(margin, currentY, printableWidth, rowHeight, 'F');
    }

    doc.setDrawColor(241, 245, 249);
    doc.setLineWidth(0.2);
    doc.line(margin, currentY + rowHeight, margin + printableWidth, currentY + rowHeight);

    const topTextY = currentY + 5;

    if (isDownpayment) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(126, 34, 206);
      const safeId = doc.splitTextToSize(row.receiptId, dpCols.receiptId - 3) as string[];
      doc.text(safeId[0] || row.receiptId, dpPos.receiptId + 2.5, topTextY);

      doc.setTextColor(15, 23, 42);
      doc.text(custLines.slice(0, 2), dpPos.customer + 2, topTextY);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      doc.text(devLines.slice(0, 2), dpPos.device + 2, topTextY);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(92, 0, 153);
      doc.text((row.branch || 'Tagoloan').slice(0, 12), dpPos.branch + dpCols.branch / 2, topTextY, {
        align: 'center',
      });

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      const safeTech = doc.splitTextToSize(row.technician || 'Unassigned', dpCols.technician - 3) as string[];
      doc.text(safeTech[0] || row.technician, dpPos.technician + 2, topTextY);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(16, 185, 129);
      drawPriceWithPeso(doc, Number(row.downpayment || 0), dpPos.downpayment + dpCols.downpayment - 2.5, topTextY, 7.5);

      const rem = Number(row.remainingBalance || 0);
      doc.setTextColor(rem > 0 ? 225 : 16, rem > 0 ? 29 : 185, rem > 0 ? 72 : 129);
      drawPriceWithPeso(doc, rem, dpPos.balance + dpCols.balance - 2.5, topTextY, 7.5);

      doc.setTextColor(15, 23, 42);
      drawPriceWithPeso(doc, Number(row.totalCost || 0), dpPos.totalCost + dpCols.totalCost - 2.5, topTextY, 7.5);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(row.date, dpPos.date + dpCols.date / 2, topTextY, { align: 'center' });
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(126, 34, 206);
      const safeId = doc.splitTextToSize(row.receiptId, fullCols.receiptId - 3) as string[];
      doc.text(safeId[0] || row.receiptId, fullPos.receiptId + 2.5, topTextY);

      doc.setTextColor(15, 23, 42);
      doc.text(custLines[0] || row.customerName, fullPos.customer + 2, topTextY);
      if (row.customerEmail) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        const safeEmail = doc.splitTextToSize(row.customerEmail, custWidth) as string[];
        doc.text(safeEmail[0] || row.customerEmail, fullPos.customer + 2, topTextY + 3.6);
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text(devLines.slice(0, 2), fullPos.device + 2, topTextY);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(issueLines.slice(0, 2), fullPos.issue + 2, topTextY);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(92, 0, 153);
      doc.text((row.branch || 'Tagoloan').slice(0, 12), fullPos.branch + fullCols.branch / 2, topTextY, {
        align: 'center',
      });

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      const safeTech = doc.splitTextToSize(row.technician || 'Unassigned', fullCols.technician - 3) as string[];
      doc.text(safeTech[0] || row.technician, fullPos.technician + 2, topTextY);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(92, 0, 153);
      drawPriceWithPeso(doc, Number(row.totalCost || 0), fullPos.totalCost + fullCols.totalCost - 2.5, topTextY, 7.5);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(row.date, fullPos.date + fullCols.date / 2, topTextY, { align: 'center' });
    }

    currentY += rowHeight;
  });

  if (repairs.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'No repair records found matching the current criteria.',
      pageWidth / 2,
      currentY + 12,
      { align: 'center' }
    );
  } else {
    const footerRowHeight = 9.5;
    if (currentY + footerRowHeight > maxY) {
      doc.addPage();
      currentY = drawSubsequentPageHeader();
    }

    doc.setFillColor(237, 233, 254);
    doc.rect(margin, currentY, printableWidth, footerRowHeight, 'F');

    doc.setDrawColor(92, 0, 153);
    doc.setLineWidth(0.5);
    doc.line(margin, currentY, margin + printableWidth, currentY);

    const footerTextY = currentY + 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(76, 29, 149);
    doc.text(`GRAND TOTAL (${totalCount} Repairs)`, margin + 2.5, footerTextY);

    if (isDownpayment) {
      doc.setTextColor(16, 185, 129);
      drawPriceWithPeso(doc, totalDownpayment, dpPos.downpayment + dpCols.downpayment - 2.5, footerTextY, 8.5);
      doc.setTextColor(totalBalance > 0 ? 225 : 16, totalBalance > 0 ? 29 : 185, totalBalance > 0 ? 72 : 129);
      drawPriceWithPeso(doc, totalBalance, dpPos.balance + dpCols.balance - 2.5, footerTextY, 8.5);
      doc.setTextColor(92, 0, 153);
      drawPriceWithPeso(doc, totalCostSum, dpPos.totalCost + dpCols.totalCost - 2.5, footerTextY, 8.5);
    } else {
      doc.setTextColor(92, 0, 153);
      drawPriceWithPeso(doc, totalCostSum, fullPos.totalCost + fullCols.totalCost - 2.5, footerTextY, 8.5);
    }
  }

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);

    doc.text('Graphix Management System', margin, pageHeight - 7);
    doc.text(
      `${isDownpayment ? 'Repair Downpayments' : 'Completed Repairs'} — ${scopeLabel}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: 'center' }
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 7, {
      align: 'right',
    });
  }

  const safeScope = scopeLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const dateTag = now.toISOString().split('T')[0];
  const filePrefix = isDownpayment ? 'Graphix_Repair_Downpayments' : 'Graphix_Completed_Repairs';
  doc.save(`${filePrefix}_${safeScope}_${dateTag}.pdf`);
}

