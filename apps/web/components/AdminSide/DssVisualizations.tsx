"use client";

import React from 'react';
import { BarChart3, PieChart, Users, Wrench } from 'lucide-react';

export interface BranchSummaryItem {
  branch: string;
  totalStock: number;
  salesWindow: number;
  reservations: number;
  lowStockCount: number;
  outOfStockCount: number;
  healthyCount: number;
}

export interface TechWorkloadItem {
  technician: string;
  branch: string;
  activeCount: number;
  diagnosticCount: number;
  repairingCount: number;
  flaggedCount: number;
}

interface InventoryChartsProps {
  branchSummary: BranchSummaryItem[];
  transferCount: number;
  restockCount: number;
  overstockCount: number;
  totalDatasetRows: number;
  salesWindowDays: number;
}

export function InventoryDssCharts({
  branchSummary,
  transferCount,
  restockCount,
  overstockCount,
  totalDatasetRows,
  salesWindowDays,
}: InventoryChartsProps) {
  const maxBarVal = Math.max(
    ...branchSummary.flatMap((b) => [b.totalStock, b.salesWindow]),
    1
  );

  const healthyCount = Math.max(0, totalDatasetRows - transferCount - restockCount - overstockCount);
  const donutSegments = [
    { label: 'Transfer Recommended', value: transferCount, color: '#8b00cc', bgClass: 'bg-[#8b00cc]' },
    { label: 'Restock Needed', value: restockCount, color: '#f59e0b', bgClass: 'bg-amber-500' },
    { label: 'Slow-Moving', value: overstockCount, color: '#64748b', bgClass: 'bg-slate-500' },
    { label: 'Healthy Stock', value: healthyCount, color: '#10b981', bgClass: 'bg-emerald-500' },
  ];

  const totalDonut = donutSegments.reduce((sum, s) => sum + s.value, 0) || 1;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Chart 1: Grouped Bar Chart — Branch Stock vs. Sales Velocity */}
      <div className="bg-white rounded-2xl border border-purple-100 p-5 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-gray-900 flex items-center gap-2 m-0">
              <BarChart3 size={16} className="text-[#8b00cc]" />
              Branch Stock vs. {salesWindowDays}-Day Sales
            </h3>
            <p className="text-[11px] text-gray-500 m-0 mt-0.5">
              Compare available inventory against recent demand to justify branch transfers.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[10.5px] font-bold shrink-0">
            <span className="inline-flex items-center gap-1 text-gray-700">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#8b00cc]" /> Stock
            </span>
            <span className="inline-flex items-center gap-1 text-gray-700">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Sales ({salesWindowDays}d)
            </span>
          </div>
        </div>

        {branchSummary.length === 0 ? (
          <div className="py-10 text-center text-xs text-gray-400">No branch data available.</div>
        ) : (
          <div className="space-y-4 pt-1">
            {branchSummary.map((b) => {
              const stockPct = Math.max(2, Math.round((b.totalStock / maxBarVal) * 100));
              const salesPct = Math.max(b.salesWindow > 0 ? 4 : 0, Math.round((b.salesWindow / maxBarVal) * 100));
              return (
                <div key={b.branch} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-gray-900">{b.branch} Branch</span>
                    <span className="text-[11px] text-gray-500 font-semibold">
                      <strong className="text-[#7e22ce]">{b.totalStock}</strong> in stock •{' '}
                      <strong className="text-emerald-700">{b.salesWindow}</strong> sold
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-3 w-full bg-purple-50 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#5c0099] to-[#bd00ff] rounded-full transition-all duration-500"
                        style={{ width: `${stockPct}%` }}
                      />
                    </div>
                    <div className="h-2.5 w-full bg-emerald-50 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                        style={{ width: `${salesPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Chart 2: Donut Chart — Inventory Decision Distribution */}
      <div className="bg-white rounded-2xl border border-purple-100 p-5 shadow-sm flex flex-col justify-between gap-4">
        <div>
          <h3 className="text-sm font-black text-gray-900 flex items-center gap-2 m-0">
            <PieChart size={16} className="text-[#8b00cc]" />
            Inventory Decision Breakdown
          </h3>
          <p className="text-[11px] text-gray-500 m-0 mt-0.5">
            Distribution of analyzed branch SKUs by DSS action category.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-1">
          <div className="relative w-36 h-36 shrink-0">
            <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#f3f4f6"
                strokeWidth="18"
              />
              {donutSegments.map((seg) => {
                if (seg.value <= 0) return null;
                const percent = seg.value / totalDonut;
                const dashArray = `${percent * circumference} ${circumference}`;
                const dashOffset = -cumulativePercent * circumference;
                cumulativePercent += percent;
                return (
                  <circle
                    key={seg.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="18"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-500"
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xl font-black text-gray-900 leading-none">{totalDatasetRows}</span>
              <span className="text-[10px] font-bold text-gray-400 uppercase mt-0.5">Branch SKUs</span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-2">
            {donutSegments.map((seg) => {
              const pct = Math.round((seg.value / totalDonut) * 100);
              return (
                <div key={seg.label} className="flex items-center justify-between text-xs gap-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-gray-700 truncate">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${seg.bgClass}`} />
                    <span className="truncate">{seg.label}</span>
                  </span>
                  <span className="font-mono font-black text-gray-900 shrink-0">
                    {seg.value} <span className="text-[10px] font-semibold text-gray-400">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

interface RepairChartsProps {
  technicianWorkload: TechWorkloadItem[];
  totalActive: number;
  stalledDiagnosticCount: number;
  stalledRepairingCount: number;
  unassignedCount: number;
  flaggedCount: number;
}

export function RepairDssCharts({
  technicianWorkload,
  totalActive,
  stalledDiagnosticCount,
  stalledRepairingCount,
  unassignedCount,
  flaggedCount,
}: RepairChartsProps) {
  const maxTechActive = Math.max(...technicianWorkload.map((t) => t.activeCount), 1);
  const onScheduleCount = Math.max(0, totalActive - flaggedCount);

  const queueBars = [
    { label: 'On-Schedule Active', value: onScheduleCount, color: 'bg-emerald-500', text: 'text-emerald-700' },
    { label: 'Stalled in Diagnostic', value: stalledDiagnosticCount, color: 'bg-amber-500', text: 'text-amber-700' },
    { label: 'Stalled in Repairing', value: stalledRepairingCount, color: 'bg-rose-500', text: 'text-rose-700' },
    { label: 'Unassigned Repairs', value: unassignedCount, color: 'bg-slate-500', text: 'text-slate-700' },
  ];

  const maxQueueVal = Math.max(...queueBars.map((q) => q.value), 1);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Chart 1: Technician Stacked Workload Bar Chart */}
      <div className="bg-white rounded-2xl border border-purple-100 p-5 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-gray-900 flex items-center gap-2 m-0">
              <Users size={16} className="text-[#8b00cc]" />
              Technician Workload vs. Flagged Jobs
            </h3>
            <p className="text-[11px] text-gray-500 m-0 mt-0.5">
              Stacked view of on-schedule vs. stalled/flagged jobs per technician.
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-[10.5px] font-bold shrink-0">
            <span className="inline-flex items-center gap-1 text-gray-700">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#8b00cc]" /> Normal
            </span>
            <span className="inline-flex items-center gap-1 text-gray-700">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" /> Flagged
            </span>
          </div>
        </div>

        {technicianWorkload.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-400">No active repair workload data.</div>
        ) : (
          <div className="space-y-3">
            {technicianWorkload.slice(0, 6).map((tw) => {
              const normalCount = Math.max(0, tw.activeCount - tw.flaggedCount);
              const normalPct = Math.round((normalCount / maxTechActive) * 100);
              const flaggedPct = Math.round((tw.flaggedCount / maxTechActive) * 100);
              return (
                <div key={`${tw.technician}-${tw.branch}`} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-gray-900 truncate">
                      {tw.technician} <span className="text-[10.5px] font-semibold text-gray-400">({tw.branch})</span>
                    </span>
                    <span className="text-[11px] font-bold text-gray-600 shrink-0">
                      {tw.activeCount} active {tw.flaggedCount > 0 ? `(${tw.flaggedCount} flagged)` : ''}
                    </span>
                  </div>
                  <div className="h-3.5 w-full bg-gray-100 rounded-full overflow-hidden flex">
                    {normalPct > 0 && (
                      <div
                        className="h-full bg-gradient-to-r from-[#7e22ce] to-[#a855f7] transition-all duration-500"
                        style={{ width: `${normalPct}%` }}
                      />
                    )}
                    {flaggedPct > 0 && (
                      <div
                        className="h-full bg-rose-500 transition-all duration-500"
                        style={{ width: `${flaggedPct}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Chart 2: Repair Queue Health Breakdown */}
      <div className="bg-white rounded-2xl border border-purple-100 p-5 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-black text-gray-900 flex items-center gap-2 m-0">
            <Wrench size={16} className="text-[#8b00cc]" />
            Repair Queue Health Breakdown
          </h3>
          <p className="text-[11px] text-gray-500 m-0 mt-0.5">
            Active jobs ({totalActive} total) grouped by schedule status and bottleneck type.
          </p>
        </div>

        <div className="space-y-3 pt-1">
          {queueBars.map((bar) => {
            const pct = Math.round((bar.value / maxQueueVal) * 100);
            return (
              <div key={bar.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-700">{bar.label}</span>
                  <span className={`font-mono font-black ${bar.text}`}>{bar.value}</span>
                </div>
                <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${bar.color}`}
                    style={{ width: `${bar.value > 0 ? Math.max(4, pct) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

