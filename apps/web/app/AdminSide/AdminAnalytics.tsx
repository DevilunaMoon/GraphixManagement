"use client";

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { 
  Users, 
  ShoppingCart, 
  Wrench, 
  TrendingUp, 
  TrendingDown, 
  X, 
  FileSpreadsheet, 
  Calendar, 
  Building2, 
  ReceiptText, 
  Banknote, 
  QrCode,
  Lock,
  Clock,
  RefreshCw,
  ChevronDown,
  ExternalLink,
  FileDown,
  Send,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useBranch } from '../../context/BranchContext';
import YearlyBestSellersSection from '../../components/AdminSide/YearlyBestSellersSection';
import RepairAnalyticsView from '../../components/AdminSide/RepairAnalyticsView';
import SalesBreakdownModal from '../../components/AdminSide/SalesBreakdownModal';
import { generateProductAnalyticsPDF, GeneratedPdfResult } from '../../lib/analytics-pdf';
import { downloadGraphixExcelReport } from '../../lib/graphix-excel';

const formatCurrency = (val: number) => {
  return '₱' + (val || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

function getResponsiveNumberClass(val: string | number) {
  const str = String(val ?? '');
  const len = str.length;

  if (len <= 7) return 'text-2xl sm:text-3xl lg:text-[32px]';
  if (len <= 11) return 'text-xl sm:text-2xl lg:text-3xl';
  if (len <= 15) return 'text-lg sm:text-xl lg:text-2xl';
  if (len <= 19) return 'text-base sm:text-lg lg:text-xl';
  return 'text-sm sm:text-base lg:text-lg';
}

export default function AdminAnalytics() {
  const { selectedBranch, isSuperAdmin, userBranch } = useBranch();
  const [analyticsView, setAnalyticsView] = useState<'product' | 'repair'>('product');
  const [userCount, setUserCount] = useState<string | number>("...");
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Date Filter states: 'today' | 'week' | 'month' | 'year' | 'custom'
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'year' | 'custom'>('year');
  
  // Custom Date Range
  const todayStr = new Date().toISOString().split('T')[0] || '';
  const firstDayOfMonthStr = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0] || '';
  const [customStartDate, setCustomStartDate] = useState<string>(firstDayOfMonthStr);
  const [customEndDate, setCustomEndDate] = useState<string>(todayStr);

  const [reportData, setReportData] = useState<{year: string; salesGrowth: number; userGrowth: number}[]>([]);
  const [userGrowthData, setUserGrowthData] = useState<{ year: string, users: string, trend: string, trendUp: boolean }[]>([]);
  const [selectedYearData, setSelectedYearData] = useState<{ year: string, users: string, trend: string, trendUp: boolean } | null>(null);
  const [selectedSalesScope, setSelectedSalesScope] = useState<{ scope: 'current' | 'previous' | 'all_time'; title: string } | null>(null);
  const repairExportRef = useRef<(() => void | Promise<void>) | null>(null);
  const repairPdfRef = useRef<(() => GeneratedPdfResult | null) | null>(null);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  // Send PDF to Super Admin modal state
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [sendNotes, setSendNotes] = useState('');
  const [isSendingReport, setIsSendingReport] = useState(false);
  const [reportToast, setReportToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showReportToast = (type: 'success' | 'error', message: string) => {
    setReportToast({ type, message });
    setTimeout(() => setReportToast(null), 4500);
  };

  const { styles } = useTheme();

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const branchParam = isSuperAdmin ? selectedBranch : (userBranch || 'Tagoloan');
      let url = `/api/analytics/all-time?branch=${encodeURIComponent(branchParam)}&dateFilter=${dateFilter}`;
      if (dateFilter === 'custom' && customStartDate && customEndDate) {
        url += `&startDate=${encodeURIComponent(customStartDate)}&endDate=${encodeURIComponent(customEndDate)}`;
      }

      const res = await fetch(url);
      const data = await res.json();
      setAnalyticsData(data);
    } catch (err) {
      console.error("Failed to fetch analytics data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const branchParam = isSuperAdmin ? selectedBranch : (userBranch || 'Tagoloan');
    fetch(`/api/analytics/users/count?branch=${encodeURIComponent(branchParam)}`)
      .then(res => res.json())
      .then(data => {
        if (typeof data.count === 'number') {
          if (data.count >= 1000) {
            setUserCount((data.count / 1000).toFixed(2) + 'k');
          } else {
            setUserCount(data.count.toString());
          }
        }
      })
      .catch(err => console.error("Failed to fetch user count:", err));

    fetchAnalytics();

    // Year-over-Year chart dataset
    const years = ['2022', '2023', '2024', '2025', '2026'];
    setReportData(years.map(y => ({
      year: y,
      salesGrowth: Math.floor(Math.random() * 60) + 40,
      userGrowth: Math.floor(Math.random() * 60) + 40,
    })));

    setUserGrowthData(years.map((y, i) => ({
      year: y,
      users: (Math.floor(Math.random() * 500) + (i * 200)).toString(),
      trend: `${Math.floor(Math.random() * 20) + 5}%`,
      trendUp: Math.random() > 0.2
    })).reverse());

  }, [selectedBranch, dateFilter, customStartDate, customEndDate, isSuperAdmin, userBranch]);

  const handleDownload = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      let rawEntries: Array<{ period: string; sales: number }> = [];

      if (dateFilter === 'year') {
        const currentYearNum = new Date().getFullYear();
        const years = [
          (currentYearNum - 4).toString(),
          (currentYearNum - 3).toString(),
          (currentYearNum - 2).toString(),
          (currentYearNum - 1).toString(),
          currentYearNum.toString(),
        ];
        const yearlySalesMap = analyticsData?.sales?.yearlySales || {};
        rawEntries = years.map((y) => ({ period: y, sales: Number(yearlySalesMap[y] ?? 0) }));
      } else {
        const chartData: Array<{ label: string; value: number }> = analyticsData?.sales?.chartData || [];
        rawEntries = chartData.map((b) => ({
          period: String(b.label || ''),
          sales: Number(b.value || 0),
        }));
      }

      const totalSales = rawEntries.reduce((acc, item) => acc + item.sales, 0);
      let peakLabel = '—';
      let peakVal = -1;
      rawEntries.forEach((item) => {
        if (item.sales > peakVal) {
          peakVal = item.sales;
          peakLabel = item.period;
        }
      });

      const rows = rawEntries.map((item) => ({
        period: item.period,
        sales: item.sales,
        share: totalSales > 0 ? Number(((item.sales / totalSales) * 100).toFixed(1)) : 0,
      }));

      const dateTag = new Date().toISOString().split('T')[0];

      await downloadGraphixExcelReport({
        reportTitle: 'Sales Analytics Report',
        sheetName: 'Sales Analytics',
        sectionTitle: 'SALES PERFORMANCE BREAKDOWN',
        scopeLabel: effectiveBranchLabel,
        filterSummary: `Period: ${currentPeriodLabel}`,
        fileName: `Graphix_Sales_Analytics_${dateFilter.toUpperCase()}_${dateTag}.xlsx`,
        kpis: [
          { label: 'TOTAL PERIOD SALES', value: 0, formulaSumColumnKey: 'sales', format: 'currency', color: 'FF6B21A8' },
          { label: 'PEAK PERIOD', value: peakVal > 0 ? peakLabel : '—', format: 'text', color: 'FF047857' },
          { label: 'PERIODS ANALYZED', value: rows.length, format: 'number', color: 'FF111827' },
        ],
        columns: [
          { key: 'period', header: dateFilter === 'year' ? 'Year' : 'Timeframe', width: 26, type: 'bold', align: 'center' },
          { key: 'sales', header: 'Sales (PHP)', width: 24, type: 'currency', sumInFooter: true, highlightTotal: true },
          { key: 'share', header: 'Share (%)', width: 18, type: 'percent' },
        ],
        rows,
      });
    } catch (err) {
      console.error('Failed to export Sales Analytics Excel:', err);
      showReportToast('error', 'Failed to export Sales Analytics Excel report.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const filterOptions: Array<{ id: 'today' | 'week' | 'month' | 'year' | 'custom'; label: string }> = [
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'This Week' },
    { id: 'month', label: 'This Month' },
    { id: 'year', label: 'This Year' },
    { id: 'custom', label: 'Custom Date Range' }
  ];

  const effectiveBranchLabel = isSuperAdmin
    ? (selectedBranch === 'all' ? 'All Branches' : `${selectedBranch} Branch`)
    : `${userBranch || 'Tagoloan'} Branch`;

  const currentPeriodLabel =
    dateFilter === 'custom' && customStartDate && customEndDate
      ? `${customStartDate} to ${customEndDate}`
      : filterOptions.find((f) => f.id === dateFilter)?.label || 'This Year';

  const buildCurrentAnalyticsPdf = (): GeneratedPdfResult | null => {
    if (analyticsView === 'repair') {
      return repairPdfRef.current?.() || null;
    }

    const sales = analyticsData?.sales || {};
    const currentYearNum = new Date().getFullYear();
    const chartRows: Array<{ label: string; value: number }> =
      dateFilter === 'year'
        ? [
            (currentYearNum - 4).toString(),
            (currentYearNum - 3).toString(),
            (currentYearNum - 2).toString(),
            (currentYearNum - 1).toString(),
            currentYearNum.toString(),
          ].map((y) => ({ label: y, value: sales?.yearlySales?.[y] ?? 0 }))
        : (sales?.chartData || []).map((b: any) => ({
            label: String(b.label || ''),
            value: Number(b.value || 0),
          }));

    const periodSalesVal =
      dateFilter === 'year'
        ? Number(sales?.thisYear ?? sales?.periodSales ?? 0)
        : Number(sales?.periodSales ?? sales?.thisYear ?? 0);
    const previousSalesVal =
      dateFilter === 'year'
        ? Number(sales?.lastYear ?? sales?.previousPeriodSales ?? 0)
        : Number(sales?.previousPeriodSales ?? sales?.lastYear ?? 0);

    const periodCardLabel =
      dateFilter === 'today' ? "TODAY'S SALES" :
      dateFilter === 'week' ? "THIS WEEK'S SALES" :
      dateFilter === 'month' ? "THIS MONTH'S SALES" :
      dateFilter === 'custom' ? 'CUSTOM PERIOD SALES' :
      "THIS YEAR'S SALES";
    const previousCardLabel =
      dateFilter === 'today' ? "YESTERDAY'S SALES" :
      dateFilter === 'week' ? "LAST WEEK'S SALES" :
      dateFilter === 'month' ? "LAST MONTH'S SALES" :
      dateFilter === 'custom' ? 'PREVIOUS PERIOD' :
      "LAST YEAR'S SALES";

    return generateProductAnalyticsPDF({
      branchLabel: effectiveBranchLabel,
      periodLabel: currentPeriodLabel,
      thisPeriodSales: periodSalesVal,
      lastPeriodSales: previousSalesVal,
      allTimeSales: Number(sales?.allTime ?? 0),
      totalUsers: userCount,
      periodCardLabel,
      previousCardLabel,
      chartRows,
      paymentBreakdown: analyticsData?.paymentMethods
        ? {
            cashAmount: analyticsData.paymentMethods?.cash?.totalAmount || 0,
            gcashAmount: analyticsData.paymentMethods?.gcash?.totalAmount || 0,
            cashCount: analyticsData.paymentMethods?.cash?.transactionCount || 0,
            gcashCount: analyticsData.paymentMethods?.gcash?.transactionCount || 0,
          }
        : undefined,
    });
  };

  const handleDownloadPdf = () => {
    const result = buildCurrentAnalyticsPdf();
    if (!result) {
      showReportToast('error', 'Analytics data is still loading. Please try again.');
      return;
    }
    result.doc.save(result.fileName);
  };

  const handleSendToSuperAdmin = async () => {
    const result = buildCurrentAnalyticsPdf();
    if (!result) {
      showReportToast('error', 'Analytics data is still loading. Please try again.');
      return;
    }

    setIsSendingReport(true);
    try {
      const reportType = analyticsView === 'repair' ? 'REPAIR_ANALYTICS' : 'PRODUCT_ANALYTICS';
      const title =
        analyticsView === 'repair'
          ? `${effectiveBranchLabel} Repair Analytics (${currentPeriodLabel})`
          : `${effectiveBranchLabel} Product Analytics (${currentPeriodLabel})`;

      const res = await fetch('/api/analytics/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          fileName: result.fileName,
          reportType,
          branch: userBranch || selectedBranch || 'Tagoloan',
          periodLabel: currentPeriodLabel,
          notes: sendNotes.trim() || null,
          pdfBase64: result.base64,
          fileSize: result.fileSize,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        showReportToast('error', json.error || 'Failed to send report to Super Admin.');
      } else {
        setSendModalOpen(false);
        setSendNotes('');
        showReportToast('success', 'PDF report sent to Super Admin! It is now available in Branch Reports.');
      }
    } catch (err) {
      console.error('Error sending analytics PDF report:', err);
      showReportToast('error', 'Network error while sending PDF report.');
    } finally {
      setIsSendingReport(false);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-8 font-['Inter']">
        {/* Header & Controls */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white/95 backdrop-blur-md p-6 rounded-2xl border border-purple-500/15 shadow-[0_8px_32px_rgba(0,0,0,0.05)]">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-[1.6rem] font-bold text-[#111]">
                {analyticsView === 'product'
                  ? isSuperAdmin ? "Comprehensive Product Analytics" : `${userBranch || 'Tagoloan'} Branch Product Analytics`
                  : isSuperAdmin ? "Comprehensive Repair Analytics" : `${userBranch || 'Tagoloan'} Branch Repair Analytics`
                }
              </h2>
              {!isSuperAdmin && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-50 border border-purple-200 text-[#5c0099] rounded-full text-xs font-black uppercase tracking-wider shadow-sm">
                  <Lock size={12} /> {userBranch || 'Tagoloan'}
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-gray-500 mt-1">
              {analyticsView === 'product'
                ? 'Product retail sales performance, device best sellers, payment methods breakdown, and branch volume'
                : 'Repair workorder metrics, technician status distribution, repair revenue, and branch performance'
              }
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* View Switcher Tabs */}
            <div className="flex items-center bg-gray-100/90 p-1 rounded-xl border border-gray-200">
              <button
                onClick={() => setAnalyticsView('product')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border-none ${
                  analyticsView === 'product'
                    ? 'bg-white text-[#bd00ff] shadow-xs font-black'
                    : 'text-gray-600 hover:text-purple-700 bg-transparent'
                }`}
              >
                Product Purchase
              </button>
              <button
                onClick={() => setAnalyticsView('repair')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border-none ${
                  analyticsView === 'repair'
                    ? 'bg-white text-[#bd00ff] shadow-xs font-black'
                    : 'text-gray-600 hover:text-purple-700 bg-transparent'
                }`}
              >
                Repair
              </button>
            </div>

            {analyticsView === 'product' && (
              <button
                type="button"
                onClick={handleDownload}
                disabled={isExportingExcel}
                className="flex items-center gap-2 bg-white hover:bg-purple-50 text-[#5c0099] border border-purple-200 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-xs cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet size={15} />
                <span>{isExportingExcel ? 'Exporting...' : 'Export Excel'}</span>
              </button>
            )}

            {analyticsView === 'repair' && (
              <button
                type="button"
                onClick={async () => {
                  if (isExportingExcel) return;
                  setIsExportingExcel(true);
                  try {
                    await repairExportRef.current?.();
                  } finally {
                    setIsExportingExcel(false);
                  }
                }}
                disabled={isExportingExcel}
                className="flex items-center gap-2 bg-white hover:bg-purple-50 text-[#5c0099] border border-purple-200 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-xs cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet size={15} />
                <span>{isExportingExcel ? 'Exporting...' : 'Export Excel'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadPdf}
              className={`flex items-center gap-2 bg-gradient-to-r ${styles.gradient} text-white px-4 py-2.5 rounded-xl font-bold text-xs transition-all shadow-md hover:opacity-95 cursor-pointer border-none`}
            >
              <FileDown size={15} />
              <span>Download PDF</span>
            </button>

            {!isSuperAdmin && (
              <button
                type="button"
                onClick={() => setSendModalOpen(true)}
                className="flex items-center gap-2 bg-gray-900 hover:bg-gray-800 text-white px-4 py-2.5 rounded-xl font-bold text-xs transition-all shadow-md cursor-pointer border-none"
              >
                <Send size={14} />
                <span>Send to Super Admin</span>
              </button>
            )}
          </div>
        </div>

        {analyticsView === 'product' ? (
          <>
            {/* Date Filter Bar */}
        <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-purple-500/15 shadow-[0_8px_32px_rgba(0,0,0,0.05)] flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs font-bold text-gray-500 mr-2 uppercase tracking-wide">
              <Calendar size={15} className="text-[#bd00ff]" /> Period:
            </div>
            {filterOptions.map((opt) => {
              const isActive = dateFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setDateFilter(opt.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    isActive
                      ? `bg-gradient-to-r ${styles.gradient} text-white shadow-sm border-transparent`
                      : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Custom Date Inputs if 'custom' is active */}
          {dateFilter === 'custom' && (
            <div className="flex items-center gap-2 flex-wrap bg-purple-50/70 p-2 rounded-xl border border-purple-200/80 animate-in fade-in">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                <span>From:</span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="bg-white px-2 py-1 rounded-lg border border-purple-200 text-xs font-bold text-gray-800 outline-none cursor-pointer focus:border-[#bd00ff]"
                />
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                <span>To:</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="bg-white px-2 py-1 rounded-lg border border-purple-200 text-xs font-bold text-gray-800 outline-none cursor-pointer focus:border-[#bd00ff]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Dynamic Period Stats Grid */}
        {(() => {
          let currentPeriodLabel = "This Year's Sales";
          let previousPeriodLabel = "Last Year's Sales";
          let previousPeriodCompareLabel = "vs Last Year";

          if (dateFilter === 'today') {
            currentPeriodLabel = "Today's Sales";
            previousPeriodLabel = "Yesterday's Sales";
            previousPeriodCompareLabel = "vs Yesterday";
          } else if (dateFilter === 'week') {
            currentPeriodLabel = "This Week's Sales";
            previousPeriodLabel = "Last Week's Sales";
            previousPeriodCompareLabel = "vs Last Week";
          } else if (dateFilter === 'month') {
            currentPeriodLabel = "This Month's Sales";
            previousPeriodLabel = "Last Month's Sales";
            previousPeriodCompareLabel = "vs Last Month";
          } else if (dateFilter === 'custom') {
            currentPeriodLabel = "Period Sales";
            previousPeriodLabel = "Prev Period Sales";
            previousPeriodCompareLabel = "vs Prev Period";
          }

          const currentSales = (dateFilter === 'year' 
            ? analyticsData?.sales?.thisYear 
            : analyticsData?.sales?.periodSales) ?? 0;

          const prevSales = (dateFilter === 'year'
            ? analyticsData?.sales?.lastYear
            : analyticsData?.sales?.previousPeriodSales) ?? 0;

          return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <StatCard 
                icon={<span className="text-[22px] font-bold">₱</span>}
                label={currentPeriodLabel} 
                value={formatCurrency(currentSales)} 
                subText={
                  <span className={`truncate block ${currentSales >= prevSales ? 'text-green-600' : 'text-red-500'}`}>
                    {previousPeriodCompareLabel}: {formatCurrency(prevSales)}
                  </span>
                }
                iconBg="bg-green-100" 
                iconColor="text-green-600"
                onClick={() => setSelectedSalesScope({ scope: 'current', title: currentPeriodLabel })}
                actionHint="View Breakdown"
              />
              <StatCard 
                icon={<span className="text-[22px] font-bold">₱</span>}
                label={previousPeriodLabel} 
                value={formatCurrency(prevSales)} 
                iconBg="bg-blue-100" 
                iconColor="text-blue-600"
                onClick={() => setSelectedSalesScope({ scope: 'previous', title: previousPeriodLabel })}
                actionHint="View Breakdown"
              />
              <StatCard 
                icon={<span className="text-[22px] font-bold">₱</span>}
                label="All-Time Sales" 
                value={formatCurrency(analyticsData?.sales?.allTime ?? 0)} 
                iconBg="bg-purple-100" 
                iconColor="text-purple-600"
                onClick={() => setSelectedSalesScope({ scope: 'all_time', title: 'All-Time Sales' })}
                actionHint="View Breakdown"
              />
              <Link href="/admin/accounts" className="block transition-transform hover:-translate-y-1 no-underline">
                <StatCard 
                  icon={<Users size={24} />} 
                  label="Total Users (All-Time)" 
                  value={userCount.toString()} 
                  iconBg="bg-sky-100" 
                  iconColor="text-sky-600" 
                />
              </Link>
            </div>
          );
        })()}

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">
          {/* Dynamic Sales Breakdown Bar Chart */}
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-purple-500/15 shadow-sm p-4 sm:p-6 md:p-8 lg:col-span-2">
            <div className="mb-6 sm:mb-8">
              <h3 className="text-xl font-bold text-[#111] mb-1">
                {dateFilter === 'today' ? "Today's Sales Breakdown" :
                 dateFilter === 'week' ? "Weekly Sales Breakdown" :
                 dateFilter === 'month' ? "Monthly Sales Breakdown" :
                 dateFilter === 'year' ? "Year-Over-Year Sales Growth" :
                 "Period Sales Breakdown"}
              </h3>
              <p className="text-sm text-[#666]">
                {dateFilter === 'today' ? `Hourly Overview (${effectiveBranchLabel})` :
                 dateFilter === 'week' ? `Daily Overview (${effectiveBranchLabel})` :
                 dateFilter === 'month' ? `Weekly Overview (${effectiveBranchLabel})` :
                 dateFilter === 'year' ? `All-Time Overview (${effectiveBranchLabel})` :
                 `Selected Period Overview (${effectiveBranchLabel})`}
              </p>
            </div>
            
            <div className={`w-full border-2 ${styles.borderMain} rounded-xl relative transition-colors duration-300`}>
              <div className="w-full h-[250px] sm:h-[300px] px-1.5 py-3 sm:p-5 flex justify-between items-end gap-1 sm:gap-2 text-xs md:text-sm">
                {(() => {
                  let bars: Array<{ label: string; value: number }> = [];

                  if (dateFilter === 'year') {
                    const currentYearNum = new Date().getFullYear();
                    const years = [
                      (currentYearNum - 4).toString(),
                      (currentYearNum - 3).toString(),
                      (currentYearNum - 2).toString(),
                      (currentYearNum - 1).toString(),
                      currentYearNum.toString()
                    ];
                    const yearlySalesMap = analyticsData?.sales?.yearlySales || {};
                    bars = years.map(y => ({
                      label: y,
                      value: Number(yearlySalesMap[y] ?? 0)
                    }));
                  } else {
                    bars = analyticsData?.sales?.chartData || [];
                  }

                  const maxSales = Math.max(...bars.map(b => b.value), 1);

                  return bars.map((bar, idx) => {
                    const heightPercent = bar.value > 0 ? Math.max((bar.value / maxSales) * 75, 2) : 2;
                    const align = idx === bars.length - 1 ? 'right' : (idx === 0 ? 'left' : 'center');

                    return (
                      <ChartBar 
                        key={`bar-${bar.label}-${idx}`} 
                        label={bar.label} 
                        height={`${heightPercent}%`} 
                        value={bar.value}
                        color={`bg-gradient-to-t ${styles.gradient}`} 
                        align={align}
                      />
                    );
                  });
                })()}
              </div>
            </div>
          </div>

          {/* Best Sellers Section */}
          <YearlyBestSellersSection 
            branchBestSellers={analyticsData?.branchBestSellers}
            topProducts={analyticsData?.topProductsThisYear || []}
            isSuperAdmin={isSuperAdmin}
            currentBranch={isSuperAdmin ? selectedBranch : (userBranch || 'Tagoloan')}
            title={dateFilter === 'year' ? 'Yearly Best Sellers' : 'Top Selling Products'}
            timeframeLabel={
              dateFilter === 'year' ? 'By Units Sold (This Year)' :
              dateFilter === 'month' ? 'By Units Sold (This Month)' :
              dateFilter === 'week' ? 'By Units Sold (This Week)' :
              dateFilter === 'today' ? 'By Units Sold (Today)' :
              'By Units Sold (Selected Range)'
            }
          />
        </div>

        {/* Lower Section Grid: Payment Methods & Branch Performance on Left, User Growth on Right */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">
          {/* Left Column: Payment Methods & Branch Performance */}
          <div className="flex flex-col gap-6 lg:col-span-1">
            
            {/* 1. Payment Methods Card */}
            <div className="bg-white/95 backdrop-blur-md p-6 rounded-2xl border border-purple-500/15 shadow-[0_8px_32px_rgba(0,0,0,0.05)] flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-black text-[#111] mb-4 flex items-center gap-2">
                  <span className="text-xl">🧾</span> Payment Methods
                </h3>
                
                <div className="flex flex-col gap-4 divide-y divide-gray-100">
                  {/* Cash Payment */}
                  <div className="pt-1 first:pt-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base">💵</span>
                      <span className="text-sm font-bold text-gray-800">Cash Payment</span>
                    </div>
                    {(() => {
                      const cashVal = formatCurrency(analyticsData?.paymentMethods?.cash?.totalAmount ?? 0);
                      return (
                        <div 
                          className={`font-black text-[#111] tracking-tight leading-tight whitespace-nowrap truncate ${getResponsiveNumberClass(cashVal)}`}
                          title={cashVal}
                        >
                          {cashVal}
                        </div>
                      );
                    })()}
                    <div className="text-xs font-semibold text-gray-500 mt-1">
                      {analyticsData?.paymentMethods?.cash?.transactionCount ?? 0} transactions
                    </div>
                  </div>

                  {/* GCash Payment */}
                  <div className="pt-4">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base">📱</span>
                      <span className="text-sm font-bold text-gray-800">GCash Payment</span>
                    </div>
                    {(() => {
                      const gcashVal = formatCurrency(analyticsData?.paymentMethods?.gcash?.totalAmount ?? 0);
                      return (
                        <div 
                          className={`font-black text-[#111] tracking-tight leading-tight whitespace-nowrap truncate ${getResponsiveNumberClass(gcashVal)}`}
                          title={gcashVal}
                        >
                          {gcashVal}
                        </div>
                      );
                    })()}
                    <div className="text-xs font-semibold text-gray-500 mt-1">
                      {analyticsData?.paymentMethods?.gcash?.transactionCount ?? 0} transactions
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Branch Performance Card */}
            <div className="bg-white/95 backdrop-blur-md p-6 rounded-2xl border border-purple-500/15 shadow-[0_8px_32px_rgba(0,0,0,0.05)] flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-black text-[#111] flex items-center gap-2">
                    <span className="text-xl">🏢</span> Branch Performance
                  </h3>
                  {!isSuperAdmin && (
                    <span className="text-[11px] font-bold text-gray-400">Assigned Branch</span>
                  )}
                </div>

                <div className="flex flex-col gap-4 divide-y divide-gray-100">
                  {(analyticsData?.branchPerformance && analyticsData.branchPerformance.length > 0) ? (
                    analyticsData.branchPerformance.map((bp: any) => {
                      const bpVal = formatCurrency(bp.revenue ?? 0);
                      return (
                        <div key={bp.branch} className="pt-3 first:pt-0">
                          <div className="text-sm font-bold text-gray-800 mb-0.5 flex items-center gap-1.5">
                            <span>📍</span> {bp.branch}
                          </div>
                          <div 
                            className={`font-black text-[#111] tracking-tight leading-tight whitespace-nowrap truncate ${getResponsiveNumberClass(bpVal)}`}
                            title={bpVal}
                          >
                            {bpVal}
                          </div>
                          <div className="text-xs font-semibold text-gray-500 mt-0.5">
                            {bp.orders ?? 0} orders
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-xs font-semibold text-gray-400 py-3">
                      No branch performance data recorded yet.
                    </div>
                  )}
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: User Growth */}
          <div className="lg:col-span-2">
            <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-purple-500/15 shadow-sm p-6 md:p-8 flex flex-col h-full">
              <div className="mb-5 pb-4 border-b border-black/5 flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-bold text-[#111] mb-1">Year-Over-Year User Growth</h3>
                  <p className="text-sm text-[#666]">Lifetime Registration Overview</p>
                </div>
              </div>
              <div className={`w-full border-2 ${styles.borderMain} rounded-xl overflow-hidden`}>
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-black/5">
                      <th className="py-4 px-5 font-bold text-[#111] text-sm uppercase tracking-wide border-b border-black/5">Year</th>
                      <th className="py-4 px-5 font-bold text-[#111] text-sm uppercase tracking-wide border-b border-black/5">New Users</th>
                      <th className="py-4 px-5 font-bold text-[#111] text-sm uppercase tracking-wide border-b border-black/5 hidden md:table-cell">Trend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {userGrowthData.map((data, idx) => (
                      <tr 
                        key={idx} 
                        className="border-b border-black/5 hover:bg-black/5 transition-colors cursor-pointer"
                        onClick={() => setSelectedYearData(data)}
                      >
                        <td className="py-4 px-5 font-medium text-[#111] text-sm">{data.year}</td>
                        <td className="py-4 px-5 font-medium text-[#111] text-sm">{data.users}</td>
                        <td className="py-4 px-5 hidden md:table-cell">
                          <div className={`font-bold text-sm flex items-center gap-1.5 ${data.trendUp ? 'text-green-600' : 'text-red-600'}`}>
                            {data.trendUp ? <TrendingUp size={18} /> : <TrendingDown size={18} />} {data.trend}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
          </>
        ) : (
          <RepairAnalyticsView 
            selectedBranch={selectedBranch}
            isSuperAdmin={isSuperAdmin}
            userBranch={userBranch}
            dateFilter={dateFilter}
            setDateFilter={setDateFilter}
            customStartDate={customStartDate}
            setCustomStartDate={setCustomStartDate}
            customEndDate={customEndDate}
            setCustomEndDate={setCustomEndDate}
            exportTriggerRef={repairExportRef}
            pdfGeneratorRef={repairPdfRef}
          />
        )}
      </div>

      {selectedSalesScope && (
        <SalesBreakdownModal
          isOpen={!!selectedSalesScope}
          onClose={() => setSelectedSalesScope(null)}
          scope={selectedSalesScope.scope}
          title={selectedSalesScope.title}
          dateFilter={dateFilter}
          customStartDate={customStartDate}
          customEndDate={customEndDate}
          initialBranch={isSuperAdmin ? selectedBranch : (userBranch || 'Tagoloan')}
          isSuperAdmin={isSuperAdmin}
          userBranch={userBranch || 'Tagoloan'}
        />
      )}

      {selectedYearData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm transition-opacity" onClick={() => setSelectedYearData(null)}>
          <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
            <div className="p-5 border-b border-black/5 flex justify-between items-center bg-gray-50/50">
              <h3 className="font-bold text-[#111] text-lg">{selectedYearData.year} Details</h3>
              <button className="text-gray-400 hover:text-black transition-colors" onClick={() => setSelectedYearData(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-5">
              <div className="flex justify-between items-center pb-4 border-b border-gray-100">
                <span className="text-[#666] font-medium">New Users</span>
                <span className="font-bold text-xl text-[#111]">{selectedYearData.users}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#666] font-medium">Yearly Trend</span>
                <div className={`font-bold text-lg flex items-center gap-1.5 ${selectedYearData.trendUp ? 'text-green-600' : 'text-red-600'}`}>
                  {selectedYearData.trendUp ? <TrendingUp size={20} /> : <TrendingDown size={20} />} 
                  {selectedYearData.trend}
                </div>
              </div>
            </div>
            <div className="p-4 bg-gray-50/80 border-t border-black/5">
              <button 
                className="w-full py-2.5 rounded-xl bg-[#bd00ff] text-white font-semibold hover:bg-purple-700 transition-colors"
                onClick={() => setSelectedYearData(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Send PDF Report to Super Admin Modal */}
      {sendModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isSendingReport && setSendModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-purple-100 overflow-hidden animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#5c0099] via-[#7b1fa2] to-[#9b1fe8] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Send size={18} />
                <div>
                  <h3 className="text-sm font-black m-0">Send PDF Report to Super Admin</h3>
                  <p className="text-[11px] text-purple-100 m-0">
                    {analyticsView === 'repair' ? 'Repair Analytics' : 'Product Analytics'} • {effectiveBranchLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isSendingReport && setSendModalOpen(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/15 cursor-pointer border-none bg-transparent"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-xl bg-purple-50/70 border border-purple-200/70 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-gray-500 font-semibold">Report Type:</span>
                  <span className="font-bold text-[#5c0099]">
                    {analyticsView === 'repair' ? 'Repair Analytics PDF' : 'Product Analytics PDF'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 font-semibold">Branch:</span>
                  <span className="font-bold text-gray-900">{effectiveBranchLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 font-semibold">Period:</span>
                  <span className="font-bold text-gray-900">{currentPeriodLabel}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Remarks / Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={sendNotes}
                  onChange={(e) => setSendNotes(e.target.value)}
                  placeholder="e.g., Monthly branch performance summary for Super Admin review..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 focus:border-[#5c0099] focus:ring-2 focus:ring-purple-200/50 text-xs text-gray-900 outline-none resize-none"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSendingReport}
                onClick={() => setSendModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-200 cursor-pointer border-none bg-transparent"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSendingReport}
                onClick={handleSendToSuperAdmin}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#5c0099] hover:bg-[#4a007a] text-white cursor-pointer border-none inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Send size={13} />
                <span>{isSendingReport ? 'Sending PDF...' : 'Send Report'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {reportToast && (
        <div
          className={`fixed bottom-5 right-5 z-[130] px-4 py-3 rounded-xl shadow-xl border text-xs sm:text-sm font-bold flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3 ${
            reportToast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {reportToast.type === 'success' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
          <span>{reportToast.message}</span>
        </div>
      )}
    </>
  );
}

function StatCard({
  icon,
  label,
  value,
  subText,
  iconBg,
  iconColor,
  onClick,
  actionHint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subText?: React.ReactNode;
  iconBg: string;
  iconColor: string;
  onClick?: () => void;
  actionHint?: string;
}) {
  const valueClass = getResponsiveNumberClass(value);
  const isClickable = typeof onClick === 'function';

  const cardClasses = `bg-white/95 backdrop-blur-md p-6 rounded-2xl flex flex-col justify-between gap-3 border border-purple-500/15 shadow-[0_8px_32px_rgba(0,0,0,0.05)] h-full w-full text-left overflow-hidden transition-all ${
    isClickable
      ? 'cursor-pointer hover:-translate-y-1 hover:border-purple-400/60 hover:shadow-[0_12px_36px_rgba(189,0,255,0.12)] active:scale-[0.99] group focus:outline-none focus:ring-2 focus:ring-[#bd00ff]/40'
      : ''
  }`;

  const content = (
    <>
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className={`w-11 h-11 rounded-xl flex justify-center items-center ${iconBg} ${iconColor}`}>
            {icon}
          </div>
          {isClickable && actionHint && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-purple-50 text-[#8b00cc] border border-purple-200/70 group-hover:bg-[#bd00ff] group-hover:text-white group-hover:border-[#bd00ff] transition-colors">
              <span>{actionHint}</span>
              <ExternalLink size={11} />
            </span>
          )}
        </div>
        <span className="text-xs font-bold text-[#666] uppercase tracking-wider block truncate">{label}</span>
        <h3 
          className={`font-black text-[#111] mt-1 tracking-tight leading-tight whitespace-nowrap truncate ${valueClass}`}
          title={value}
        >
          {value}
        </h3>
      </div>
      {subText && <div className="mt-1 text-xs font-semibold overflow-hidden">{subText}</div>}
    </>
  );

  if (isClickable) {
    return (
      <button type="button" onClick={onClick} className={cardClasses}>
        {content}
      </button>
    );
  }

  return <div className={cardClasses}>{content}</div>;
}

function ChartBar({ 
  label, 
  height, 
  color, 
  value,
  align = 'center'
}: { 
  label: string, 
  height: string, 
  color?: string, 
  value?: number,
  align?: 'center' | 'left' | 'right'
}) {
  const [h, setH] = useState('0%');
  
  useEffect(() => {
    const timer = setTimeout(() => {
      setH(height);
    }, 50);
    return () => clearTimeout(timer);
  }, [height]);

  const tooltipAlignClass = 
    align === 'right' ? 'right-0' :
    align === 'left' ? 'left-0' :
    'left-1/2 -translate-x-1/2';

  return (
    <div className="flex flex-col items-center justify-end h-full w-full gap-1 sm:gap-2 group">
      <div 
        className={`w-full max-w-[14px] xs:max-w-[20px] sm:max-w-[32px] md:max-w-[40px] ${color || 'bg-[#bd00ff]'} rounded-t-xs sm:rounded-t-md hover:brightness-125 active:brightness-125 transition-all duration-300 cursor-pointer relative flex justify-center`}
        style={{ height: h }}
      >
        {value !== undefined && (
          <div className={`absolute bottom-full mb-2.5 opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-all bg-black text-white text-[10px] sm:text-xs font-semibold px-2.5 py-1.5 rounded-lg pointer-events-none whitespace-nowrap z-30 shadow-xl ${tooltipAlignClass}`}>
            {formatCurrency(value)}
          </div>
        )}
      </div>
      <span className="text-[#111] font-semibold text-[9px] xs:text-[10px] sm:text-xs md:text-sm tracking-tight">{label}</span>
    </div>
  );
}



