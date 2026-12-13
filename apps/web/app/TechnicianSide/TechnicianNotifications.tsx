"use client";

import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  Wrench,
  RefreshCw,
  CheckCircle2,
  Package,
  History,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AppPagination } from '../../components/ui/pagination';
import { FadeArc } from '../../components/ui/FadeArc';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  branch?: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationVisualMeta {
  badgeLabel: string;
  badgeClass: string;
  iconBg: string;
  unreadRowClass: string;
  icon: 'completed' | 'wrench' | 'parts' | 'bell';
  targetRoute: string;
  actionLabel: string;
  actionVariant: 'primary' | 'emerald' | 'amber';
}

function getNotificationMeta(n: NotificationItem): NotificationVisualMeta {
  const titleLower = (n.title || '').toLowerCase();
  const msgLower = (n.message || '').toLowerCase();
  const typeUpper = (n.type || '').toUpperCase();

  const isParts =
    typeUpper.includes('STOCK') ||
    typeUpper.includes('SPARE_PART') ||
    titleLower.includes('spare part') ||
    msgLower.includes('spare part');

  const isCompleted =
    msgLower.includes('updated to "completed"') ||
    titleLower.includes('completed') ||
    msgLower.includes('ready for pickup');

  const isDiagnostic =
    msgLower.includes('diagnostic') || titleLower.includes('diagnostic');

  const isAssigned =
    titleLower.includes('assigned') ||
    titleLower.includes('new repair') ||
    typeUpper === 'REPAIR_REQUEST';

  if (isParts) {
    return {
      badgeLabel: 'SPARE PARTS',
      badgeClass: 'bg-amber-100 text-amber-800',
      iconBg: !n.isRead ? 'bg-amber-500' : 'bg-gray-400',
      unreadRowClass: 'bg-amber-50/40 hover:bg-amber-50/60 border-l-4 border-l-amber-500',
      icon: 'parts',
      targetRoute: '/technician/inventory',
      actionLabel: 'View Spare Parts',
      actionVariant: 'amber',
    };
  }

  if (isCompleted) {
    const isReady = msgLower.includes('ready for pickup');
    return {
      badgeLabel: isReady ? 'READY FOR PICKUP' : 'COMPLETED',
      badgeClass: 'bg-emerald-100 text-emerald-700',
      iconBg: !n.isRead ? 'bg-emerald-600' : 'bg-emerald-500/75',
      unreadRowClass: 'bg-emerald-50/40 hover:bg-emerald-50/60 border-l-4 border-l-emerald-500',
      icon: 'completed',
      targetRoute: isReady ? '/technician/monitoring' : '/technician/history',
      actionLabel: isReady ? 'View in Gadget Repair' : 'View History',
      actionVariant: 'emerald',
    };
  }

  if (isAssigned) {
    return {
      badgeLabel: 'NEW ASSIGNMENT',
      badgeClass: 'bg-purple-100 text-[#7e22ce]',
      iconBg: !n.isRead ? 'bg-gradient-to-tr from-[#7a00b3] to-[#bd00ff]' : 'bg-gray-400',
      unreadRowClass: 'bg-purple-50/60 hover:bg-purple-100/50 border-l-4 border-l-[#8b00cc]',
      icon: 'wrench',
      targetRoute: '/technician/monitoring',
      actionLabel: 'View in Gadget Repair',
      actionVariant: 'primary',
    };
  }

  if (isDiagnostic) {
    return {
      badgeLabel: 'DIAGNOSTIC',
      badgeClass: 'bg-blue-100 text-blue-700',
      iconBg: !n.isRead ? 'bg-blue-600' : 'bg-gray-400',
      unreadRowClass: 'bg-blue-50/40 hover:bg-blue-50/60 border-l-4 border-l-blue-500',
      icon: 'wrench',
      targetRoute: '/technician/monitoring',
      actionLabel: 'View in Gadget Repair',
      actionVariant: 'primary',
    };
  }

  return {
    badgeLabel: 'PROGRESS UPDATE',
    badgeClass: 'bg-purple-100 text-[#5c0099]',
    iconBg: !n.isRead ? 'bg-[#5c0099]' : 'bg-gray-400',
    unreadRowClass: 'bg-purple-50/50 hover:bg-purple-50 border-l-4 border-l-[#bd00ff]',
    icon: typeUpper.includes('REPAIR') || titleLower.includes('repair') ? 'wrench' : 'bell',
    targetRoute: '/technician/monitoring',
    actionLabel: 'View in Gadget Repair',
    actionVariant: 'primary',
  };
}

