"use client";

import { useState, useEffect } from 'react';
import { Pencil, Receipt, UserCircle2, User, Sparkles, FileText, Calendar, Building2, ShoppingBag, ArrowUpDown, QrCode, CreditCard, CheckCircle2, Clock, XCircle, Phone, Eye } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { resolveDisplayUniqueId } from '../../lib/unique-id';
import { AppPagination } from '../../components/ui/pagination';
import { FadeArc } from '../../components/ui/FadeArc';
import CustomDropdown, { DropdownOption } from '../../components/ui/CustomDropdown';
import InstallmentApplicantDetailsModal from '../../components/AdminSide/InstallmentApplicantDetailsModal';

const ITEMS_PER_PAGE = 5;

const SORT_OPTIONS: DropdownOption[] = [
  { value: 'newest', label: 'Newest First', icon: ArrowUpDown, iconColor: 'text-[#8b00cc]', badgeBg: 'bg-purple-50' },
  { value: 'oldest', label: 'Oldest First', icon: ArrowUpDown, iconColor: 'text-[#8b00cc]', badgeBg: 'bg-purple-50' }
];

interface ReceiptItem {
  id: string;
  orderNum: string;
  referenceId?: string;
  date: string;
  deviceName: string;
  deviceImage?: string;
  branch?: string;
  amount: number;
  quantity?: number;
  paymentType: string;
  status?: string;
  uniqueId?: string | null;
  deviceImei?: string | null;
  downpaymentAmount?: number;
  remainingBalance?: number;
  createdAt: string;
}

