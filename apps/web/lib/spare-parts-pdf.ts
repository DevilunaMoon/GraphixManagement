import { jsPDF } from 'jspdf';
import { GRAPHIX_LOGO_BASE64 } from './graphix-logo-base64';

export interface SparePartPdfItem {
  id?: string;
  name: string;
  sku?: string;
  compatibleDevice?: string;
  specs?: string;
  category?: string;
  branch?: string;
  stock?: number;
  cost?: number;
  price?: number;
  status?: string;
}

export interface SparePartsReportOptions {
  parts: SparePartPdfItem[];
  branch: string;
  userRole?: string;
  categoryFilter?: string;
  stockFilter?: 'all' | 'low' | 'out';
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

export async function generateSparePartsInventoryPDF(
  options: SparePartsReportOptions
) {
  const {
    parts,
    branch,
    userRole = 'Technician',
    categoryFilter,
    stockFilter = 'all',
    searchQuery,
  } = options;

  const cleanBranch = (branch || 'Tagoloan').trim();
  const isAllBranches = cleanBranch.toLowerCase() === 'all' || cleanBranch.toLowerCase() === 'all branches';
  const branchDisplay = isAllBranches
    ? 'All Branches'
    : cleanBranch.toLowerCase().includes('branch')
      ? cleanBranch
      : `${cleanBranch} Branch`;

  const rows = parts.map((p) => {
    const stock = Number(p.stock ?? 0);
    const price = Number(p.price ?? 0);
    const value = stock * price;
    const statusLabel =
      stock === 0 ? 'OUT OF STOCK' : stock < 5 ? 'LOW STOCK' : 'IN STOCK';
    return {
      name: p.name || 'Spare Part',
      sku: p.sku || '—',
      compatibleDevice: p.compatibleDevice || p.specs || 'Universal',
      category: p.category || 'General',
      stock,
      price,
      value,
      statusLabel,
    };
  });

  const totalParts = rows.length;
  const totalStock = rows.reduce((sum, r) => sum + r.stock, 0);
  const inStockCount = rows.filter((r) => r.stock >= 5).length;
  const lowStockCount = rows.filter((r) => r.stock > 0 && r.stock < 5).length;
  const outOfStockCount = rows.filter((r) => r.stock === 0).length;
  const totalValue = rows.reduce((sum, r) => sum + r.value, 0);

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

  // Column Widths (Total = 269mm)
  const colWidths = {
    name: 52,
    sku: 32,
    compatibleDevice: 44,
    category: 36,
    stock: 22,
    price: 28,
    value: 31,
    status: 24,
  };

  const colPositions = {
    name: margin,
    sku: margin + colWidths.name,
    compatibleDevice: margin + colWidths.name + colWidths.sku,
    category:
      margin + colWidths.name + colWidths.sku + colWidths.compatibleDevice,
    stock:
      margin +
      colWidths.name +
      colWidths.sku +
      colWidths.compatibleDevice +
      colWidths.category,
    price:
      margin +
      colWidths.name +
      colWidths.sku +
      colWidths.compatibleDevice +
      colWidths.category +
      colWidths.stock,
    value:
      margin +
      colWidths.name +
      colWidths.sku +
      colWidths.compatibleDevice +
      colWidths.category +
      colWidths.stock +
      colWidths.price,
    status:
      margin +
      colWidths.name +
      colWidths.sku +
      colWidths.compatibleDevice +
      colWidths.category +
      colWidths.stock +
      colWidths.price +
      colWidths.value,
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

  const activeFilters: string[] = [branchDisplay];
  if (categoryFilter) activeFilters.push(`Category: ${categoryFilter}`);
  if (stockFilter === 'low') activeFilters.push('Filter: Low Stock (<5)');
  else if (stockFilter === 'out') activeFilters.push('Filter: Out of Stock');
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
    if (categoryFilter) {
      doc.text(
        `SPARE PARTS & MATERIALS INVENTORY — ${categoryFilter.toUpperCase()}`,
        titleX,
        23
      );
    } else {
      doc.text('SPARE PARTS & MATERIALS INVENTORY', titleX, 23);
    }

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

    // Summary Section (4 Cards)
    const cardY = 34.5;
    const cardHeight = 15;
    const cardWidth = (printableWidth - 9) / 4;

    const summaryCards = [
      { label: 'TOTAL SPARE PARTS', val: `${totalParts} items`, isCurrency: false },
      { label: 'TOTAL STOCK UNITS', val: `${totalStock} pcs`, isCurrency: false },
      {
        label: 'STOCK HEALTH',
        val: `In: ${inStockCount} | Low: ${lowStockCount} | Out: ${outOfStockCount}`,
        isCurrency: false,
      },
      { label: 'ESTIMATED STOCK VALUE', val: '', isCurrency: true },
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
      if (card.isCurrency) {
        drawLeftAlignedPriceWithPeso(doc, totalValue, cardX + 3.5, cardY + 11, 9.5);
      } else {
        doc.text(card.val, cardX + 3.5, cardY + 11);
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

    doc.text('Part / Component Name', colPositions.name + 3, textY);
    doc.text('SKU', colPositions.sku + 2, textY);
    doc.text('Compatible Device', colPositions.compatibleDevice + 2, textY);
    doc.text('Category', colPositions.category + 2, textY);
    doc.text('Stock', colPositions.stock + colWidths.stock - 3, textY, { align: 'right' });
    doc.text('Unit Price', colPositions.price + colWidths.price - 3, textY, { align: 'right' });
    doc.text('Stock Value', colPositions.value + colWidths.value - 3, textY, { align: 'right' });
    doc.text('Status', colPositions.status + colWidths.status / 2, textY, { align: 'center' });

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
      'GRAPHIX MANAGEMENT — SPARE PARTS & MATERIALS',
      margin + miniLogoSize + 2.5,
      14
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`${branchDisplay} | ${generatedMeta}`, pageWidth - margin, 14, {
      align: 'right',
    });

    return drawTableHeader(18);
  }

  let currentY = drawFirstPageHeader();
  currentY = drawTableHeader(currentY);

  rows.forEach((row, index) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    const nameLines = doc.splitTextToSize(row.name, colWidths.name - 5) as string[];
    const devLines = doc.splitTextToSize(
      row.compatibleDevice,
      colWidths.compatibleDevice - 4
    ) as string[];
    const catLines = doc.splitTextToSize(
      row.category,
      colWidths.category - 4
    ) as string[];
    const maxLines = Math.max(
      1,
      Math.min(2, nameLines.length),
      Math.min(2, devLines.length),
      Math.min(2, catLines.length)
    );
    const rowHeight = maxLines > 1 ? 11 : 8.5;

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

    const topTextY = currentY + 5.2;

    // 1. Part Name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(nameLines.slice(0, 2), colPositions.name + 3, topTextY);

    // 2. SKU
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(126, 34, 206);
    const safeSku = doc.splitTextToSize(row.sku, colWidths.sku - 4) as string[];
    doc.text(safeSku[0] || row.sku, colPositions.sku + 2, topTextY);

    // 3. Compatible Device
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(devLines.slice(0, 2), colPositions.compatibleDevice + 2, topTextY);

    // 4. Category
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text(catLines.slice(0, 2), colPositions.category + 2, topTextY);

    // 5. Stock
    if (row.stock === 0) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(225, 29, 72);
      doc.text('0 pcs', colPositions.stock + colWidths.stock - 3, topTextY, {
        align: 'right',
      });
    } else if (row.stock < 5) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(217, 119, 6);
      doc.text(
        `${row.stock} pcs`,
        colPositions.stock + colWidths.stock - 3,
        topTextY,
        { align: 'right' }
      );
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(
        `${row.stock} pcs`,
        colPositions.stock + colWidths.stock - 3,
        topTextY,
        { align: 'right' }
      );
    }

    // 6. Unit Price
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    drawPriceWithPeso(
      doc,
      row.price,
      colPositions.price + colWidths.price - 3,
      topTextY,
      7.5
    );

    // 7. Stock Value
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(92, 0, 153);
    drawPriceWithPeso(
      doc,
      row.value,
      colPositions.value + colWidths.value - 3,
      topTextY,
      7.5
    );

    // 8. Status
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    if (row.stock === 0) {
      doc.setTextColor(225, 29, 72);
    } else if (row.stock < 5) {
      doc.setTextColor(217, 119, 6);
    } else {
      doc.setTextColor(16, 185, 129);
    }
    doc.text(row.statusLabel, colPositions.status + colWidths.status / 2, topTextY, {
      align: 'center',
    });

    currentY += rowHeight;
  });

  if (rows.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'No spare parts or materials found matching the current criteria.',
      pageWidth / 2,
      currentY + 12,
      { align: 'center' }
    );
  } else {
    // Grand Total Row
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
    doc.text(`GRAND TOTAL (${totalParts} Spare Parts)`, colPositions.name + 3, footerTextY);

    doc.text(`${totalStock} pcs`, colPositions.stock + colWidths.stock - 3, footerTextY, {
      align: 'right',
    });

    doc.setTextColor(92, 0, 153);
    drawPriceWithPeso(
      doc,
      totalValue,
      colPositions.value + colWidths.value - 3,
      footerTextY,
      8.5
    );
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
      `Spare Parts & Materials — ${branchDisplay}${categoryFilter ? ` (${categoryFilter})` : ''}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: 'center' }
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 7, {
      align: 'right',
    });
  }

  const branchFileName = branchDisplay.replace(/\s+/g, '_');
  const categoryFileSuffix = categoryFilter
    ? `_${categoryFilter.replace(/[^a-zA-Z0-9]/g, '_')}`
    : '';
  doc.save(
    `Graphix_Spare_Parts_Inventory_${branchFileName}${categoryFileSuffix}.pdf`
  );
}

