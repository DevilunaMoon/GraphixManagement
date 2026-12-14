"use client";

import React, { useRef, useState } from 'react';
import { ChevronLeft, Printer, Download } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { formatDisplayInvoiceId } from '../../lib/invoice';
import { resolveDisplayUniqueId } from '../../lib/unique-id';
import { GRAPHIX_LOGO_BASE64 } from '../../lib/graphix-logo-base64';

export interface StandardReceiptItem {
  id?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
  variations?: string | null;
  imei?: string | null;
  uniqueId?: string | null;
  deviceImei?: string | null;
  discount?: number | null;
}

export interface StandardReceiptData {
  id: string;
  referenceId?: string | null;
  createdAt: string | Date;
  amount: number;
  quantity?: number;
  variations?: string | null;
  paymentType?: string;
  source?: string;
  status?: string;
  branch?: string;
  imei?: string | null;
  uniqueId?: string | null;
  deviceImei?: string | null;
  discount?: number | null;
  downpaymentAmount?: number | null;
  remainingBalance?: number | null;
  isSettled?: boolean;
  user?: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  };
  device?: {
    name?: string | null;
    price?: number | null;
    image?: string | null;
  };
  items?: StandardReceiptItem[];
  tenderedCash?: number | null;
  changeAmount?: number | null;
}

interface StandardDigitalReceiptProps {
  data: StandardReceiptData;
  onBack?: () => void;
  showToolbar?: boolean;
  className?: string;
  compact?: boolean;
}

