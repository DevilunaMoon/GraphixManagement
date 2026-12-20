"use client";

import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  FileDown,
  Eye,
  CheckCircle2,
  Clock,
  Search,
  RefreshCw,
  MapPin,
  Trash2,
  X,
  Wrench,
  ShoppingBag,
  Building2,
  User,
  ShieldCheck,
} from 'lucide-react';
import { useBranch } from '../../context/BranchContext';
import CustomDropdown, { DropdownOption } from '../../components/ui/CustomDropdown';
import { FadeArc } from '../../components/ui/FadeArc';

interface BranchReportItem {
  id: string;
  title: string;
  fileName: string;
  reportType: 'PRODUCT_ANALYTICS' | 'REPAIR_ANALYTICS' | string;
  branch: string;
  periodLabel: string;
  notes?: string | null;
  fileSize: number;
  status: 'Pending' | 'Reviewed' | string;
  submittedBy: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminReports() {
  const { selectedBranch, branches, isSuperAdmin } = useBranch();

  const [reports, setReports] = useState<BranchReportItem[]>([]);
  const [summary, setSummary] = useState({ totalCount: 0, pendingCount: 0, reviewedCount: 0 });
  const [loading, setLoading] = useState(true);

  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [previewReport, setPreviewReport] = useState<BranchReportItem | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (isSuperAdmin && selectedBranch) {
      setBranchFilter(selectedBranch);
    }
  }, [selectedBranch, isSuperAdmin]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (branchFilter && branchFilter !== 'all') qs.set('branch', branchFilter);
      if (typeFilter && typeFilter !== 'all') qs.set('reportType', typeFilter);
      if (statusFilter && statusFilter !== 'all') qs.set('status', statusFilter);
      if (searchQuery.trim()) qs.set('search', searchQuery.trim());

