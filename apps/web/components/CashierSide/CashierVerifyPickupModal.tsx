"use client";

import React, { useState, useEffect } from 'react';
import { X, Search, CheckCircle2, Clock, AlertCircle, Phone, User, Package, ShieldCheck, Loader2, ChevronLeft, ChevronRight, Smartphone, Eye, ZoomIn, XCircle, FileText, Check, Calendar, Building2, CalendarDays } from 'lucide-react';
import DatePicker from '../ui/DatePicker';
import { isIPhoneProduct } from '../../lib/imei';
import { useBranch } from '../../context/BranchContext';

interface PickupReservation {
  id: string;
  referenceId: string;
  imei?: string | null;
  amount: number;
  quantity: number;
  variations: string | null;
  paymentType: string;
  branch: string;
  status: string;
  isSettled: boolean;
  receiptUrl?: string | null;
  staffMessage?: string | null;
  createdAt: string;
  expiresAt: string;
  isExpired: boolean;
  remainingMinutes: number;
  device: {
    name: string;
    price: number;
    image: string | null;
    stock: number;
  };
  user: {
    id: string;
    name: string | null;
    email: string;
    phone: string | null;
  };
}

interface CashierVerifyPickupModalProps {
  isOpen: boolean;
  onClose: () => void;
  branch?: string;
  initialQuery?: string;
  onSuccess?: () => void;
}

function getVariationPills(variationsStr: string | null | undefined): string[] {
  if (!variationsStr) return [];
  try {
    const parsed = typeof variationsStr === 'string' ? JSON.parse(variationsStr) : variationsStr;
    if (Array.isArray(parsed)) {
      return parsed
        .map((v: any) => {
          if (typeof v === 'string') return v;
          if (v && typeof v === 'object') {
            if (v.type && v.name) {
              const displayVal = (v.type.toLowerCase() === 'storage' && !String(v.name).toLowerCase().includes('gb'))
                ? `${v.name}GB`
                : v.name;
              return `${v.type}: ${displayVal}`;
            }
            return v.name || v.value || '';
          }
          return '';
        })
        .filter(Boolean);
    }
    if (parsed && typeof parsed === 'object') {
      return Object.entries(parsed)
        .map(([k, v]: [string, any]) => {
          if (typeof v === 'string') return `${k}: ${v}`;
          if (v && typeof v === 'object') return `${v.type || k}: ${v.name || v.value || ''}`;
          return String(v);
        })
        .filter(Boolean);
    }
  } catch (e) {}

  const clean = String(variationsStr).trim();
  return clean && !clean.startsWith('[') && !clean.startsWith('{') ? [clean] : [];
}

function formatVariations(variationsStr: string | null | undefined): string {
  const pills = getVariationPills(variationsStr);
  return pills.join(' • ');
}

