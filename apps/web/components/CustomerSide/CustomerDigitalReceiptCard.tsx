"use client";

import React, { useRef, useState } from 'react';
import { Download, Receipt, Printer, Lock } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { formatDisplayInvoiceId, getBranchCode } from '../../lib/invoice';
import { isIPhoneProduct } from '../../lib/imei';
import { resolveDisplayUniqueId } from '../../lib/unique-id';
import { GRAPHIX_LOGO_BASE64 } from '../../lib/graphix-logo-base64';

export interface ReceiptCartItem {
  id?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
  variations?: string; // e.g. "Color: Black, Storage: 128GB" or "Black, 128GB"
  imei?: string | null;
  deviceImei?: string | null;
}

export interface DigitalReceiptData {
  totalAmount?: number;
  deviceName?: string;
  quantity?: number;
  items?: ReceiptCartItem[];
  branch?: string; // "Tagoloan Branch", "Villanueva Branch", or "Jasaan Branch"
  paymentMethod?: 'Cash' | 'GCash' | string;
  tenderedCash?: number | null;
  changeAmount?: number | null;
  orderNote?: string | null;
  transactionId?: string;
  timestamp?: string;
  status?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  isVerified?: boolean;
  imei?: string | null;
  deviceImei?: string | null;
}

interface CustomerDigitalReceiptCardProps {
  data?: DigitalReceiptData;
  title?: string;
  subtitle?: string;
  onDownload?: () => void;
  onReturnToDashboard?: () => void;
}