export const sanitizeVariations = (v: string | null | undefined): string => {
  if (!v) return 'Standard';
  try {
    const parsed = typeof v === 'string' ? JSON.parse(v) : v;
    if (Array.isArray(parsed)) {
      return parsed
        .map((x: any) => {
          if (typeof x === 'string') return x;
          if (x && typeof x === 'object') {
            if (x.type && x.name) {
              const displayVal = (String(x.type).toLowerCase() === 'storage' && !String(x.name).toLowerCase().includes('gb'))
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

export default function StandardDigitalReceipt({
  data,
  onBack,
  showToolbar = true,
  className = "",
  compact = false
}: StandardDigitalReceiptProps) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  // 1. Branch Location
  let branchLocation = data.branch || 'Tagoloan Branch';
  if (!branchLocation.toLowerCase().includes('branch')) {
    branchLocation = `${branchLocation} Branch`;
  }

  // 2. Machine ID & Metadata
  const machineId = "MIN: 22112113365644135";
  const timestamp = new Date(data.createdAt).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  // 3. Transaction / Claim Code (GRPX-T-A1, GRPX-V-A1, GRPX-J-A1 format)
  const rawTransId = data.referenceId || data.id;
  const shortTransId = formatDisplayInvoiceId(rawTransId, branchLocation);

  // 4. Payment Method & Status Logic
  const rawPType = (data.paymentType || '').toLowerCase();
  const paymentMethod = rawPType.includes('skyro')
    ? 'Skyro'
    : (rawPType.includes('home credit') || rawPType.includes('homecredit'))
    ? 'Home Credit'
    : rawPType.includes('gcash')
    ? 'GCash'
    : rawPType.includes('split')
    ? 'Split (Cash + GCash)'
    : (data.paymentType === 'Downpayment' ? 'Downpayment' : 'Cash');

  const isDownpayment = data.paymentType === 'Downpayment';
  const isCashOrder = paymentMethod === 'Cash';

  // 5. Items Resolution
  const extractDeviceImeis = (deviceImei?: string | null, fallbackImei?: string | null): string[] => {
    const fromDeviceImei = deviceImei
      ? String(deviceImei).split(',').map((s) => s.trim()).filter((s) => /^\d{14,16}$/.test(s))
      : [];
    if (fromDeviceImei.length > 0) return fromDeviceImei;
    if (!fallbackImei) return [];
    return String(fallbackImei).split(',').map((s) => s.trim()).filter((s) => /^\d{14,16}$/.test(s));
  };

  const rawItems: StandardReceiptItem[] = (data.items && data.items.length > 0)
    ? data.items
    : [
        {
          name: data.device?.name || 'Product',
          quantity: data.quantity || 1,
          unitPrice: data.device?.price || (data.amount / (data.quantity || 1)),
          total: data.amount > 0 ? data.amount : ((data.device?.price || 0) * (data.quantity || 1)),
          variations: data.variations || 'Standard',
          imei: data.imei,
          uniqueId: data.uniqueId,
          deviceImei: data.deviceImei
        }
      ];

  const resolvedItems = rawItems.map(item => ({
    ...item,
    variations: sanitizeVariations(item.variations)
  }));

  const enrichedItems = resolvedItems.map((item) => {
    const rawUniqueId = item.uniqueId || item.imei || data.uniqueId || data.imei;
    const resolvedUids = rawUniqueId
      ? String(rawUniqueId)
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
          .map((uid, uIdx) => resolveDisplayUniqueId(uid, item.name || data.device?.name, branchLocation, uIdx + 1, shortTransId))
      : [resolveDisplayUniqueId(null, item.name || data.device?.name, branchLocation, 1, shortTransId)];
    const resolvedImeis = extractDeviceImeis(item.deviceImei || data.deviceImei, item.imei || data.imei);
    const isPreOwned = Boolean(
      (item as any).isPreOwned ||
      (data.device as any)?.isPreOwned ||
      (item.name || '').toLowerCase().includes('pre-owned') ||
      (item.name || '').toLowerCase().includes('pre owned')
    );
    return {
      ...item,
      resolvedUids,
      resolvedImeis,
      isPreOwned
    };
  });

  const dashedDivider = '----------------------------------------';
  const formatMoney = (val: number) =>
    Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const branchHeaderLabel = branchLocation.toUpperCase();

  const totalQuantity = resolvedItems.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const computedTotal = resolvedItems.reduce((sum, item) => sum + (item.total || (item.quantity * item.unitPrice)), 0);
  const grandTotal = data.amount > 0 ? data.amount : computedTotal;

  // Downpayment & Financials
  const totalDevicePrice = ((data.device?.price || grandTotal) * totalQuantity);
  const downpaymentPaid = grandTotal;
  const remainingBalance = data.remainingBalance !== undefined && data.remainingBalance !== null
    ? data.remainingBalance
    : (isDownpayment ? Math.max(0, totalDevicePrice - downpaymentPaid) : 0);
  const monthlyInstallment = remainingBalance > 0 ? (remainingBalance / 12) : 0;

  // Cash tendered & change calculation
  let cleanPhone = data.user?.phone || '0917 123 4567';
  if (cleanPhone.includes('₱') || cleanPhone.toLowerCase().includes('cash')) {
    cleanPhone = '0917 123 4567';
  }

  let tenderedCash = (data.tenderedCash !== undefined && data.tenderedCash !== null)
    ? data.tenderedCash
    : (isCashOrder ? grandTotal : grandTotal);

  let changeAmount = (data.changeAmount !== undefined && data.changeAmount !== null)
    ? data.changeAmount
    : (isCashOrder ? Math.max(0, tenderedCash - grandTotal) : 0);

  // 6. BIR 12% Tax Calculations
  const vatRate = 0.12;
  const vatableSales = grandTotal / (1 + vatRate);
  const vatAmount = grandTotal - vatableSales;

  // 7. Customer & Audit Details
  const customerName = data.user?.name || 'Walk-in Customer';
  const customerEmail = data.user?.email || 'walkin@graphix.com';
  const storeAgentLabel = data.source === 'In-Store' ? 'CASHIER DESK' : 'ONLINE CHECKOUT';

  // Actions
  const handlePrint = () => {
    const printContent = receiptRef.current;
    if (!printContent) return;

    const existingIframe = document.getElementById('standard-receipt-print-frame');
    if (existingIframe) existingIframe.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'standard-receipt-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return;
    }

    const stylesHtml = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((node) => node.outerHTML)
      .join('\n');

    doc.open();
    doc.write(`<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Sales Invoice - ${shortTransId}</title>
          ${stylesHtml}
          <style>
            @page {
              margin: 8mm;
            }
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              color: #000000 !important;
              height: auto !important;
              overflow: visible !important;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            body {
              display: flex;
              justify-content: center;
              align-items: flex-start;
              padding-top: 4mm !important;
            }
            #standard-digital-receipt-slip {
              width: 80mm !important;
              max-width: 80mm !important;
              margin: 0 auto !important;
              padding: 5mm !important;
              background: #ffffff !important;
              color: #000000 !important;
              font-family: 'Courier New', Courier, monospace !important;
              line-height: 1.5 !important;
              border: 1px solid #d1d5db !important;
              border-radius: 2px !important;
              box-shadow: none !important;
              overflow: visible !important;
              page-break-inside: avoid;
              break-inside: avoid;
            }
          </style>
        </head>
        <body>
          ${printContent.outerHTML}
        </body>
      </html>`);
    doc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          iframe.remove();
        }, 1000);
      }
    };

    if (iframe.contentWindow?.document.readyState === 'complete') {
      setTimeout(triggerPrint, 250);
    } else {
      iframe.onload = () => setTimeout(triggerPrint, 250);
    }
  };

  const handleSavePDF = async () => {
    try {
      setIsGeneratingPDF(true);

      const pageWidth = 80; // Standard 80mm thermal receipt width
      const leftPad = 5;
      const rightPad = 75;
      const centerX = 40;
      const fullWidth = rightPad - leftPad;

      const renderContent = (doc: jsPDF | null, startY: number): number => {
        let y = startY;

        const drawDashedDivider = (lineY: number) => {
          if (doc) {
            doc.setFont('courier', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(0, 0, 0);
            doc.text(dashedDivider, centerX, lineY, { align: 'center' });
          }
          return lineY + 3.8;
        };

        const drawKvRow = (label: string, val: string, boldVal = false, fontSize = 7.2) => {
          const valWidth = 43;
          const lines = doc
            ? (doc.splitTextToSize(val || '', valWidth) as string[])
            : [val || ''];
          if (doc) {
            doc.setFont('courier', 'normal');
            doc.setFontSize(fontSize);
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
        if (doc && GRAPHIX_LOGO_BASE64) {
          try {
            doc.addImage(GRAPHIX_LOGO_BASE64, 'JPEG', centerX - logoSize / 2, y, logoSize, logoSize);
          } catch {}
        }
        y += logoSize + 4;

        // 1. Store Header
        if (doc) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(10.5);
          doc.setTextColor(0, 0, 0);
          doc.text('GRAPHIX STORE', centerX, y, { align: 'center' });
        }
        y += 4.2;

        if (doc) {
          doc.setFont('courier', 'normal');
          doc.setFontSize(8);
          doc.text(`BRANCH: ${branchHeaderLabel}`, centerX, y, { align: 'center' });
        }
        y += 3.6;

        if (doc) {
          doc.setFontSize(7.2);
          doc.text(machineId, centerX, y, { align: 'center' });
        }
        y += 3.5;

        if (doc) {
          doc.setFontSize(7.2);
          doc.text(`DATE: ${timestamp}`, centerX, y, { align: 'center' });
        }
        y += 3.4;

        y = drawDashedDivider(y);

        // 2. Document Title
        if (doc) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(8.8);
          doc.setTextColor(0, 0, 0);
          doc.text(isDownpayment ? 'DOWNPAYMENT INVOICE' : 'SALES INVOICE', centerX, y, { align: 'center' });
        }
        y += 3.8;

        if (doc) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(8.2);
          doc.text(shortTransId, centerX, y, { align: 'center' });
        }
        y += 3.6;

        y = drawDashedDivider(y);

        // 3. Itemized Products Breakdown
        enrichedItems.forEach((item, itemIdx) => {
          const itemLabel = `${item.name.toUpperCase()}${item.isPreOwned ? ' [PRE-OWNED]' : ''}`;
          const nameLines = doc ? (doc.splitTextToSize(itemLabel, 44) as string[]) : [itemLabel];

          if (doc) {
            doc.setFont('courier', 'bold');
            doc.setFontSize(7.6);
            doc.setTextColor(0, 0, 0);
            nameLines.forEach((line, lIdx) => {
              doc.text(line, leftPad, y + lIdx * 3.3);
            });
            doc.text(`${formatMoney(item.total)} V`, rightPad, y, { align: 'right' });
          }
          y += Math.max(1, nameLines.length) * 3.4;

          const varText = `Item: ${item.quantity}x (${item.variations})`;
          const varLines = doc ? (doc.splitTextToSize(varText, 44) as string[]) : [varText];
          if (doc) {
            doc.setFont('courier', 'normal');
            doc.setFontSize(7);
            doc.setTextColor(55, 65, 81);
            varLines.forEach((line, lIdx) => {
              doc.text(line, leftPad, y + lIdx * 3.1);
            });
            doc.text(`${item.quantity} @ ${formatMoney(item.unitPrice)}`, rightPad, y, { align: 'right' });
          }
          y += Math.max(1, varLines.length) * 3.2;

          item.resolvedUids.forEach((uid) => {
            const uidLines = doc ? (doc.splitTextToSize(`Unique ID: ${uid}`, fullWidth) as string[]) : [`Unique ID: ${uid}`];
            if (doc) {
              doc.setFont('courier', 'bold');
              doc.setFontSize(7);
              doc.setTextColor(0, 0, 0);
              uidLines.forEach((line, lIdx) => {
                doc.text(line, leftPad, y + lIdx * 3.1);
              });
            }
            y += Math.max(1, uidLines.length) * 3.2;
          });

          item.resolvedImeis.forEach((imeiVal) => {
            const imeiLines = doc ? (doc.splitTextToSize(`Device IMEI: ${imeiVal}`, fullWidth) as string[]) : [`Device IMEI: ${imeiVal}`];
            if (doc) {
              doc.setFont('courier', 'normal');
              doc.setFontSize(7);
              doc.setTextColor(55, 65, 81);
              imeiLines.forEach((line, lIdx) => {
                doc.text(line, leftPad, y + lIdx * 3.1);
              });
            }
            y += Math.max(1, imeiLines.length) * 3.2;
          });

          if (itemIdx < enrichedItems.length - 1) {
            y += 1.6;
          }
        });

        y += 0.6;
        y = drawDashedDivider(y);

        // 4. Financial Totals & Payment Method
        if (data.discount && data.discount > 0) {
          drawKvRow('Discount', `-Php ${formatMoney(data.discount)}`, true, 7.2);
        }

        if (doc) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(8.6);
          doc.setTextColor(0, 0, 0);
          doc.text('TOTAL', leftPad, y);
          doc.text(`Php ${formatMoney(grandTotal)}`, rightPad, y, { align: 'right' });
        }
        y += 3.9;

        if (isDownpayment) {
          drawKvRow('Payment Method:', 'Downpayment', true, 7.2);
          drawKvRow('Downpayment Paid', `Php ${formatMoney(downpaymentPaid)}`, false, 7.2);
          drawKvRow('Remaining Balance', `Php ${formatMoney(remainingBalance)}`, true, 7.2);
          if (monthlyInstallment > 0) {
            drawKvRow('Installment (12m)', `Php ${formatMoney(monthlyInstallment)}/mo`, false, 7.0);
          }
        } else if (isCashOrder) {
          drawKvRow('Payment Method:', 'Cash', true, 7.2);
          drawKvRow('Cash Received', `Php ${formatMoney(tenderedCash)}`, false, 7.2);
          drawKvRow('Change', `Php ${formatMoney(changeAmount)}`, true, 7.2);
        } else {
          drawKvRow('Payment Method:', paymentMethod, true, 7.2);
          drawKvRow(`${paymentMethod} Paid`, `Php ${formatMoney(grandTotal)}`, false, 7.2);
          drawKvRow('Change', 'Php 0.00', true, 7.2);
        }

        y += 1.2;
        if (doc) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(0, 0, 0);
          doc.text(`*** ${totalQuantity} ITEM(S) ***`, centerX, y, { align: 'center' });
        }
        y += 3.5;

        y = drawDashedDivider(y);

        // 5. BIR 12% Tax Breakdown
        drawKvRow('VATable Sales', formatMoney(vatableSales), false, 7.0);
        drawKvRow('VAT Amount', formatMoney(vatAmount), false, 7.0);
        drawKvRow('VAT Exempt Sales', '0.00', false, 7.0);
        drawKvRow('Zero Rated Sales', '0.00', false, 7.0);

        y += 0.5;
        y = drawDashedDivider(y);

        // 6. Customer & Audit Footer
        drawKvRow('Sold To:', customerName, true, 7.2);
        drawKvRow('Email:', customerEmail, false, 7.0);
        drawKvRow('Phone:', cleanPhone, true, 7.2);
        drawKvRow('Store Agent:', storeAgentLabel, false, 7.0);
        drawKvRow('Global Trans No.', shortTransId, true, 7.2);

        y += 0.5;
        y = drawDashedDivider(y);

        // 7. Footer Note
        if (doc) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(7.4);
          doc.setTextColor(0, 0, 0);
          doc.text('Thank you for shopping at GraphiX Store!', centerX, y, { align: 'center' });
        }
        y += 3.4;

        if (doc) {
          doc.setFont('courier', 'normal');
          doc.setFontSize(6.8);
          doc.setTextColor(75, 85, 99);
          doc.text('Keep this receipt for warranty claims.', centerX, y, { align: 'center' });
        }
        y += 3.2;

        return y;
      };

      // Pass 1: measure height cleanly (create temporary measurer so splitTextToSize uses real font metrics)
      const measurer = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [pageWidth, 250] });
      measurer.setFont('courier', 'normal');
      const endY = (() => {
        // Measure with measurer font context for accurate wrapped line heights
        let measureY = 6;
        const measureWrapped = (text: string, width: number, fontSize: number, style: 'normal' | 'bold' = 'normal') => {
          measurer.setFont('courier', style);
          measurer.setFontSize(fontSize);
          return measurer.splitTextToSize(text || '', width) as string[];
        };

        measureY += 18; // Logo height + spacing
        measureY += 4.2 + 3.6 + 3.5 + 3.4 + 3.8; // Header + divider
        measureY += 3.8 + 3.6 + 3.8; // Title + divider

        enrichedItems.forEach((item, idx) => {
          const itemLabel = `${item.name.toUpperCase()}${item.isPreOwned ? ' [PRE-OWNED]' : ''}`;
          measureY += Math.max(1, measureWrapped(itemLabel, 44, 7.6, 'bold').length) * 3.4;
          measureY += Math.max(1, measureWrapped(`Item: ${item.quantity}x (${item.variations})`, 44, 7).length) * 3.2;
          item.resolvedUids.forEach((uid) => {
            measureY += Math.max(1, measureWrapped(`Unique ID: ${uid}`, fullWidth, 7, 'bold').length) * 3.2;
          });
          item.resolvedImeis.forEach((imeiVal) => {
            measureY += Math.max(1, measureWrapped(`Device IMEI: ${imeiVal}`, fullWidth, 7).length) * 3.2;
          });
          if (idx < enrichedItems.length - 1) measureY += 1.6;
        });

        measureY += 0.6 + 3.8; // Divider
        if (data.discount && data.discount > 0) measureY += 3.3;
        measureY += 3.9; // TOTAL
        if (isDownpayment) {
          measureY += 3.3 * 3 + (monthlyInstallment > 0 ? 3.3 : 0);
        } else {
          measureY += 3.3 * 3;
        }
        measureY += 1.2 + 3.5 + 3.8; // Items count + divider
        measureY += 3.3 * 4 + 0.5 + 3.8; // Tax + divider

        const kvMeasure = (val: string, size = 7.0, style: 'normal' | 'bold' = 'normal') => {
          measureY += Math.max(1, measureWrapped(val, 43, size, style).length) * 3.3;
        };
        kvMeasure(customerName, 7.2, 'bold');
        kvMeasure(customerEmail, 7.0, 'normal');
        kvMeasure(cleanPhone, 7.2, 'bold');
        kvMeasure(storeAgentLabel, 7.0, 'normal');
        kvMeasure(shortTransId, 7.2, 'bold');

        measureY += 0.5 + 3.8 + 3.4 + 3.2;
        return measureY;
      })();

      const pageHeight = Math.max(110, endY + 5);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [pageWidth, pageHeight]
      });

      pdf.setFillColor(255, 255, 255);
      pdf.rect(0, 0, pageWidth, pageHeight, 'F');
      renderContent(pdf, 6);

      const safeFilename = `GraphiX_Invoice_${shortTransId.replace(/[^a-zA-Z0-9_-]/g, '')}.pdf`;
      pdf.save(safeFilename);
    } catch (err) {
      console.error('Error generating PDF:', err);
      handlePrint();
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      {/* Top Action Toolbar (Consistent with Repair Receipt Modal) */}
      {showToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100 print:hidden">
          {onBack ? (
            <button
              onClick={onBack}
              type="button"
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-black bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-200 transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
              <span>Back</span>
            </button>
          ) : (
            <div className="hidden sm:block" />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-2 border-[#bd00ff] text-[#bd00ff] hover:bg-purple-50 bg-white rounded-xl transition-colors cursor-pointer shadow-2xs active:scale-95"
            >
              <Printer size={14} />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleSavePDF}
              disabled={isGeneratingPDF}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-black hover:bg-gray-800 text-white rounded-xl transition-colors cursor-pointer border-none shadow-xs disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            >
              <Download size={14} />
              <span>{isGeneratingPDF ? 'Saving...' : 'Save PDF'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Standardized 80mm POS Thermal Receipt */}
      <div className="flex justify-center w-full py-1">
        <div
          id="standard-digital-receipt-slip"
          ref={receiptRef}
          style={{
            fontFamily: "'Courier New', Courier, monospace",
            lineHeight: "1.5",
            color: "#000000",
            backgroundColor: "#ffffff",
            letterSpacing: "0.01em"
          }}
          className="w-[320px] max-w-[320px] bg-white text-black p-5 sm:p-6 shadow-md border border-gray-300 rounded-sm font-mono text-[11px] select-text"
        >
          {/* [HEADER] (Centered) */}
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
            <div className="font-bold text-[13px] tracking-wider uppercase leading-normal">GRAPHIX STORE</div>
            <div className="text-[11px] uppercase leading-normal">BRANCH: {branchHeaderLabel}</div>
            <div className="text-[10px] leading-normal">{machineId}</div>
            <div className="text-[10px] leading-normal">DATE: {timestamp}</div>
          </div>

          {/* Divider */}
          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            {dashedDivider}
          </div>

          {/* [DOCUMENT TITLE] (Centered) */}
          <div className="text-center font-mono py-0.5">
            <div className="font-bold text-xs uppercase tracking-wide leading-normal">
              {isDownpayment ? 'DOWNPAYMENT INVOICE' : 'SALES INVOICE'}
            </div>
            <div className="font-bold text-xs leading-normal">{shortTransId}</div>
          </div>

          {/* Divider */}
          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            {dashedDivider}
          </div>

          {/* [ITEMIZED PRODUCTS BREAKDOWN] */}
          <div className="flex flex-col gap-2 font-mono">
            {enrichedItems.map((item, idx) => (
              <div key={idx} className="flex flex-col gap-0.5 leading-normal">
                <div className="flex justify-between items-baseline gap-2 font-bold">
                  <span className="uppercase break-words">
                    {item.name}
                    {item.isPreOwned ? ' [PRE-OWNED]' : ''}
                  </span>
                  <span className="shrink-0 text-right whitespace-nowrap font-mono">
                    {formatMoney(item.total)} V
                  </span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-800">
                  <span className="break-words">
                    Item: {item.quantity}x ({item.variations})
                  </span>
                  <span className="shrink-0 text-right whitespace-nowrap">
                    {item.quantity} @ {formatMoney(item.unitPrice)}
                  </span>
                </div>
                {item.resolvedUids.map((uid, uIdx) => (
                  <div key={uIdx} className="text-[10px] text-black font-bold break-words">
                    Unique ID: {uid}
                  </div>
                ))}
                {item.resolvedImeis.map((imeiVal, iIdx) => (
                  <div key={`imei-${iIdx}`} className="text-[10px] text-gray-800 break-words">
                    Device IMEI: {imeiVal}
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Divider */}
          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            {dashedDivider}
          </div>

          {/* [FINANCIAL TOTALS & PAYMENT METHOD] */}
          <div className="flex flex-col gap-1 font-mono leading-normal">
            {data.discount && data.discount > 0 && (
              <div className="flex justify-between items-baseline gap-2 text-rose-700 text-[10px] font-bold">
                <span>Discount</span>
                <span className="shrink-0 text-right whitespace-nowrap">-Php {formatMoney(data.discount)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline gap-2 font-bold text-xs">
              <span>TOTAL</span>
              <span className="shrink-0 text-right font-mono">Php {formatMoney(grandTotal)}</span>
            </div>

            {isDownpayment ? (
              <>
                <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-700">
                  <span>Payment Method:</span>
                  <span className="shrink-0 text-right font-bold text-black">Downpayment</span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[11px]">
                  <span>Downpayment Paid</span>
                  <span className="shrink-0 text-right font-mono">Php {formatMoney(downpaymentPaid)}</span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[10px] font-bold text-black">
                  <span>Remaining Balance</span>
                  <span className="shrink-0 text-right font-mono">Php {formatMoney(remainingBalance)}</span>
                </div>
                {monthlyInstallment > 0 && (
                  <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-700">
                    <span>Installment (12m)</span>
                    <span className="shrink-0 text-right font-mono">Php {formatMoney(monthlyInstallment)}/mo</span>
                  </div>
                )}
              </>
            ) : isCashOrder ? (
              <>
                <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-700">
                  <span>Payment Method:</span>
                  <span className="shrink-0 text-right font-bold text-black">Cash</span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[11px]">
                  <span>Cash Received</span>
                  <span className="shrink-0 text-right font-mono">Php {formatMoney(tenderedCash)}</span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[10px] font-bold text-black">
                  <span>Change</span>
                  <span className="shrink-0 text-right font-mono">Php {formatMoney(changeAmount)}</span>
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
                  <span className="shrink-0 text-right font-mono">Php {formatMoney(grandTotal)}</span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[10px] font-bold text-black">
                  <span>Change</span>
                  <span className="shrink-0 text-right font-mono">Php 0.00</span>
                </div>
              </>
            )}

            <div className="text-center font-bold text-[10px] py-1 tracking-wider uppercase leading-normal">
              *** {totalQuantity} ITEM(S) ***
            </div>
          </div>

          {/* Divider */}
          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            {dashedDivider}
          </div>

          {/* [BIR 12% TAX BREAKDOWN] */}
          <div className="flex flex-col gap-1 font-mono text-[10px] text-gray-800 leading-normal">
            <div className="flex justify-between items-baseline gap-2">
              <span>VATable Sales</span>
              <span className="shrink-0 text-right font-mono">{formatMoney(vatableSales)}</span>
            </div>
            <div className="flex justify-between items-baseline gap-2">
              <span>VAT Amount</span>
              <span className="shrink-0 text-right font-mono">{formatMoney(vatAmount)}</span>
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

          {/* Divider */}
          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            {dashedDivider}
          </div>

          {/* [CUSTOMER & AUDIT FOOTER] */}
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
              <span className="text-right break-words">{storeAgentLabel}</span>
            </div>
            <div className="flex justify-between items-baseline gap-2">
              <span className="shrink-0 font-medium">Global Trans No.</span>
              <span className="font-bold text-right whitespace-nowrap">{shortTransId}</span>
            </div>
          </div>

          {/* Divider */}
          <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
            {dashedDivider}
          </div>

          {/* [FOOTER NOTE] */}
          <div className="text-center font-mono py-1">
            <p className="m-0 text-[10px] font-bold leading-normal">Thank you for shopping at GraphiX Store!</p>
            <p className="m-0 text-[9.5px] text-gray-700 mt-0.5 leading-normal">Keep this receipt for warranty claims.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
