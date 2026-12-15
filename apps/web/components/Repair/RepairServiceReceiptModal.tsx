"use client";

import React, { useRef, useState } from 'react';
import { ChevronLeft, Printer, Download } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { formatRepairReceiptId } from '../../lib/invoice';
import { GRAPHIX_LOGO_BASE64 } from '../../lib/graphix-logo-base64';

export interface RepairItemPart {
  qty: number;
  description: string;
  unitPrice: number;
  total: number;
}

export interface RepairServiceReceiptData {
  id?: string;
  trackingNumber?: string;
  orderIndex?: number;
  sequenceNumber?: number;
  deviceName?: string;
  cause?: string;
  technician?: string;
  status?: string;
  repairCost?: string | number;
  downpayment?: string | number;
  materials?: string; // JSON string or text breakdown
  branch?: string;
  createdAt?: string | Date;
  ownerName?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  paymentMethod?: string;
  warranty?: string;
  originalReceiptNo?: string;
  address?: string;
  user?: {
    name?: string;
    email?: string;
    phone?: string;
    branch?: string;
  } | null;
}

interface RepairServiceReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  device: RepairServiceReceiptData | null;
  userProfile?: {
    name?: string;
    email?: string;
    phone?: string;
    branch?: string;
  } | null;
}

