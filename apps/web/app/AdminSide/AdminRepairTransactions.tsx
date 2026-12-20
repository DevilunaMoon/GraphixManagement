"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ReceiptText, Search, ChevronLeft, ChevronRight, UserCircle2, Receipt, Wrench, FileText, FileSpreadsheet } from 'lucide-react';
import DatePicker from '../../components/ui/DatePicker';
import CustomDropdown, { DropdownOption } from '../../components/ui/CustomDropdown';
import { useBranch } from '../../context/BranchContext';
import RepairServiceReceiptModal from '../../components/Repair/RepairServiceReceiptModal';
import { AppPagination } from '../../components/ui/pagination';
import { FadeArc } from '../../components/ui/FadeArc';
import { generateCompletedRepairsPDF, CompletedRepairPdfItem } from '../../lib/completed-repairs-pdf';
import { downloadGraphixExcelReport } from '../../lib/graphix-excel';

interface Transaction {
  id: string;
  repairId: string;
  trackingNumber?: string;
  orderIndex?: number;
  createdAt: string;
  amount: number;
  quantity: number;
  variations: string | null;
  paymentType?: string;
  source?: string;
  status?: string;
  isExpired?: boolean;
  downpaymentAmount?: number;
  remainingBalance?: number;
  isSettled?: boolean;
  address?: string;
  originalReceiptNo?: string | null;
  warranty?: string | null;
  branch?: string;
  materials?: string;
  cause?: string;
  technician?: string;
  repairCost?: string | number;
  downpayment?: string | number;
  deviceName?: string;
  ownerName?: string;
  user: {
    id: string;
    name: string | null;
    email: string;
    phone?: string | null;
  };
  device: {
    id: string;
    name: string;
    price: number;
    image: string | null;
    technician: string;
  };
}

