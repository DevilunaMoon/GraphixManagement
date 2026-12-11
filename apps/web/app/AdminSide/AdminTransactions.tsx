"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ReceiptText, Search, UserCircle2, FileSpreadsheet, X, CheckCircle2, Building2, Smartphone, Box, Edit2, CreditCard, Banknote, Layers, Clock, RotateCcw, ShieldCheck } from 'lucide-react';
import DatePicker from '../../components/ui/DatePicker';
import PaymentMethodDropdown from '../../components/ui/PaymentMethodDropdown';
import CustomDropdown, { DropdownOption } from '../../components/ui/CustomDropdown';
import { useBranch } from '../../context/BranchContext';
import StandardDigitalReceipt, { StandardReceiptData } from '../../components/Common/StandardDigitalReceipt';
import CustomerDetailsModal from '../../components/Common/CustomerDetailsModal';
import CashierImeiPromptModal from '../../components/CashierSide/CashierImeiPromptModal';
import { formatDisplayInvoiceId } from '../../lib/invoice';
import { isIPhoneProduct } from '../../lib/imei';
import { downloadOrderHistoryExcel, OrderHistoryExcelRow } from '../../lib/order-history-excel';
import { AppPagination } from '../../components/ui/pagination';
import { FadeArc } from '../../components/ui/FadeArc';

interface Transaction {
  id: string;
  createdAt: string;
  amount: number;
  quantity: number;
  variations: string | null;
  paymentType?: string;
  source?: string;
  status?: string;
  branch?: string;
  isExpired?: boolean;
  downpaymentAmount?: number;
  remainingBalance?: number;
  isSettled?: boolean;
  imei?: string | null;
  referenceId?: string | null;
  user: {
    id?: string;
    name: string | null;
    email: string;
    phone?: string | null;
  };
  device: {
    id?: string;
    name: string;
    price: number;
    image: string | null;
  };
}

const formatVariations = (variationsStr: string | null): string => {
  if (!variationsStr) return '';
  try {
    const parsed = JSON.parse(variationsStr);
    if (Array.isArray(parsed)) {
      return parsed.map((v: any) => v.name).join(', ');
    }
    if (parsed && typeof parsed === 'object') {
      return Object.values(parsed).map((v: any) => v.name).join(', ');
    }
  } catch (e) {}
  return variationsStr;
};

const renderPaymentMethodBadge = (paymentType?: string) => {
  const norm = (paymentType || '').toLowerCase().trim();
  
  if (norm.includes('skyro')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 shadow-2xs whitespace-nowrap">
        <CreditCard size={12} className="text-sky-600" />
        Skyro
      </span>
    );
  }
  
  if (norm.includes('home credit') || norm.includes('homecredit')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs whitespace-nowrap">
        <CreditCard size={12} className="text-rose-600" />
        Home Credit
      </span>
    );
  }
  
  if (norm.includes('gcash')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#005ce6] border border-blue-200 shadow-2xs whitespace-nowrap">
        <Smartphone size={12} className="text-[#005ce6]" />
        GCash
      </span>
    );
  }
  
  if (norm.includes('split')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-50 text-[#bd00ff] border border-purple-200 shadow-2xs whitespace-nowrap">
        <Layers size={12} className="text-[#bd00ff]" />
        Split
      </span>
    );
  }

  if (norm.includes('downpayment')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 shadow-2xs whitespace-nowrap">
        <Clock size={12} className="text-amber-600" />
        Downpayment
      </span>
    );
  }
  
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs whitespace-nowrap">
      <Banknote size={12} className="text-emerald-600" />
      Cash
    </span>
  );
};

const IMEI_FILTER_OPTIONS: DropdownOption[] = [
  {
    value: 'all',
    label: 'All Devices',
    icon: Smartphone,
    iconColor: 'text-purple-600',
    badgeBg: 'bg-purple-50'
  },
  {
    value: 'pending',
    label: 'IMEI: Pending Pickup',
    icon: Smartphone,
    iconColor: 'text-amber-600',
    badgeBg: 'bg-amber-50'
  },
  {
    value: 'assigned',
    label: 'IMEI: Assigned',
    icon: Smartphone,
    iconColor: 'text-emerald-600',
    badgeBg: 'bg-emerald-50'
  }
];