export default function CustomerDigitalReceiptCard({
  data,
  title = 'Official Sales & Purchase Receipt',
  subtitle = 'Customer receipt generator & itemized breakdown',
  onDownload,
  onReturnToDashboard
}: CustomerDigitalReceiptCardProps) {
  const [isExportingPDF, setIsExportingPDF] = useState(false);

  // 1. Dynamic Branch Location: Default to Tagoloan Branch
  let branchLocation = data?.branch || 'Tagoloan Branch';
  if (!branchLocation.toLowerCase().includes('branch')) {
    branchLocation = `${branchLocation} Branch`;
  }

  // 2. Machine ID & Metadata
  const machineId = "MIN: 22112113365644135";
  const branchLetter = getBranchCode(branchLocation);
  const transactionId = data?.transactionId || `#GRPX-${branchLetter}-A1`;
  const timestamp = data?.timestamp || new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  // 3. Dynamic Cart Items & Financial Calculations
  const sanitizeVarStr = (v: string | null | undefined): string => {
    if (!v) return '';
    try {
      const parsed = typeof v === 'string' ? JSON.parse(v) : v;
      if (Array.isArray(parsed)) {
        return parsed
          .map((x: any) => {
            if (typeof x === 'string') return x;
            if (x && typeof x === 'object') {
              if (x.type && x.name) {
                const displayVal = (x.type.toLowerCase() === 'storage' && !String(x.name).toLowerCase().includes('gb'))
                  ? `${x.name}GB`
                  : x.name;
                return `${x.type}: ${displayVal}`;
              }
              return x.name || x.value || '';
            }
            return '';
          })
          .filter(Boolean)
          .join(', ');
      }
      if (parsed && typeof parsed === 'object') {
        return Object.entries(parsed)
          .map(([key, val]: [string, any]) => {
            if (typeof val === 'string') return `${key}: ${val}`;
            if (val && typeof val === 'object') return `${val.type || key}: ${val.name || val.value || ''}`;
            return String(val);
          })
          .filter(Boolean)
          .join(', ');
      }
    } catch (e) {}
    return String(v);
  };

  const extractDeviceImeis = (deviceImei?: string | null, fallbackImei?: string | null): string[] => {
    const fromDeviceImei = deviceImei
      ? String(deviceImei).split(',').map((s) => s.trim()).filter((s) => /^\d{14,16}$/.test(s))
      : [];
    if (fromDeviceImei.length > 0) return fromDeviceImei;
    if (!fallbackImei) return [];
    return String(fallbackImei).split(',').map((s) => s.trim()).filter((s) => /^\d{14,16}$/.test(s));
  };

  const rawItems: ReceiptCartItem[] = (data?.items && data.items.length > 0)
    ? data.items
    : [
        {
          name: data?.deviceName || 'Vivo Y31d',
          quantity: data?.quantity || 1,
          unitPrice: data?.totalAmount || 28998,
          total: data?.totalAmount || 28998,
          variations: 'Black, 128GB',
          imei: data?.imei,
          deviceImei: data?.deviceImei
        }
      ];

  const resolvedItems: ReceiptCartItem[] = rawItems.map(item => ({
    ...item,
    variations: sanitizeVarStr(item.variations)
  }));

  const totalItemCount = resolvedItems.reduce((sum, item) => sum + item.quantity, 0);
  const computedTotal = resolvedItems.reduce((sum, item) => sum + (item.total || (item.quantity * item.unitPrice)), 0);
  const grandTotal = data?.totalAmount && data.totalAmount > 0 ? data.totalAmount : computedTotal;

  // 4. Payment Method & Tendered / Change
  const paymentMethod = data?.paymentMethod 
    ? (data.paymentMethod.toLowerCase().includes('gcash') ? 'GCash' : 'Cash') 
    : 'Cash';

  const isCashOrder = paymentMethod === 'Cash';
  const isGcashOrder = paymentMethod === 'GCash';
  const isVerified = data?.isVerified !== undefined ? Boolean(data.isVerified) : false;
  const isLocked = !isVerified;

  const tenderedCash = (data?.tenderedCash !== undefined && data?.tenderedCash !== null)
    ? data.tenderedCash
    : (paymentMethod === 'Cash' ? (grandTotal >= 28000 ? 29000 : grandTotal) : grandTotal);

  const changeAmount = (data?.changeAmount !== undefined && data?.changeAmount !== null)
    ? data.changeAmount
    : (paymentMethod === 'Cash' ? Math.max(0, (tenderedCash || grandTotal) - grandTotal) : 0);

  // 5. BIR 12% Tax Calculations
  const vatRate = 0.12;
  const vatableSales = grandTotal / (1 + vatRate);
  const vatAmount = grandTotal - vatableSales;

  // 6. Customer & Audit Details (Real Phone binding, not a price variable)
  const customerName = data?.customerName || 'Customer';
  const customerEmail = data?.customerEmail || 'customer@graphix.com';
  
  // Guard against any accidental currency symbol in phone
  let cleanPhone = data?.customerPhone || '0917 123 4567';
  if (cleanPhone.includes('₱') || cleanPhone.toLowerCase().includes('cash')) {
    cleanPhone = '0917 123 4567';
  }

  const shortTransId = formatDisplayInvoiceId(transactionId, branchLocation);
  const storeAgent = 'ONLINE CHECKOUT';

  // Build exact plain text receipt for Copy, Download .txt, and PDF Export
  const LINE_WIDTH = 40;
  const separator = '-'.repeat(LINE_WIDTH);
  const doubleSeparator = '='.repeat(LINE_WIDTH);

  const centerText = (text: string, width = LINE_WIDTH): string => {
    const clean = text.trim();
    if (clean.length >= width) return clean;
    const leftPad = Math.floor((width - clean.length) / 2);
    return ' '.repeat(leftPad) + clean;
  };

  const padRow = (left: string, right: string, width = LINE_WIDTH): string => {
    const available = width - left.length - right.length;
    if (available <= 0) return `${left} ${right}`;
    return left + ' '.repeat(available) + right;
  };

  let receiptText = `${doubleSeparator}\n` +
    `${centerText('GRAPHIX STORE')}\n` +
    `${centerText(branchLocation)}\n` +
    `${centerText(machineId)}\n` +
    `${centerText(timestamp)}\n` +
    `${separator}\n` +
    `SALES INVOICE\n` +
    `${shortTransId}\n` +
    `${paymentMethod === 'Cash' ? 'TERMS: CASH ON PICKUP (8-HOUR CLAIM LIMIT)\n' : ''}` +
    `${separator}\n`;

  resolvedItems.forEach((item) => {
    const itemName = item.name.toUpperCase();
    const itemTotalStr = `${item.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} V`;
    receiptText += `${padRow(itemName, itemTotalStr)}\n`;

    const varPart = item.variations ? ` (${item.variations})` : '';
    const line2Left = `Item: ${item.quantity}x${varPart}`;
    const line2Right = `${item.quantity} @ ${item.unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    receiptText += `${padRow(line2Left, line2Right)}\n`;

    const rawUid = item.imei || data?.imei;
    const resolvedUids = rawUid
      ? String(rawUid).split(',').map(s => s.trim()).filter(Boolean).map((u, uIdx) => resolveDisplayUniqueId(u, item.name || data?.deviceName, branchLocation, uIdx + 1, shortTransId))
      : [resolveDisplayUniqueId(null, item.name || data?.deviceName, branchLocation, 1, shortTransId)];
    resolvedUids.forEach(u => {
      receiptText += `Unique ID: ${u}\n`;
    });
    const resolvedImeis = extractDeviceImeis(item.deviceImei || data?.deviceImei, item.imei || data?.imei);
    resolvedImeis.forEach(imeiVal => {
      receiptText += `Device IMEI: ${imeiVal}\n`;
    });
  });

  const totalStr = `Php ${grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  receiptText += `${separator}\n${padRow('Total', totalStr)}\n`;

  if (paymentMethod === 'Cash') {
    const cashStr = `Php ${(tenderedCash || grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    receiptText += `${padRow('Cash', cashStr)}\n`;

    const changeStr = `Php ${changeAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    receiptText += `${padRow('Change', changeStr)}\n`;
  } else {
    const gcashStr = `Php ${grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    receiptText += `${padRow('GCash', gcashStr)}\n`;

    const changeStr = `Php 0.00`;
    receiptText += `${padRow('Change', changeStr)}\n`;
  }

  receiptText += `*** ${totalItemCount} ITEM(S) ***\n${separator}\n`;

  const vatableStr = vatableSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  receiptText += `${padRow('VATable Sales', vatableStr)}\n`;

  const vatAmtStr = vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  receiptText += `${padRow('VAT Amount', vatAmtStr)}\n`;

  receiptText += `${padRow('VAT Exempt Sales', '0.00')}\n`;
  receiptText += `${padRow('Zero Rated Sales', '0.00')}\n`;
  receiptText += `${separator}\n`;

  receiptText += `Sold To: ${customerName}\n`;
  receiptText += `Email: ${customerEmail}\n`;
  receiptText += `Phone: ${cleanPhone}\n`;
  receiptText += `Store Agent: ${storeAgent}\n`;
  receiptText += `Global Trans No. ${shortTransId}\n`;
  receiptText += `${separator}\n`;
  receiptText += `Thank you for shopping at GraphiX Store!\nKeep this receipt for warranty claims.\n`;
  receiptText += `${doubleSeparator}\n`;

  // Action 1: Print Receipt
  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      window.print();
      return;
    }
    printWindow.document.write(`
      <html>
        <head>
          <title>Sales Receipt - ${shortTransId}</title>
          <style>
            body {
              font-family: 'Courier New', Courier, monospace;
              width: 80mm;
              margin: 0 auto;
              padding: 4mm;
              color: #000;
              font-size: 12px;
              line-height: 1.35;
              white-space: pre-wrap;
            }
            @media print {
              body { width: 80mm; padding: 2mm; }
            }
          </style>
        </head>
        <body>
          ${GRAPHIX_LOGO_BASE64 ? `<div style="text-align:center;margin-bottom:6px;"><img src="${GRAPHIX_LOGO_BASE64}" alt="GraphiX Logo" style="width:44px;height:44px;border-radius:9999px;object-fit:cover;border:1px solid #e5e7eb;" /></div>` : ''}
          ${receiptText}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 300);
  };

  const receiptRef = useRef<HTMLDivElement>(null);

  // Action 4: Download 80mm styled native vector PDF matching the on-screen receipt exactly
  const handleDownloadPDF = async () => {
    if (onDownload) {
      onDownload();
      return;
    }

    try {
      setIsExportingPDF(true);

      const pageWidth = 80; // 80mm POS standard width
      const leftPad = 5;
      const rightPad = 75;
      const centerX = 40;
      const fullWidth = rightPad - leftPad;
      const dashedDivider = '----------------------------------------';

      // Function to render or measure content accurately using a live jsPDF instance
      const renderContent = (doc: jsPDF, startY: number, isMeasureOnly = false): number => {
        let y = startY;

        const drawDivider = (divY: number) => {
          doc.setFont('courier', 'normal');
          doc.setFontSize(7.5);
          if (!isMeasureOnly) {
            doc.setTextColor(0, 0, 0);
            doc.text(dashedDivider, centerX, divY, { align: 'center' });
          }
          return divY + 3.8;
        };

        const drawKvRow = (label: string, val: string, boldVal = false, fontSize = 7.2) => {
          const valWidth = 43;
          doc.setFont('courier', boldVal ? 'bold' : 'normal');
          doc.setFontSize(fontSize);
          const lines = doc.splitTextToSize(val || '', valWidth) as string[];
          if (!isMeasureOnly) {
            doc.setFont('courier', 'normal');
            doc.setTextColor(55, 65, 81);
            doc.text(label, leftPad, y);

            doc.setFont('courier', boldVal ? 'bold' : 'normal');
            doc.setTextColor(0, 0, 0);
            lines.forEach((line, idx) => {
              doc.text(line, rightPad, y + idx * 3.2, { align: 'right' });
            });
          }
          y += Math.max(1, lines.length) * 3.3;
        };

        // 0. GraphiX Store Logo
        const logoSize = 14;
        if (!isMeasureOnly && GRAPHIX_LOGO_BASE64) {
          try {
            doc.addImage(GRAPHIX_LOGO_BASE64, 'JPEG', centerX - logoSize / 2, y, logoSize, logoSize);
          } catch {}
        }
        y += logoSize + 4;

        // 1. Store Header
        if (!isMeasureOnly) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(10.5);
          doc.setTextColor(0, 0, 0);
          doc.text('GRAPHIX STORE', centerX, y, { align: 'center' });
        }
        y += 4.2;

        if (!isMeasureOnly) {
          doc.setFont('courier', 'normal');
          doc.setFontSize(8);
          doc.text(`BRANCH: ${branchLocation.toUpperCase()}`, centerX, y, { align: 'center' });
        }
        y += 3.6;

        if (!isMeasureOnly) {
          doc.setFont('courier', 'normal');
          doc.setFontSize(7.2);
          doc.text(machineId, centerX, y, { align: 'center' });
        }
        y += 3.5;

        if (!isMeasureOnly) {
          doc.setFontSize(7.2);
          doc.text(`DATE: ${timestamp}`, centerX, y, { align: 'center' });
        }
        y += 2.6;

        // Status Badge
        const badgeHeight = 4.2;
        const badgeY = y;
        if (!isMeasureOnly) {
          doc.setLineWidth(0.25);
          doc.setLineDashPattern([], 0);

          if (isGcashOrder) {
            if (isLocked) {
              doc.setFillColor(239, 246, 255);
              doc.setDrawColor(147, 197, 253);
              const bw = 64;
              doc.roundedRect(centerX - (bw / 2), badgeY, bw, badgeHeight, 1, 1, 'FD');
              doc.setFont('courier', 'bold');
              doc.setFontSize(5.5);
              doc.setTextColor(30, 64, 175);
              doc.text('GCASH PAYMENT (FOR CASHIER VERIFICATION)', centerX, badgeY + 3, { align: 'center' });
            } else {
              doc.setFillColor(236, 253, 245);
              doc.setDrawColor(110, 231, 183);
              const bw = 60;
              doc.roundedRect(centerX - (bw / 2), badgeY, bw, badgeHeight, 1, 1, 'FD');
              doc.setFont('courier', 'bold');
              doc.setFontSize(5.7);
              doc.setTextColor(6, 95, 70);
              doc.text('OFFICIAL SALES INVOICE (VERIFIED PAID)', centerX, badgeY + 3, { align: 'center' });
            }
          } else if (isCashOrder) {
            if (isLocked) {
              doc.setFillColor(254, 243, 199);
              doc.setDrawColor(252, 211, 77);
              const bw = 62;
              doc.roundedRect(centerX - (bw / 2), badgeY, bw, badgeHeight, 1, 1, 'FD');
              doc.setFont('courier', 'bold');
              doc.setFontSize(5.5);
              doc.setTextColor(146, 64, 14);
              doc.text('UNVERIFIED RESERVATION (8H CLAIM LIMIT)', centerX, badgeY + 3, { align: 'center' });
            } else {
              doc.setFillColor(254, 243, 199);
              doc.setDrawColor(252, 211, 77);
              const bw = 60;
              doc.roundedRect(centerX - (bw / 2), badgeY, bw, badgeHeight, 1, 1, 'FD');
              doc.setFont('courier', 'bold');
              doc.setFontSize(5.7);
              doc.setTextColor(146, 64, 14);
              doc.text('OFFICIAL SALES INVOICE (VERIFIED PAID)', centerX, badgeY + 3, { align: 'center' });
            }
          }
        }
        y += badgeHeight + 3.2;

        y = drawDivider(y);

        // 2. Invoice Title & ID
        const invoiceTitle = isLocked
          ? (isGcashOrder ? 'GCASH PAYMENT PROOF (FOR VERIFICATION)' : 'RESERVATION CLAIM SLIP (UNPAID)')
          : 'SALES INVOICE';
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.2);
        const titleLines = doc.splitTextToSize(invoiceTitle, fullWidth) as string[];
        if (!isMeasureOnly) {
          doc.setTextColor(0, 0, 0);
          titleLines.forEach((line, idx) => {
            doc.text(line, centerX, y + idx * 3.4, { align: 'center' });
          });
        }
        y += Math.max(1, titleLines.length) * 3.6;

        if (!isMeasureOnly) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(8.2);
          doc.setTextColor(0, 0, 0);
          doc.text(shortTransId, centerX, y, { align: 'center' });
        }
        y += 3.6;

        y = drawDivider(y);

        // 3. Cart Items Breakdown (Full Wrapping — Zero Truncation)
        resolvedItems.forEach((item, itemIdx) => {
          const nameText = item.name.toUpperCase();
          doc.setFont('courier', 'bold');
          doc.setFontSize(7.6);
          const nameLines = doc.splitTextToSize(nameText, 44) as string[];

          if (!isMeasureOnly) {
            doc.setTextColor(0, 0, 0);
            nameLines.forEach((line, idx) => {
              doc.text(line, leftPad, y + idx * 3.3);
            });
            const itemTotalStr = `${item.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} V`;
            doc.text(itemTotalStr, rightPad, y, { align: 'right' });
          }
          y += Math.max(1, nameLines.length) * 3.4;

          const varStr = item.variations ? `(${item.variations})` : '';
          const itemQtyVar = `Item: ${item.quantity}x ${varStr}`.trim();
          doc.setFont('courier', 'normal');
          doc.setFontSize(7);
          const varLines = doc.splitTextToSize(itemQtyVar, 44) as string[];

          if (!isMeasureOnly) {
            doc.setTextColor(55, 65, 81);
            varLines.forEach((line, idx) => {
              doc.text(line, leftPad, y + idx * 3.1);
            });
            const unitPriceStr = `${item.quantity} @ ${item.unitPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            doc.text(unitPriceStr, rightPad, y, { align: 'right' });
          }
          y += Math.max(1, varLines.length) * 3.2;

          const rawUid = item.imei || data?.imei;
          const resolvedUids = rawUid
            ? String(rawUid).split(',').map(s => s.trim()).filter(Boolean).map((u, uIdx) => resolveDisplayUniqueId(u, item.name || data?.deviceName, branchLocation, uIdx + 1, shortTransId))
            : [resolveDisplayUniqueId(null, item.name || data?.deviceName, branchLocation, 1, shortTransId)];
          const resolvedImeis = extractDeviceImeis(item.deviceImei || data?.deviceImei, item.imei || data?.imei);

          resolvedUids.forEach(u => {
            doc.setFont('courier', 'bold');
            doc.setFontSize(7);
            const uidLines = doc.splitTextToSize(`Unique ID: ${u}`, fullWidth) as string[];
            if (!isMeasureOnly) {
              doc.setTextColor(0, 0, 0);
              uidLines.forEach((line, idx) => {
                doc.text(line, leftPad, y + idx * 3.1);
              });
            }
            y += Math.max(1, uidLines.length) * 3.2;
          });
          resolvedImeis.forEach(imeiVal => {
            doc.setFont('courier', 'normal');
            doc.setFontSize(7);
            const imeiLines = doc.splitTextToSize(`Device IMEI: ${imeiVal}`, fullWidth) as string[];
            if (!isMeasureOnly) {
              doc.setTextColor(55, 65, 81);
              imeiLines.forEach((line, idx) => {
                doc.text(line, leftPad, y + idx * 3.1);
              });
            }
            y += Math.max(1, imeiLines.length) * 3.2;
          });

          if (itemIdx < resolvedItems.length - 1) y += 1.5;
        });

        y += 0.6;
        y = drawDivider(y);

        // 4. Financial Totals & Payment Method
        if (!isMeasureOnly) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(8.6);
          doc.setTextColor(0, 0, 0);
          doc.text('TOTAL', leftPad, y);
          doc.text(`Php ${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, rightPad, y, { align: 'right' });
        }
        y += 3.9;

        if (paymentMethod === 'Cash') {
          drawKvRow('Payment Method:', 'Cash', true, 7.2);
          drawKvRow('Cash Received', `Php ${(tenderedCash || grandTotal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, false, 7.2);
          drawKvRow('Change', `Php ${changeAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, true, 7.2);
        } else {
          drawKvRow('Payment Method:', paymentMethod, true, 7.2);
          drawKvRow(`${paymentMethod} Paid`, `Php ${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, false, 7.2);
          drawKvRow('Change', 'Php 0.00', true, 7.2);
        }

        y += 1.2;
        if (!isMeasureOnly) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(0, 0, 0);
          doc.text(`*** ${totalItemCount} ITEM(S) ***`, centerX, y, { align: 'center' });
        }
        y += 3.5;

        y = drawDivider(y);

        // 5. BIR 12% Tax Breakdown
        drawKvRow('VATable Sales', vatableSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), false, 7.0);
        drawKvRow('VAT Amount', vatAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), false, 7.0);
        drawKvRow('VAT Exempt Sales', '0.00', false, 7.0);
        drawKvRow('Zero Rated Sales', '0.00', false, 7.0);

        y += 0.5;
        y = drawDivider(y);

        // 6. Customer & Audit Details
        drawKvRow('Sold To:', customerName, true, 7.2);
        drawKvRow('Email:', customerEmail, false, 7.0);
        drawKvRow('Phone:', cleanPhone, true, 7.2);
        drawKvRow('Store Agent:', storeAgent, false, 7.0);
        drawKvRow('Global Trans No.', shortTransId, true, 7.2);

        y += 0.5;
        y = drawDivider(y);

        // 7. Footer Note
        if (!isMeasureOnly) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(7.4);
          doc.setTextColor(0, 0, 0);
          doc.text('Thank you for shopping at GraphiX Store!', centerX, y, { align: 'center' });
        }
        y += 3.4;

        if (!isMeasureOnly) {
          doc.setFont('courier', 'normal');
          doc.setFontSize(6.8);
          doc.setTextColor(75, 85, 99);
          doc.text('Keep this receipt for warranty claims.', centerX, y, { align: 'center' });
        }
        y += 3.2;

        return y;
      };

      // 1. Dry run using live measurer for accurate wrapped height
      const measurer = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [pageWidth, 250] });
      const endContentY = renderContent(measurer, 6, true);
      const pageHeight = Math.max(115, endContentY + 5);

      // 2. Live document creation matching crisp white 80mm thermal slip
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [pageWidth, pageHeight]
      });

      pdf.setFillColor(255, 255, 255);
      pdf.rect(0, 0, pageWidth, pageHeight, 'F');

      // 3. Render content onto live document
      renderContent(pdf, 6, false);

      pdf.save(`GraphiX_Store_Receipt_${shortTransId.replace('#', '')}.pdf`);
    } catch (err) {
      console.error('Error generating 80mm vector PDF receipt:', err);
      handlePrint();
    } finally {
      setIsExportingPDF(false);
    }
  };

  return (
    <div className="w-full max-w-2xl bg-white rounded-3xl p-5 sm:p-8 shadow-2xl border border-purple-100 flex flex-col gap-6 text-gray-900">
      
      {/* 1. Header: Matches Repair Billing & Service Receipt aesthetic */}
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-purple-100 flex items-center justify-center text-[#bd00ff]">
            <Receipt size={22} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-black m-0">{title}</h2>
            <p className="text-xs text-gray-500 m-0">{subtitle}</p>
          </div>
        </div>
      </div>

      {/* 2. Action Toolbar: Print Receipt and Download PDF */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-purple-50/50 p-3 rounded-2xl border border-purple-100">
        <span className="text-xs font-bold text-purple-900">Receipt Actions:</span>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-purple-100 text-gray-700 rounded-xl text-xs font-bold border border-gray-200 transition-colors cursor-pointer shadow-2xs"
          >
            <Printer size={14} />
            Print Receipt
          </button>
          {isLocked ? (
            <button
              type="button"
              disabled
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gray-200 text-gray-500 rounded-xl text-xs font-bold cursor-not-allowed border border-gray-300 shadow-none opacity-80"
              title="Official PDF receipt is locked until verified and paid at the store counter"
            >
              <Lock size={14} />
              <span>Download PDF (Locked)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={isExportingPDF}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#bd00ff] hover:bg-[#9c00d6] text-white rounded-xl text-xs font-bold transition-all cursor-pointer border-none shadow-md hover:shadow-lg disabled:opacity-50"
            >
              <Download size={14} />
              {isExportingPDF ? 'Exporting PDF...' : 'Download PDF Receipt'}
            </button>
          )}
        </div>
      </div>

      {/* 3. On-screen 80mm Thermal Receipt Card (Consistent with Repair & Standard Thermal Slips) */}
      <div className="flex justify-center w-full py-1">
        <div
          ref={receiptRef}
          id="onscreen-thermal-receipt"
          style={{
            fontFamily: "'Courier New', Courier, monospace",
            lineHeight: "1.5",
            color: "#000000",
            backgroundColor: "#ffffff",
            letterSpacing: "0.01em"
          }}
          className="w-[320px] max-w-[320px] bg-white text-black p-5 sm:p-6 shadow-md border border-gray-300 rounded-sm font-mono text-[11px] select-text"
        >
          {/* Header & Store Info */}
          <div className="text-center font-mono">
            {GRAPHIX_LOGO_BASE64 && (
              <div className="flex justify-center mb-2">
                <img
                  src={GRAPHIX_LOGO_BASE64}
                  alt="GraphiX Logo"
                  className="w-12 h-12 rounded-full object-cover border border-gray-200"
                />
              </div>
            )}
            <div className="font-bold text-[13px] tracking-wider uppercase leading-normal">
              GRAPHIX STORE
            </div>
            <div className="text-[11px] uppercase leading-normal">
              BRANCH: {branchLocation.toUpperCase()}
            </div>
            <div className="text-[10px] leading-normal">
              {machineId}
            </div>
            <div className="text-[10px] leading-normal">
              DATE: {timestamp}
            </div>
            {isGcashOrder ? (
              <p className={`text-[9.5px] font-bold rounded px-2 py-0.5 mt-1.5 inline-block border uppercase tracking-tight font-sans ${
                isLocked
                  ? 'text-blue-800 bg-blue-50 border-blue-300'
                  : 'text-emerald-800 bg-emerald-50 border-emerald-300'
              }`}>
                {isLocked ? 'GCASH PAYMENT (FOR CASHIER VERIFICATION)' : 'OFFICIAL SALES INVOICE (VERIFIED PAID)'}
              </p>
            ) : isCashOrder ? (
              <p className="text-[9.5px] font-bold text-amber-800 bg-amber-50 rounded px-2 py-0.5 mt-1.5 inline-block border border-amber-300 uppercase tracking-tight font-sans">
                {isLocked ? 'UNVERIFIED RESERVATION (8H CLAIM LIMIT)' : 'OFFICIAL SALES INVOICE (VERIFIED PAID)'}
              </p>
            ) : null}
          </div>

          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            ----------------------------------------
          </div>

          {/* Invoice Header */}
          <div className="text-center font-mono py-0.5">
            <div className="font-bold text-xs uppercase tracking-wide leading-normal">
              {isLocked
                ? (isGcashOrder ? 'GCASH PAYMENT PROOF (FOR VERIFICATION)' : 'RESERVATION CLAIM SLIP (UNPAID)')
                : 'SALES INVOICE'}
            </div>
            <div className="font-bold text-xs leading-normal">{shortTransId}</div>
          </div>

          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            ----------------------------------------
          </div>

          {/* Cart Item Breakdown */}
          <div className="flex flex-col gap-2 font-mono">
            {resolvedItems.map((item, idx) => (
              <div key={idx} className="flex flex-col gap-0.5 leading-normal">
                <div className="flex justify-between items-baseline gap-2 font-bold">
                  <span className="uppercase break-words">{item.name}</span>
                  <span className="shrink-0 text-right whitespace-nowrap font-mono">
                    {item.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} V
                  </span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-800">
                  <span className="break-words">
                    Item: {item.quantity}x {item.variations ? `(${item.variations})` : ''}
                  </span>
                  <span className="shrink-0 text-right whitespace-nowrap">
                    {item.quantity} @ {item.unitPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                {(() => {
                  const rawUid = item.imei || data?.imei;
                  const resolvedUids = rawUid
                    ? String(rawUid).split(',').map(s => s.trim()).filter(Boolean).map((u, uIdx) => resolveDisplayUniqueId(u, item.name || data?.deviceName, branchLocation, uIdx + 1, shortTransId))
                    : [resolveDisplayUniqueId(null, item.name || data?.deviceName, branchLocation, 1, shortTransId)];
                  const resolvedImeis = extractDeviceImeis(item.deviceImei || data?.deviceImei, item.imei || data?.imei);
                  return (
                    <div className="flex flex-col gap-0.5 mt-0.5">
                      {resolvedUids.map((u, uIdx) => (
                        <div key={uIdx} className="text-[10px] text-black font-bold break-words">
                          Unique ID: {u}
                        </div>
                      ))}
                      {resolvedImeis.map((imeiVal, iIdx) => (
                        <div key={`imei-${iIdx}`} className="text-[10px] text-gray-800 break-words">
                          Device IMEI: {imeiVal}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>

          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            ----------------------------------------
          </div>

          {/* Financial Totals & Payment Method */}
          <div className="flex flex-col gap-1 font-mono leading-normal">
            <div className="flex justify-between items-baseline gap-2 font-bold text-xs">
              <span>TOTAL</span>
              <span className="shrink-0 text-right font-mono">
                Php {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            {paymentMethod === 'Cash' ? (
              <>
                <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-700">
                  <span>Payment Method:</span>
                  <span className="shrink-0 text-right font-bold text-black">Cash</span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[11px]">
                  <span>Cash Received</span>
                  <span className="shrink-0 text-right font-mono">
                    Php {(tenderedCash || grandTotal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[10px] font-bold text-black">
                  <span>Change</span>
                  <span className="shrink-0 text-right font-mono">
                    Php {changeAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-700">
                  <span>Payment Method:</span>
                  <span className="shrink-0 text-right font-bold text-black">{paymentMethod}</span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[11px]">
                  <span>{paymentMethod} Paid</span>
                  <span className="shrink-0 text-right font-mono">
                    Php {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[10px] font-bold text-black">
                  <span>Change</span>
                  <span className="shrink-0 text-right font-mono">Php 0.00</span>
                </div>
              </>
            )}

            <div className="text-center font-bold text-[10px] py-1 tracking-wider uppercase leading-normal">
              *** {totalItemCount} ITEM(S) ***
            </div>
          </div>

          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            ----------------------------------------
          </div>

          {/* BIR 12% Tax Breakdown */}
          <div className="flex flex-col gap-1 font-mono text-[10px] text-gray-800 leading-normal">
            <div className="flex justify-between items-baseline gap-2">
              <span>VATable Sales</span>
              <span className="shrink-0 text-right font-mono">
                {vatableSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex justify-between items-baseline gap-2">
              <span>VAT Amount</span>
              <span className="shrink-0 text-right font-mono">
                {vatAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex justify-between items-baseline gap-2">
              <span>VAT Exempt Sales</span>
              <span className="shrink-0 text-right font-mono">0.00</span>
            </div>
            <div className="flex justify-between items-baseline gap-2">
              <span>Zero Rated Sales</span>
              <span className="shrink-0 text-right font-mono">0.00</span>
            </div>
          </div>

          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            ----------------------------------------
          </div>

          {/* Customer & Audit Details */}
          <div className="flex flex-col gap-1 font-mono text-[10px] leading-normal">
            <div className="flex justify-between items-baseline gap-2">
              <span className="shrink-0 font-medium">Sold To:</span>
              <span className="font-bold text-right break-words">{customerName}</span>
            </div>
            <div className="flex justify-between items-baseline gap-2">
              <span className="shrink-0 font-medium">Email:</span>
              <span className="text-right break-all">{customerEmail}</span>
            </div>
            <div className="flex justify-between items-baseline gap-2">
              <span className="shrink-0 font-medium">Phone:</span>
              <span className="font-bold text-right whitespace-nowrap">{cleanPhone}</span>
            </div>
            <div className="flex justify-between items-baseline gap-2">
              <span className="shrink-0 font-medium">Store Agent:</span>
              <span className="text-right break-words">{storeAgent}</span>
            </div>
            <div className="flex justify-between items-baseline gap-2">
              <span className="shrink-0 font-medium">Global Trans No.</span>
              <span className="font-bold text-right whitespace-nowrap">{shortTransId}</span>
            </div>
          </div>

          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            ----------------------------------------
          </div>

          {/* Footer Note */}
          <div className="text-center font-mono py-1">
            <p className="m-0 text-[10px] font-bold leading-normal">Thank you for shopping at GraphiX Store!</p>
            <p className="m-0 text-[9.5px] text-gray-700 mt-0.5 leading-normal">Keep this receipt for warranty claims.</p>
          </div>
        </div>
      </div>

      {/* 4. Bottom Controls */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-gray-100">
        {isLocked ? (
          <button
            type="button"
            disabled
            className="flex-1 flex justify-center items-center gap-2 py-3.5 px-4 bg-gray-100 text-gray-400 font-bold text-sm rounded-xl cursor-not-allowed border border-gray-200"
            title="Please pay in cash at the store counter to unlock your official 80mm PDF receipt"
          >
            <Lock size={18} />
            <span>Download PDF (Locked until Cashier Verifies)</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={isExportingPDF}
            className="flex-1 flex justify-center items-center gap-2 py-3.5 px-4 bg-[#bd00ff] hover:bg-[#9c00d6] text-white font-bold text-sm rounded-xl cursor-pointer transition-all shadow-md hover:shadow-lg disabled:opacity-50 border-none"
          >
            <Download size={18} />
            {isExportingPDF ? 'Exporting PDF...' : 'Download PDF Receipt'}
          </button>
        )}
        {onReturnToDashboard && (
          <button
            type="button"
            onClick={onReturnToDashboard}
            className="flex-1 flex justify-center items-center py-3.5 px-4 border-2 border-[#bd00ff] bg-white hover:bg-purple-50 text-[#bd00ff] font-bold text-sm rounded-xl cursor-pointer transition-all"
          >
            Return to Dashboard
          </button>
        )}
      </div>

    </div>
  );
}