      const res = await fetch(`/api/analytics/reports?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setReports(Array.isArray(json.reports) ? json.reports : []);
        if (json.summary) setSummary(json.summary);
      }
    } catch (err) {
      console.error('Failed to fetch submitted branch reports:', err);
    } finally {
      setLoading(false);
    }
  }, [branchFilter, typeFilter, statusFilter, searchQuery]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleToggleStatus = async (report: BranchReportItem) => {
    if (!isSuperAdmin) return;
    setUpdatingId(report.id);
    const nextStatus = report.status === 'Reviewed' ? 'Pending' : 'Reviewed';
    try {
      const res = await fetch(`/api/analytics/reports/${report.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await fetchReports();
        if (previewReport?.id === report.id) {
          setPreviewReport((prev) => (prev ? { ...prev, status: nextStatus } : null));
        }
      }
    } catch (err) {
      console.error('Failed to update report status:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (report: BranchReportItem) => {
    if (!isSuperAdmin) return;
    if (!window.confirm(`Delete "${report.title}" permanently?`)) return;
    setDeletingId(report.id);
    try {
      const res = await fetch(`/api/analytics/reports/${report.id}`, { method: 'DELETE' });
      if (res.ok) {
        if (previewReport?.id === report.id) setPreviewReport(null);
        await fetchReports();
      }
    } catch (err) {
      console.error('Failed to delete report:', err);
    } finally {
      setDeletingId(null);
    }
  };

  const branchList = Array.from(
    new Set([
      'Tagoloan',
      'Villanueva',
      'Jasaan',
      ...(branches || []).map((b) => b.name),
    ])
  );

  return (
    <>
      <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto font-['Inter'] space-y-6">
        {/* Header Card */}
        <div className="bg-white rounded-2xl border border-purple-100/90 p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-50 text-[#5c0099] border border-purple-200/80 text-[11px] font-black uppercase tracking-wider">
                <ShieldCheck size={13} />
                Super Admin Inbox
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-[11px] font-semibold">
                <Building2 size={12} />
                {branchFilter === 'all' ? 'All Branches' : `${branchFilter} Branch`}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight m-0">
              Submitted Branch PDF Reports
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 m-0">
              Review, preview, and download Product Purchase and Repair Analytics PDF reports submitted by Branch Admins.
            </p>
          </div>

          <button
            type="button"
            onClick={fetchReports}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#5c0099] hover:bg-[#4a007a] text-white transition-all cursor-pointer border-none disabled:opacity-60 self-start md:self-auto"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh Reports</span>
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-purple-100 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Total Submitted</span>
              <div className="w-9 h-9 rounded-xl bg-purple-100 text-[#5c0099] flex items-center justify-center">
                <FileText size={18} />
              </div>
            </div>
            <p className="text-2xl font-black text-gray-900 m-0">{summary.totalCount}</p>
            <p className="text-[11px] text-gray-500 mt-0.5 m-0">All analytics PDFs received</p>
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'Pending' ? 'all' : 'Pending')}
            className="text-left bg-white rounded-2xl border border-amber-100 hover:border-amber-300 p-4 shadow-sm transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Pending Review</span>
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Clock size={18} />
              </div>
            </div>
            <p className="text-2xl font-black text-amber-700 m-0">{summary.pendingCount}</p>
            <p className="text-[11px] text-gray-500 mt-0.5 m-0">Awaiting Super Admin review</p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'Reviewed' ? 'all' : 'Reviewed')}
            className="text-left bg-white rounded-2xl border border-emerald-100 hover:border-emerald-300 p-4 shadow-sm transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Reviewed</span>
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 size={18} />
              </div>
            </div>
            <p className="text-2xl font-black text-emerald-700 m-0">{summary.reviewedCount}</p>
            <p className="text-[11px] text-gray-500 mt-0.5 m-0">Acknowledged branch reports</p>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="bg-white rounded-2xl border border-purple-100 p-4 shadow-sm flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-gray-50 border border-gray-200 focus-within:border-[#5c0099] rounded-xl px-3 py-2 flex-1 min-w-[220px]">
            <Search size={15} className="text-gray-400 mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, sender, notes, branch..."
              className="border-none outline-none w-full text-xs font-semibold text-gray-800 bg-transparent"
            />
          </div>

          {isSuperAdmin && (
            <CustomDropdown
              value={branchFilter}
              onChange={(val) => setBranchFilter(val)}
              options={(() => {
                const opts: DropdownOption[] = [
                  { value: 'all', label: 'All Branches' },
                  ...branchList.map((b) => ({
                    value: b,
                    label: `${b} Branch`,
                  })),
                ];
                if (branchFilter && !opts.some((o) => o.value === branchFilter)) {
                  opts.push({ value: branchFilter, label: `${branchFilter} Branch` });
                }
                return opts;
              })()}
              usePortal
              size="sm"
              className="w-full sm:w-auto sm:min-w-[155px]"
              buttonClassName="!h-[36px] !px-3 !bg-purple-50 hover:!bg-purple-100/70 !border !border-purple-200 !rounded-xl !text-xs shadow-none [&_span]:!text-[#5c0099]"
              menuClassName="!min-w-[170px]"
            />
          )}

          <CustomDropdown
            value={typeFilter}
            onChange={(val) => setTypeFilter(val)}
            options={[
              { value: 'all', label: 'All Report Types' },
              { value: 'PRODUCT_ANALYTICS', label: 'Product Analytics' },
              { value: 'REPAIR_ANALYTICS', label: 'Repair Analytics' },
            ]}
            usePortal
            size="sm"
            className="w-full sm:w-auto sm:min-w-[160px]"
            buttonClassName="!h-[36px] !px-3 !bg-white hover:!bg-gray-50 !border !border-gray-200 hover:!border-purple-300 !rounded-xl !text-xs shadow-none"
            menuClassName="!min-w-[175px]"
          />

          <CustomDropdown
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'Pending', label: 'Pending Review' },
              { value: 'Reviewed', label: 'Reviewed' },
            ]}
            usePortal
            size="sm"
            className="w-full sm:w-auto sm:min-w-[150px]"
            buttonClassName="!h-[36px] !px-3 !bg-white hover:!bg-gray-50 !border !border-gray-200 hover:!border-purple-300 !rounded-xl !text-xs shadow-none"
            menuClassName="!min-w-[165px]"
          />
        </div>

        {/* Reports List */}
        <div className="bg-white rounded-2xl border border-purple-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-gray-400">
              <FadeArc className="w-10 h-10 text-[#8b00cc]" />
              <span className="text-xs font-bold uppercase tracking-wider">Loading submitted reports...</span>
            </div>
          ) : reports.length === 0 ? (
            <div className="py-16 text-center space-y-2 px-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-50 text-purple-300 flex items-center justify-center">
                <FileText size={28} />
              </div>
              <p className="text-sm font-bold text-gray-800 m-0">No submitted reports found</p>
              <p className="text-xs text-gray-500 m-0">
                When Branch Admins click &ldquo;Send to Super Admin&rdquo; in Analytics, their PDF reports will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-purple-50/70 text-purple-950 font-extrabold text-[10.5px] uppercase tracking-wider border-b border-purple-100">
                    <th className="py-3.5 px-4 whitespace-nowrap">Report &amp; Type</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">Branch</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">Period</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">Submitted By</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">Status</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {reports.map((rep) => {
                    const isRepair = rep.reportType === 'REPAIR_ANALYTICS';
                    const isReviewed = rep.status === 'Reviewed';
                    return (
                      <tr key={rep.id} className="hover:bg-purple-50/20 transition-colors">
                        <td className="py-3.5 px-4 min-w-[230px]">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase border whitespace-nowrap ${
                                  isRepair
                                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                    : 'bg-purple-50 text-[#5c0099] border-purple-200'
                                }`}
                              >
                                {isRepair ? <Wrench size={10} /> : <ShoppingBag size={10} />}
                                {isRepair ? 'Repair' : 'Product'}
                              </span>
                              <span className="font-extrabold text-gray-900">{rep.title}</span>
                            </div>
                            <span className="text-[10.5px] text-gray-400 font-mono">
                              {rep.fileName} ({formatBytes(rep.fileSize)})
                            </span>
                            {rep.notes && (
                              <span className="text-[11px] text-gray-600 italic">&ldquo;{rep.notes}&rdquo;</span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-900 border border-purple-200/80 font-bold text-[11px]">
                            <MapPin size={11} className="text-[#5c0099]" />
                            {rep.branch}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap font-bold text-gray-700">
                          {rep.periodLabel}
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="inline-flex items-center gap-1 font-bold text-gray-800">
                              <User size={11} className="text-purple-500" />
                              {rep.submittedBy}
                            </span>
                            <span className="text-[10.5px] text-gray-400">
                              {new Date(rep.createdAt).toLocaleString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black border ${
                              isReviewed
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {isReviewed ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                            {isReviewed ? 'Reviewed' : 'Pending Review'}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewReport(rep)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-[#5c0099] border border-purple-200 font-bold text-[11px] cursor-pointer"
                              title="Preview PDF inline"
                            >
                              <Eye size={13} />
                              <span>Preview</span>
                            </button>

                            <a
                              href={`/api/analytics/reports/${rep.id}/file?download=1`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#5c0099] hover:bg-[#4a007a] text-white font-bold text-[11px] text-decoration-none"
                              title="Download PDF"
                            >
                              <FileDown size={13} />
                              <span>PDF</span>
                            </a>

                            {isSuperAdmin && (
                              <>
                                <button
                                  type="button"
                                  disabled={updatingId === rep.id}
                                  onClick={() => handleToggleStatus(rep)}
                                  className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] border cursor-pointer disabled:opacity-50 ${
                                    isReviewed
                                      ? 'bg-white hover:bg-gray-50 text-gray-600 border-gray-200'
                                      : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                                  }`}
                                >
                                  {isReviewed ? 'Undo' : 'Mark Reviewed'}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === rep.id}
                                  onClick={() => handleDelete(rep)}
                                  className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer bg-transparent"
                                  title="Delete report"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Inline PDF Preview Modal */}
      {previewReport && (
        <div
          className="fixed inset-0 z-[140] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setPreviewReport(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-4xl h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-purple-100 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#5c0099] via-[#7b1fa2] to-[#9b1fe8] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-black m-0 truncate">{previewReport.title}</h3>
                <p className="text-[11px] text-purple-100 m-0 truncate">
                  Submitted by {previewReport.submittedBy} • {previewReport.branch} Branch • {previewReport.periodLabel}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`/api/analytics/reports/${previewReport.id}/file?download=1`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold border border-white/25 text-decoration-none"
                >
                  <FileDown size={14} />
                  <span>Download</span>
                </a>
                {isSuperAdmin && previewReport.status !== 'Reviewed' && (
                  <button
                    type="button"
                    disabled={updatingId === previewReport.id}
                    onClick={() => handleToggleStatus(previewReport)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold border-none cursor-pointer"
                  >
                    <CheckCircle2 size={14} />
                    <span>Mark Reviewed</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewReport(null)}
                  className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/15 border-none bg-transparent cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-gray-100">
              <iframe
                src={`/api/analytics/reports/${previewReport.id}/file`}
                title={previewReport.title}
                className="w-full h-full border-none"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

