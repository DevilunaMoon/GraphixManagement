"use client";

import React, { useState, useEffect } from 'react';
import { History, Search, CheckCircle2, Clock, Smartphone, RefreshCw, Receipt, FileText, FileSpreadsheet } from 'lucide-react';
import RepairServiceReceiptModal from '../../components/Repair/RepairServiceReceiptModal';
import { AppPagination } from '../../components/ui/pagination';
import { generateCompletedRepairsPDF, CompletedRepairPdfItem } from '../../lib/completed-repairs-pdf';
import { downloadGraphixExcelReport } from '../../lib/graphix-excel';

export default function TechnicianHistory() {
  const [repairs, setRepairs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedReceiptDevice, setSelectedReceiptDevice] = useState<any | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const ITEMS_PER_PAGE = 7;

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/monitoring?limit=100');
      if (res.ok) {
        const data = await res.json();
        const list: any[] = Array.isArray(data) ? data : data?.requests || [];
        // Filter completed repairs
        setRepairs(list.filter(r => r.status === 'Completed' || r.progress?.toLowerCase() === 'completed'));
      }
    } catch (err) {
      console.error('Failed to load completed repairs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const filtered = repairs.filter(r => {
    const q = search.toLowerCase();
    return (
      (r.deviceName || '').toLowerCase().includes(q) ||
      (r.ownerName || '').toLowerCase().includes(q) ||
      (r.trackingNumber || '').toLowerCase().includes(q) ||
      (r.technician || '').toLowerCase().includes(q) ||
      (r.repairHistory || '').toLowerCase().includes(q) ||
      (r.cause || '').toLowerCase().includes(q)
    );
  });

  const totalItems = filtered.length;
  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE) || 1;
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const endItem = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);
  const paginatedRepairs = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const resolveScopeLabel = () => {
    const rawBranch = (filtered[0]?.branch || repairs[0]?.branch || 'Branch').trim();
    return rawBranch.toLowerCase().includes('branch') ? rawBranch : `${rawBranch} Branch`;
  };

  const formatReceiptId = (item: any) =>
    item.trackingNumber
      ? item.trackingNumber.startsWith('#')
        ? item.trackingNumber
        : `#${item.trackingNumber}`
      : `#${String(item.id || '').replace(/^rp_/i, '').toUpperCase()}`;

  const handleExportPdf = async () => {
    if (isExportingPdf || filtered.length === 0) return;
    setIsExportingPdf(true);
    try {
      const scopeLabel = resolveScopeLabel();
      const mapped: CompletedRepairPdfItem[] = filtered.map((item) => ({
        receiptId: formatReceiptId(item),
        customerName: item.ownerName || 'Customer',
        deviceName: item.deviceName || 'Device',
        issue: item.cause || 'General Issue',
        branch: (item.branch || 'Tagoloan').replace(/ branch/i, ''),
        technician: item.technician || 'Technician',
        totalCost: parseFloat(String(item.repairCost || 0)) || 0,
        date: new Date(item.updatedAt || item.createdAt).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }),
      }));

      await generateCompletedRepairsPDF({
        repairs: mapped,
        reportType: 'full',
        scopeLabel,
        userRole: 'Technician',
        searchQuery: search,
      });
    } catch (err) {
      console.error('Failed to export Technician Repair History PDF:', err);
      alert('Failed to export PDF report.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    if (isExportingExcel || filtered.length === 0) return;
    setIsExportingExcel(true);
    try {
      const scopeLabel = resolveScopeLabel();
      const safeScope = scopeLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
      const dateTag = new Date().toISOString().split('T')[0];

      const rows = filtered.map((item) => ({
        receiptId: formatReceiptId(item),
        customerName: item.ownerName || 'Customer',
        deviceName: item.deviceName || 'Device',
        issue: item.cause || 'General Issue',
        branch: (item.branch || 'Tagoloan').replace(/ branch/i, ''),
        technician: item.technician || 'Technician',
        totalCost: parseFloat(String(item.repairCost || 0)) || 0,
        date: new Date(item.updatedAt || item.createdAt).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }),
      }));

      const paidCount = rows.filter((r) => r.totalCost > 0).length;
      const freeCount = rows.length - paidCount;

      await downloadGraphixExcelReport({
        reportTitle: 'Completed Repair History Report',
        sheetName: 'Completed Repairs',
        sectionTitle: 'TECHNICIAN COMPLETED REPAIRS LEDGER',
        scopeLabel,
        filterSummary: search.trim() ? `Search: "${search.trim()}"` : 'All Completed Repairs',
        fileName: `Graphix_Technician_Completed_Repairs_${safeScope}_${dateTag}.xlsx`,
        kpis: [
          { label: 'TOTAL COMPLETED REPAIRS', value: rows.length, format: 'number', color: 'FF111827' },
          { label: 'TOTAL REPAIR REVENUE', value: 0, formulaSumColumnKey: 'totalCost', format: 'currency', color: 'FF6B21A8' },
          { label: 'PAID REPAIRS', value: paidCount, format: 'number', color: 'FF047857' },
          { label: 'WARRANTY / FREE REPAIRS', value: freeCount, format: 'number', color: 'FF4B5563' },
        ],
        columns: [
          { key: 'receiptId', header: 'Receipt ID', width: 17, type: 'textId' },
          { key: 'customerName', header: 'Customer Name', width: 22, type: 'bold' },
          { key: 'deviceName', header: 'Device Name', width: 22, type: 'bold' },
          { key: 'issue', header: 'Issue / Service', width: 28, type: 'text' },
          { key: 'branch', header: 'Branch', width: 14, type: 'bold', align: 'center' },
          { key: 'technician', header: 'Technician', width: 18, type: 'text', align: 'center' },
          { key: 'totalCost', header: 'Total Cost (PHP)', width: 19, type: 'currency', sumInFooter: true, highlightTotal: true },
          { key: 'date', header: 'Completed Date', width: 16, type: 'text', align: 'center' },
        ],
        rows,
      });
    } catch (err) {
      console.error('Failed to export Technician Repair History Excel:', err);
      alert('Failed to export Excel report.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <main className="flex-1 p-3.5 sm:p-6 md:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto font-['Inter']">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-purple-100 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#8b00cc] to-[#bd00ff] text-white flex items-center justify-center shadow-lg shadow-purple-500/20">
            <History size={24} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight m-0">
              Completed Repair History
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 font-medium m-0 mt-0.5">
              Archive of all serviced and completed devices released or ready for pickup.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={loading || isExportingPdf || filtered.length === 0}
            className="flex items-center gap-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 px-3.5 py-2.5 rounded-xl font-bold text-xs border border-rose-200 transition-colors shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title="Download A4 Landscape PDF Report"
          >
            <FileText size={14} className="text-rose-600" />
            <span>{isExportingPdf ? 'Exporting...' : 'PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading || isExportingExcel || filtered.length === 0}
            className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-3.5 py-2.5 rounded-xl font-bold text-xs border border-emerald-200 transition-colors shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title="Download Styled Excel (.xlsx) Report"
          >
            <FileSpreadsheet size={14} className="text-emerald-600" />
            <span>{isExportingExcel ? 'Exporting...' : 'Excel'}</span>
          </button>

          <button
            onClick={fetchHistory}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#8b00cc] font-bold text-xs transition-colors flex items-center gap-2 border border-purple-200 cursor-pointer"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white p-3 rounded-2xl border border-purple-100 shadow-sm max-w-md">
        <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-xl border border-gray-200 focus-within:ring-2 focus-within:ring-purple-500 focus-within:bg-white">
          <Search size={16} className="text-gray-400" />
          <input
            type="text"
            placeholder="Search by device, tracking ID, or customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs font-medium text-gray-900 bg-transparent outline-none placeholder-gray-400"
          />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="p-16 text-center text-xs text-gray-400 font-medium">
          Loading completed repairs...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-16 text-center bg-white rounded-3xl border border-dashed border-gray-200 flex flex-col items-center justify-center gap-2">
          <History size={24} className="text-gray-300" />
          <p className="text-xs text-gray-500 m-0">No completed repair records found.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="bg-white rounded-2xl border border-purple-100 shadow-sm overflow-hidden">
            <div className="divide-y divide-gray-100">
              {paginatedRepairs.map((item) => (
                <div key={item.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-purple-50/20 transition-colors">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200 font-bold">
                      <CheckCircle2 size={20} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-gray-900 truncate">{item.deviceName}</span>
                        <span className="font-mono text-[10px] font-bold text-purple-800 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                          {item.trackingNumber}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 m-0 mt-0.5">
                        Customer: <strong className="text-gray-700">{item.ownerName || 'Customer'}</strong> • Serviced by: <span className="font-semibold text-purple-700">{item.technician || 'Technician'}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center text-xs flex-wrap justify-end">
                    {item.repairCost && (
                      <span className="font-mono font-bold text-gray-900 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-200">
                        ₱{parseFloat(item.repairCost).toLocaleString()}
                      </span>
                    )}
                    <span className="text-gray-400 text-[11px]">
                      {new Date(item.updatedAt || item.createdAt).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedReceiptDevice(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-[#8b00cc] text-[#7e22ce] hover:text-white border border-purple-200 hover:border-[#8b00cc] font-bold text-xs transition-all cursor-pointer shadow-2xs active:scale-95"
                      title="View Official Repair Service Receipt"
                    >
                      <Receipt size={14} />
                      <span>View Receipt</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pagination Controls */}
          {totalItems > 0 && (
            <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs">
              <span className="w-full sm:w-auto text-gray-500 font-medium text-center sm:text-left">
                Showing <span className="font-bold text-gray-900">{startItem}</span> to <span className="font-bold text-gray-900">{endItem}</span> of <span className="font-bold text-gray-900">{totalItems}</span> completed devices
              </span>

              <AppPagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </div>
      )}

      {/* Official Digital Repair Service Receipt Modal */}
      <RepairServiceReceiptModal
        isOpen={!!selectedReceiptDevice}
        onClose={() => setSelectedReceiptDevice(null)}
        device={selectedReceiptDevice}
      />
    </main>
  );
}