export default function RepairServiceReceiptModal({
  isOpen,
  onClose,
  device,
  userProfile
}: RepairServiceReceiptModalProps) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);

  React.useEffect(() => {
    if (isOpen && device) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen, device]);

  if (!isOpen || !device) return null;

  // 1. Dynamic Branch Location
  let branchName = device.branch || userProfile?.branch || 'Tagoloan Branch';
  if (!branchName.toLowerCase().includes('branch')) {
    branchName = `${branchName} Branch`;
  }

  // 2. Machine ID & Metadata
  const machineId = "MIN: 22112113365644135";

  const rawDate = device.createdAt ? new Date(device.createdAt) : new Date();
  const formattedDate = rawDate.toLocaleString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  // 3. Tracking / Job Order / Receipt No. (Format: #GRPX-TAG-A1..A1000 -> B1)
  const resolveReceiptNo = () => {
    // 1. If device already has an assigned formatted tracking number (e.g. GRPX-TAG-A1 or #GRPX-TAG-A1)
    if (device.trackingNumber && typeof device.trackingNumber === 'string') {
      const clean = device.trackingNumber.trim();
      if (clean.replace(/^#/, '').startsWith('GRPX-')) {
        return clean.startsWith('#') ? clean : `#${clean}`;
      }
    }

    const seqNum = device.orderIndex || device.sequenceNumber || 1;
    return formatRepairReceiptId(device.branch || userProfile?.branch || branchName, seqNum);
  };

  const formattedReceiptNo = resolveReceiptNo();
  const receiptNo = formattedReceiptNo.replace(/^#/, '');

  // 4. Device Details
  const deviceModel = (device.deviceName || 'Redmi 10C').toUpperCase();
  const issueDescription = device.cause || 'Broken LCD';
  const status = device.status || 'Active';
  const technician = device.technician || 'James';

  // 5. Itemized Materials & Payment Breakdown Parsing
  let parsedItems: RepairItemPart[] = [];
  let parsedPaymentMethod: 'Cash' | 'GCash' | 'Split' = 'Cash';
  let parsedCashPaid = 0;
  let parsedGcashPaid = 0;
  let parsedTotalPaid = 0;
  let parsedChange = 0;
  let parsedBalanceDue: number | null = null;

  if (device.materials) {
    try {
      const parsed = JSON.parse(device.materials);
      if (Array.isArray(parsed)) {
        parsedItems = parsed;
      } else if (parsed && typeof parsed === 'object') {
        parsedItems = parsed.items || [];
        if (parsed.paymentMethod) {
          parsedPaymentMethod = parsed.paymentMethod;
        }
        if (parsed.cashAmount !== undefined) parsedCashPaid = parseFloat(String(parsed.cashAmount)) || 0;
        if (parsed.gcashAmount !== undefined) parsedGcashPaid = parseFloat(String(parsed.gcashAmount)) || 0;
        if (parsed.totalPaid !== undefined) parsedTotalPaid = parseFloat(String(parsed.totalPaid)) || 0;
        if (parsed.change !== undefined) parsedChange = parseFloat(String(parsed.change)) || 0;
        if (parsed.balanceDue !== undefined) parsedBalanceDue = parseFloat(String(parsed.balanceDue));
      }
    } catch (e) {
      // Fallback: If materials was stored as raw markdown text (e.g. | 1 | LCD | P 100.00 | P 100.00 |)
      const lines = String(device.materials).split('\n');
      for (const line of lines) {
        if (
          line.includes('|') &&
          !line.includes('---') &&
          !line.toLowerCase().includes('unit price') &&
          !line.toLowerCase().includes('subtotal')
        ) {
          const cells = line.split('|').map(c => c.trim()).filter(Boolean);
          if (cells.length >= 4) {
            const qty = parseInt(cells[0] || '1') || 1;
            const desc = cells[1] || 'Part';
            const unitPrice = parseFloat((cells[2] || '0').replace(/[^0-9.]/g, '')) || 0;
            const total = parseFloat((cells[3] || '0').replace(/[^0-9.]/g, '')) || qty * unitPrice;
            parsedItems.push({ qty, description: desc, unitPrice, total });
          } else if (cells.length >= 3) {
            const qty = parseInt(cells[0] || '1') || 1;
            const desc = cells[1] || 'Part';
            const total = parseFloat((cells[2] || '0').replace(/[^0-9.]/g, '')) || 0;
            parsedItems.push({ qty, description: desc, unitPrice: total / qty, total });
          }
        }
      }
    }
  }

  const rawCost = parseFloat(String(device.repairCost || '0').replace(/[^0-9.]/g, '')) || 0;
  const rawDownpayment = parseFloat(String(device.downpayment || '0').replace(/[^0-9.]/g, '')) || 0;

  // Fallback itemization if none recorded yet
  if (parsedItems.length === 0) {
    if (rawCost > 0) {
      parsedItems = [
        {
          qty: 1,
          description: `${device.deviceName || 'Device'} Replacement Parts`,
          unitPrice: rawCost,
          total: rawCost
        }
      ];
    } else {
      parsedItems = [];
    }
  }

  // Financial Totals strictly from Materials / Parts (NO LABOR FEE)
  const totalMaterials = parsedItems.reduce(
    (sum, item) => sum + (item.total || item.qty * item.unitPrice),
    0
  );
  const totalRepairCost = rawCost > 0 ? rawCost : totalMaterials;
  const downpayment = rawDownpayment > 0 ? rawDownpayment : parsedTotalPaid;
  const balanceDue = parsedBalanceDue !== null ? parsedBalanceDue : Math.max(0, totalRepairCost - downpayment);

  if (parsedCashPaid === 0 && parsedGcashPaid === 0 && downpayment > 0) {
    parsedCashPaid = downpayment;
  }
  const change = parsedChange > 0 ? parsedChange : Math.max(0, parsedCashPaid - totalRepairCost);

  // Total Item Count
  const totalItemCount = parsedItems.reduce((acc, i) => acc + (i.qty || 1), 0) || 1;

  // Customer & Audit Information
  const customerName =
    device.ownerName ||
    device.customerName ||
    device.user?.name ||
    userProfile?.name ||
    'Customer';

  const customerEmail =
    device.customerEmail ||
    device.user?.email ||
    userProfile?.email ||
    'customer@graphix.com';

  // Strictly sanitize mobile phone against currency/price strings
  let rawPhone =
    device.customerPhone ||
    device.user?.phone ||
    userProfile?.phone ||
    '0917 123 4567';

  if (rawPhone.includes('₱') || rawPhone.toLowerCase().includes('cash') || rawPhone.toLowerCase().includes('php')) {
    rawPhone = userProfile?.phone || '0917 123 4567';
  }
  if (rawPhone.includes('₱') || rawPhone.toLowerCase().includes('cash')) {
    rawPhone = '0917 123 4567';
  }
  const cleanPhone = rawPhone;

  // Exact 40-character single-dashed divider
  const dashedDivider = "----------------------------------------";

  const formatMoney = (val: number) =>
    val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Handlers
  const handlePrint = () => {
    const slipEl = receiptRef.current;
    if (!slipEl) return;

    const existingIframe = document.getElementById('repair-receipt-print-frame');
    if (existingIframe) existingIframe.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'repair-receipt-print-frame';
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
          <title>GraphiX Repair Receipt ${formattedReceiptNo}</title>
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
            #repair-pos-thermal-slip {
              width: 80mm !important;
              max-width: 80mm !important;
              margin: 0 auto !important;
              padding: 5mm !important;
              border: 1px solid #d1d5db !important;
              box-shadow: none !important;
              background: #ffffff !important;
              color: #000000 !important;
              overflow: visible !important;
              page-break-inside: avoid;
              break-inside: avoid;
            }
          </style>
        </head>
        <body>
          ${slipEl.outerHTML}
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
    setIsExporting(true);
    try {
      const pageWidth = 80;
      const leftPad = 5;
      const rightPad = 75;
      const centerX = 40;
      const fullWidth = 70;

      const renderContent = (doc: jsPDF, startY: number, isMeasureOnly = false): number => {
        let y = startY;

        const centerText = (
          text: string,
          fontSize = 8,
          isBold = false,
          color: [number, number, number] = [0, 0, 0],
          extraGap = 0.8
        ) => {
          doc.setFont('courier', isBold ? 'bold' : 'normal');
          doc.setFontSize(fontSize);
          doc.setTextColor(color[0], color[1], color[2]);
          const lines: string[] = doc.splitTextToSize(text || '', fullWidth);
          const lineH = fontSize * 0.42;
          lines.forEach((line) => {
            if (!isMeasureOnly) {
              doc.text(line, centerX, y, { align: 'center' });
            }
            y += lineH;
          });
          y += extraGap;
        };

        const drawDivider = (gapBefore = 1, gapAfter = 3) => {
          y += gapBefore;
          if (!isMeasureOnly) {
            doc.setFont('courier', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(156, 163, 175);
            doc.text(dashedDivider, centerX, y, { align: 'center' });
          }
          y += gapAfter;
        };

        const drawRow = (
          left: string,
          right: string,
          opts?: {
            leftSize?: number;
            rightSize?: number;
            leftBold?: boolean;
            rightBold?: boolean;
            leftColor?: [number, number, number];
            rightColor?: [number, number, number];
            gapAfter?: number;
          }
        ) => {
          const leftSize = opts?.leftSize ?? 8;
          const rightSize = opts?.rightSize ?? 8;
          const leftBold = opts?.leftBold ?? false;
          const rightBold = opts?.rightBold ?? false;
          const leftColor = opts?.leftColor ?? [0, 0, 0];
          const rightColor = opts?.rightColor ?? [0, 0, 0];
          const gapAfter = opts?.gapAfter ?? 0.8;

          doc.setFont('courier', leftBold ? 'bold' : 'normal');
          doc.setFontSize(leftSize);
          const naturalLeftWidth = doc.getTextWidth(left || '');

          doc.setFont('courier', rightBold ? 'bold' : 'normal');
          doc.setFontSize(rightSize);
          const naturalRightWidth = doc.getTextWidth(right || '');

          let leftLines: string[];
          let rightLines: string[];

          if (naturalLeftWidth + naturalRightWidth + 2 <= fullWidth) {
            leftLines = [left || ''];
            rightLines = [right || ''];
          } else if (naturalLeftWidth <= fullWidth * 0.42) {
            leftLines = [left || ''];
            const maxRightW = Math.max(24, fullWidth - naturalLeftWidth - 2);
            doc.setFont('courier', rightBold ? 'bold' : 'normal');
            doc.setFontSize(rightSize);
            rightLines = doc.splitTextToSize(right || '', maxRightW);
          } else {
            const maxLeftW = Math.max(24, fullWidth - Math.min(naturalRightWidth, fullWidth * 0.45) - 2);
            doc.setFont('courier', leftBold ? 'bold' : 'normal');
            doc.setFontSize(leftSize);
            leftLines = doc.splitTextToSize(left || '', maxLeftW);

            const maxRightW = Math.max(22, fullWidth - Math.min(naturalLeftWidth, maxLeftW) - 2);
            doc.setFont('courier', rightBold ? 'bold' : 'normal');
            doc.setFontSize(rightSize);
            rightLines = doc.splitTextToSize(right || '', maxRightW);
          }

          const leftLineH = leftSize * 0.42;
          const rightLineH = rightSize * 0.42;

          if (!isMeasureOnly) {
            doc.setFont('courier', leftBold ? 'bold' : 'normal');
            doc.setFontSize(leftSize);
            doc.setTextColor(leftColor[0], leftColor[1], leftColor[2]);
            leftLines.forEach((line, idx) => {
              doc.text(line, leftPad, y + idx * leftLineH);
            });

            doc.setFont('courier', rightBold ? 'bold' : 'normal');
            doc.setFontSize(rightSize);
            doc.setTextColor(rightColor[0], rightColor[1], rightColor[2]);
            rightLines.forEach((line, idx) => {
              doc.text(line, rightPad, y + idx * rightLineH, { align: 'right' });
            });
          }

          y += Math.max(leftLines.length * leftLineH, rightLines.length * rightLineH) + gapAfter;
        };

        // Store Logo
        const logoSize = 14;
        if (!isMeasureOnly) {
          doc.addImage(GRAPHIX_LOGO_BASE64, 'JPEG', centerX - logoSize / 2, y, logoSize, logoSize);
        }
        y += 18;

        // Store Header
        centerText('GRAPHIX STORE', 11, true, [0, 0, 0], 0.8);
        centerText(branchName, 8.5, true, [0, 0, 0], 0.5);
        centerText(machineId, 7.5, false, [107, 114, 128], 0.5);
        centerText(formattedDate, 7.5, false, [107, 114, 128], 1.2);

        // Document Title
        centerText('REPAIR SERVICE RECEIPT', 8.5, true, [0, 0, 0], 0.8);
        centerText(formattedReceiptNo, 8.5, true, [109, 40, 217], 1.2);

        drawDivider(1, 3);

        // Device & Issue Row
        drawRow(deviceModel, `${formatMoney(totalRepairCost)} V`, {
          leftSize: 8,
          rightSize: 8,
          leftBold: true,
          rightBold: true,
          gapAfter: 0.6,
        });
        drawRow(`Item: 1x (Issue: ${issueDescription})`, `Status: ${status}`, {
          leftSize: 7.5,
          rightSize: 7.5,
          leftColor: [55, 65, 81],
          rightColor: [55, 65, 81],
          gapAfter: 1.5,
        });

        // Itemized Materials
        if (parsedItems.length > 0) {
          parsedItems.forEach((item) => {
            drawRow(`${item.qty}x ${item.description}`, `${formatMoney(item.total)} V`, {
              leftSize: 7.5,
              rightSize: 7.5,
              gapAfter: 0.5,
            });
            if (item.unitPrice > 0) {
              if (!isMeasureOnly) {
                doc.setFont('courier', 'normal');
                doc.setFontSize(7);
                doc.setTextColor(107, 114, 128);
                doc.text(`@ Php ${formatMoney(item.unitPrice)} / pc`, leftPad + 2, y);
              }
              y += 3.2;
            }
          });
        }

        drawDivider(1, 3);

        // Financials
        drawRow('TOTAL REPAIR COST', `Php ${formatMoney(totalRepairCost)}`, {
          leftSize: 9,
          rightSize: 9,
          leftBold: true,
          rightBold: true,
          gapAfter: 1.2,
        });

        if (parsedPaymentMethod === 'Split') {
          drawRow('Payment Method:', 'Split Payment', { leftSize: 8, rightSize: 8, gapAfter: 0.6 });
          drawRow('Cash Payment', formatMoney(parsedCashPaid), { leftSize: 8, rightSize: 8, gapAfter: 0.6 });
          drawRow('GCash Payment', formatMoney(parsedGcashPaid), { leftSize: 8, rightSize: 8, gapAfter: 0.6 });
          drawRow('Total Amount Paid', `Php ${formatMoney(parsedCashPaid + parsedGcashPaid)}`, {
            leftSize: 8,
            rightSize: 8,
            leftBold: true,
            rightBold: true,
            gapAfter: 0.8,
          });
        } else if (parsedPaymentMethod === 'GCash') {
          drawRow('Payment Method:', 'GCash', { leftSize: 8, rightSize: 8, gapAfter: 0.6 });
          drawRow(
            'GCash Paid',
            formatMoney(parsedGcashPaid > 0 ? parsedGcashPaid : downpayment),
            { leftSize: 8, rightSize: 8, gapAfter: 0.8 }
          );
        } else {
          drawRow('Payment Method:', 'Cash', { leftSize: 8, rightSize: 8, gapAfter: 0.6 });
          drawRow(
            'Cash Received',
            formatMoney(parsedCashPaid > 0 ? parsedCashPaid : (downpayment > 0 ? downpayment : totalRepairCost)),
            { leftSize: 8, rightSize: 8, gapAfter: 0.6 }
          );
          drawRow('Change', formatMoney(change), { leftSize: 8, rightSize: 8, gapAfter: 0.8 });
        }

        if (downpayment > 0 && balanceDue > 0) {
          drawRow('Downpayment Paid', `Php ${formatMoney(downpayment)}`, {
            leftSize: 8,
            rightSize: 8,
            leftBold: true,
            rightBold: true,
            gapAfter: 0.8,
          });
        }

        drawRow('BALANCE DUE', `Php ${formatMoney(balanceDue)}`, {
          leftSize: 8.5,
          rightSize: 8.5,
          leftBold: true,
          rightBold: true,
          gapAfter: 1.8,
        });

        centerText(`*** ${totalItemCount} ITEM(S) ***`, 8, true, [0, 0, 0], 1.2);

        drawDivider(1, 3);

        // Customer & Audit Footer
        drawRow('Customer:', customerName, {
          leftSize: 7.5,
          rightSize: 7.5,
          leftColor: [75, 85, 99],
          rightBold: true,
          gapAfter: 0.6,
        });
        drawRow('Email:', customerEmail, {
          leftSize: 7.5,
          rightSize: 7.5,
          leftColor: [75, 85, 99],
          gapAfter: 0.6,
        });
        drawRow('Phone:', cleanPhone, {
          leftSize: 7.5,
          rightSize: 7.5,
          leftColor: [75, 85, 99],
          rightBold: true,
          gapAfter: 0.6,
        });
        drawRow('Technician:', technician, {
          leftSize: 7.5,
          rightSize: 7.5,
          leftColor: [75, 85, 99],
          rightBold: true,
          gapAfter: 0.6,
        });
        drawRow('Job Order No.', formattedReceiptNo, {
          leftSize: 7.5,
          rightSize: 7.5,
          leftColor: [75, 85, 99],
          rightBold: true,
          gapAfter: 0.6,
        });

        if (device.address && device.address !== 'Walk-In / Online Request') {
          drawRow('Address:', device.address, {
            leftSize: 7.5,
            rightSize: 7.5,
            leftColor: [75, 85, 99],
            gapAfter: 0.6,
          });
        }
        if (device.warranty) {
          drawRow('Warranty:', device.warranty, {
            leftSize: 7.5,
            rightSize: 7.5,
            leftColor: [75, 85, 99],
            gapAfter: 0.6,
          });
        }
        if (device.originalReceiptNo) {
          drawRow('Paper Receipt Ref:', `#${device.originalReceiptNo}`, {
            leftSize: 7.5,
            rightSize: 7.5,
            leftColor: [75, 85, 99],
            rightBold: true,
            gapAfter: 0.6,
          });
        }

        drawDivider(1.5, 3);

        // Footer Note
        centerText('Thank you for your business!', 8, true, [0, 0, 0], 0.8);
        centerText('Keep this receipt for warranty claims.', 7.5, false, [75, 85, 99], 0.5);

        return y;
      };

      const measurer = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [pageWidth, 250] });
      const endY = renderContent(measurer, 6, true);
      const pageHeight = Math.max(115, endY + 5);

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [pageWidth, pageHeight],
      });
      pdf.setFillColor(255, 255, 255);
      pdf.rect(0, 0, pageWidth, pageHeight, 'F');
      renderContent(pdf, 6, false);

      const safeFilename = `GraphiX_Repair_Receipt_${receiptNo.replace(/[^a-zA-Z0-9_-]/g, '')}.pdf`;
      pdf.save(safeFilename);
    } catch (err) {
      console.error('PDF export failed:', err);
      handlePrint();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      {/* Modal Overlay */}
      <div
        className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-6 max-w-[420px] w-full flex flex-col gap-4 shadow-2xl animate-in zoom-in-95 my-auto max-h-[92dvh] overflow-y-auto overscroll-contain border border-gray-200"
          onClick={e => e.stopPropagation()}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >

          {/* Navigation & Actions Bar */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100">
            {/* < Back Button */}
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-black bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-200 transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
              <span>Back</span>
            </button>

            {/* Action Buttons: Print, Save PDF */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-2 border-[#bd00ff] text-[#bd00ff] hover:bg-purple-50 bg-white rounded-xl transition-colors cursor-pointer shadow-2xs"
              >
                <Printer size={14} />
                <span>Print</span>
              </button>

              <button
                type="button"
                onClick={handleSavePDF}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-black hover:bg-gray-800 text-white rounded-xl transition-colors cursor-pointer border-none shadow-xs disabled:opacity-50"
              >
                <Download size={14} />
                <span>{isExporting ? 'Saving...' : 'Save PDF'}</span>
              </button>
            </div>
          </div>

          {/* 80mm POS Thermal Receipt Slip Container */}
          <div className="flex justify-center w-full py-1">
            <div
              id="repair-pos-thermal-slip"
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
                <div className="text-[11px] uppercase leading-normal">BRANCH: {branchName}</div>
                <div className="text-[10px] leading-normal">{machineId}</div>
                <div className="text-[10px] leading-normal">DATE: {formattedDate}</div>
              </div>

              {/* Divider */}
              <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
                {dashedDivider}
              </div>

              {/* [DOCUMENT TITLE] (Centered) */}
              <div className="text-center font-mono py-0.5">
                <div className="font-bold text-xs uppercase tracking-wide leading-normal">REPAIR SERVICE RECEIPT</div>
                <div className="font-bold text-xs leading-normal">{formattedReceiptNo}</div>
              </div>

              {/* Divider */}
              <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
                {dashedDivider}
              </div>

              {/* [DEVICE & ISSUE ROW] (Two-Column Justified) */}
              <div className="flex flex-col gap-1 font-mono">
                <div className="flex justify-between items-baseline gap-2 font-bold leading-normal">
                  <span className="uppercase break-words">{deviceModel}</span>
                  <span className="shrink-0 text-right whitespace-nowrap font-mono">
                    {formatMoney(totalRepairCost)} V
                  </span>
                </div>
                <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-800 leading-normal">
                  <span className="break-words">Item: 1x (Issue: {issueDescription})</span>
                  <span className="shrink-0 text-right whitespace-nowrap">
                    Status: {status}
                  </span>
                </div>
              </div>

              {/* Divider */}
              <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
                {dashedDivider}
              </div>

              {/* [ITEMIZED MATERIALS] (Thermal List Format) */}
              <div className="flex flex-col gap-2 font-mono">
                {parsedItems.map((item, idx) => (
                  <div key={idx} className="flex flex-col leading-normal">
                    <div className="flex justify-between items-baseline gap-2 font-medium">
                      <span className="break-words">{item.description}</span>
                      <span className="shrink-0 text-right whitespace-nowrap font-mono">
                        {formatMoney(item.total)}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-800 leading-normal">
                      Item: {item.qty}x @ {formatMoney(item.unitPrice)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Divider */}
              <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
                {dashedDivider}
              </div>

              {/* [FINANCIAL BREAKDOWN & PAYMENT INFO] (Two-Column Justified, NO LABOR) */}
              <div className="flex flex-col gap-1 font-mono leading-normal">
                <div className="flex justify-between items-baseline gap-2 font-bold text-xs">
                  <span>TOTAL REPAIR COST</span>
                  <span className="shrink-0 text-right font-mono">Php {formatMoney(totalRepairCost)}</span>
                </div>

                {/* Payment Breakdown according to Method */}
                {parsedPaymentMethod === 'Split' ? (
                  <>
                    <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-700">
                      <span>Payment Method:</span>
                      <span className="shrink-0 text-right font-bold text-black">Split Payment</span>
                    </div>
                    <div className="flex justify-between items-baseline gap-2 text-[10px]">
                      <span>Cash Payment</span>
                      <span className="shrink-0 text-right font-mono">{formatMoney(parsedCashPaid)}</span>
                    </div>
                    <div className="flex justify-between items-baseline gap-2 text-[10px]">
                      <span>GCash Payment</span>
                      <span className="shrink-0 text-right font-mono">{formatMoney(parsedGcashPaid)}</span>
                    </div>
                    <div className="flex justify-between items-baseline gap-2 text-[11px] font-medium pt-0.5">
                      <span>Total Amount Paid</span>
                      <span className="shrink-0 text-right font-mono">Php {formatMoney(parsedCashPaid + parsedGcashPaid)}</span>
                    </div>
                  </>
                ) : parsedPaymentMethod === 'GCash' ? (
                  <>
                    <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-700">
                      <span>Payment Method:</span>
                      <span className="shrink-0 text-right font-bold text-black">GCash</span>
                    </div>
                    <div className="flex justify-between items-baseline gap-2 text-[11px]">
                      <span>GCash Paid</span>
                      <span className="shrink-0 text-right font-mono">{formatMoney(parsedGcashPaid > 0 ? parsedGcashPaid : downpayment)}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between items-baseline gap-2 text-[10px] text-gray-700">
                      <span>Payment Method:</span>
                      <span className="shrink-0 text-right font-bold text-black">Cash</span>
                    </div>
                    <div className="flex justify-between items-baseline gap-2 text-[11px]">
                      <span>Cash Received</span>
                      <span className="shrink-0 text-right font-mono">{formatMoney(parsedCashPaid > 0 ? parsedCashPaid : (downpayment > 0 ? downpayment : totalRepairCost))}</span>
                    </div>
                    <div className="flex justify-between items-baseline gap-2 text-[10px]">
                      <span>Change</span>
                      <span className="shrink-0 text-right font-mono">{formatMoney(change)}</span>
                    </div>
                  </>
                )}

                {downpayment > 0 && balanceDue > 0 && (
                  <div className="flex justify-between items-baseline gap-2 text-[10px] font-bold text-gray-900 pt-0.5">
                    <span>Downpayment Paid</span>
                    <span className="shrink-0 text-right font-mono">Php {formatMoney(downpayment)}</span>
                  </div>
                )}

                <div className="flex justify-between items-baseline gap-2 font-bold text-xs pt-1 border-t border-dashed border-gray-300 mt-0.5">
                  <span>BALANCE DUE</span>
                  <span className="shrink-0 text-right font-mono">Php {formatMoney(balanceDue)}</span>
                </div>

                <div className="text-center font-bold text-[10px] py-1.5 tracking-wider uppercase leading-normal">
                  *** {totalItemCount} ITEM(S) ***
                </div>
              </div>

              {/* Divider */}
              <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
                {dashedDivider}
              </div>

              {/* [CUSTOMER & AUDIT FOOTER] (Two-Column Justified) */}
              <div className="flex flex-col gap-1 font-mono text-[10px] leading-normal">
                <div className="flex justify-between items-baseline gap-2">
                  <span className="shrink-0 font-medium">Customer:</span>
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
                  <span className="shrink-0 font-medium">Technician:</span>
                  <span className="text-right break-words">{technician}</span>
                </div>
                <div className="flex justify-between items-baseline gap-2">
                  <span className="shrink-0 font-medium">Job Order No.</span>
                  <span className="font-bold text-right whitespace-nowrap">{formattedReceiptNo}</span>
                </div>
                {device.address && device.address !== 'Walk-In / Online Request' && (
                  <div className="flex justify-between items-baseline gap-2 text-[9px] text-gray-600">
                    <span className="shrink-0 font-medium">Address:</span>
                    <span className="font-medium text-right break-words">{device.address}</span>
                  </div>
                )}
                {device.warranty && (
                  <div className="flex justify-between items-baseline gap-2 text-[9px] text-purple-700 font-semibold">
                    <span className="shrink-0">Warranty:</span>
                    <span className="text-right whitespace-nowrap">{device.warranty}</span>
                  </div>
                )}
                {device.originalReceiptNo && (
                  <div className="flex justify-between items-baseline gap-2 text-[9px] text-gray-500">
                    <span className="shrink-0 font-medium">Paper Receipt Ref:</span>
                    <span className="font-mono text-right whitespace-nowrap">#{device.originalReceiptNo}</span>
                  </div>
                )}
              </div>

              {/* Divider */}
              <div className="text-center select-none my-1.5 text-[11px] leading-normal text-black tracking-tight font-mono">
                {dashedDivider}
              </div>

              {/* [FOOTER NOTE] (Centered) */}
              <div className="text-center font-mono py-1.5">
                <p className="m-0 text-[10px] font-bold leading-normal">Thank you for your business!</p>
                <p className="m-0 text-[9.5px] text-gray-700 mt-0.5 leading-normal">Keep this receipt for warranty claims.</p>
              </div>

            </div>
          </div>

        </div>
      </div>
    </>
  );
}