export default function CustomerDigitalReceipt({ user }: { user?: any }) {
  const router = useRouter();
  const navigate = router.push;
  
  const [activeTab, setActiveTab] = useState<'orders' | 'installments'>('orders');
  const [installmentApps, setInstallmentApps] = useState<any[]>([]);
  const [isInstallmentsLoading, setIsInstallmentsLoading] = useState(true);
  const [installmentPage, setInstallmentPage] = useState(1);
  const [installmentTotalPages, setInstallmentTotalPages] = useState(1);
  const [installmentTotalCount, setInstallmentTotalCount] = useState(0);
  const [installmentSortOrder, setInstallmentSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [selectedInstallmentApp, setSelectedInstallmentApp] = useState<any | null>(null);

  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [receipts, setReceipts] = useState<ReceiptItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'installments') {
        setActiveTab('installments');
      }
    }
  }, []);

  useEffect(() => {
    setIsInstallmentsLoading(true);
    const dbSortOrder = installmentSortOrder === 'newest' ? 'desc' : 'asc';
    fetch(`/api/customer/installment-requirements?page=${installmentPage}&limit=${ITEMS_PER_PAGE}&sort=${dbSortOrder}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.applications)) {
          setInstallmentApps(data.applications);
          setInstallmentTotalCount(typeof data.total === 'number' ? data.total : data.applications.length);
          setInstallmentTotalPages(data.totalPages || 1);
        } else {
          setInstallmentApps([]);
          setInstallmentTotalCount(0);
          setInstallmentTotalPages(1);
        }
      })
      .catch(() => {
        setInstallmentApps([]);
        setInstallmentTotalCount(0);
        setInstallmentTotalPages(1);
      })
      .finally(() => setIsInstallmentsLoading(false));
  }, [installmentPage, installmentSortOrder]);

  useEffect(() => {
    setIsLoading(true);
    const dbSortOrder = sortOrder === 'newest' ? 'desc' : 'asc';
    fetch(`/api/purchases?page=${currentPage}&limit=${ITEMS_PER_PAGE}&sort=${dbSortOrder}`)
      .then(res => {
        if (!res.ok) throw new Error("Failed to load");
        return res.json();
      })
      .then(data => {
        if (data && Array.isArray(data.purchases)) {
          const mapped = data.purchases.map((item: any) => ({
            id: item.id,
            orderNum: item.referenceId ? item.referenceId.replace(/^#/, '') : item.id.slice(-6).toUpperCase(),
            referenceId: item.referenceId || `#${item.id.slice(-6).toUpperCase()}`,
            date: new Date(item.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
            deviceName: item.device?.name || "Custom Print Product",
            deviceImage: item.device?.image || item.device?.images?.[0] || null,
            branch: item.branch || "Tagoloan",
            amount: item.amount,
            quantity: item.quantity || 1,
            paymentType: item.paymentType || "Full Payment",
            status: item.status,
            uniqueId: item.uniqueId || item.imei || null,
            deviceImei: item.deviceImei || (/^\d{14,16}$/.test(String(item.imei || '').trim()) ? String(item.imei).trim() : null),
            downpaymentAmount: item.downpaymentAmount || 0,
            remainingBalance: item.remainingBalance || 0,
            createdAt: item.createdAt
          }));
          setReceipts(mapped);
          setTotalCount(data.total || 0);
          setTotalPages(data.totalPages || 1);
        } else {
          setReceipts([]);
          setTotalCount(0);
          setTotalPages(1);
        }
      })
      .catch(err => {
        console.error(err);
        setReceipts([]);
        setTotalCount(0);
        setTotalPages(1);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [currentPage, sortOrder]);

  const getPaymentBadge = (type: string) => {
    const lower = (type || '').toLowerCase();
    if (lower.includes('downpayment')) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80 shrink-0">
          Downpayment
        </span>
      );
    }
    if (lower.includes('gcash')) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200/80 shrink-0">
          GCash
        </span>
      );
    }
    if (lower.includes('cash')) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200/80 shrink-0">
          Cash on Pickup
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 shrink-0">
        Full Payment
      </span>
    );
  };

  return (
    <main className="flex-1 p-4 sm:p-6 md:p-10 font-['Inter'] flex justify-center bg-[#fbfaff]">
      <div className="w-full max-w-6xl flex flex-col md:flex-row gap-6">

        {/* Left Sidebar */}
        <aside className="w-full md:w-[280px] flex flex-col gap-5 shrink-0">
          {/* User Profile Summary Card */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-purple-100/90 flex flex-col items-center gap-3.5 text-center transition-all hover:border-purple-200">
            <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-purple-200 shadow-sm flex items-center justify-center bg-purple-50/50">
              {user?.image ? (
                <img src={user.image} alt="User Avatar" className="w-full h-full object-cover" />
              ) : (
                <UserCircle2 size={80} className="text-purple-300" />
              )}
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="text-lg font-black text-gray-950 truncate max-w-[220px]">{user?.name || "Customer"}</span>
              <button 
                onClick={() => navigate('/customer/profile')}
                className="flex items-center gap-1.5 text-purple-700 bg-purple-50 hover:bg-purple-100 px-2.5 py-0.5 rounded-full font-bold text-xs border border-purple-100 transition-colors cursor-pointer"
              >
                <Pencil size={11} className="text-[#8b00cc]" />
                <span>Edit Profile</span>
              </button>
            </div>
          </div>
          
          {/* Navigation Menu */}
          <nav className="bg-white rounded-3xl p-2.5 shadow-sm border border-purple-100/90 flex flex-col gap-1.5">
            <button 
              onClick={() => navigate('/customer/profile')}
              className="flex items-center gap-3 w-full p-3.5 rounded-2xl border-none cursor-pointer text-left bg-transparent hover:bg-purple-50/80 transition-all text-gray-700 hover:text-[#8b00cc] font-bold text-sm group"
            >
              <div className="w-8 h-8 rounded-xl bg-purple-50 group-hover:bg-purple-100/80 flex items-center justify-center transition-colors">
                <User className="text-[#6b588c] group-hover:text-[#8b00cc] transition-colors" size={18} />
              </div>
              <span>Profile</span>
            </button>

            <button 
              className="flex items-center gap-3 w-full p-3.5 rounded-2xl bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] text-white font-bold text-sm cursor-pointer text-left transition-all border-none shadow-sm shadow-purple-500/25"
            >
              <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
                <Receipt size={18} className="text-white" />
              </div>
              <span>Order History</span>
            </button>

          </nav>
        </aside>

        {/* Main Content Area */}
        <section className="flex-1 bg-white rounded-3xl p-6 sm:p-8 md:p-10 shadow-sm border border-purple-100/90 flex flex-col min-h-[500px]">
          
          {/* Header */}
          <div className="flex flex-col gap-4 border-b border-purple-100 pb-5 mb-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl sm:text-3xl font-black text-gray-950 m-0 tracking-tight">
                    {activeTab === 'orders' ? 'Order History' : 'Installment Applications'}
                  </h2>
                  <Sparkles size={20} className="text-[#bd00ff]" />
                </div>
                <p className="text-gray-500 m-0 mt-1 font-medium text-xs sm:text-sm">
                  {activeTab === 'orders'
                    ? 'View and download your official transaction receipts and order history.'
                    : 'Track your Skyro & Home Credit installment requirements and approval status.'}
                </p>
              </div>

              {/* Top Toolbar / Sort Controls */}
              {activeTab === 'orders' ? (
                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
                  <span className="text-xs font-bold text-purple-700 bg-purple-50 border border-purple-100 px-3 py-1.5 rounded-xl whitespace-nowrap">
                    {totalCount} {totalCount === 1 ? 'Order' : 'Orders'}
                  </span>

                  <CustomDropdown
                    value={sortOrder}
                    onChange={(val) => {
                      setSortOrder(val as 'newest' | 'oldest');
                      setCurrentPage(1);
                    }}
                    options={SORT_OPTIONS}
                    size="sm"
                    align="right"
                    className="w-[155px]"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
                  <span className="text-xs font-bold text-purple-700 bg-purple-50 border border-purple-100 px-3 py-1.5 rounded-xl whitespace-nowrap">
                    {installmentTotalCount} {installmentTotalCount === 1 ? 'Application' : 'Applications'}
                  </span>

                  <CustomDropdown
                    value={installmentSortOrder}
                    onChange={(val) => {
                      setInstallmentSortOrder(val as 'newest' | 'oldest');
                      setInstallmentPage(1);
                    }}
                    options={SORT_OPTIONS}
                    size="sm"
                    align="right"
                    className="w-[155px]"
                  />
                </div>
              )}
            </div>

            {/* Tab Switcher: Order History | Installments (Skyro / Home Credit) */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  activeTab === 'orders'
                    ? 'bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] text-white border-transparent shadow-sm'
                    : 'bg-white text-gray-700 border-purple-100 hover:bg-purple-50'
                }`}
              >
                <Receipt size={14} />
                <span>Order History ({totalCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('installments')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  activeTab === 'installments'
                    ? 'bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] text-white border-transparent shadow-sm'
                    : 'bg-white text-gray-700 border-purple-100 hover:bg-purple-50'
                }`}
              >
                <CreditCard size={14} />
                <span>Installments ({installmentTotalCount})</span>
              </button>
            </div>
          </div>

          {activeTab === 'installments' ? (
            <>
            <div className="flex flex-col gap-3.5 flex-1">
              {isInstallmentsLoading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3 my-auto">
                  <FadeArc className="w-9 h-9 text-[#8b00cc]" />
                  <p className="text-gray-500 font-semibold text-xs">Loading your installment applications...</p>
                </div>
              ) : installmentApps.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center gap-3 bg-purple-50/40 rounded-2xl border border-dashed border-purple-200 my-auto">
                  <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center text-[#8b00cc] shadow-sm border border-purple-100">
                    <CreditCard size={24} />
                  </div>
                  <h3 className="text-base font-bold text-gray-800 m-0">No installment applications yet</h3>
                  <p className="text-xs text-gray-500 m-0 max-w-xs">
                    You can apply for Skyro or Home Credit installment plans directly from any product page.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/customer/products')}
                    className="mt-1 px-5 py-2 rounded-xl bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] text-white font-bold text-xs border-none cursor-pointer shadow-sm"
                  >
                    Browse Products
                  </button>
                </div>
              ) : (
                installmentApps.map((app) => {
                  const isSkyro = String(app.provider || '').toLowerCase().includes('skyro');
                  const isApproved = app.status === 'Approved';
                  const isDeclined = app.status === 'Declined';
                  const isContacted = app.status === 'Contacted';
                  return (
                    <div
                      key={app.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedInstallmentApp(app)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedInstallmentApp(app);
                        }
                      }}
                      className={`p-4 sm:p-5 rounded-2xl border flex flex-col gap-3 transition-all cursor-pointer hover:shadow-md ${
                        isApproved
                          ? 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-300 shadow-xs'
                          : isDeclined
                            ? 'bg-rose-50/30 border-rose-200 hover:border-rose-300'
                            : 'bg-white border-purple-100/90 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-gray-950 text-base">{app.deviceName}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border ${
                              isSkyro
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {app.provider}
                          </span>
                        </div>

                        {isApproved ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-600 text-white shadow-xs w-fit">
                            <CheckCircle2 size={13} />
                            Approved
                          </span>
                        ) : isDeclined ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-200 w-fit">
                            <XCircle size={13} />
                            Declined
                          </span>
                        ) : isContacted ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-blue-100 text-blue-700 border border-blue-200 w-fit">
                            <Phone size={13} />
                            Contacted
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200 w-fit">
                            <Clock size={13} />
                            Pending Review
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-4 flex-wrap text-xs text-gray-500 font-semibold">
                        <span className="inline-flex items-center gap-1">
                          <Building2 size={13} className="text-[#8b00cc]" />
                          {app.branch} Branch
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={13} className="text-gray-400" />
                          Submitted {new Date(app.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#8b00cc] font-bold ml-auto">
                          <Eye size={13} />
                          View Details
                        </span>
                      </div>

                      {isApproved && (
                        <div className="p-3 rounded-xl bg-emerald-100/70 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-start gap-2">
                          <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                          <span>
                            Your {app.provider} installment application is APPROVED! Please visit {app.branch} Branch with your valid ID to finalize and claim your {app.deviceName}.
                          </span>
                        </div>
                      )}

                      {isDeclined && (
                        <div className="p-3 rounded-xl bg-rose-100/60 border border-rose-200 text-rose-900 text-xs font-semibold flex items-start gap-2">
                          <XCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                          <span>
                            Your application was declined. Please contact {app.branch} Branch for details or to submit updated requirements.
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {!isInstallmentsLoading && installmentTotalCount > 0 && (
              <div className="sticky bottom-4 z-20 mt-6 bg-white/95 backdrop-blur-md border border-purple-100 rounded-2xl shadow-lg px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                <span className="text-xs font-semibold text-gray-500 whitespace-nowrap shrink-0">
                  Showing {(installmentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(installmentPage * ITEMS_PER_PAGE, installmentTotalCount)} of {installmentTotalCount}{' '}
                  {installmentTotalCount === 1 ? 'application' : 'applications'} (5/page) • Page{' '}
                  <span className="text-gray-900 font-bold">{installmentPage}</span> of{' '}
                  <span className="text-gray-900 font-bold">{Math.max(1, installmentTotalPages)}</span>
                </span>
                <AppPagination
                  currentPage={installmentPage}
                  totalPages={installmentTotalPages}
                  onPageChange={(p) => {
                    setInstallmentPage(p);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  showWhenSinglePage
                />
              </div>
            )}
            </>
          ) : (
          <>
          {/* Receipts List */}
          <div className="flex flex-col gap-3.5 flex-1">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 my-auto">
                <FadeArc className="w-9 h-9 text-[#8b00cc]" />
                <p className="text-gray-500 font-semibold text-xs">Fetching your receipts...</p>
              </div>
            ) : receipts.map(item => (
              <div 
                key={item.id} 
                className="group flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-5 border border-purple-100/90 rounded-2xl bg-white hover:border-purple-200 hover:shadow-md hover:bg-purple-50/10 transition-all duration-200 gap-4"
              >
                {/* Left details with icon/thumbnail */}
                <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 flex-1 min-w-0">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 min-w-[48px] min-h-[48px] sm:min-w-[56px] sm:min-h-[56px] max-w-[48px] max-h-[48px] sm:max-w-[56px] sm:max-h-[56px] rounded-2xl bg-purple-50/70 border border-purple-100 flex items-center justify-center overflow-hidden shrink-0 group-hover:scale-105 transition-transform">
                    {item.deviceImage ? (
                      <img src={item.deviceImage} alt={item.deviceName} className="w-full h-full object-cover block" />
                    ) : (
                      <Receipt className="text-[#8b00cc]" size={24} />
                    )}
                  </div>

                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-black text-gray-950 text-base">
                        Order #{item.orderNum}
                      </span>
                      {getPaymentBadge(item.paymentType)}
                      {item.branch && (
                        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 bg-gray-50 border border-gray-100 px-2 py-0.5 rounded-md">
                          <Building2 size={11} className="text-purple-400" />
                          {item.branch}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-purple-700 bg-purple-50 border border-purple-200/80 px-2 py-0.5 rounded-md">
                        <QrCode size={11} className="text-[#8b00cc]" />
                        Unique ID: {resolveDisplayUniqueId(item.uniqueId, item.deviceName, item.branch, 1, item.orderNum)}
                      </span>
                      {item.deviceImei && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-gray-800 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-md">
                          IMEI: {item.deviceImei}
                        </span>
                      )}
                    </div>

                    <h4 className="text-gray-900 font-bold text-sm sm:text-base truncate m-0 group-hover:text-[#8b00cc] transition-colors">
                      {item.deviceName} {item.quantity && item.quantity > 1 ? `(x${item.quantity})` : ''}
                    </h4>

                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="flex items-center gap-1 text-gray-500 font-medium text-xs">
                        <Calendar size={12} className="text-gray-400" />
                        Bought on {item.date}
                      </span>
                      <span className="text-[#8b00cc] font-black text-sm sm:text-base">
                        ₱{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right CTA */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-purple-50">
                  <button 
                    onClick={() => navigate(`/customer/receipt-view/${item.id}`)}
                    className="w-full sm:w-auto px-5 py-2.5 bg-gray-950 hover:bg-gradient-to-r hover:from-[#8b00cc] hover:to-[#bd00ff] text-white font-bold rounded-xl shadow-xs hover:shadow-md transition-all cursor-pointer border-none text-xs sm:text-sm flex items-center justify-center gap-2"
                  >
                    <FileText size={15} />
                    <span>View Receipt</span>
                  </button>
                </div>
              </div>
            ))}

            {/* Empty state */}
            {!isLoading && receipts.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 px-4 text-center my-auto">
                <div className="w-16 h-16 rounded-3xl bg-purple-50 border border-purple-100 flex items-center justify-center text-[#8b00cc] mb-3">
                  <Receipt size={32} />
                </div>
                <h3 className="text-lg font-black text-gray-900 m-0 mb-1">No Receipts Found</h3>
                <p className="text-gray-500 text-xs sm:text-sm font-medium max-w-sm mb-4">
                  You haven&apos;t completed any purchases yet. Your digital receipts will be saved here once you make an order.
                </p>
                <button
                  onClick={() => navigate('/customer/products')}
                  className="px-5 py-2.5 bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] text-white font-bold text-xs sm:text-sm rounded-xl border-none cursor-pointer hover:shadow-md transition-all flex items-center gap-2"
                >
                  <ShoppingBag size={15} />
                  <span>Browse Products</span>
                </button>
              </div>
            )}
          </div>

          {/* Pagination */}
          {!isLoading && totalCount > 0 && (
            <div className="sticky bottom-4 z-20 mt-6 bg-white/95 backdrop-blur-md border border-purple-100 rounded-2xl shadow-lg px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <span className="text-xs font-semibold text-gray-500 whitespace-nowrap shrink-0">
                Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, totalCount)} of {totalCount}{' '}
                {totalCount === 1 ? 'receipt' : 'receipts'} (5/page) • Page{' '}
                <span className="text-gray-900 font-bold">{currentPage}</span> of{' '}
                <span className="text-gray-900 font-bold">{Math.max(1, totalPages)}</span>
              </span>
              <AppPagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(p) => {
                  setCurrentPage(p);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                showWhenSinglePage
              />
            </div>
          )}
          </>
          )}

        </section>

      </div>

      <InstallmentApplicantDetailsModal
        isOpen={Boolean(selectedInstallmentApp)}
        applicant={selectedInstallmentApp}
        onClose={() => setSelectedInstallmentApp(null)}
        readOnlyCustomerView
      />
    </main>
  );
}