export default function CashierVerifyPickupModal({
  isOpen,
  onClose,
  branch,
  initialQuery = '',
  onSuccess
}: CashierVerifyPickupModalProps) {
  const { userBranch } = useBranch();
  const activeBranch = branch || userBranch || 'Tagoloan';
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [filterTab, setFilterTab] = useState<'all' | 'gcash' | 'cash' | 'completed'>('all');
  const [completedPaymentFilter, setCompletedPaymentFilter] = useState<'all' | 'gcash' | 'cash'>('all');
  const [reservations, setReservations] = useState<PickupReservation[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 3;
  const [loading, setLoading] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<PickupReservation | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [orderToReject, setOrderToReject] = useState<PickupReservation | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [showReceiptImageModal, setShowReceiptImageModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedVariations, setSelectedVariations] = useState<string | null>(null);
  const [isEditingVariant, setIsEditingVariant] = useState(false);
  const [newColorInput, setNewColorInput] = useState('');
  const [completingPickup, setCompletingPickup] = useState(false);

  const fetchOrders = async (query = searchQuery, date = selectedDate) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('query', query.trim());
      if (activeBranch) params.set('branch', activeBranch);
      if (date) params.set('date', date);

      const res = await fetch(`/api/purchases/lookup?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data && Array.isArray(data.purchases)) {
        setReservations(data.purchases);
        setCurrentPage(1);
        if (data.purchases.length === 1 && query.trim()) {
          const first = data.purchases[0];
          setSelectedOrder(first);
          setSelectedVariations(first.variations);
        }
      } else {
        setReservations([]);
        setCurrentPage(1);
      }
    } catch (err) {
      console.error('Error fetching reservations:', err);
      setReservations([]);
      setCurrentPage(1);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      const timer = setTimeout(() => {
        fetchOrders(searchQuery, selectedDate);
      }, 250);
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = '';
      };
    } else {
      document.body.style.overflow = '';
      setSelectedOrder(null);
      setSelectedVariations(null);
      setIsEditingVariant(false);
      setNewColorInput('');
      setSuccessMessage(null);
      setErrorMessage(null);
      setCurrentPage(1);
      setShowRejectDialog(false);
      setShowReceiptImageModal(false);
      setRejectionReasonInput('');
      setSelectedDate('');
    }
  }, [isOpen, searchQuery, selectedDate, activeBranch]);

  const handleSelectOrder = (order: PickupReservation) => {
    setSelectedOrder(order);
    setSelectedVariations(order.variations);
    setIsEditingVariant(false);
    setNewColorInput('');
    setErrorMessage(null);
    setSuccessMessage(null);
    setShowRejectDialog(false);
  };

  const handleConfirmVerification = async () => {
    if (!selectedOrder) return;
    setVerifying(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/purchases/verify-pickup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purchaseId: selectedOrder.id,
          referenceId: selectedOrder.referenceId,
          amountTendered: selectedOrder.amount,
          action: 'VERIFY'
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMessage(`Payment verified! ${selectedOrder.user.name || 'Customer'}'s order is now READY FOR PICKUP. Official Graphix Store receipt is issued. IMEI will be recorded upon device handover.`);
        setReservations(prev =>
          prev.map(r => r.id === selectedOrder.id ? { ...r, status: 'Paid', isSettled: true } : r)
        );
        setSelectedOrder(prev => prev ? { ...prev, status: 'Paid', isSettled: true } : null);
        if (onSuccess) onSuccess();
      } else {
        setErrorMessage(data.error || 'Failed to verify payment');
      }
    } catch (err: any) {
      console.error('Failed to verify:', err);
      setErrorMessage('Network error while verifying payment.');
    } finally {
      setVerifying(false);
    }
  };

  const handleRejectPayment = async () => {
    const target = orderToReject || selectedOrder;
    if (!target) return;
    setRejecting(true);
    setErrorMessage(null);

    const isExpired = target.isExpired;
    const defaultReason = isExpired 
      ? 'Reservation expired without customer claim.' 
      : 'Payment receipt does not match expected amount or is invalid.';

    try {
      const res = await fetch('/api/purchases/verify-pickup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purchaseId: target.id,
          referenceId: target.referenceId,
          action: 'REJECT',
          rejectionReason: rejectionReasonInput.trim() || defaultReason
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMessage(`Order ${target.referenceId} has been rejected and removed.`);
        // Immediately vanish the rejected order from the in-store reservations queue!
        setReservations(prev => prev.filter(r => r.id !== target.id));
        if (selectedOrder?.id === target.id) {
          setSelectedOrder(null);
        }
        setShowRejectDialog(false);
        setOrderToReject(null);
        setRejectionReasonInput('');
        if (onSuccess) onSuccess();
      } else {
        setErrorMessage(data.error || 'Failed to reject order');
      }
    } catch (err: any) {
      console.error('Failed to reject:', err);
      setErrorMessage('Network error while rejecting order.');
    } finally {
      setRejecting(false);
    }
  };

  const handleCompletePickup = async () => {
    if (!selectedOrder || completingPickup) return;
    setCompletingPickup(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch('/api/purchases/verify-pickup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purchaseId: selectedOrder.id,
          referenceId: selectedOrder.referenceId,
          action: 'COMPLETE_PICKUP',
          variations: selectedVariations || selectedOrder.variations
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        const assignedImei = data.purchase?.imei || selectedOrder.imei || null;
        setReservations(prev => prev.map(r => r.id === selectedOrder.id ? {
          ...r,
          imei: assignedImei,
          status: 'Completed',
          variations: selectedVariations || r.variations
        } : r));
        setSelectedOrder(prev => (prev && prev.id === selectedOrder.id) ? {
          ...prev,
          imei: assignedImei,
          status: 'Completed',
          variations: selectedVariations || prev.variations
        } : prev);
        setSuccessMessage(
          assignedImei && assignedImei !== 'Pending Pickup'
            ? `Device handed over to customer! Registered IMEI (${assignedImei}) is linked to this order.`
            : `Device pickup confirmed and handed over to customer!`
        );
        if (onSuccess) onSuccess();
      } else {
        setErrorMessage(data.error || 'Failed to complete pickup handover.');
      }
    } catch (err: any) {
      console.error('Failed to complete pickup:', err);
      setErrorMessage('Network error while completing pickup.');
    } finally {
      setCompletingPickup(false);
    }
  };

  // Date presets for quick filter
  const todayStr = new Date().toLocaleDateString('en-CA');
  const yesterdayObj = new Date();
  yesterdayObj.setDate(yesterdayObj.getDate() - 1);
  const yesterdayStr = yesterdayObj.toLocaleDateString('en-CA');

  // Helpers to classify payment method & completion status
  const isCompletedOrVerified = (r: PickupReservation) =>
    r.status === 'Completed' || r.status === 'Paid';

  const isGcashOrder = (r: PickupReservation) =>
    r.paymentType?.toLowerCase().includes('gcash') ||
    Boolean(r.receiptUrl) ||
    r.status === 'For Verification';

  const isCashOrder = (r: PickupReservation) => !isGcashOrder(r);

  const pendingReservations = reservations.filter(
    (r) => !isCompletedOrVerified(r) && r.status !== 'Rejected'
  );
  const completedReservations = reservations.filter((r) => isCompletedOrVerified(r));

  const gcashPendingCount = pendingReservations.filter((r) => isGcashOrder(r)).length;
  const cashPendingCount = pendingReservations.filter((r) => isCashOrder(r)).length;
  const completedGcashCount = completedReservations.filter((r) => isGcashOrder(r)).length;
  const completedCashCount = completedReservations.filter((r) => isCashOrder(r)).length;

  // Tab, Payment & Date filtering
  const filteredReservations = reservations.filter(r => {
    if (filterTab === 'completed') {
      if (!isCompletedOrVerified(r)) return false;
      if (completedPaymentFilter === 'gcash' && !isGcashOrder(r)) return false;
      if (completedPaymentFilter === 'cash' && !isCashOrder(r)) return false;
    } else {
      // Pending tabs exclude Completed / Paid orders (moved to Completed / Verified tab)
      if (isCompletedOrVerified(r)) return false;
      if (filterTab === 'gcash' && !isGcashOrder(r)) return false;
      if (filterTab === 'cash' && !isCashOrder(r)) return false;
    }
    if (selectedDate && r.createdAt) {
      const itemDate = new Date(r.createdAt).toLocaleDateString('en-CA');
      if (itemDate !== selectedDate) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredReservations.length / itemsPerPage));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentReservations = filteredReservations.slice(startIndex, endIndex);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-2xl rounded-2xl sm:rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="p-3.5 sm:p-5 bg-gradient-to-r from-purple-900 to-indigo-900 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <div className="p-2 sm:p-2.5 bg-white/10 rounded-xl shrink-0">
              <ShieldCheck className="w-5 h-5 sm:w-5.5 sm:h-5.5 text-[#bd00ff]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-lg font-black tracking-wide m-0 leading-tight truncate sm:whitespace-normal">
                  Verify In-Store Pickup & GCash
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-white/20 text-purple-100 border border-white/25">
                  <Building2 size={12} className="text-purple-300" />
                  {activeBranch} Branch
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-purple-200 m-0 truncate sm:whitespace-normal">
                Search by Customer Name, Phone, or Claim Code
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-white/80 hover:text-white bg-white/10 hover:bg-white/20 p-1.5 sm:p-2 rounded-xl transition-all border-none cursor-pointer shrink-0"
            title="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Filter Tabs & Search Bar */}
        <div className="p-3 sm:p-4 bg-purple-50/50 border-b border-purple-100 flex flex-col gap-2.5 sm:gap-3 shrink-0">
          
          {/* Tabs: Smooth horizontal swipe/scroll on mobile without overflow */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-1 px-1 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => { setFilterTab('all'); setCurrentPage(1); }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all border cursor-pointer shrink-0 whitespace-nowrap ${
                filterTab === 'all'
                  ? 'bg-purple-900 text-white border-purple-900 shadow-xs'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-purple-50'
              }`}
            >
              All Reservations ({pendingReservations.length})
            </button>
            <button
              type="button"
              onClick={() => { setFilterTab('gcash'); setCurrentPage(1); }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all border cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                filterTab === 'gcash'
                  ? 'bg-[#005ce6] text-white border-[#005ce6] shadow-xs'
                  : 'bg-white text-[#005ce6] border-blue-200 hover:bg-blue-50'
              }`}
            >
              <span>GCash Verification</span>
              {gcashPendingCount > 0 && (
                <span className="px-1.5 py-0.2 bg-rose-500 text-white text-[10px] rounded-full font-black">
                  {gcashPendingCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => { setFilterTab('cash'); setCurrentPage(1); }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all border cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                filterTab === 'cash'
                  ? 'bg-purple-900 text-white border-purple-900 shadow-xs'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-purple-50'
              }`}
            >
              <span>Cash on Pickup</span>
              {cashPendingCount > 0 && (
                <span className="px-1.5 py-0.2 bg-rose-500 text-white text-[10px] rounded-full font-black">
                  {cashPendingCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => { setFilterTab('completed'); setCurrentPage(1); }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all border cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                filterTab === 'completed'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              <CheckCircle2 size={13} className="shrink-0" />
              <span>Completed / Verified ({completedReservations.length})</span>
            </button>
          </div>

          {/* Payment Method Filter inside Completed / Verified Tab */}
          {filterTab === 'completed' && (
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-2.5 py-2">
              <span className="text-[11px] font-bold text-emerald-900 mr-1">Payment:</span>
              <button
                type="button"
                onClick={() => { setCompletedPaymentFilter('all'); setCurrentPage(1); }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                  completedPaymentFilter === 'all'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white text-gray-700 border-emerald-200 hover:bg-emerald-100/60'
                }`}
              >
                All ({completedReservations.length})
              </button>
              <button
                type="button"
                onClick={() => { setCompletedPaymentFilter('gcash'); setCurrentPage(1); }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                  completedPaymentFilter === 'gcash'
                    ? 'bg-[#005ce6] text-white border-[#005ce6] shadow-xs'
                    : 'bg-white text-[#005ce6] border-blue-200 hover:bg-blue-50'
                }`}
              >
                GCash ({completedGcashCount})
              </button>
              <button
                type="button"
                onClick={() => { setCompletedPaymentFilter('cash'); setCurrentPage(1); }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                  completedPaymentFilter === 'cash'
                    ? 'bg-purple-900 text-white border-purple-900 shadow-xs'
                    : 'bg-white text-purple-900 border-purple-200 hover:bg-purple-50'
                }`}
              >
                Cash ({completedCashCount})
              </button>
            </div>
          )}

          {/* Search Bar Input */}
          <div className="flex gap-2 items-center">
            <div className="flex-1 relative min-w-0">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchOrders(searchQuery)}
                placeholder="Search name, phone, or #GRPX..."
                className="w-full pl-8.5 sm:pl-10 pr-3 sm:pr-4 py-2 sm:py-2.5 bg-white border border-purple-200 rounded-xl text-xs sm:text-sm font-semibold text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#bd00ff] shadow-xs"
                autoFocus
              />
            </div>
            <button
              onClick={() => fetchOrders(searchQuery)}
              disabled={loading}
              className="px-3.5 sm:px-5 py-2 sm:py-2.5 bg-[#bd00ff] hover:bg-[#9c00d6] text-white font-bold text-xs sm:text-sm rounded-xl transition-all shadow-xs border-none cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
              <span>Search</span>
            </button>
          </div>

          {/* Calendar / Date Filter Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-gray-500 flex items-center gap-1">
                <Calendar size={13} className="text-purple-600" />
                Date:
              </span>
              <button
                type="button"
                onClick={() => { setSelectedDate(''); setCurrentPage(1); }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                  !selectedDate
                    ? 'bg-purple-900 text-white border-purple-900 shadow-xs'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-purple-50'
                }`}
              >
                All Dates
              </button>
              <button
                type="button"
                onClick={() => { setSelectedDate(todayStr); setCurrentPage(1); }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                  selectedDate === todayStr
                    ? 'bg-purple-900 text-white border-purple-900 shadow-xs'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-purple-50'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => { setSelectedDate(yesterdayStr); setCurrentPage(1); }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                  selectedDate === yesterdayStr
                    ? 'bg-purple-900 text-white border-purple-900 shadow-xs'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-purple-50'
                }`}
              >
                Yesterday
              </button>
            </div>

            {/* Branded Calendar Date Picker */}
            <div className="flex items-center gap-1.5 ml-auto">
              <DatePicker
                value={selectedDate}
                onChange={(val) => {
                  setSelectedDate(val);
                  setCurrentPage(1);
                }}
                placeholder="Pick a date"
                clearable
                className="px-3 py-1.5 bg-white border border-purple-200 hover:border-[#bd00ff] rounded-xl text-[11px] sm:text-xs font-semibold text-gray-800 shadow-2xs min-w-[145px]"
              />
            </div>
          </div>

          {/* Active Date Indicator Banner (if a date is picked) */}
          {selectedDate && (
            <div className="flex items-center justify-between px-2.5 py-1.5 bg-purple-100/70 border border-purple-200/80 rounded-xl text-xs text-purple-950">
              <span className="flex items-center gap-1.5 font-medium">
                <CalendarDays size={14} className="text-purple-700 shrink-0" />
                Viewing reservations for: <strong className="font-bold">{new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</strong>
              </span>
              <button
                type="button"
                onClick={() => { setSelectedDate(''); setCurrentPage(1); }}
                className="text-[11px] font-bold text-purple-700 hover:text-purple-900 underline cursor-pointer bg-transparent border-none p-0"
              >
                Show All Dates
              </button>
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 flex flex-col gap-3 sm:gap-4 custom-scrollbar">
          
          {successMessage && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3 text-emerald-900 font-bold text-sm shadow-sm animate-in fade-in">
              <CheckCircle2 size={22} className="text-emerald-600 shrink-0" />
              <div className="flex-1 leading-snug">{successMessage}</div>
            </div>
          )}

          {errorMessage && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2.5 text-rose-900 font-bold text-xs shadow-sm">
              <AlertCircle size={18} className="text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {selectedOrder ? (
            /* Order Verification Panel */
            <div className="bg-white border-2 border-purple-300 rounded-2xl p-3.5 sm:p-5 shadow-md flex flex-col gap-3 sm:gap-4">
              <div className="flex flex-col gap-2.5 border-b border-gray-100 pb-3">
                {/* Top Reference & Status Row */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-mono font-black text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      {selectedOrder.referenceId}
                    </span>
                    {selectedOrder.branch && (
                      <span className="text-[11px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded border border-gray-200 flex items-center gap-1">
                        <Building2 size={11} className="text-gray-500" />
                        {selectedOrder.branch}
                      </span>
                    )}
                    {selectedOrder.createdAt && (
                      <span className="text-[11px] text-gray-500 bg-gray-50 px-2 py-0.5 rounded border border-gray-200 flex items-center gap-1">
                        <Calendar size={11} className="text-gray-400" />
                        {new Date(selectedOrder.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    )}
                    {selectedOrder.status === 'Completed' ? (
                      <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                        <Check size={12} /> PICKUP COMPLETED
                      </span>
                    ) : selectedOrder.status === 'Paid' ? (
                      <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                        READY FOR PICKUP
                      </span>
                    ) : selectedOrder.status === 'For Verification' ? (
                      <span className="text-[10px] font-black bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full flex items-center gap-1 uppercase tracking-wider">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-ping"></span>
                        FOR VERIFICATION
                      </span>
                    ) : selectedOrder.status === 'Rejected' ? (
                      <span className="text-[10px] font-black bg-rose-100 text-rose-800 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                        PAYMENT REJECTED
                      </span>
                    ) : selectedOrder.isExpired ? (
                      <span className="text-[10px] font-black bg-rose-100 text-rose-800 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                        EXPIRED
                      </span>
                    ) : (
                      <span className="text-[10px] font-black bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                        PENDING CASHIER VERIFICATION
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOrder(null);
                      setShowRejectDialog(false);
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-2.5 py-1 rounded-lg cursor-pointer font-bold transition-all ml-auto shrink-0"
                  >
                    <ChevronLeft size={14} />
                    <span>Back</span>
                  </button>
                </div>

                <div>
                  <h4 className="text-sm sm:text-base font-extrabold text-gray-900 m-0 break-words">{selectedOrder.device.name}</h4>
                  
                  {/* Variations & Color Changer */}
                  <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                    <span className="text-xs font-bold text-gray-600">Qty: {selectedOrder.quantity}</span>
                    {getVariationPills(selectedVariations || selectedOrder.variations).map((pill, idx) => (
                      <span key={idx} className="text-[11px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-md">
                        {pill}
                      </span>
                    ))}

                    {/* Color / Variant Change Toggle (Allowed before pickup is completed) */}
                    {selectedOrder.status !== 'Completed' && (
                      <button
                        type="button"
                        onClick={() => setIsEditingVariant(!isEditingVariant)}
                        className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                      >
                        {isEditingVariant ? 'Cancel Color Change' : 'Change Color / Unit'}
                      </button>
                    )}
                  </div>

                  {/* Inline Color / Unit Variant Editor */}
                  {isEditingVariant && selectedOrder.status !== 'Completed' && (
                    <div className="mt-2.5 p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl flex flex-col gap-2 animate-in fade-in">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-indigo-950">Customer requested a different color / unit at pickup:</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {['Space Black', 'Sierra Blue', 'Alpine Green', 'Silver', 'Gold', 'Deep Purple', 'Midnight', 'Blue', 'Black'].map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => {
                              const currentPills = getVariationPills(selectedVariations || selectedOrder.variations);
                              const nonColor = currentPills.filter(p => !p.toLowerCase().includes('color:') && !['black','blue','green','silver','gold','purple','white','midnight'].some(c => p.toLowerCase().includes(c)));
                              const updated = `Color: ${col}${nonColor.length > 0 ? `, ${nonColor.join(', ')}` : ''}`;
                              setSelectedVariations(updated);
                              setIsEditingVariant(false);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-white border border-indigo-200 hover:border-indigo-500 text-gray-800 hover:text-indigo-900 cursor-pointer shadow-2xs transition-all"
                          >
                            {col}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2 items-center mt-1">
                        <input
                          type="text"
                          placeholder="Or type custom color (e.g. Titanium Blue)..."
                          value={newColorInput}
                          onChange={(e) => setNewColorInput(e.target.value)}
                          className="flex-1 px-3 py-1.5 bg-white border border-indigo-200 rounded-lg text-xs outline-none focus:border-indigo-500 font-medium"
                        />
                        <button
                          type="button"
                          disabled={!newColorInput.trim()}
                          onClick={() => {
                            if (newColorInput.trim()) {
                              setSelectedVariations(`Color: ${newColorInput.trim()}`);
                              setNewColorInput('');
                              setIsEditingVariant(false);
                            }
                          }}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold border-none cursor-pointer disabled:opacity-50"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Recorded IMEI Badge or Pending Pickup Status - Clean mobile responsive layout */}
                  {selectedOrder.imei ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-2.5 p-2.5 sm:p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                      <div className="flex items-center gap-2 min-w-0">
                        <Smartphone size={16} className="text-emerald-600 shrink-0" />
                        <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
                          <span className="text-[11px] sm:text-xs font-bold text-gray-700 shrink-0">Physical IMEI:</span>
                          <span className="font-mono font-black text-xs sm:text-sm text-emerald-950 tracking-wider select-all break-all">
                            {selectedOrder.imei}
                          </span>
                        </div>
                      </div>
                      <span className="self-start sm:self-auto text-[10px] font-black bg-emerald-200 text-emerald-900 px-2.5 py-0.5 rounded-full shrink-0">
                        PERMANENTLY LINKED
                      </span>
                    </div>
                  ) : isIPhoneProduct(selectedOrder.device.name) ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-2.5 p-2.5 sm:p-3 bg-amber-50/80 border border-amber-200 rounded-xl">
                      <div className="flex items-center gap-2">
                        <Smartphone size={16} className="text-amber-600 shrink-0" />
                        <div>
                          <span className="text-xs font-bold text-amber-950 block">IMEI: Pending Pickup</span>
                          <span className="text-[10px] text-amber-700 font-medium">IMEI will be recorded during physical device handover.</span>
                        </div>
                      </div>
                      <span className="self-start sm:self-auto text-[10px] font-black bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full shrink-0">
                        NOT ASSIGNED YET
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Customer Info - Stacked on mobile, 2-column on tablet/desktop */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 bg-gray-50 p-2.5 sm:p-3 rounded-xl text-xs">
                <div className="flex justify-between sm:block">
                  <span className="text-gray-400 font-medium block">Customer Name:</span>
                  <span className="font-bold text-gray-800 text-right sm:text-left">{selectedOrder.user.name || 'Walk-in Customer'}</span>
                </div>
                <div className="flex justify-between sm:block">
                  <span className="text-gray-400 font-medium block">Phone Number:</span>
                  <span className="font-bold text-gray-800 text-right sm:text-left">{selectedOrder.user.phone || 'No phone provided'}</span>
                </div>
                <div className="flex justify-between sm:block">
                  <span className="text-gray-400 font-medium block">Pickup Branch:</span>
                  <span className="font-bold text-purple-700 text-right sm:text-left">{selectedOrder.branch} Branch</span>
                </div>
                <div className="flex justify-between sm:block border-t sm:border-t-0 pt-1.5 sm:pt-0 border-gray-200">
                  <span className="text-gray-500 font-medium block">Expected Order Total:</span>
                  <span className="font-black text-sm sm:text-base text-gray-900 text-right sm:text-left">
                    ₱{selectedOrder.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* GCash Uploaded Receipt Inspection Block */}
              {(selectedOrder.receiptUrl || selectedOrder.paymentType?.toLowerCase().includes('gcash')) && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-2xl p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 sm:w-7 sm:h-7 bg-[#005ce6] text-white rounded-lg flex items-center justify-center font-bold text-xs shrink-0">
                        G
                      </div>
                      <div>
                        <h5 className="font-extrabold text-xs text-gray-900 m-0">Submitted GCash Payment Proof</h5>
                        <p className="text-[10px] text-gray-500 m-0">Uploaded receipt must match the expected total</p>
                      </div>
                    </div>
                    {selectedOrder.receiptUrl ? (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                        <Check size={11} /> Proof Attached
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
                        No Proof
                      </span>
                    )}
                  </div>

                  {selectedOrder.receiptUrl && (
                    <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-2.5 sm:p-3 rounded-xl border border-blue-100 shadow-2xs">
                      <div 
                        onClick={() => setShowReceiptImageModal(true)}
                        className="w-full sm:w-20 h-24 sm:h-20 bg-gray-100 rounded-xl overflow-hidden border border-gray-200 relative cursor-pointer group shrink-0"
                        title="Click to view full size receipt"
                      >
                        <img 
                          src={selectedOrder.receiptUrl} 
                          alt="GCash Receipt Proof" 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform" 
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                          <ZoomIn size={18} />
                        </div>
                      </div>

                      <div className="flex-1 flex flex-col gap-1 min-w-0 text-xs w-full">
                        <span className="font-bold text-gray-900">Uploaded GCash Receipt Screenshot</span>
                        <span className="text-[11px] text-gray-500">
                          Verify transaction amount of <strong>₱{selectedOrder.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowReceiptImageModal(true)}
                          className="self-start mt-1 px-3 py-1 bg-blue-50 hover:bg-blue-100 text-[#005ce6] text-xs font-bold rounded-lg border border-blue-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Eye size={13} />
                          <span>View Full Size GCash Receipt</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedOrder.staffMessage && (
                    <div className="text-[11px] bg-white/80 p-2 rounded-lg border border-blue-100 text-gray-700">
                      <strong>Customer Note:</strong> {selectedOrder.staffMessage}
                    </div>
                  )}
                </div>
              )}

              {/* ACTION BUTTONS: Payment Verification vs Physical Handover */}
              {selectedOrder.status !== 'Paid' && selectedOrder.status !== 'Completed' ? (
                <div className="flex flex-col gap-2 pt-1">
                  
                  {/* GCash order action buttons (Verify Payment vs Reject Payment) */}
                  {(selectedOrder.receiptUrl || selectedOrder.paymentType?.toLowerCase().includes('gcash') || selectedOrder.status === 'For Verification') ? (
                    <div className="flex flex-col sm:flex-row gap-2 sm:gap-2.5">
                      <button
                        type="button"
                        onClick={handleConfirmVerification}
                        disabled={verifying || rejecting}
                        className="w-full sm:flex-1 py-3 sm:py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 border-none cursor-pointer disabled:opacity-50"
                      >
                        {verifying ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={16} />
                        )}
                        <span>Verify Payment & Issue Receipt</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOrderToReject(selectedOrder);
                          setRejectionReasonInput('Payment receipt does not match expected amount or is invalid.');
                          setShowRejectDialog(true);
                        }}
                        disabled={verifying || rejecting}
                        className="w-full sm:w-auto px-4 sm:px-5 py-2.5 sm:py-3.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle size={15} />
                        <span>Reject Receipt</span>
                      </button>
                    </div>
                  ) : selectedOrder.isExpired ? (
                    /* Expired Cash on Pickup: Override Verification vs Reject */
                    <div className="flex flex-col sm:flex-row gap-2 sm:gap-2.5">
                      <button
                        type="button"
                        onClick={handleConfirmVerification}
                        disabled={verifying || rejecting}
                        className="w-full sm:flex-1 py-3 sm:py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs sm:text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 border-none cursor-pointer disabled:opacity-50"
                      >
                        {verifying ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={16} />
                        )}
                        <span>Override & Confirm Payment</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOrderToReject(selectedOrder);
                          setRejectionReasonInput('Reservation expired without customer claim.');
                          setShowRejectDialog(true);
                        }}
                        disabled={verifying || rejecting}
                        className="w-full sm:w-auto px-4 sm:px-5 py-2.5 sm:py-3.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle size={15} />
                        <span>Reject Expired Order</span>
                      </button>
                    </div>
                  ) : (
                    /* Cash on Pickup Verification button */
                    <button
                      onClick={handleConfirmVerification}
                      disabled={verifying}
                      className="w-full py-3 sm:py-3.5 bg-[#bd00ff] hover:bg-[#9c00d6] text-white font-extrabold text-xs sm:text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 border-none cursor-pointer disabled:opacity-50"
                    >
                      {verifying ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={16} />
                      )}
                      <span>Confirm Cash Payment & Unlock Receipt</span>
                    </button>
                  )}
                </div>
              ) : selectedOrder.status === 'Paid' ? (
                /* ORDER IS PAID & READY FOR PICKUP: Hand Over Device & Record IMEI */
                <div className="flex flex-col gap-2.5 pt-2 border-t border-purple-100">
                  <div className="p-2.5 sm:p-3 bg-purple-50 rounded-xl border border-purple-200 flex flex-col xs:flex-row items-start xs:items-center justify-between gap-1.5 text-xs">
                    <span className="font-semibold text-purple-900">
                      Customer is in-store to claim device?
                    </span>
                    <span className="font-black text-purple-700 uppercase text-[10px] bg-white px-2 py-0.5 rounded border border-purple-200 shrink-0">
                      Physical Handover
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={completingPickup}
                    onClick={handleCompletePickup}
                    className="w-full py-3.5 sm:py-4 bg-gradient-to-r from-[#BF00FF] to-[#4B0082] hover:opacity-95 text-white font-black text-xs sm:text-sm rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 border-none cursor-pointer disabled:opacity-60"
                  >
                    {completingPickup ? (
                      <Loader2 size={16} className="animate-spin shrink-0" />
                    ) : (
                      <CheckCircle2 size={16} className="shrink-0" />
                    )}
                    <span className="text-center">
                      {completingPickup ? 'Completing Pickup...' : 'Confirm Pickup & Hand Over Device'}
                    </span>
                  </button>
                </div>
              ) : (
                /* ORDER IS COMPLETED */
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-center gap-2 text-emerald-800 font-bold text-xs">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>Pickup completed and physical unit handed over to customer.</span>
                </div>
              )}
            </div>
          ) : (
            /* List of Reservations */
            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1">
                {filteredReservations.length > 0 ? `In-Store Reservations (${filteredReservations.length})` : 'No Reservations Found'}
              </span>

              {filteredReservations.length === 0 ? (
                <div className="p-8 text-center text-gray-400 flex flex-col items-center justify-center gap-2">
                  <Package size={36} strokeWidth={1.5} />
                  <p className="text-sm font-semibold">
                    {selectedDate 
                      ? `No reservations found for ${new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}.` 
                      : 'No reservations match the selected filter.'}
                  </p>
                  <p className="text-xs text-gray-400">
                    {selectedDate 
                      ? 'Try selecting "All Dates" or picking a different date on the calendar.' 
                      : 'Ask the customer for their full name, phone number, or show their order screenshot.'}
                  </p>
                  {selectedDate && (
                    <button
                      type="button"
                      onClick={() => { setSelectedDate(''); setCurrentPage(1); }}
                      className="mt-1 px-3 py-1.5 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg cursor-pointer transition-colors"
                    >
                      Show All Dates
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-2.5">
                    {currentReservations.map((resItem) => {
                      const isCompleted = resItem.status === 'Completed';
                      const isPaid = resItem.status === 'Paid';
                      const isGcash = resItem.paymentType?.toLowerCase().includes('gcash') || Boolean(resItem.receiptUrl) || resItem.status === 'For Verification';
                      const isForVerification = resItem.status === 'For Verification';

                      return (
                        <div
                          key={resItem.id}
                          onClick={() => handleSelectOrder(resItem)}
                          className={`p-3 sm:p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5 sm:gap-3 ${
                            isCompleted
                              ? 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-300'
                              : isPaid
                              ? 'bg-gray-50 border-gray-200 opacity-75'
                              : isForVerification
                              ? 'bg-blue-50/50 border-blue-200 hover:border-[#005ce6] hover:shadow-md'
                              : resItem.status === 'Rejected'
                              ? 'bg-rose-50/40 border-rose-200'
                              : resItem.isExpired
                              ? 'bg-rose-50/40 border-rose-200'
                              : 'bg-white border-purple-100 hover:border-[#bd00ff] hover:shadow-md'
                          }`}
                        >
                          <div className="flex-1 min-w-0 w-full">
                            <div className="flex items-center gap-1.5 sm:gap-2 mb-1 flex-wrap">
                              <span className="font-mono font-bold text-xs text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                                {resItem.referenceId}
                              </span>
                              <span className="font-bold text-sm text-gray-900 truncate">
                                {resItem.user.name || 'Customer'}
                              </span>
                              {resItem.user.phone && (
                                <span className="text-xs text-gray-500 font-medium truncate">
                                  ({resItem.user.phone})
                                </span>
                              )}
                              {resItem.createdAt && (
                                <span className="text-[11px] text-gray-400 flex items-center gap-1 font-medium ml-auto sm:ml-0">
                                  <Calendar size={11} className="text-gray-400" />
                                  {new Date(resItem.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-600 m-0 truncate">
                              {resItem.device.name} (Qty: {resItem.quantity}) {formatVariations(resItem.variations) ? `• ${formatVariations(resItem.variations)}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-purple-100/60">
                            <div className="text-left sm:text-right">
                              <span className="font-black text-sm text-black block">
                                ₱{resItem.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                              {isCompleted ? (
                                <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded flex items-center justify-start sm:justify-end gap-1">
                                  <Check size={11} strokeWidth={3} /> COMPLETED
                                </span>
                              ) : isPaid ? (
                                <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                  VERIFIED
                                </span>
                              ) : isForVerification ? (
                                <span className="text-[10px] font-black text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                                  GCASH VERIFICATION
                                </span>
                              ) : resItem.status === 'Rejected' ? (
                                <span className="text-[10px] font-black text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">
                                  REJECTED
                                </span>
                              ) : !resItem.isExpired ? (
                                <span className="text-[10px] font-black text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                                  CASH PENDING
                                </span>
                              ) : (
                                <span className="text-[10px] font-black text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">
                                  EXPIRED
                                </span>
                              )}
                            </div>

                            {isCompleted ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectOrder(resItem);
                                }}
                                className="px-3 py-1.5 font-bold text-xs rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 cursor-pointer shadow-xs transition-all flex items-center gap-1"
                              >
                                <span>Details</span>
                              </button>
                            ) : isPaid ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectOrder(resItem);
                                }}
                                className="px-3 py-1.5 font-bold text-xs rounded-xl border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 cursor-pointer shadow-xs transition-all"
                              >
                                <span>View</span>
                              </button>
                            ) : resItem.isExpired ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOrderToReject(resItem);
                                    setRejectionReasonInput('Reservation expired without customer claim.');
                                    setShowRejectDialog(true);
                                  }}
                                  className="px-2.5 sm:px-3 py-1.5 font-bold text-xs rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer shadow-xs transition-all flex items-center gap-1"
                                >
                                  <XCircle size={13} />
                                  <span>Reject</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectOrder(resItem);
                                  }}
                                  className="px-3 sm:px-3.5 py-1.5 font-bold text-xs rounded-xl border-none cursor-pointer shadow-sm transition-all text-white bg-rose-600 hover:bg-rose-700"
                                >
                                  Verify
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectOrder(resItem);
                                }}
                                className={`px-3 sm:px-3.5 py-1.5 font-bold text-xs rounded-xl border-none cursor-pointer shadow-sm transition-all text-white ${
                                  isForVerification
                                    ? 'bg-[#005ce6] hover:bg-[#0047b3]'
                                    : 'bg-[#bd00ff] hover:bg-[#9c00d6]'
                                }`}
                              >
                                {isForVerification ? 'Verify GCash' : 'Verify'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination Controls */}
                  {totalPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 pt-3 border-t border-purple-100 mt-2 px-1">
                      <span className="text-[11px] sm:text-xs font-semibold text-gray-500 text-center sm:text-left">
                        Showing <strong className="text-gray-900">{startIndex + 1}</strong> to <strong className="text-gray-900">{Math.min(endIndex, filteredReservations.length)}</strong> of <strong className="text-gray-900">{filteredReservations.length}</strong> reservations
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                          disabled={safeCurrentPage === 1}
                          className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-purple-200 bg-white text-xs font-bold text-purple-700 hover:bg-purple-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-2xs flex items-center gap-1"
                        >
                          <ChevronLeft size={14} />
                          <span className="hidden xs:inline">Previous</span>
                        </button>

                        <div className="flex items-center gap-1">
                          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                            <button
                              key={pageNum}
                              type="button"
                              onClick={() => setCurrentPage(pageNum)}
                              className={`w-7 h-7 rounded-lg text-xs font-bold transition-all border-none cursor-pointer flex items-center justify-center ${
                                safeCurrentPage === pageNum
                                  ? 'bg-[#bd00ff] text-white shadow-sm'
                                  : 'bg-gray-100 text-gray-700 hover:bg-purple-100 hover:text-purple-900'
                              }`}
                            >
                              {pageNum}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                          disabled={safeCurrentPage === totalPages}
                          className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-purple-200 bg-white text-xs font-bold text-purple-700 hover:bg-purple-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-2xs flex items-center gap-1"
                        >
                          <span className="hidden xs:inline">Next</span>
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className={`p-2.5 sm:p-3 bg-gray-50 border-t border-gray-100 flex items-center gap-2 shrink-0 ${selectedOrder ? 'justify-between' : 'justify-end'}`}>
          {selectedOrder && (
            <button
              type="button"
              onClick={() => {
                setSelectedOrder(null);
                setShowRejectDialog(false);
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-bold text-xs rounded-xl cursor-pointer transition-all"
            >
              <ChevronLeft size={15} />
              <span>Back to Orders</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`${selectedOrder ? 'px-5' : 'w-full sm:w-auto px-5'} py-2.5 sm:py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold text-xs rounded-xl border-none cursor-pointer transition-all text-center`}
          >
            Close
          </button>
        </div>

      </div>

      {/* Enlarged GCash Receipt Modal for Cashier */}
      {showReceiptImageModal && selectedOrder?.receiptUrl && (
        <div 
          className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setShowReceiptImageModal(false)}
        >
          <div 
            className="bg-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 max-w-xl w-full shadow-2xl border border-gray-100 flex flex-col items-center gap-3 relative animate-in zoom-in-95 duration-150 max-h-[94dvh] sm:max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between w-full pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <div className="w-8 h-8 bg-blue-100 text-[#005ce6] rounded-xl flex items-center justify-center font-black text-sm shrink-0">
                  G
                </div>
                <div className="min-w-0">
                  <h4 className="font-extrabold text-xs sm:text-sm text-gray-900 m-0 truncate">GCash Receipt Verification View</h4>
                  <p className="text-[10px] text-gray-400 m-0 truncate">Order: {selectedOrder.referenceId} • Amount: ₱{selectedOrder.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReceiptImageModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors cursor-pointer border-none bg-transparent shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="w-full flex-1 overflow-auto flex items-center justify-center bg-gray-50 rounded-2xl p-2 max-h-[60vh] sm:max-h-[65vh]">
              <img
                src={selectedOrder.receiptUrl}
                alt="Submitted GCash Receipt Proof"
                className="max-w-full max-h-[55vh] sm:max-h-[60vh] object-contain rounded-xl shadow-xs"
              />
            </div>

            <div className="flex items-center justify-between w-full pt-1 text-xs">
              <span className="font-semibold text-gray-600 truncate mr-2">
                Customer: {selectedOrder.user.name || 'Customer'}
              </span>
              <button
                type="button"
                onClick={() => setShowReceiptImageModal(false)}
                className="px-4 py-2 bg-gray-900 hover:bg-black text-white rounded-xl font-bold cursor-pointer transition-colors border-none text-xs shrink-0"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rejection Form Dialog Modal */}
      {showRejectDialog && (
        <div 
          className="fixed inset-0 z-[65] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => { setShowRejectDialog(false); setOrderToReject(null); }}
        >
          <div 
            className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 max-w-md w-full shadow-2xl border border-gray-100 flex flex-col gap-3 relative animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <XCircle size={18} />
                </div>
                <div className="min-w-0">
                  <h4 className="font-extrabold text-xs sm:text-sm text-gray-900 m-0 truncate">
                    {(orderToReject || selectedOrder)?.isExpired ? 'Reject Expired Reservation' : 'Reject Order Reservation'}
                  </h4>
                  <p className="text-[10px] text-gray-400 m-0 truncate">
                    Order: {(orderToReject || selectedOrder)?.referenceId} • Customer: {(orderToReject || selectedOrder)?.user.name || 'Customer'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setShowRejectDialog(false); setOrderToReject(null); }}
                className="p-1.5 text-gray-400 hover:text-gray-600 bg-transparent border-none cursor-pointer rounded-lg shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-gray-600 m-0 leading-relaxed">
              {(orderToReject || selectedOrder)?.isExpired 
                ? 'This reservation has expired. Rejecting it will cancel the order and immediately remove it from your in-store reservations queue.'
                : 'Please specify the reason for rejection. This order will be cancelled and removed from your queue.'}
            </p>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-gray-700">Reason for Rejection / Cancellation:</label>
              <textarea
                rows={3}
                value={rejectionReasonInput}
                onChange={(e) => setRejectionReasonInput(e.target.value)}
                placeholder="Reason for cancellation..."
                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-rose-500 focus:bg-white resize-none font-medium text-gray-900 transition-all"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                disabled={rejecting}
                onClick={() => { setShowRejectDialog(false); setOrderToReject(null); }}
                className="w-full sm:w-auto px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl border-none cursor-pointer transition-colors text-center"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rejecting}
                onClick={handleRejectPayment}
                className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors shadow-sm"
              >
                {rejecting ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={14} />}
                <span>Reject & Remove Order</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
