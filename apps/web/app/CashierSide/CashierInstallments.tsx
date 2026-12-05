"use client";

import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Search,
  RefreshCw,
  Eye,
  Clock,
  CheckCircle2,
  XCircle,
  Phone,
  Smartphone,
  Building2,
  ChevronLeft,
  ChevronRight,
  FileText,
  User,
  Loader2,
  X
} from 'lucide-react';
import { useBranch } from '../../context/BranchContext';
import InstallmentApplicantDetailsModal from '../../components/AdminSide/InstallmentApplicantDetailsModal';

interface InstallmentApplication {
  id: string;
  customerId?: string | null;
  customerName: string;
  customerAge: number;
  customerPhone: string;
  validIdUrl: string;
  validIdBackUrl?: string | null;
  provider: string;
  deviceId?: string | null;
  deviceName: string;
  branch: string;
  status: string;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export default function CashierInstallments() {
  const { userBranch } = useBranch();
  const activeBranch = userBranch || 'Tagoloan';

  const [applications, setApplications] = useState<InstallmentApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<'all' | 'Skyro' | 'Home Credit'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Pending' | 'Contacted' | 'Approved' | 'Declined'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const itemsPerPage = 8;

  const [selectedApplicant, setSelectedApplicant] = useState<InstallmentApplication | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchApplications = async (page = currentPage) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(itemsPerPage));
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (providerFilter !== 'all') params.set('provider', providerFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const res = await fetch(`/api/admin/installment-applications?${params.toString()}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        setApplications(Array.isArray(data.applications) ? data.applications : []);
        setTotalPages(Math.max(1, data.totalPages || 1));
        setTotalCount(data.totalCount || 0);
        setPendingCount(data.pendingCount || 0);
      } else {
        setApplications([]);
      }
    } catch (err) {
      console.error('Failed to fetch installment applications:', err);
      setApplications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchApplications(currentPage);
    }, 200);
    return () => clearTimeout(timer);
  }, [currentPage, searchQuery, providerFilter, statusFilter, activeBranch]);

  const handleStatusChange = async (appId: string, newStatus: string) => {
    setIsUpdatingStatus(true);
    try {
      const res = await fetch(`/api/admin/installment-applications/${appId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        setApplications((prev) =>
          prev.map((a) => (a.id === appId ? { ...a, status: newStatus } : a))
        );
        setSelectedApplicant((prev) =>
          prev && prev.id === appId ? { ...prev, status: newStatus } : prev
        );
        window.dispatchEvent(new Event('installmentsUpdated'));
        setToastMessage(
          newStatus === 'Approved'
            ? 'Application APPROVED! Customer has been notified.'
            : newStatus === 'Declined'
              ? 'Application marked as Declined. Customer has been notified.'
              : `Application status updated to ${newStatus}.`
        );
        setTimeout(() => setToastMessage(null), 4000);
        fetchApplications(currentPage);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to update application status');
      }
    } catch (err) {
      console.error('Error updating installment status:', err);
      alert('Network error while updating status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 size={12} />
            Approved
          </span>
        );
      case 'Declined':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle size={12} />
            Declined
          </span>
        );
      case 'Contacted':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
            <Phone size={12} />
            Contacted
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200">
            <Clock size={12} />
            Pending
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col gap-5 w-full font-['Inter'] pb-10">
      {/* Header Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 shadow-sm border border-purple-100/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-100 text-[#8b00cc] flex items-center justify-center shrink-0 shadow-xs">
            <CreditCard size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 uppercase tracking-wide m-0">
                Installment Applications
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-[#8b00cc] border border-purple-200">
                <Building2 size={12} />
                {activeBranch} Branch
              </span>
              {pendingCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                  {pendingCount} Pending
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-gray-500 font-medium m-0 mt-0.5">
              Review Skyro &amp; Home Credit requirements, verify &amp; download customer valid IDs, and approve or decline applications.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchApplications(currentPage)}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#8b00cc] font-bold text-xs border border-purple-200 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Feedback Toast */}
      {toastMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-bold flex items-center justify-between gap-3 shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-emerald-700 hover:text-emerald-950 bg-transparent border-none cursor-pointer p-1"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Main Content Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 shadow-sm border border-purple-100/90 flex flex-col gap-5">
        {/* Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-purple-100/80">
          {/* Provider Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            {(['all', 'Skyro', 'Home Credit'] as const).map((prov) => {
              const isActive = providerFilter === prov;
              return (
                <button
                  key={prov}
                  type="button"
                  onClick={() => {
                    setProviderFilter(prov);
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    isActive
                      ? prov === 'Skyro'
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : prov === 'Home Credit'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                          : 'bg-[#8b00cc] text-white border-[#8b00cc] shadow-xs'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-purple-50 hover:border-purple-200'
                  }`}
                >
                  {prov === 'all' ? 'All Providers' : prov}
                </button>
              );
            })}
          </div>

          {/* Search & Status Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search customer, phone, device..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-purple-200 bg-white text-xs sm:text-sm font-medium text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-purple-200 focus:border-[#8b00cc]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              className="px-3.5 py-2 rounded-xl border border-purple-200 bg-white text-xs sm:text-sm font-bold text-gray-800 outline-none focus:border-[#8b00cc] cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Contacted">Contacted</option>
              <option value="Approved">Approved</option>
              <option value="Declined">Declined</option>
            </select>
          </div>
        </div>

        {/* Applications List */}
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-gray-500">
            <Loader2 size={32} className="text-[#8b00cc] animate-spin" />
            <span className="text-sm font-semibold">Loading installment applications...</span>
          </div>
        ) : applications.length === 0 ? (
          <div className="py-16 text-center bg-purple-50/40 rounded-2xl border border-dashed border-purple-200 flex flex-col items-center justify-center gap-2">
            <FileText size={36} className="text-purple-300" />
            <h3 className="text-base font-bold text-gray-800 m-0">No installment applications found</h3>
            <p className="text-xs text-gray-500 m-0 max-w-sm">
              Customer Skyro and Home Credit applications for {activeBranch} Branch will appear here for review and ID verification.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {applications.map((app) => {
              const isSkyro = app.provider?.toLowerCase().includes('skyro');
              return (
                <div
                  key={app.id}
                  onClick={() => setSelectedApplicant(app)}
                  className="p-4 sm:p-5 rounded-2xl border border-purple-100/90 hover:border-purple-300 bg-white hover:bg-purple-50/20 shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {/* ID Thumbnail Preview */}
                    <div className="w-16 h-12 rounded-xl overflow-hidden border border-purple-200 bg-gray-50 shrink-0 flex items-center justify-center">
                      {app.validIdUrl ? (
                        <img src={app.validIdUrl} alt="Valid ID" className="w-full h-full object-cover" />
                      ) : (
                        <FileText size={18} className="text-purple-400" />
                      )}
                    </div>

                    <div className="flex flex-col gap-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-sm sm:text-base text-gray-900 truncate">
                          {app.customerName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                            isSkyro
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {app.provider}
                        </span>
                        {getStatusBadge(app.status)}
                      </div>

                      <div className="flex items-center gap-3 flex-wrap text-xs text-gray-600 font-medium">
                        <span className="inline-flex items-center gap-1 font-bold text-gray-800">
                          <Smartphone size={13} className="text-[#8b00cc]" />
                          {app.deviceName}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Phone size={12} className="text-gray-400" />
                          {app.customerPhone}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <User size={12} className="text-gray-400" />
                          Age {app.customerAge}
                        </span>
                      </div>

                      <div className="text-[11px] text-gray-400 font-medium flex items-center gap-1.5">
                        <Clock size={11} />
                        <span>Submitted {formatDate(app.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div
                    className="flex items-center gap-2 shrink-0 self-end md:self-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedApplicant(app)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] hover:brightness-105 text-white font-bold text-xs shadow-xs cursor-pointer border-none transition-all"
                    >
                      <Eye size={14} />
                      <span>View &amp; Verify</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Consistent Pagination Bar */}
        {!loading && totalCount > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-purple-100">
            <span className="text-xs font-semibold text-gray-500">
              Showing {(currentPage - 1) * itemsPerPage + 1}–{Math.min(currentPage * itemsPerPage, totalCount)} of {totalCount} applications
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-purple-100 bg-white text-gray-700 font-bold text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-purple-50"
              >
                <ChevronLeft size={14} />
                <span>Back</span>
              </button>
              <span className="px-3 py-1.5 rounded-xl bg-purple-50 text-purple-900 font-bold text-xs border border-purple-100">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-purple-100 bg-white text-gray-700 font-bold text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-purple-50"
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Full Applicant Details + ID Viewer & Download Modal */}
      <InstallmentApplicantDetailsModal
        isOpen={Boolean(selectedApplicant)}
        applicant={selectedApplicant}
        onClose={() => setSelectedApplicant(null)}
        onStatusChange={handleStatusChange}
        isUpdatingStatus={isUpdatingStatus}
      />
    </div>
  );
}

