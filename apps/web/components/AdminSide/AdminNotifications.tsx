"use client";

import { useState, useEffect } from 'react';
import { Bell, Check, Clock, ShoppingCart, X, AlertTriangle, AlertCircle, Package, CheckCheck, RefreshCw, Building2, Wrench, CheckCircle2, Sparkles, FileText, CreditCard } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useBranch } from '../../context/BranchContext';
import RepairRequestReviewModal from '../Repair/RepairRequestReviewModal';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  branch?: string;
  isRead: boolean;
  createdAt: string;
}

const formatDateTime = (dateStr: string) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const datePart = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const timePart = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  return `${datePart} • ${timePart}`;
};

export default function AdminNotifications() {
  const router = useRouter();
  const { selectedBranch, isSuperAdmin } = useBranch();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [unreadCount, setUnreadCount] = useState(0);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchNotifications = async (pageToFetch = page) => {
    try {
      const branchParam = isSuperAdmin ? selectedBranch : 'all';
      const res = await fetch(`/api/notifications?page=${pageToFetch}&limit=10&branch=${encodeURIComponent(branchParam || 'all')}`);
      const data = await res.json();
      if (data && Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
        setTotalPages(data.totalPages || 1);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (error) {
      console.error('Failed to fetch admin notifications:', error);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchNotifications(page);
    const interval = setInterval(() => fetchNotifications(page), 10000);
    return () => clearInterval(interval);
  }, [page, selectedBranch]);

  useEffect(() => {
    setPage(1);
  }, [selectedBranch]);

  const handleAction = async (id: string, action: 'READ' | 'PAID' | 'UNPAID', showFeedback = true) => {
    try {
      const res = await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action })
      });
      if (res.ok) {
        const updated = await res.json();
        setNotifications(prev => 
          prev.map(n => n.id === id ? { ...n, isRead: true, title: updated.title || n.title } : n)
        );
        setUnreadCount(prev => Math.max(prev - 1, 0));
        if (showFeedback) {
          setFeedbackMessage('Notification marked as read.');
          setTimeout(() => setFeedbackMessage(null), 3000);
        }
      }
    } catch (error) {
      console.error('Failed to mark notification:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const res = await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true })
      });
      if (res.ok) {
        setNotifications(prev => 
          prev.map(n => ({ ...n, isRead: true }))
        );
        setUnreadCount(0);
        setFeedbackMessage('All notifications marked as read.');
        setTimeout(() => setFeedbackMessage(null), 3000);
      }
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const [selectedRepairRequest, setSelectedRepairRequest] = useState<any>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  const openRepairRequest = async (notif: Notification) => {
    try {
      handleAction(notif.id, 'READ', false);
      const branchParam = isSuperAdmin ? (selectedBranch || 'all') : 'all';
      const res = await fetch(`/api/monitoring?limit=50&branch=${encodeURIComponent(branchParam)}`);
      const data = await res.json();
      const reqList = Array.isArray(data) ? data : (data?.requests || []);
      
      const matched = reqList.find((r: any) => 
        (r.ownerName && notif.message.includes(r.ownerName)) || 
        (r.deviceName && notif.message.includes(r.deviceName))
      ) || reqList[0];

      if (matched) {
        setSelectedRepairRequest(matched);
        setIsReviewModalOpen(true);
      }
    } catch (err) {
      console.error('Error opening repair request from notification:', err);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'INSTALLMENT_APPLICATION':
        return <FileText size={20} className="text-white" />;
      case 'RESTOCK':
        return <Package size={20} className="text-white" />;
      case 'REPAIR_ACCEPTED':
        return <CheckCircle2 size={20} className="text-white" />;
      case 'REPAIR_REJECTED':
        return <X size={20} className="text-white" />;
      case 'SPARE_PART_USED':
        return <Wrench size={20} className="text-white" />;
      case 'REPAIR_REQUEST':
      case 'REPAIR':
        return <Wrench size={20} className="text-white" />;
      case 'STOCK_OUT':
        return <AlertTriangle size={20} className="text-white" />;
      case 'STOCK_LOW':
        return <AlertCircle size={20} className="text-white" />;
      case 'PAYMENT':
        return <ShoppingCart size={20} className="text-white" />;
      case 'NEW_PRODUCT':
        return <Sparkles size={20} className="text-white" />;
      default:
        return <Bell size={20} className="text-white" />;
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-6 w-full h-[60vh] justify-center items-center">
        <div className="w-12 h-12 border-4 border-purple-200 border-t-[#5c0099] rounded-full animate-spin"></div>
        <p className="text-gray-500 font-medium tracking-wide">Loading Notifications...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 w-full font-['Inter']">
      {feedbackMessage && (
        <div className="bg-emerald-600 text-white font-bold px-6 py-4 rounded-xl shadow-lg flex items-center justify-between transition-all duration-300 animate-in fade-in slide-in-from-top-4">
          <span className="text-sm tracking-wide">{feedbackMessage}</span>
          <button onClick={() => setFeedbackMessage(null)} className="text-white hover:text-gray-200 bg-transparent border-none outline-none font-black ml-4 cursor-pointer">✕</button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white/95 backdrop-blur-md p-6 rounded-2xl border border-purple-500/15 shadow-[0_8px_32px_rgba(0,0,0,0.05)] flex justify-between items-center flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-purple-100 text-[#5c0099]">
            <Bell size={24} />
          </div>
          <div>
            <h2 className="text-2xl font-black text-[#111] uppercase tracking-wide">System Notifications</h2>
            <p className="text-sm font-semibold text-gray-500">
              {unreadCount > 0 ? `You have ${unreadCount} unread alert${unreadCount !== 1 ? 's' : ''}` : "You're all caught up with your alerts"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setIsRefreshing(true);
              fetchNotifications(page);
            }}
            title="Refresh"
            className="p-2.5 bg-gray-50 hover:bg-gray-100 text-gray-600 font-bold rounded-xl border border-gray-200 transition-all cursor-pointer shadow-sm"
          >
            <RefreshCw size={16} className={isRefreshing ? "animate-spin" : ""} />
          </button>
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="px-4 py-2 bg-purple-50 hover:bg-purple-100 text-[#5c0099] font-bold text-xs rounded-xl border border-purple-200 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <CheckCheck size={16} /> Mark All as Read
            </button>
          )}
        </div>
      </div>

      {/* Notification List */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-purple-500/15 shadow-[0_8px_32px_rgba(0,0,0,0.05)] overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center gap-4 text-gray-400">
            <Bell size={48} strokeWidth={1} />
            <p className="text-lg font-medium">No notifications yet. Everything is in good order!</p>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-gray-100">
            {notifications.map((notification) => {
              const isInstallment = notification.type === 'INSTALLMENT_APPLICATION';
              const isHomeCredit = isInstallment && (notification.title.toLowerCase().includes('home credit') || notification.message.toLowerCase().includes('home credit'));
              const isSkyro = isInstallment && (notification.title.toLowerCase().includes('skyro') || notification.message.toLowerCase().includes('skyro'));
              const isRestock = notification.type === 'RESTOCK';
              const isNewProduct = notification.type === 'NEW_PRODUCT';
              const isSparePartUsed = notification.type === 'SPARE_PART_USED';
              const isReportSubmitted = notification.type === 'REPORT_SUBMITTED';
              const isRepairAccepted = notification.type === 'REPAIR_ACCEPTED' || 
                notification.title.toLowerCase().includes('accepted') || 
                notification.message.toLowerCase().includes('has been accepted');
              const isRepairRejected = notification.type === 'REPAIR_REJECTED' || 
                notification.title.toLowerCase().includes('rejected');
              const isRepairRequest = (notification.type === 'REPAIR_REQUEST' || notification.type === 'REPAIR') && !isRepairAccepted && !isRepairRejected;
              const isStockOut = notification.type === 'STOCK_OUT';
              const isStockLow = notification.type === 'STOCK_LOW';
              const isStockAlert = isStockOut || isStockLow;

              let iconBg = !notification.isRead ? 'bg-[#5c0099]' : 'bg-gray-300';
              if (isInstallment) iconBg = !notification.isRead ? 'bg-gradient-to-tr from-[#7a00b3] to-[#bd00ff]' : 'bg-gray-400';
              else if (isSparePartUsed) iconBg = !notification.isRead ? 'bg-gradient-to-tr from-[#5c0099] to-[#bd00ff]' : 'bg-gray-400';
              else if (isReportSubmitted) iconBg = !notification.isRead ? 'bg-gradient-to-tr from-[#5c0099] to-[#9b1fe8]' : 'bg-gray-400';
              else if (isNewProduct) iconBg = !notification.isRead ? 'bg-indigo-600' : 'bg-gray-400';
              else if (isRestock) iconBg = !notification.isRead ? 'bg-emerald-600' : 'bg-gray-400';
              else if (isRepairAccepted) iconBg = 'bg-emerald-600';
              else if (isRepairRejected) iconBg = 'bg-rose-500';
              else if (isRepairRequest) iconBg = !notification.isRead ? 'bg-[#bd00ff]' : 'bg-gray-400';
              else if (isStockOut) iconBg = !notification.isRead ? 'bg-rose-500' : 'bg-gray-400';
              else if (isStockLow) iconBg = !notification.isRead ? 'bg-amber-500' : 'bg-gray-400';

              return (
                <div 
                  key={notification.id} 
                  onClick={() => {
                    if (isSparePartUsed) {
                      if (!notification.isRead) handleAction(notification.id, 'READ', false);
                      router.push('/admin/monitoring');
                      return;
                    }
                    if (isReportSubmitted) {
                      if (!notification.isRead) handleAction(notification.id, 'READ', false);
                      router.push('/admin/reports');
                      return;
                    }
                    if (isRepairRequest) openRepairRequest(notification);
                  }}
                  className={`p-6 flex flex-col sm:flex-row sm:items-center gap-4 transition-colors ${(isRepairRequest || isSparePartUsed || isReportSubmitted) ? 'cursor-pointer' : ''} ${
                    isRepairAccepted
                      ? 'bg-emerald-50/40 hover:bg-emerald-50/60 border-l-4 border-l-emerald-500'
                      : isRepairRejected
                      ? 'bg-rose-50/30 hover:bg-rose-50/50 border-l-4 border-l-rose-400'
                      : !notification.isRead 
                        ? isInstallment
                          ? 'bg-purple-50/60 hover:bg-purple-100/50 border-l-4 border-l-[#8b00cc]'
                          : isSparePartUsed
                          ? 'bg-purple-50/70 hover:bg-purple-100/60 border-l-4 border-l-[#bd00ff]'
                          : isNewProduct
                          ? 'bg-indigo-50/50 hover:bg-indigo-50/70 border-l-4 border-l-indigo-600'
                          : isRestock
                          ? 'bg-emerald-50/40 hover:bg-emerald-50/60'
                          : isRepairRequest
                          ? 'bg-purple-50/70 hover:bg-purple-100/50 border-l-4 border-l-purple-500'
                          : isStockOut 
                          ? 'bg-rose-50/40 hover:bg-rose-50/60' 
                          : isStockLow 
                            ? 'bg-amber-50/40 hover:bg-amber-50/60' 
                            : 'bg-purple-50/50 hover:bg-purple-50' 
                        : 'hover:bg-gray-50'
                  }`}
                >
                  <div className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center shadow-sm ${iconBg}`}>
                    {getIcon(notification.type)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 mb-1 flex-wrap">
                      <h3 className={`text-base font-bold truncate ${!notification.isRead ? 'text-[#111]' : 'text-gray-600'}`}>
                        {notification.title}
                      </h3>
                      {isInstallment && (
                        <span className={`shrink-0 text-xs font-black px-2.5 py-0.5 rounded-full shadow-2xs border flex items-center gap-1 ${
                          isHomeCredit
                            ? 'bg-rose-50 text-rose-700 border-rose-300'
                            : isSkyro
                              ? 'bg-sky-50 text-sky-700 border-sky-300'
                              : 'bg-purple-100 text-[#5c0099] border-purple-200'
                        }`}>
                          <CreditCard size={12} className={isHomeCredit ? 'text-rose-600' : isSkyro ? 'text-sky-600' : 'text-[#8b00cc]'} />
                          {isHomeCredit ? 'HOME CREDIT' : isSkyro ? 'SKYRO' : 'INSTALLMENT APPLICATION'}
                        </span>
                      )}
                      {isSparePartUsed && (
                        <span className="shrink-0 bg-purple-100 text-[#5c0099] text-xs font-black px-2.5 py-0.5 rounded-full shadow-sm border border-purple-300 flex items-center gap-1">
                          <Wrench size={12} className="text-[#bd00ff]" />
                          SPARE PARTS USED
                        </span>
                      )}
                      {isNewProduct && (
                        <span className="shrink-0 bg-indigo-100 text-indigo-800 text-xs font-black px-2.5 py-0.5 rounded-full shadow-sm border border-indigo-300 flex items-center gap-1">
                          <Sparkles size={12} className="text-indigo-600" />
                          NEW PRODUCT
                        </span>
                      )}
                      {isRestock && (
                        <span className="shrink-0 bg-emerald-100 text-emerald-800 text-xs font-black px-2.5 py-0.5 rounded-full shadow-sm border border-emerald-200">
                          RESTOCK
                        </span>
                      )}
                      {isRepairAccepted && (
                        <span className="shrink-0 bg-emerald-100 text-emerald-800 text-xs font-black px-2.5 py-0.5 rounded-full shadow-sm border border-emerald-300 flex items-center gap-1">
                          <CheckCircle2 size={13} className="text-emerald-700" />
                          ACCEPTED & ASSIGNED
                        </span>
                      )}
                      {isRepairRejected && (
                        <span className="shrink-0 bg-rose-100 text-rose-800 text-xs font-black px-2.5 py-0.5 rounded-full shadow-sm border border-rose-300">
                          REJECTED
                        </span>
                      )}
                      {isRepairRequest && (
                        <span className="shrink-0 bg-amber-100 text-amber-900 text-xs font-black px-2.5 py-0.5 rounded-full shadow-sm border border-amber-300 flex items-center gap-1 animate-pulse">
                          AWAITING REVIEW
                        </span>
                      )}
                      {isStockOut && (
                        <span className="shrink-0 bg-rose-100 text-rose-800 text-xs font-black px-2.5 py-0.5 rounded-full shadow-sm border border-rose-200">
                          OUT OF STOCK
                        </span>
                      )}
                      {isStockLow && (
                        <span className="shrink-0 bg-amber-100 text-amber-800 text-xs font-black px-2.5 py-0.5 rounded-full shadow-sm border border-amber-200">
                          LOW STOCK
                        </span>
                      )}
                      {notification.branch && (
                        <span className="shrink-0 bg-purple-100 text-[#5c0099] text-xs font-bold px-2 py-0.5 rounded-md border border-purple-200">
                          {notification.branch}
                        </span>
                      )}
                      {!notification.isRead && (
                        <span className="shrink-0 bg-rose-500 w-2.5 h-2.5 rounded-full shadow-sm animate-pulse"></span>
                      )}
                    </div>
                    <p className={`text-sm leading-relaxed ${!notification.isRead ? 'text-gray-800 font-medium' : 'text-gray-500'}`}>
                      {notification.message}
                    </p>
                    <div className="flex items-center gap-1.5 mt-2.5 text-xs text-gray-500 font-semibold bg-gray-50 w-max px-2.5 py-1 rounded-full border border-gray-200/60 shadow-sm">
                      <Clock size={12} className="text-[#5c0099]" />
                      <span>{formatDateTime(notification.createdAt)}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 sm:self-center" onClick={e => e.stopPropagation()}>
                    {isSparePartUsed && (
                      <Link 
                        href="/admin/monitoring"
                        onClick={() => {
                          if (!notification.isRead) handleAction(notification.id, 'READ', false);
                        }}
                        className="shrink-0 px-3.5 py-2 bg-gradient-to-r from-[#7a00b3] to-[#bd00ff] hover:from-[#5c0099] hover:to-[#a900e6] text-white font-bold text-xs rounded-xl transition-all shadow-xs hover:shadow-md flex items-center gap-1.5 no-underline cursor-pointer"
                      >
                        <Wrench size={14} /> View Device Monitoring
                      </Link>
                    )}
                    {isReportSubmitted && (
                      <Link
                        href="/admin/reports"
                        onClick={() => {
                          if (!notification.isRead) handleAction(notification.id, 'READ', false);
                        }}
                        className="shrink-0 px-3.5 py-2 bg-gradient-to-r from-[#5c0099] to-[#9b1fe8] hover:from-[#4a007a] hover:to-[#7e22ce] text-white font-bold text-xs rounded-xl transition-all shadow-xs hover:shadow-md flex items-center gap-1.5 no-underline cursor-pointer"
                      >
                        <FileText size={14} /> View Branch Reports
                      </Link>
                    )}
                    {isInstallment && (
                      <Link 
                        href="/admin/inventory?openInstallment=true"
                        onClick={() => handleAction(notification.id, 'READ', false)}
                        className="shrink-0 px-3.5 py-2 bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white font-bold text-xs rounded-xl transition-all shadow-xs hover:shadow-md flex items-center gap-1.5 no-underline cursor-pointer"
                      >
                        <FileText size={14} /> Review Application
                      </Link>
                    )}
                    {isRestock && (
                      <Link 
                        href="/admin/inventory"
                        className="shrink-0 px-3.5 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-xs rounded-lg transition-all shadow-sm flex items-center gap-1.5 no-underline border border-emerald-200"
                      >
                        <Package size={14} /> View Inventory
                      </Link>
                    )}
                    {isRepairAccepted && (
                      <Link 
                        href="/admin/monitoring"
                        className="shrink-0 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-all shadow-sm flex items-center gap-1.5 no-underline"
                      >
                        <Wrench size={14} /> View in Gadget Repair
                      </Link>
                    )}
                    {isRepairRequest && (
                      <button 
                        onClick={() => openRepairRequest(notification)}
                        className="shrink-0 px-3.5 py-2 bg-[#bd00ff] hover:bg-[#9c00d6] text-white font-bold text-xs rounded-lg transition-all shadow-sm flex items-center gap-1.5 cursor-pointer border-none"
                      >
                        <Wrench size={14} /> Review Request
                      </button>
                    )}
                    {isStockAlert && (
                      <Link 
                        href="/admin/inventory"
                        className="shrink-0 px-3.5 py-2 bg-purple-100 text-[#5c0099] hover:bg-purple-200 font-bold text-xs rounded-lg transition-all shadow-sm flex items-center gap-1.5 no-underline"
                      >
                        <Package size={14} /> Restock Device
                      </Link>
                    )}
                    {!notification.isRead && (
                      <button 
                        onClick={() => handleAction(notification.id, 'READ')}
                        className="shrink-0 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-lg transition-all shadow-sm flex items-center gap-1 cursor-pointer border-none"
                      >
                        <Check size={14} /> Mark Read
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Repair Request Review Modal */}
      <RepairRequestReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        request={selectedRepairRequest}
        onStatusChange={() => {
          fetchNotifications(page);
        }}
      />

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 mt-4 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-purple-500/15 shadow-[0_8px_32px_rgba(0,0,0,0.05)]">
          <button
            onClick={() => setPage(prev => Math.max(prev - 1, 1))}
            disabled={page === 1}
            className="px-4 py-2 bg-purple-50 text-[#5c0099] hover:bg-purple-100 disabled:opacity-50 disabled:cursor-not-allowed font-bold text-sm rounded-xl border border-purple-100 transition-all cursor-pointer select-none"
          >
            Previous
          </button>
          
          <div className="flex items-center gap-1.5 px-3">
            <span className="text-sm font-semibold text-gray-500">Page</span>
            <span className="px-3 py-1 bg-purple-100 text-[#5c0099] font-extrabold text-sm rounded-lg shadow-sm">
              {page}
            </span>
            <span className="text-sm font-semibold text-gray-500">of {totalPages}</span>
          </div>

          <button
            onClick={() => setPage(prev => Math.min(prev + 1, totalPages))}
            disabled={page === totalPages}
            className="px-4 py-2 bg-purple-50 text-[#5c0099] hover:bg-purple-100 disabled:opacity-50 disabled:cursor-not-allowed font-bold text-sm rounded-xl border border-purple-100 transition-all cursor-pointer select-none"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