export default function TechnicianNotifications() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Pagination states (10 items per page)
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const itemsPerPage = 10;

  const showFeedback = (msg: string) => {
    setFeedbackMessage(msg);
    setTimeout(() => setFeedbackMessage(null), 3500);
  };

  const fetchNotifications = useCallback(
    async (pageToFetch: number, showInitialLoader = false) => {
      if (showInitialLoader) setLoading(true);
      try {
        const res = await fetch(`/api/notifications?page=${pageToFetch}&limit=${itemsPerPage}`);
        const data = await res.json();
        if (data && Array.isArray(data.notifications)) {
          setNotifications(data.notifications);
          setUnreadCount(data.unreadCount || 0);
          setTotalPages(data.totalPages || 1);
          setTotalCount(data.totalCount || 0);
        } else if (Array.isArray(data)) {
          setNotifications(data);
          setUnreadCount(data.filter((n: any) => !n.isRead).length);
          setTotalPages(Math.ceil(data.length / itemsPerPage) || 1);
          setTotalCount(data.length);
        }
      } catch (err) {
        console.error('Failed to load notifications:', err);
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchNotifications(currentPage, notifications.length === 0 && loading);
    const interval = setInterval(() => fetchNotifications(currentPage, false), 10000);
    return () => clearInterval(interval);
  }, [currentPage, fetchNotifications]);

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleMarkAsRead = async (id: string, showToast = true) => {
    try {
      const res = await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'READ' }),
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
        setUnreadCount((prev) => Math.max(0, prev - 1));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('notificationsUpdated'));
        }
        if (showToast) showFeedback('Marked notification as read');
      }
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('notificationsUpdated'));
        }
        showFeedback('All notifications marked as read');
      }
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-6 w-full h-[60vh] justify-center items-center">
        <FadeArc className="w-12 h-12 text-[#8b00cc]" />
        <p className="text-gray-500 font-medium tracking-wide">Loading Notifications...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 w-full p-3.5 sm:p-4 md:p-8 font-['Inter']">
      {feedbackMessage && (
        <div className="bg-emerald-600 text-white font-bold px-6 py-4 rounded-xl shadow-lg flex items-center justify-between transition-all duration-300 animate-in fade-in slide-in-from-top-4">
          <span className="text-sm tracking-wide">{feedbackMessage}</span>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="text-white hover:text-gray-200 bg-transparent border-none outline-none font-black ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white/95 backdrop-blur-md p-5 sm:p-6 rounded-2xl border border-purple-500/15 shadow-[0_8px_32px_rgba(0,0,0,0.05)] flex justify-between items-center flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-purple-100 text-[#5c0099] shrink-0">
            <Bell size={24} />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-[#111] uppercase tracking-wide m-0">
              System Notifications
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-gray-500 m-0 mt-0.5">
              {unreadCount > 0
                ? `You have ${unreadCount} unread repair alert${unreadCount !== 1 ? 's' : ''}`
                : "You're all caught up with your repair alerts"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIsRefreshing(true);
              fetchNotifications(currentPage, false);
            }}
            title="Refresh"
            className="p-2.5 bg-gray-50 hover:bg-gray-100 text-gray-600 font-bold rounded-xl border border-gray-200 transition-all cursor-pointer shadow-sm"
          >
            <RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} />
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="px-4 py-2 bg-purple-50 hover:bg-purple-100 text-[#5c0099] font-bold text-xs rounded-xl border border-purple-200 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <CheckCheck size={16} />
              <span>Mark All as Read</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified Notification Feed Card */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-purple-500/15 shadow-[0_8px_32px_rgba(0,0,0,0.05)] overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center gap-4 text-gray-400">
            <Bell size={48} strokeWidth={1} />
            <p className="text-base sm:text-lg font-medium m-0">
              No notifications yet. Everything is in good order!
            </p>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-gray-100">
            {notifications.map((n) => {
              const meta = getNotificationMeta(n);
              const cleanBranch = n.branch ? n.branch.replace(/ branch/i, '').trim() : '';

              return (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.isRead) handleMarkAsRead(n.id, false);
                    router.push(meta.targetRoute);
                  }}
                  className={`p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 transition-colors cursor-pointer ${
                    !n.isRead ? meta.unreadRowClass : 'bg-white hover:bg-gray-50/80'
                  }`}
                >
                  {/* Circular Avatar */}
                  <div
                    className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center shadow-sm ${meta.iconBg}`}
                  >
                    {meta.icon === 'completed' ? (
                      <CheckCircle2 size={20} className="text-white" />
                    ) : meta.icon === 'parts' ? (
                      <Package size={20} className="text-white" />
                    ) : meta.icon === 'wrench' ? (
                      <Wrench size={20} className="text-white" />
                    ) : (
                      <Bell size={20} className="text-white" />
                    )}
                  </div>

                  {/* Notification Content */}
                  <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm sm:text-[15px] font-bold text-gray-900 m-0">
                        {n.title}
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${meta.badgeClass}`}
                      >
                        {meta.badgeLabel}
                      </span>
                      {cleanBranch && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-700">
                          {cleanBranch}
                        </span>
                      )}
                      {!n.isRead && (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"
                          title="Unread"
                        />
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-gray-600 m-0 leading-relaxed">
                      {n.message}
                    </p>

                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-purple-700/80 bg-purple-50/70 px-2.5 py-1 rounded-full w-fit">
                        <Clock size={12} />
                        {new Date(n.createdAt).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div
                    className="flex items-center gap-2 shrink-0 flex-wrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.isRead) handleMarkAsRead(n.id, false);
                        router.push(meta.targetRoute);
                      }}
                      className={`px-3.5 py-2 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-sm ${
                        meta.actionVariant === 'emerald'
                          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                          : meta.actionVariant === 'amber'
                            ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white border-none'
                      }`}
                    >
                      {meta.actionVariant === 'emerald' && meta.targetRoute === '/technician/history' ? (
                        <History size={14} />
                      ) : meta.actionVariant === 'amber' ? (
                        <Package size={14} />
                      ) : (
                        <Wrench size={14} />
                      )}
                      <span>{meta.actionLabel}</span>
                    </button>

                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkAsRead(n.id, true)}
                        className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition-all cursor-pointer border-none flex items-center gap-1"
                      >
                        <Check size={14} />
                        <span>Mark Read</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sticky Bottom Footer / Pagination Bar */}
      {totalCount > 0 && (
        <div
          className={`${
            totalPages > 1 ? 'sticky bottom-4 z-30' : ''
          } flex flex-col sm:flex-row items-center justify-between gap-2.5 bg-white/92 backdrop-blur-md px-4 sm:px-5 py-3 rounded-2xl border border-purple-200/80 shadow-[0_8px_30px_rgba(92,0,153,0.12)]`}
        >
          <span className="text-xs font-semibold text-gray-500 whitespace-nowrap shrink-0">
            Showing <span className="text-gray-900 font-bold">{totalCount === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}</span> to{' '}
            <span className="text-gray-900 font-bold">{Math.min(currentPage * itemsPerPage, totalCount)}</span> of{' '}
            <span className="text-gray-900 font-bold">{totalCount}</span> notifications
            {totalPages > 1 && (
              <>
                {' '}• Page <span className="text-gray-900 font-bold">{currentPage}</span> of{' '}
                <span className="text-gray-900 font-bold">{totalPages}</span>
              </>
            )}
          </span>

          <AppPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </div>
  );
}