export default function AdminRepairTransactions({ type = "full" }: { type?: "full" | "downpayment" }) {
  const { selectedBranch, setSelectedBranch, isSuperAdmin, branches } = useBranch();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const itemsPerPage = 7;

  const [settlingTxId, setSettlingTxId] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const handleSettleBalance = async (repairId: string) => {
    try {
      setSettlingTxId(repairId);
      const res = await fetch(`/api/monitoring/${repairId}`, { 
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress: '100%' })
      });
      if (res.ok) {
        setTransactions(prev => prev.map(t => t.repairId === repairId ? { ...t, remainingBalance: 0, isSettled: true } : t));
        if (selectedTransaction && selectedTransaction.repairId === repairId) {
          setSelectedTransaction({ ...selectedTransaction, remainingBalance: 0, isSettled: true });
        }
        alert('Repair completed and balance settled successfully!');
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to settle balance');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to settle balance');
    } finally {
      setSettlingTxId(null);
    }
  };

  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSales, setTotalSales] = useState(0);

  useEffect(() => {
    const fetchTransactions = async () => {
      setLoading(true);
      try {
        const branchParam = isSuperAdmin ? selectedBranch : 'all';
        const res = await fetch(`/api/repairs/transactions?type=${type}&page=${currentPage}&limit=${itemsPerPage}&search=${encodeURIComponent(searchTerm)}&date=${filterDate}&branch=${encodeURIComponent(branchParam || 'all')}`);
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.transactions)) {
            setTransactions(data.transactions);
            setTotalItems(data.total || 0);
            setTotalPages(data.totalPages || 1);
            setTotalSales(data.totalSales || 0);
          }
        }
      } catch (error) {
        console.error('Failed to fetch repair transactions:', error);
      } finally {
        setLoading(false);
      }
    };

    const delayDebounceFn = setTimeout(() => {
      fetchTransactions();
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [currentPage, searchTerm, filterDate, type, selectedBranch, isSuperAdmin]);

  const filteredTransactions = transactions;
  const paginatedTransactions = transactions;

  const formatRepairReceiptId = (tx: Transaction) =>
    tx.trackingNumber
      ? tx.trackingNumber.startsWith('#')
        ? tx.trackingNumber
        : `#${tx.trackingNumber}`
      : `#${tx.id.replace(/^rp_/i, '').toUpperCase()}`;

  const resolveScopeLabel = (rows: Transaction[]) => {
    if (isSuperAdmin) {
      if (!selectedBranch || selectedBranch.toLowerCase() === 'all') return 'All Branches';
      return selectedBranch.toLowerCase().includes('branch')
        ? selectedBranch
        : `${selectedBranch} Branch`;
    }
    const rawBranch = (rows[0]?.branch || 'Tagoloan').trim();
    return rawBranch.toLowerCase().includes('branch')
      ? rawBranch
      : `${rawBranch} Branch`;
  };

  const fetchAllMatchingRepairs = async (): Promise<Transaction[]> => {
    try {
      const branchParam = isSuperAdmin ? selectedBranch : 'all';
      const res = await fetch(
        `/api/repairs/transactions?type=${type}&page=1&limit=5000&search=${encodeURIComponent(searchTerm)}&date=${filterDate}&branch=${encodeURIComponent(branchParam || 'all')}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.transactions)) {
          return data.transactions;
        }
      }
    } catch (err) {
      console.warn('Could not fetch full repair transactions list, falling back to current page:', err);
    }
    return filteredTransactions;
  };

  const handleExportPdf = async () => {
    if (isExportingPdf || filteredTransactions.length === 0) return;
    setIsExportingPdf(true);
    try {
      const allRows = await fetchAllMatchingRepairs();
      const scopeLabel = resolveScopeLabel(allRows);
      const mapped: CompletedRepairPdfItem[] = allRows.map((tx) => {
        const remBal = Number(tx.remainingBalance || 0);
        const paidAmt = Number(tx.amount || 0);
        const totalCost = type === 'downpayment' ? paidAmt + remBal : paidAmt;
        return {
          receiptId: formatRepairReceiptId(tx),
          customerName: tx.user?.name || tx.ownerName || 'Walk-in Customer',
          customerEmail: tx.user?.email || '',
          deviceName: tx.device?.name || tx.deviceName || 'Device',
          issue: tx.variations || tx.cause || 'General Issue',
          branch: (tx.branch || 'Tagoloan').replace(/ branch/i, ''),
          technician: tx.device?.technician || tx.technician || 'Unassigned',
          totalCost,
          downpayment: type === 'downpayment' ? paidAmt : undefined,
          remainingBalance: type === 'downpayment' ? remBal : undefined,
          date: new Date(tx.createdAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }),
        };
      });

      await generateCompletedRepairsPDF({
        repairs: mapped,
        reportType: type,
        scopeLabel,
        userRole: isSuperAdmin ? 'Super Admin' : 'Branch Admin',
        filterDate,
        searchQuery: searchTerm,
      });
    } catch (err) {
      console.error('Failed to export Completed Repairs PDF:', err);
      alert('Failed to export PDF report.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    if (isExportingExcel || filteredTransactions.length === 0) return;
    setIsExportingExcel(true);
    try {
      const allRows = await fetchAllMatchingRepairs();
      const scopeLabel = resolveScopeLabel(allRows);
      const safeScope = scopeLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
      const dateTag = new Date().toISOString().split('T')[0];

      const filterParts: string[] = [];
      if (filterDate) filterParts.push(`Date: ${filterDate}`);
      if (searchTerm.trim()) filterParts.push(`Search: "${searchTerm.trim()}"`);
      const filterSummary =
        filterParts.length > 0 ? filterParts.join('  •  ') : 'All Matching Repair Records';

      if (type === 'downpayment') {
        const rows = allRows.map((tx) => {
          const dp = Number(tx.amount || 0);
          const rem = Number(tx.remainingBalance || 0);
          const isFullyPaid = tx.isSettled || rem === 0;
          return {
            receiptId: formatRepairReceiptId(tx),
            customerName: tx.user?.name || tx.ownerName || 'Walk-in Customer',
            deviceName: tx.device?.name || tx.deviceName || 'Device',
            issue: tx.variations || tx.cause || 'General Issue',
            branch: (tx.branch || 'Tagoloan').replace(/ branch/i, ''),
            technician: tx.device?.technician || tx.technician || 'Unassigned',
            downpayment: dp,
            remainingBalance: rem,
            totalCost: dp + rem,
            status: isFullyPaid ? 'Completed' : 'In Progress',
            date: new Date(tx.createdAt).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            }),
          };
        });

        await downloadGraphixExcelReport({
          reportTitle: 'Repair Downpayments Report',
          sheetName: 'Repair Downpayments',
          sectionTitle: 'REPAIR DOWNPAYMENTS & BALANCES LEDGER',
          scopeLabel,
          filterSummary,
          fileName: `Graphix_Repair_Downpayments_${safeScope}_${dateTag}.xlsx`,
          kpis: [
            { label: 'ACTIVE REPAIRS', value: rows.length, format: 'number', color: 'FF111827' },
            { label: 'DOWNPAYMENTS COLLECTED', value: 0, formulaSumColumnKey: 'downpayment', format: 'currency', color: 'FF047857' },
            { label: 'REMAINING BALANCE', value: 0, formulaSumColumnKey: 'remainingBalance', format: 'currency', color: 'FFB45309' },
            { label: 'TOTAL CONTRACT VALUE', value: 0, formulaSumColumnKey: 'totalCost', format: 'currency', color: 'FF6B21A8' },
          ],
          columns: [
            { key: 'receiptId', header: 'Receipt ID', width: 17, type: 'textId' },
            { key: 'customerName', header: 'Customer Name', width: 22, type: 'bold' },
            { key: 'deviceName', header: 'Device Name', width: 20, type: 'bold' },
            { key: 'issue', header: 'Issue / Service', width: 26, type: 'text' },
            { key: 'branch', header: 'Branch', width: 14, type: 'bold', align: 'center' },
            { key: 'technician', header: 'Technician', width: 18, type: 'text', align: 'center' },
            { key: 'downpayment', header: 'Downpayment (PHP)', width: 19, type: 'currency', sumInFooter: true },
            { key: 'remainingBalance', header: 'Balance (PHP)', width: 17, type: 'currency', sumInFooter: true },
            { key: 'totalCost', header: 'Total Cost (PHP)', width: 19, type: 'currency', sumInFooter: true, highlightTotal: true },
            { key: 'status', header: 'Status', width: 14, type: 'badge' },
            { key: 'date', header: 'Date', width: 15, type: 'text', align: 'center' },
          ],
          rows,
        });
      } else {
        const rows = allRows.map((tx) => ({
          receiptId: formatRepairReceiptId(tx),
          customerName: tx.user?.name || tx.ownerName || 'Walk-in Customer',
          customerEmail: tx.user?.email || '—',
          deviceName: tx.device?.name || tx.deviceName || 'Device',
          issue: tx.variations || tx.cause || 'General Issue',
          branch: (tx.branch || 'Tagoloan').replace(/ branch/i, ''),
          technician: tx.device?.technician || tx.technician || 'Unassigned',
          totalCost: Number(tx.amount || 0),
          date: new Date(tx.createdAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }),
        }));

        const paidCount = rows.filter((r) => r.totalCost > 0).length;
        const freeCount = rows.length - paidCount;

        await downloadGraphixExcelReport({
          reportTitle: 'Completed Repairs Report',
          sheetName: 'Completed Repairs',
          sectionTitle: 'COMPLETED REPAIRS PAYMENT LEDGER',
          scopeLabel,
          filterSummary,
          fileName: `Graphix_Completed_Repairs_${safeScope}_${dateTag}.xlsx`,
          kpis: [
            { label: 'TOTAL COMPLETED REPAIRS', value: rows.length, format: 'number', color: 'FF111827' },
            { label: 'TOTAL REPAIR REVENUE', value: 0, formulaSumColumnKey: 'totalCost', format: 'currency', color: 'FF6B21A8' },
            { label: 'PAID REPAIRS', value: paidCount, format: 'number', color: 'FF047857' },
            { label: 'WARRANTY / FREE REPAIRS', value: freeCount, format: 'number', color: 'FF4B5563' },
          ],
          columns: [
            { key: 'receiptId', header: 'Receipt ID', width: 17, type: 'textId' },
            { key: 'customerName', header: 'Customer Name', width: 22, type: 'bold' },
            { key: 'customerEmail', header: 'Customer Email', width: 26, type: 'muted' },
            { key: 'deviceName', header: 'Device Name', width: 21, type: 'bold' },
            { key: 'issue', header: 'Issue / Service', width: 28, type: 'text' },
            { key: 'branch', header: 'Branch', width: 14, type: 'bold', align: 'center' },
            { key: 'technician', header: 'Technician', width: 18, type: 'text', align: 'center' },
            { key: 'totalCost', header: 'Total Cost (PHP)', width: 19, type: 'currency', sumInFooter: true, highlightTotal: true },
            { key: 'date', header: 'Date', width: 15, type: 'text', align: 'center' },
          ],
          rows,
        });
      }
    } catch (err) {
      console.error('Failed to export Completed Repairs Excel:', err);
      alert('Failed to export Excel report.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  const prevPage = () => setCurrentPage(prev => Math.max(prev - 1, 1));
  const nextPage = () => setCurrentPage(prev => Math.min(prev + 1, totalPages));

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, '...', totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, '...', totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, '...', currentPage, '...', totalPages);
      }
    }
    return pages;
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">
      <div className="bg-white rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border border-gray-100">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6 sm:mb-8">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 bg-purple-100 rounded-2xl flex items-center justify-center text-purple-600 shadow-sm shrink-0">
              <Wrench size={26} className="sm:w-7 sm:h-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 m-0 leading-tight">
                  {type === "downpayment" ? "Repair Downpayments" : "Completed Repairs"}
                </h2>
              </div>
              <p className="text-gray-500 m-0 text-xs sm:text-sm mt-0.5">
                {isSuperAdmin
                  ? (type === "downpayment"
                      ? "System-wide multi-branch active repair downpayments and balances"
                      : "System-wide multi-branch completed repair monitoring and receipts")
                  : (type === "downpayment" ? "View all active repair downpayments" : "View all completed repair payments")}
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center w-full lg:w-auto gap-2.5 sm:gap-3">
            {isSuperAdmin && (
              <div className="relative w-full sm:w-48">
                <CustomDropdown
                  value={selectedBranch || 'all'}
                  onChange={(val) => {
                    setSelectedBranch(val);
                    setCurrentPage(1);
                  }}
                  options={(() => {
                    const branchOpts: DropdownOption[] =
                      branches && branches.length > 0
                        ? branches.map((b) => ({
                            value: b.name,
                            label: `📍 ${b.name.replace(/ branch/i, '')} Branch`,
                          }))
                        : [
                            { value: 'Tagoloan', label: '📍 Tagoloan Branch' },
                            { value: 'Villanueva', label: '📍 Villanueva Branch' },
                            { value: 'Jasaan', label: '📍 Jasaan Branch' },
                          ];
                    const opts: DropdownOption[] = [
                      { value: 'all', label: '🏢 All Branches' },
                      ...branchOpts,
                    ];
                    const currentVal = selectedBranch || 'all';
                    if (currentVal && !opts.some((o) => o.value === currentVal)) {
                      opts.push({ value: currentVal, label: `📍 ${currentVal.replace(/ branch/i, '')} Branch` });
                    }
                    return opts;
                  })()}
                  usePortal
                  className="!w-full"
                  buttonClassName="!h-[48px] !px-3.5 !bg-gray-50 hover:!bg-white !border-2 !border-gray-100 hover:!border-purple-300 !rounded-2xl !text-xs md:!text-sm shadow-sm"
                  menuClassName="!min-w-full"
                />
              </div>
            )}

            <div className="w-full sm:w-40 relative">
              <DatePicker 
                value={filterDate}
                onChange={(val) => {
                  setFilterDate(val);
                  setCurrentPage(1);
                }}
                clearable
                className="w-full h-[48px] px-4 py-3 bg-gray-50 border-2 border-gray-100 rounded-2xl focus-within:border-purple-500 focus-within:bg-white outline-none transition-all text-sm font-semibold text-gray-600 shadow-sm"
                placeholder="Filter date..."
              />
            </div>
            
            <div className="relative w-full sm:w-60 md:w-64">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input 
                type="text" 
                placeholder="Search repairs..." 
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-11 pr-4 py-3 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-purple-500 focus:bg-white outline-none transition-all text-sm font-semibold shadow-sm"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={loading || isExportingPdf || filteredTransactions.length === 0}
                className="inline-flex items-center gap-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 px-3.5 py-2.5 rounded-full font-bold text-xs border border-rose-200 transition-colors shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Download A4 Landscape PDF Report"
              >
                <FileText size={14} className="text-rose-600" />
                <span>{isExportingPdf ? 'Exporting...' : 'PDF'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={loading || isExportingExcel || filteredTransactions.length === 0}
                className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-3.5 py-2.5 rounded-full font-bold text-xs border border-emerald-200 transition-colors shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Download Styled Excel (.xlsx) Report"
              >
                <FileSpreadsheet size={14} className="text-emerald-600" />
                <span>{isExportingExcel ? 'Exporting...' : 'Excel'}</span>
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <FadeArc className="w-10 h-10 text-[#8b00cc]" />
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center text-gray-400">
            <ReceiptText size={64} className="mb-4 opacity-50" />
            <h3 className="text-xl font-bold text-gray-900">No Receipts Found</h3>
            <p className="text-sm">There are no repair records matching your criteria.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View (hidden on mobile, visible on md+) */}
            <div className="hidden md:block w-full border border-gray-200 rounded-2xl mt-2 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gradient-to-r from-[#BF00FF] to-[#4B0082] text-white">
                      <th className="px-5 py-4 font-semibold border-b-2 border-transparent text-sm">Receipt ID</th>
                      <th className="px-5 py-4 font-semibold border-b-2 border-transparent text-sm">Customer</th>
                      <th className="px-5 py-4 font-semibold border-b-2 border-transparent text-sm">Device Name</th>
                      <th className="px-5 py-4 font-semibold border-b-2 border-transparent text-sm">Branch</th>
                      {type === "downpayment" && <th className="px-5 py-4 font-semibold border-b-2 border-transparent text-sm">Technician</th>}
                      <th className="px-5 py-4 font-semibold border-b-2 border-transparent text-sm">
                        {type === "downpayment" ? "Payment Info" : "Total Cost"}
                      </th>
                      <th className="px-5 py-4 font-semibold border-b-2 border-transparent text-sm">Date</th>
                      <th className="px-5 py-4 font-semibold border-b-2 border-transparent text-sm text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedTransactions.map((tx) => {
                      const remBal = tx.remainingBalance !== undefined ? tx.remainingBalance : 0;
                      const isFullyPaid = tx.isSettled || remBal === 0;
                      const displayReceiptId = tx.trackingNumber 
                        ? (tx.trackingNumber.startsWith('#') ? tx.trackingNumber : `#${tx.trackingNumber}`) 
                        : `#${tx.id.replace(/^rp_/i, '').toUpperCase()}`;

                      return (
                      <tr 
                        key={tx.id} 
                        onClick={() => setSelectedTransaction(tx)}
                        className="hover:bg-purple-50 transition-colors border-b border-gray-100 last:border-b-0 cursor-pointer"
                      >
                        <td className="px-5 py-4 font-semibold">
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-xs font-bold text-gray-700 bg-gray-50 px-2.5 py-1 rounded-md shadow-sm border border-gray-200 font-mono tracking-wide">
                              {displayReceiptId}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <UserCircle2 size={36} className="text-gray-400" />
                            <div className="flex flex-col">
                              <span className="font-bold text-gray-900 text-sm">{tx.user?.name || 'Walk-in Customer'}</span>
                              <span className="text-xs text-gray-500 font-semibold">{tx.user?.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {tx.device?.image ? (
                              <img src={tx.device.image} alt={tx.device.name} className="w-10 h-10 rounded-lg object-cover bg-white border border-gray-100 shadow-sm" />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center text-purple-400 border border-purple-100 font-black text-xs">
                                RP
                              </div>
                            )}
                            <div className="flex flex-col max-w-[200px]">
                              <span className="font-bold text-gray-900 text-sm truncate">{tx.device?.name}</span>
                              <span className="text-xs text-gray-500 font-semibold truncate">
                                Issue: {tx.variations || 'General Issue'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                            tx.branch?.toLowerCase().includes('villanueva')
                              ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                              : tx.branch?.toLowerCase().includes('jasaan')
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}>
                            📍 {tx.branch?.replace(/ branch/i, '') || 'Tagoloan'}
                          </span>
                        </td>
                        {type === "downpayment" && (
                          <td className="px-5 py-4">
                            <span className="text-xs font-extrabold px-3 py-1.5 rounded-full shadow-sm bg-orange-100 text-orange-700">
                              {tx.device?.technician || 'N/A'}
                            </span>
                          </td>
                        )}
                        <td className="px-5 py-4 min-w-[170px]">
                          {type === "downpayment" ? (
                            <div className="flex flex-col gap-1.5">
                              <div className="flex justify-between items-center text-xs">
                                <span className="text-gray-500 font-bold">Downpayment:</span>
                                <span className="font-extrabold text-green-600">₱{tx.amount.toLocaleString()}</span>
                              </div>
                              <div className="flex justify-between items-center text-xs border-t border-gray-100 pt-1.5">
                                <span className="text-gray-500 font-bold">Rem. Balance:</span>
                                <span className={`font-extrabold ${isFullyPaid ? 'text-green-600' : 'text-red-500'}`}>
                                  ₱{remBal.toLocaleString()}
                                </span>
                              </div>
                              <div className="flex justify-between items-center text-[11px] border-t border-gray-100 pt-1">
                                <span className="text-gray-400 font-semibold">Status:</span>
                                <span className={`font-extrabold px-2 py-0.5 rounded text-[10px] ${isFullyPaid ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                  {isFullyPaid ? 'Completed' : 'In Progress'}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col">
                              <span className="font-extrabold text-[#bd00ff] text-sm">
                                ₱{tx.amount.toLocaleString()}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-sm font-bold text-gray-600">
                            {new Date(tx.createdAt).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {type === 'downpayment' && !isFullyPaid && (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleSettleBalance(tx.repairId); }}
                                disabled={settlingTxId === tx.repairId}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-lg transition-all border-none cursor-pointer shadow-sm"
                                title="Settle Repair Balance"
                              >
                                {settlingTxId === tx.repairId ? 'Settling...' : 'Settle'}
                              </button>
                            )}
                            <button 
                              onClick={(e) => { e.stopPropagation(); setSelectedTransaction(tx); }}
                              className="w-10 h-10 rounded-full inline-flex justify-center items-center bg-[#bd00ff] text-white hover:bg-[#9c00d6] hover:scale-110 transition-all shadow-md border-none cursor-pointer"
                              title="View Repair Service Receipt"
                            >
                              <Receipt size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Transaction Cards View (Zero Horizontal Scroll) */}
            <div className="md:hidden flex flex-col gap-3.5 mt-2">
              {paginatedTransactions.map((tx) => {
                const remBal = tx.remainingBalance !== undefined ? tx.remainingBalance : 0;
                const isFullyPaid = tx.isSettled || remBal === 0;
                const displayReceiptId = tx.trackingNumber 
                  ? (tx.trackingNumber.startsWith('#') ? tx.trackingNumber : `#${tx.trackingNumber}`) 
                  : `#${tx.id.replace(/^rp_/i, '').toUpperCase()}`;
                const formattedDate = new Date(tx.createdAt).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                });

                return (
                  <div
                    key={`mob-${tx.id}`}
                    onClick={() => setSelectedTransaction(tx)}
                    className="bg-white rounded-2xl border border-purple-100 p-4 shadow-xs flex flex-col gap-3.5 transition-all hover:border-purple-300 hover:shadow-md cursor-pointer active:scale-[0.99]"
                  >
                    {/* Header Row: Receipt ID + Branch + Date */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col gap-1 min-w-0">
                        <span className="text-xs font-bold text-gray-800 bg-purple-50/90 text-purple-900 px-2.5 py-1 rounded-lg border border-purple-200/70 font-mono tracking-wide w-fit">
                          {displayReceiptId}
                        </span>
                        <span className="text-[11px] text-gray-500 font-medium">
                          {formattedDate}
                        </span>
                      </div>
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 shrink-0 ${
                        tx.branch?.toLowerCase().includes('villanueva')
                          ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                          : tx.branch?.toLowerCase().includes('jasaan')
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      }`}>
                        📍 {tx.branch?.replace(/ branch/i, '') || 'Tagoloan'}
                      </span>
                    </div>

                    {/* Customer Row */}
                    <div className="flex items-center gap-2.5 p-2.5 bg-gray-50/80 rounded-xl border border-gray-100">
                      <UserCircle2 size={32} className="text-purple-400 shrink-0" />
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="font-bold text-gray-900 text-xs truncate">
                          {tx.user?.name || 'Walk-in Customer'}
                        </span>
                        <span className="text-[11px] text-gray-500 truncate">
                          {tx.user?.email || 'No email provided'}
                        </span>
                      </div>
                    </div>

                    {/* Device & Issue Row */}
                    <div className="flex items-center gap-3">
                      {tx.device?.image ? (
                        <img src={tx.device.image} alt={tx.device.name} className="w-12 h-12 rounded-xl object-cover bg-white border border-gray-100 shadow-xs shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600 border border-purple-100 font-black text-xs shrink-0">
                          RP
                        </div>
                      )}
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="font-bold text-gray-900 text-sm truncate">
                          {tx.device?.name || 'Device'}
                        </span>
                        <span className="text-xs text-gray-500 truncate">
                          Issue: {tx.variations || 'General Issue'}
                        </span>
                        {type === "downpayment" && tx.device?.technician && (
                          <span className="text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md mt-1 w-fit">
                            Tech: {tx.device.technician}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Financial Breakdown */}
                    <div className="p-3 bg-purple-50/50 rounded-xl border border-purple-100/70 flex flex-col gap-1.5">
                      {type === "downpayment" ? (
                        <>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-gray-600 font-semibold">Downpayment:</span>
                            <span className="font-bold text-green-600">₱{tx.amount.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between items-center text-xs border-t border-purple-100 pt-1.5">
                            <span className="text-gray-600 font-semibold">Remaining Balance:</span>
                            <span className={`font-bold ${isFullyPaid ? 'text-green-600' : 'text-red-500'}`}>
                              ₱{remBal.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-[11px] border-t border-purple-100 pt-1">
                            <span className="text-gray-500 font-medium">Payment Status:</span>
                            <span className={`font-bold px-2 py-0.5 rounded-full text-[10px] ${isFullyPaid ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                              {isFullyPaid ? 'Completed' : 'In Progress'}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-gray-600 font-semibold">Total Paid:</span>
                          <span className="text-base font-black text-[#bd00ff]">
                            ₱{tx.amount.toLocaleString()}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons Row */}
                    <div className="flex items-center gap-2 pt-1 border-t border-gray-100">
                      {type === 'downpayment' && !isFullyPaid && (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleSettleBalance(tx.repairId); }}
                          disabled={settlingTxId === tx.repairId}
                          className="flex-1 h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all border-none cursor-pointer shadow-xs flex items-center justify-center gap-1 active:scale-95"
                          title="Settle Repair Balance"
                        >
                          {settlingTxId === tx.repairId ? 'Settling...' : 'Settle Balance'}
                        </button>
                      )}
                      <button 
                        onClick={(e) => { e.stopPropagation(); setSelectedTransaction(tx); }}
                        className="flex-1 h-10 rounded-xl inline-flex justify-center items-center gap-2 bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white text-xs font-bold transition-all shadow-xs border-none cursor-pointer active:scale-95"
                        title="View Repair Service Receipt"
                      >
                        <Receipt size={16} />
                        <span>View Receipt</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Total Sales Summary */}
        {totalItems > 0 && (
          <div className="flex flex-col sm:flex-row justify-between items-center p-4 sm:p-6 bg-purple-50/80 rounded-2xl border border-purple-100 mt-4 mb-4 gap-2 text-center sm:text-left">
            <span className="text-gray-700 font-bold text-sm sm:text-base">
              Total Repair {type === "downpayment" ? "Downpayments" : "Revenue"} {filterDate ? `for ${new Date(filterDate).toLocaleDateString()}` : "Found"}
            </span>
            <span className="text-2xl sm:text-3xl font-black text-[#bd00ff]">
              ₱{totalSales.toLocaleString()}
            </span>
          </div>
        )}

        {/* Pagination Controls */}
        {totalItems > 0 && (
          <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-gray-100 text-xs">
            <span className="w-full sm:w-auto text-gray-500 font-medium text-center sm:text-left">
              Showing <span className="font-bold text-gray-900">{startItem}</span> to <span className="font-bold text-gray-900">{endItem}</span> of <span className="font-bold text-gray-900">{totalItems}</span> {type === "downpayment" ? "downpayments" : "receipts"}
            </span>
            <AppPagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={(p) => setCurrentPage(p)}
            />
          </div>
        )}
      </div>

      {/* Repair Service Receipt Modal (Shared Standard with Customer Side) */}
      {selectedTransaction && (
        <RepairServiceReceiptModal
          isOpen={!!selectedTransaction}
          onClose={() => setSelectedTransaction(null)}
          device={{
            id: selectedTransaction.repairId || selectedTransaction.id,
            trackingNumber: selectedTransaction.trackingNumber,
            orderIndex: selectedTransaction.orderIndex,
            deviceName: selectedTransaction.device?.name || selectedTransaction.deviceName || 'Device',
            cause: selectedTransaction.cause || selectedTransaction.variations || 'General Maintenance',
            technician: selectedTransaction.technician || selectedTransaction.device?.technician || 'Lead Tech',
            status: selectedTransaction.status || 'Completed',
            repairCost: selectedTransaction.repairCost || selectedTransaction.device?.price || selectedTransaction.amount,
            downpayment: selectedTransaction.downpayment || selectedTransaction.downpaymentAmount || 0,
            materials: selectedTransaction.materials,
            branch: selectedTransaction.branch,
            createdAt: selectedTransaction.createdAt,
            ownerName: selectedTransaction.ownerName || selectedTransaction.user?.name || 'Customer',
            customerName: selectedTransaction.user?.name || selectedTransaction.ownerName || 'Customer',
            customerEmail: selectedTransaction.user?.email || 'customer@graphix.com',
            customerPhone: selectedTransaction.user?.phone || '0917 123 4567',
            address: selectedTransaction.address || undefined,
            originalReceiptNo: selectedTransaction.originalReceiptNo || undefined,
            warranty: selectedTransaction.warranty || undefined,
            user: selectedTransaction.user ? {
              name: selectedTransaction.user.name || undefined,
              email: selectedTransaction.user.email,
              phone: selectedTransaction.user.phone || undefined,
              branch: selectedTransaction.branch || undefined
            } : null,
          }}
          userProfile={selectedTransaction.user ? {
            name: selectedTransaction.user.name || '',
            email: selectedTransaction.user.email || '',
            phone: selectedTransaction.user.phone || '',
            branch: selectedTransaction.branch || ''
          } : null}
        />
      )}
    </div>
  );
}