export default function AdminTransactions({ type = "full" }: { type?: "full" | "downpayment" }) {
  const { selectedBranch, setSelectedBranch, branches, isSuperAdmin } = useBranch();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [imeiStatus, setImeiStatus] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [customerDetailsTarget, setCustomerDetailsTarget] = useState<{ id?: string; email?: string; name?: string } | null>(null);
  const [imeiModalTarget, setImeiModalTarget] = useState<Transaction | null>(null);
  const itemsPerPage = 8;

  const [settlingTxId, setSettlingTxId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const handleImeiSaved = (newImei: string) => {
    if (imeiModalTarget) {
      setTransactions(prev => prev.map(t => t.id === imeiModalTarget.id ? { ...t, imei: newImei } : t));
      if (selectedTransaction && selectedTransaction.id === imeiModalTarget.id) {
        setSelectedTransaction({ ...selectedTransaction, imei: newImei });
      }
      showToast('IMEI updated successfully!', 'success');
    }
    setImeiModalTarget(null);
  };

  const handleSettleBalance = async (txId: string) => {
    try {
      setSettlingTxId(txId);
      const res = await fetch(`/api/purchases/${txId}/settle`, { method: 'PATCH' });
      if (res.ok) {
        setTransactions(prev => prev.map(t => t.id === txId ? { ...t, remainingBalance: 0, isSettled: true } : t));
        if (selectedTransaction && selectedTransaction.id === txId) {
          setSelectedTransaction({ ...selectedTransaction, remainingBalance: 0, isSettled: true });
        }
        showToast('Remaining balance settled successfully!', 'success');
      } else {
        const data = await res.json();
        showToast(data.error || 'Failed to settle balance', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to settle balance', 'error');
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
        const res = await fetch(`/api/transactions?type=${type}&page=${currentPage}&limit=${itemsPerPage}&search=${encodeURIComponent(searchTerm)}&date=${filterDate}&branch=${encodeURIComponent(selectedBranch)}&imeiStatus=${encodeURIComponent(imeiStatus)}&paymentMethod=${encodeURIComponent(paymentMethod)}`);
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
        console.error('Failed to fetch transactions:', error);
      } finally {
        setLoading(false);
      }
    };

    const delayDebounceFn = setTimeout(() => {
      fetchTransactions();
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [currentPage, searchTerm, filterDate, type, selectedBranch, imeiStatus, paymentMethod]);

  const filteredTransactions = transactions;
  const paginatedTransactions = transactions;

  const branchFilterOptions: DropdownOption[] = [
    { value: 'all', label: 'All Branches', icon: Building2, iconColor: 'text-purple-600', badgeBg: 'bg-purple-50' },
    ...(branches && branches.length > 0
      ? branches.map((b) => ({
          value: b.name,
          label: b.name.toLowerCase().includes('branch') ? b.name : `${b.name} Branch`,
          icon: Building2,
          iconColor: 'text-purple-600',
          badgeBg: 'bg-purple-50',
        }))
      : [
          { value: 'Tagoloan', label: 'Tagoloan Branch', icon: Building2, iconColor: 'text-purple-600', badgeBg: 'bg-purple-50' },
          { value: 'Villanueva', label: 'Villanueva Branch', icon: Building2, iconColor: 'text-purple-600', badgeBg: 'bg-purple-50' },
          { value: 'Jasaan', label: 'Jasaan Branch', icon: Building2, iconColor: 'text-purple-600', badgeBg: 'bg-purple-50' },
        ]),
  ];

  const hasActiveFilters = Boolean(
    searchTerm ||
      filterDate ||
      imeiStatus !== 'all' ||
      paymentMethod !== 'all' ||
      (isSuperAdmin && selectedBranch !== 'all')
  );

  const handleClearFilters = () => {
    setSearchTerm('');
    setFilterDate('');
    setImeiStatus('all');
    setPaymentMethod('all');
    if (isSuperAdmin) setSelectedBranch('all');
    setCurrentPage(1);
  };

  const handleExportExcel = async () => {
    if (exporting || filteredTransactions.length === 0) return;
    setExporting(true);
    try {
      let exportRows: Transaction[] = filteredTransactions;
      try {
        const res = await fetch(
          `/api/transactions?type=${type}&page=1&limit=5000&search=${encodeURIComponent(searchTerm)}&date=${filterDate}&branch=${encodeURIComponent(selectedBranch)}&imeiStatus=${encodeURIComponent(imeiStatus)}&paymentMethod=${encodeURIComponent(paymentMethod)}`
        );
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.transactions) && data.transactions.length > 0) {
            exportRows = data.transactions;
          }
        }
      } catch (fetchErr) {
        console.warn('Could not fetch full filtered dataset for Excel export, falling back to current page:', fetchErr);
      }

      const mappedRows: OrderHistoryExcelRow[] = exportRows.map((tx) => {
        const amountVal = tx.amount > 0 ? tx.amount : tx.device?.price || 0;
        const dateVal = new Date(tx.createdAt).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        });
        const isIphone = isIPhoneProduct(tx.device?.name || '');
        const hasImei = Boolean(tx.imei);
        return {
          invoiceId: formatDisplayInvoiceId(tx.referenceId || tx.id, tx.branch),
          branch: tx.branch || 'Tagoloan',
          customerName: tx.user?.name || 'Anonymous',
          customerEmail: tx.user?.email || '',
          deviceName: tx.device?.name || 'Device',
          quantity: tx.quantity || 1,
          variations: formatVariations(tx.variations),
          imei: tx.imei || (isIphone ? 'Pending Pickup' : '—'),
          isImeiLinked: hasImei,
          isImeiPending: !hasImei && isIphone,
          paymentMethod: tx.paymentType || 'Cash',
          amount: amountVal,
          date: dateVal,
        };
      });

      const activeFilterParts: string[] = [];
      if (searchTerm) activeFilterParts.push(`Search: "${searchTerm}"`);
      if (filterDate) activeFilterParts.push(`Date: ${filterDate}`);
      if (imeiStatus !== 'all') activeFilterParts.push(`Device IMEI: ${imeiStatus}`);
      if (paymentMethod !== 'all') activeFilterParts.push(`Payment: ${paymentMethod}`);
      const filterSummary =
        activeFilterParts.length > 0 ? activeFilterParts.join(' • ') : 'No filters applied (All records)';

      let scopeLabel = 'All Branches';
      if (isSuperAdmin) {
        scopeLabel =
          selectedBranch === 'all'
            ? 'All Branches'
            : selectedBranch.toLowerCase().includes('branch')
            ? selectedBranch
            : `${selectedBranch} Branch`;
      } else {
        const branchName = exportRows[0]?.branch || 'Branch';
        scopeLabel = branchName.toLowerCase().includes('branch') ? branchName : `${branchName} Branch`;
      }

      await downloadOrderHistoryExcel({
        reportTitle: type === 'downpayment' ? 'Reservation Downpayments Report' : 'Order History Report',
        sheetName: type === 'downpayment' ? 'Downpayments' : 'Order History',
        scopeLabel,
        filterSummary,
        filePrefix: type === 'downpayment' ? 'Graphix_Downpayments' : 'Graphix_Order_History',
        rows: mappedRows,
      });
    } catch (err) {
      console.error('Excel export failed:', err);
      showToast('Failed to export Excel report.', 'error');
    } finally {
      setExporting(false);
    }
  };

  // KPI computations for loaded page
  const cashCount = filteredTransactions.filter((tx) => {
    const norm = (tx.paymentType || '').toLowerCase().trim();
    return !norm || norm.includes('cash');
  }).length;
  const digitalCount = Math.max(0, filteredTransactions.length - cashCount);
  const linkedImeiCount = filteredTransactions.filter((tx) => Boolean(tx.imei)).length;
  const pendingImeiCount = filteredTransactions.filter(
    (tx) => !tx.imei && isIPhoneProduct(tx.device?.name || '')
  ).length;

  useEffect(() => {
    if (selectedTransaction || customerDetailsTarget || imeiModalTarget) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedTransaction, customerDetailsTarget, imeiModalTarget]);

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">
      <div className="bg-white rounded-3xl p-4 sm:p-6 md:p-7 shadow-sm border border-gray-100">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 bg-purple-100 rounded-2xl flex items-center justify-center text-purple-600 shadow-sm shrink-0">
              <ReceiptText size={26} />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 m-0 truncate">
                {type === "downpayment" ? "Reservation Downpayments" : "Order History"}
              </h2>
              <p className="text-gray-500 m-0 text-xs sm:text-sm mt-0.5 truncate">
                {type === "downpayment" ? "View all downpayment purchases and balances" : "View all completed purchases"}
                {isSuperAdmin && (
                  <span className="ml-2 font-bold text-purple-600">
                    • {selectedBranch === 'all' ? 'All Branches' : `${selectedBranch} Branch`}
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading || exporting || filteredTransactions.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#7e22ce] border border-purple-200 font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-2xs disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
          >
            <FileSpreadsheet size={16} />
            <span>{exporting ? 'Exporting...' : 'Export Excel'}</span>
          </button>
        </div>

        {/* Dedicated Filter Toolbar */}
        <div className="bg-gray-50/70 border border-gray-100 rounded-2xl p-3 flex flex-wrap items-center gap-2.5 mb-5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search invoice, customer, device, IMEI..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-[42px] sm:h-[46px] pl-10 pr-4 bg-white border-2 border-gray-100 rounded-2xl focus:border-purple-500 outline-none transition-all text-xs sm:text-sm font-semibold text-black"
            />
          </div>

          {isSuperAdmin && (
            <CustomDropdown
              value={selectedBranch}
              onChange={(val) => {
                setSelectedBranch(val);
                setCurrentPage(1);
              }}
              options={branchFilterOptions}
              className="w-full sm:w-auto sm:min-w-[175px]"
            />
          )}

          <div className="w-full sm:w-44 relative">
            <DatePicker
              value={filterDate}
              onChange={(val) => {
                setFilterDate(val);
                setCurrentPage(1);
              }}
              clearable
              className="w-full h-[42px] sm:h-[46px] px-3.5 bg-white border-2 border-gray-100 rounded-2xl focus-within:border-purple-500 outline-none transition-all text-xs sm:text-sm font-semibold text-gray-600"
              placeholder="Filter date..."
            />
          </div>

          <CustomDropdown
            value={imeiStatus}
            onChange={(val) => {
              setImeiStatus(val);
              setCurrentPage(1);
            }}
            options={IMEI_FILTER_OPTIONS}
            className="w-full sm:w-auto sm:min-w-[180px]"
          />

          <PaymentMethodDropdown
            value={paymentMethod}
            onChange={(val) => {
              setPaymentMethod(val);
              setCurrentPage(1);
            }}
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="h-[42px] sm:h-[46px] px-3.5 rounded-2xl bg-white hover:bg-rose-50 text-rose-600 border-2 border-rose-100 hover:border-rose-200 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
              title="Reset all active filters"
            >
              <RotateCcw size={14} />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        {/* Top 4-Card KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-purple-50 via-white to-purple-50/40 border border-purple-100 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                {type === "downpayment" ? "Total Downpayments" : "Total Sales Revenue"}
              </span>
              <Banknote size={16} className="text-[#bd00ff] shrink-0" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#bd00ff] mt-1.5 truncate">
              ₱{totalSales.toLocaleString()}
            </div>
            <span className="text-[11px] font-medium text-gray-500 mt-0.5 truncate">
              {filterDate
                ? `For ${new Date(filterDate).toLocaleDateString()}`
                : isSuperAdmin
                ? selectedBranch === 'all'
                  ? 'All active branches'
                  : `${selectedBranch} Branch`
                : 'Filtered records'}
            </span>
          </div>

          <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-gray-100 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Orders Found
              </span>
              <ReceiptText size={16} className="text-purple-600 shrink-0" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-gray-900 mt-1.5">
              {totalItems.toLocaleString()}
            </div>
            <span className="text-[11px] font-medium text-gray-500 mt-0.5 truncate">
              Page {currentPage} of {totalPages}
            </span>
          </div>

          <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-gray-100 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Payment Mix (This Page)
              </span>
              <CreditCard size={16} className="text-blue-600 shrink-0" />
            </div>
            <div className="flex items-baseline gap-2 mt-1.5 flex-wrap">
              <span className="text-base sm:text-lg font-black text-emerald-700">{cashCount} Cash</span>
              <span className="text-gray-300 font-bold">·</span>
              <span className="text-base sm:text-lg font-black text-[#005ce6]">{digitalCount} Digital</span>
            </div>
            <span className="text-[11px] font-medium text-gray-500 mt-0.5 truncate">
              Cash vs. GCash / Installments
            </span>
          </div>

          <div className={`p-3.5 sm:p-4 rounded-2xl border shadow-2xs flex flex-col justify-between ${
            pendingImeiCount > 0 ? 'bg-amber-50/50 border-amber-200' : 'bg-white border-gray-100'
          }`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                IMEI Linked (This Page)
              </span>
              <ShieldCheck size={16} className={pendingImeiCount > 0 ? 'text-amber-600 shrink-0' : 'text-emerald-600 shrink-0'} />
            </div>
            <div className="flex items-baseline gap-2 mt-1.5 flex-wrap">
              <span className="text-base sm:text-lg font-black text-indigo-700">{linkedImeiCount} Linked</span>
              <span className="text-gray-300 font-bold">·</span>
              <span className={`text-sm sm:text-base font-black ${pendingImeiCount > 0 ? 'text-amber-700' : 'text-gray-400'}`}>
                {pendingImeiCount} Pending
              </span>
            </div>
            <span className="text-[11px] font-medium text-gray-500 mt-0.5 truncate">
              {pendingImeiCount > 0 ? 'iPhone unit(s) awaiting IMEI' : 'All tracked units linked'}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <FadeArc className="w-10 h-10 text-[#8b00cc]" />
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center text-gray-400">
            <ReceiptText size={64} className="mb-4 opacity-50" />
            <h3 className="text-xl font-bold text-gray-900">No Transactions Found</h3>
            <p className="text-sm">There are no transactions matching your criteria.</p>
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Responsive Cards (< lg) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-3 mt-2 w-full">
              {paginatedTransactions.map((tx) => {
                const remBal = tx.remainingBalance !== undefined ? tx.remainingBalance : Math.max(0, ((tx.device?.price || 0) * tx.quantity) - (tx.amount || 0));
                const isFullyPaid = tx.isSettled || remBal === 0;

                return (
                  <div 
                    key={`mob-${tx.id}`} 
                    onClick={() => setSelectedTransaction(tx)}
                    className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs flex flex-col gap-3 transition-all active:scale-[0.99] cursor-pointer min-w-0"
                  >
                    {/* Top Row: Invoice ID, Status badges, Branch & Date */}
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-gray-100">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-gray-800 bg-gray-50 px-2.5 py-1 rounded-md border border-gray-200 shadow-2xs">
                          {formatDisplayInvoiceId(tx.referenceId || tx.id, tx.branch)}
                        </span>
                        {tx.isExpired && tx.status !== 'Cancelled' && (
                          <span className="bg-red-100 text-red-700 text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-extrabold shadow-2xs">
                            Expired
                          </span>
                        )}
                        {tx.status === 'Cancelled' && (
                          <span className="bg-gray-100 text-gray-500 text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-extrabold shadow-2xs">
                            Cancelled
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {renderPaymentMethodBadge(tx.paymentType)}
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                          {tx.branch || 'Tagoloan'}
                        </span>
                        <span className="text-xs font-semibold text-gray-500">
                          {new Date(tx.createdAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric'
                          })}
                        </span>
                      </div>
                    </div>

                    {/* Middle: Product / Device info */}
                    <div className="flex items-center gap-3">
                      {tx.device?.image ? (
                        <img src={tx.device.image} alt={tx.device.name} className="w-12 h-12 rounded-xl object-cover bg-white border border-gray-100 shadow-2xs shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-400 shrink-0">
                          <Box size={22} />
                        </div>
                      )}
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-gray-900 text-sm truncate">{tx.device?.name || 'Device'}</span>
                          {((tx.device as any)?.isPreOwned || (tx.device?.name || '').toLowerCase().includes('pre-owned') || (tx.device?.name || '').toLowerCase().includes('pre owned')) && (
                            <span className="bg-amber-100 text-amber-900 text-[9px] font-black px-1.5 py-0.2 rounded border border-amber-300 uppercase tracking-wider">
                              PRE-OWNED
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-gray-500 font-medium truncate mt-0.5">
                          Qty: {tx.quantity} {tx.variations && `• ${formatVariations(tx.variations)}`}
                        </span>
                        {tx.imei ? (
                          <div className="flex items-center gap-1.5 mt-1 min-w-0">
                            <span
                              title={tx.imei}
                              className="font-mono text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded truncate max-w-[180px]"
                            >
                              IMEI: {tx.imei}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setImeiModalTarget(tx);
                              }}
                              className="inline-flex items-center justify-center w-5 h-5 text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded transition-all cursor-pointer shadow-2xs shrink-0"
                              title="Edit IMEI"
                            >
                              <Edit2 size={10} />
                            </button>
                          </div>
                        ) : isIPhoneProduct(tx.device?.name || '') ? (
                          <div className="flex items-center gap-1.5 mt-1 min-w-0">
                            <span className="font-mono text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded truncate">
                              IMEI: Pending Pickup
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setImeiModalTarget(tx);
                              }}
                              className="inline-flex items-center justify-center w-5 h-5 text-amber-800 hover:text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded transition-all cursor-pointer shadow-2xs shrink-0"
                              title="Assign IMEI"
                            >
                              <Edit2 size={10} />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Customer Info row */}
                    <div 
                      onClick={(e) => {
                        e.stopPropagation();
                        setCustomerDetailsTarget({
                          id: tx.user?.id,
                          email: tx.user?.email,
                          name: tx.user?.name || undefined
                        });
                      }}
                      className="flex items-center gap-2.5 bg-gray-50/80 hover:bg-purple-50/60 p-2 rounded-xl border border-gray-100 transition-colors"
                      title="Click to view complete customer details"
                    >
                      <UserCircle2 size={24} className="text-gray-400 shrink-0" />
                      <div className="flex items-center justify-between flex-1 min-w-0">
                        <span className="font-bold text-gray-800 text-xs truncate">
                          {tx.user?.name || 'Anonymous'}
                        </span>
                        <span className="text-[11px] text-gray-500 truncate ml-2">
                          {tx.user?.email || ''}
                        </span>
                      </div>
                    </div>

                    {/* Bottom row: Amount & Action buttons */}
                    <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-gray-100">
                      <div>
                        {type === "downpayment" ? (
                          <div className="flex flex-col">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">DP:</span>
                              <span className="font-black text-green-600 text-sm">₱{(tx.downpaymentAmount || tx.amount || 0).toLocaleString()}</span>
                            </div>
                            <span className={`text-[11px] font-bold ${isFullyPaid ? 'text-green-600' : 'text-red-500'}`}>
                              Bal: ₱{remBal.toLocaleString()}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col">
                            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Total Amount</span>
                            <span className="font-black text-[#bd00ff] text-base leading-tight">
                              ₱{tx.amount > 0 ? tx.amount.toLocaleString() : (tx.device?.price || 0).toLocaleString()}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {type === 'downpayment' && !isFullyPaid && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleSettleBalance(tx.id); }}
                            disabled={settlingTxId === tx.id}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition-all border-none cursor-pointer shadow-xs active:scale-95"
                            title="Settle Remaining Balance"
                          >
                            {settlingTxId === tx.id ? 'Settling...' : 'Settle'}
                          </button>
                        )}
                        <button 
                          onClick={(e) => { e.stopPropagation(); setSelectedTransaction(tx); }}
                          className="px-3.5 py-1.5 rounded-xl inline-flex justify-center items-center gap-1.5 bg-[#bd00ff] text-white hover:bg-[#9c00d6] transition-all shadow-xs border-none cursor-pointer font-bold text-xs active:scale-95"
                          title="View Digital Receipt"
                        >
                          <ReceiptText size={14} /> Receipt
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (≥ lg, Zero Horizontal Scrollbar) */}
            <div className="hidden lg:block w-full border border-gray-200 rounded-2xl mt-1 overflow-hidden">
              <table className="w-full table-fixed text-left border-collapse">
                <thead>
                  <tr className="bg-gradient-to-r from-[#BF00FF] to-[#4B0082] text-white">
                    <th className="w-[15%] px-3.5 py-3.5 font-semibold text-xs uppercase tracking-wider">Order</th>
                    <th className={`${type === "downpayment" ? "w-[19%]" : "w-[21%]"} px-3.5 py-3.5 font-semibold text-xs uppercase tracking-wider`}>Customer</th>
                    <th className={`${type === "downpayment" ? "w-[27%]" : "w-[29%]"} px-3.5 py-3.5 font-semibold text-xs uppercase tracking-wider`}>Device &amp; IMEI</th>
                    <th className="w-[12%] px-3.5 py-3.5 font-semibold text-xs uppercase tracking-wider">Payment</th>
                    <th className={`${type === "downpayment" ? "w-[16%]" : "w-[12%]"} px-3.5 py-3.5 font-semibold text-xs uppercase tracking-wider text-right`}>
                      {type === "downpayment" ? "Payment Info" : "Amount"}
                    </th>
                    <th className="w-[11%] px-3.5 py-3.5 font-semibold text-xs uppercase tracking-wider text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedTransactions.map((tx) => {
                    const remBal = tx.remainingBalance !== undefined ? tx.remainingBalance : Math.max(0, ((tx.device?.price || 0) * tx.quantity) - (tx.amount || 0));
                    const isFullyPaid = tx.isSettled || remBal === 0;

                    return (
                    <tr 
                      key={tx.id} 
                      onClick={() => setSelectedTransaction(tx)}
                      className="hover:bg-purple-50/70 transition-colors border-b border-gray-100 last:border-b-0 cursor-pointer"
                    >
                      <td className="px-3.5 py-3.5 align-middle">
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-[11px] font-mono font-bold text-gray-800 bg-gray-50 px-2 py-0.5 rounded-md border border-gray-200 whitespace-nowrap">
                            {formatDisplayInvoiceId(tx.referenceId || tx.id, tx.branch)}
                          </span>
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 whitespace-nowrap">
                              {tx.branch || 'Tagoloan'}
                            </span>
                            {tx.isExpired && tx.status !== 'Cancelled' && (
                              <span className="bg-red-100 text-red-700 text-[9px] px-1.5 py-0.5 rounded-full uppercase tracking-wider font-extrabold">Expired</span>
                            )}
                            {tx.status === 'Cancelled' && (
                              <span className="bg-gray-100 text-gray-500 text-[9px] px-1.5 py-0.5 rounded-full uppercase tracking-wider font-extrabold">Cancelled</span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-gray-500 whitespace-nowrap">
                            {new Date(tx.createdAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </div>
                      </td>
                      <td 
                        className="px-3.5 py-3.5 align-middle"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCustomerDetailsTarget({
                            id: tx.user?.id,
                            email: tx.user?.email,
                            name: tx.user?.name || undefined
                          });
                        }}
                      >
                        <div className="flex items-center gap-2.5 group/cust cursor-pointer min-w-0" title="Click to view complete customer details">
                          <UserCircle2 size={30} className="text-gray-400 group-hover/cust:text-[#bd00ff] transition-colors shrink-0" />
                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="font-bold text-gray-900 text-xs sm:text-sm group-hover/cust:text-[#bd00ff] group-hover/cust:underline transition-colors truncate">
                              {tx.user?.name || 'Anonymous'}
                            </span>
                            <span className="text-[11px] text-gray-500 font-medium truncate">
                              {tx.user?.email}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {tx.device?.image ? (
                            <img src={tx.device.image} alt={tx.device.name} className="w-10 h-10 rounded-lg object-cover bg-white border border-gray-100 shadow-2xs shrink-0" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-gray-100 shrink-0" />
                          )}
                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold text-gray-900 text-xs sm:text-sm truncate">{tx.device?.name}</span>
                              {((tx.device as any)?.isPreOwned || (tx.device?.name || '').toLowerCase().includes('pre-owned') || (tx.device?.name || '').toLowerCase().includes('pre owned')) && (
                                <span className="bg-amber-100 text-amber-900 text-[9px] font-black px-1.5 py-0.5 rounded border border-amber-300 uppercase tracking-wider shrink-0">
                                  PRE-OWNED
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-gray-500 font-semibold truncate">
                              Qty: {tx.quantity} {tx.variations && `• ${formatVariations(tx.variations)}`}
                            </span>
                            {tx.imei ? (
                              <div className="flex items-center gap-1.5 mt-1 min-w-0">
                                <span
                                  title={tx.imei}
                                  className="font-mono text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded truncate max-w-[165px]"
                                >
                                  IMEI: {tx.imei}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setImeiModalTarget(tx);
                                  }}
                                  className="inline-flex items-center justify-center w-5 h-5 text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded transition-all cursor-pointer shadow-2xs shrink-0"
                                  title="Edit IMEI"
                                >
                                  <Edit2 size={11} />
                                </button>
                              </div>
                            ) : isIPhoneProduct(tx.device?.name || '') ? (
                              <div className="flex items-center gap-1.5 mt-1 min-w-0">
                                <span className="font-mono text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded truncate">
                                  IMEI: Pending Pickup
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setImeiModalTarget(tx);
                                  }}
                                  className="inline-flex items-center justify-center w-5 h-5 text-amber-800 hover:text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded transition-all cursor-pointer shadow-2xs shrink-0"
                                  title="Assign IMEI"
                                >
                                  <Edit2 size={11} />
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle">
                        <div className="flex flex-col items-start gap-1">
                          {renderPaymentMethodBadge(tx.paymentType)}
                          {type === "downpayment" && (
                            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${tx.source === 'POS' || tx.source === 'In-Store' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                              {tx.source || 'POS'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-right">
                        {type === "downpayment" ? (
                          <div className="flex flex-col gap-1 items-end">
                            <div className="flex items-center gap-1.5 text-[11px] whitespace-nowrap">
                              <span className="text-gray-500 font-bold">DP:</span>
                              <span className="font-extrabold text-green-600">₱{(tx.downpaymentAmount || tx.amount || 0).toLocaleString()}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] whitespace-nowrap">
                              <span className="text-gray-500 font-bold">Bal:</span>
                              <span className={`font-extrabold ${isFullyPaid ? 'text-green-600' : 'text-red-500'}`}>
                                ₱{remBal.toLocaleString()}
                              </span>
                            </div>
                            <span className={`font-extrabold px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap ${isFullyPaid ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                              {isFullyPaid ? 'Fully Settled' : 'Active'}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-end">
                            <span className="font-extrabold text-[#bd00ff] text-sm whitespace-nowrap">
                              ₱{tx.amount > 0 ? tx.amount.toLocaleString() : (tx.device?.price || 0).toLocaleString()}
                            </span>
                            {tx.amount === 0 && <span className="text-[10px] text-gray-400 uppercase tracking-widest font-extrabold mt-0.5">Legacy</span>}
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {type === 'downpayment' && !isFullyPaid && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleSettleBalance(tx.id); }}
                              disabled={settlingTxId === tx.id}
                              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[11px] rounded-xl transition-all border-none cursor-pointer shadow-xs whitespace-nowrap"
                              title="Settle Remaining Balance"
                            >
                              {settlingTxId === tx.id ? '...' : 'Settle'}
                            </button>
                          )}
                          <button 
                            onClick={(e) => { e.stopPropagation(); setSelectedTransaction(tx); }}
                            className="px-3 py-1.5 rounded-xl inline-flex justify-center items-center gap-1 bg-[#bd00ff] text-white hover:bg-[#9c00d6] transition-all shadow-xs border-none cursor-pointer font-bold text-xs whitespace-nowrap"
                            title="View Digital Receipt"
                          >
                            <ReceiptText size={13} /> Receipt
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 mt-6 pt-6 border-t border-gray-100">
            <span className="text-sm font-semibold text-gray-500">
              Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems}
            </span>
            <AppPagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={(p) => setCurrentPage(p)}
            />
          </div>
        )}
      </div>

      {/* Complete Customer Details Modal */}
      {customerDetailsTarget && (
        <CustomerDetailsModal
          isOpen={Boolean(customerDetailsTarget)}
          onClose={() => setCustomerDetailsTarget(null)}
          customerId={customerDetailsTarget.id}
          customerEmail={customerDetailsTarget.email}
          customerName={customerDetailsTarget.name}
          onViewReceipt={(tx) => {
            setSelectedTransaction(tx);
          }}
        />
      )}

      {/* Standardized Digital Receipt Modal (Matches SECOND IMAGE Exactly) */}
      {selectedTransaction && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain" 
          onClick={() => setSelectedTransaction(null)}
        >
          <div 
            className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200 p-3 sm:p-7 flex flex-col gap-4 my-auto max-h-[92dvh] overflow-y-auto overscroll-contain" 
            onClick={e => e.stopPropagation()}
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            {/* Downpayment Expiry or Action Notification */}
            {selectedTransaction.isExpired && selectedTransaction.status !== 'Cancelled' && (
              <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-2xl text-xs shadow-xs flex flex-col gap-2 font-sans">
                <div className="flex items-center gap-2 font-bold text-red-900 text-sm">
                  <span>⚠️</span> 3-Day Expiry Passed
                </div>
                <p className="m-0 leading-relaxed text-red-700">
                  This reservation has exceeded the claim limit without full settlement.
                </p>
                <button 
                  onClick={async () => {
                    try {
                      const res = await fetch(`/api/transactions/${selectedTransaction.id}/cancel`, { method: 'PATCH' });
                      if (res.ok) {
                        setTransactions(prev => prev.map(t => t.id === selectedTransaction.id ? { ...t, status: 'Cancelled' } : t));
                        setSelectedTransaction({ ...selectedTransaction, status: 'Cancelled' });
                        showToast('Transaction cancelled and inventory released.', 'success');
                      } else {
                        showToast('Failed to cancel transaction', 'error');
                      }
                    } catch (err) {
                      console.error(err);
                      showToast('Error cancelling transaction', 'error');
                    }
                  }}
                  className="mt-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-3 rounded-xl transition-colors text-center cursor-pointer border-none shadow-xs text-xs"
                >
                  Cancel & Release Inventory
                </button>
              </div>
            )}

            {/* Standard Digital Receipt Component */}
            <StandardDigitalReceipt 
              data={selectedTransaction as any}
              onBack={() => setSelectedTransaction(null)}
              showToolbar={true}
            />

            {/* Settle Balance Button if Downpayment is not settled */}
            {type === 'downpayment' && !selectedTransaction.isSettled && (selectedTransaction.remainingBalance ?? 1) > 0 && (
              <div className="pt-2 border-t border-gray-100 flex flex-col gap-2">
                <button
                  onClick={() => handleSettleBalance(selectedTransaction.id)}
                  disabled={settlingTxId === selectedTransaction.id}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer border-none text-xs"
                >
                  <CheckCircle2 size={16} /> {settlingTxId === selectedTransaction.id ? 'Settling Balance...' : 'Settle Remaining Balance'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toast && (
        <div 
          className={`fixed top-6 right-6 z-[9999] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 border transition-all duration-300 animate-in fade-in slide-in-from-top-4 ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500 shadow-rose-200'
              : 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-200'
          }`}
        >
          <span className="text-sm font-bold tracking-wide">{toast.message}</span>
          <button 
            onClick={() => setToast(null)} 
            className="text-white hover:text-gray-200 bg-transparent border-none outline-none font-black ml-3 cursor-pointer p-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* iPhone IMEI Prompt Modal */}
      {imeiModalTarget && (
        <CashierImeiPromptModal
          isOpen={Boolean(imeiModalTarget)}
          onClose={() => setImeiModalTarget(null)}
          purchaseId={imeiModalTarget.id}
          deviceName={imeiModalTarget.device?.name || 'iPhone'}
          referenceId={imeiModalTarget.referenceId}
          customerName={imeiModalTarget.user?.name}
          branch={imeiModalTarget.branch}
          variations={imeiModalTarget.variations}
          quantity={imeiModalTarget.quantity}
          initialImei={imeiModalTarget.imei}
          onSaved={handleImeiSaved}
        />
      )}
    </div>
  );
}
