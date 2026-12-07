"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Building2, 
  HelpCircle, 
  FileText, 
  Settings,
  ChevronRight, 
  ChevronLeft,
  Phone, 
  Mail, 
  MapPin, 
  QrCode, 
  ShieldCheck, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  BookOpen, 
  Sparkles, 
  Headphones, 
  Smartphone,
  CreditCard,
  Wrench,
  CheckCircle2,
  Lock,
  X,
  MessageSquare,
  RotateCw
} from 'lucide-react';
import { FadeArc } from '../../components/ui/FadeArc';

export default function CashierSettings({ initialUser }: { initialUser?: any }) {
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<'menu' | 'branch' | 'help' | 'terms'>('menu');
  
  // Data states
  const [user, setUser] = useState<any>(initialUser || null);
  const [branchDetails, setBranchDetails] = useState<any>(null);
  const [faqs, setFaqs] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Help & Support state
  const [faqSearch, setFaqSearch] = useState('');
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);
  const [activeHelpTab, setActiveHelpTab] = useState<'faqs' | 'guide' | 'contact' | 'questions'>('faqs');
  const [supportQuestions, setSupportQuestions] = useState<any[]>([]);
  const [loadingSupportQuestions, setLoadingSupportQuestions] = useState(false);
  const [activeQuestionModal, setActiveQuestionModal] = useState<any>(null);

  // Terms & Privacy tab
  const [activePolicyTab, setActivePolicyTab] = useState<'terms' | 'privacy'>('terms');

  // Fetch profile if not provided
  useEffect(() => {
    if (!user) {
      fetch('/api/profile')
        .then(res => res.json())
        .then(data => {
          if (data && !data.error) {
            setUser(data);
          }
        })
        .catch(err => console.error('Failed to fetch profile:', err));
    }
  }, [user]);

  // Fetch Branch Information
  useEffect(() => {
    const fetchBranch = async () => {
      try {
        const res = await fetch('/api/branches');
        const data = await res.json();
        if (data && Array.isArray(data.branches)) {
          const userBranchName = user?.branch || 'Tagoloan';
          const matched = data.branches.find(
            (b: any) => b.name?.toLowerCase() === userBranchName.toLowerCase()
          );
          if (matched) {
            setBranchDetails(matched);
          } else if (data.branches.length > 0) {
            setBranchDetails(data.branches[0]);
          }
        }
      } catch (err) {
        console.error('Failed to fetch branch details:', err);
      }
    };

    if (user?.branch || !branchDetails) {
      fetchBranch();
    }
  }, [user]);

  // Fetch FAQs
  useEffect(() => {
    fetch('/api/faqs')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setFaqs(data);
        }
      })
      .catch(err => console.error('Failed to fetch FAQs:', err));
  }, []);

  // Fetch Support Questions (Assigned branch questions for cashier read-only)
  const fetchSupportQuestions = async () => {
    setLoadingSupportQuestions(true);
    try {
      const res = await fetch('/api/support/questions');
      const data = await res.json();
      if (data && Array.isArray(data.questions)) {
        setSupportQuestions(data.questions);
      }
    } catch (err) {
      console.error('Failed to fetch support questions for cashier:', err);
    } finally {
      setLoadingSupportQuestions(false);
    }
  };

  useEffect(() => {
    fetchSupportQuestions();
  }, []);

  // Fetch Policies
  useEffect(() => {
    fetch('/api/policies')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setPolicies(data);
        }
      })
      .catch(err => console.error('Failed to fetch policies:', err));
  }, []);

  const assignedBranch = user?.branch || branchDetails?.name || 'Tagoloan';

  const filteredFaqs = faqs.filter(faq => 
    faq.question?.toLowerCase().includes(faqSearch.toLowerCase()) ||
    faq.answer?.toLowerCase().includes(faqSearch.toLowerCase())
  );

  const purchasePolicy = policies.find(p => p.type === 'PURCHASE')?.content || 
    'All product purchases made through Graphix are subject to store availability and verification. Customers must inspect physical items upon delivery or in-store pickup. Warranty terms apply according to manufacturer and store standards.';

  const refundPolicy = policies.find(p => p.type === 'REFUND')?.content || 
    'Returns and exchanges are accepted within 7 days of purchase with valid proof of receipt and in original packaging. Replacement applies to verified hardware defects. Physical and liquid damages are not eligible for replacement or refunds.';
  
  const paymentPolicy = policies.find(p => p.type === 'PAYMENT')?.content || 
    'Graphix supports cash, GCash, and verified digital payment methods. For installment and downpayment transactions, remaining balances must be settled according to the agreed schedule prior to final device release. All transactions are securely processed and recorded with corresponding official reference receipts.';
  
  const repairPolicy = policies.find(p => p.type === 'REPAIR')?.content || 
    'Devices submitted for repair undergo initial intake diagnostics. Customers will receive quotation estimates for required parts and labor. Work commences only upon customer confirmation. Graphix provides a 30-day service warranty on replaced parts and diagnostic labor, excluding subsequent liquid or accidental physical damage.';

  const privacyPolicy = policies.find(p => p.type === 'PRIVACY')?.content || 
    'Graphix values customer privacy and is committed to protecting personal data. We collect customer information including name, email, phone number, and branch preferences solely for account authentication, order fulfillment, repair tracking, and service notifications. We do not sell or disclose personal data to unauthorized third parties.';

  return (
    <div className="flex flex-col gap-6 w-full font-['Inter']">
      {/* 1. Main Settings Navigation Menu */}
      {activeSection === 'menu' && (
        <section className="bg-white rounded-3xl p-6 sm:p-8 md:p-10 shadow-sm border border-purple-100/90 flex flex-col w-full">
          <div className="flex items-center gap-3 border-b border-purple-100/80 pb-5 mb-6">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-purple-50 text-[#8b00cc] border border-purple-100/80 shadow-sm shrink-0">
              <Settings size={22} />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 uppercase tracking-wide m-0 border-none">
                Settings
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 font-medium m-0 mt-0.5">
                View your branch information, system operating guidelines, and store policies
              </p>
            </div>
          </div>

          <ul className="flex flex-col gap-3.5 list-none m-0 p-0">
            <SettingsItem 
              icon={<Building2 size={22} className="text-[#8b00cc] group-hover:text-white transition-colors" />}
              label="Branch Information"
              sublabel="View your assigned branch information and contact details"
              onClick={() => setActiveSection('branch')}
            />

            <SettingsItem 
              icon={<HelpCircle size={22} className="text-[#8b00cc] group-hover:text-white transition-colors" />}
              label="Help & Support"
              sublabel="Get help with Cashier functions, FAQs, and system support"
              onClick={() => setActiveSection('help')}
            />

            <SettingsItem 
              icon={<FileText size={22} className="text-[#8b00cc] group-hover:text-white transition-colors" />}
              label="Terms & Privacy"
              sublabel="View the current Terms & Conditions and Privacy Policy"
              onClick={() => setActiveSection('terms')}
            />
          </ul>
        </section>
      )}

      {/* 2. Branch Information Sub-View */}
      {activeSection === 'branch' && (
        <div className="flex flex-col gap-4 sm:gap-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border-2 border-[#BF00FF] flex flex-col gap-5 sm:gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4 sm:pb-5">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                  onClick={() => setActiveSection('menu')}
                  className="text-black hover:text-[#bd00ff] transition-colors border-none bg-transparent cursor-pointer p-1 -ml-1 shrink-0"
                  title="Back to Settings"
                >
                  <ChevronLeft size={28} />
                </button>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-purple-100 text-[#BF00FF] flex items-center justify-center shrink-0">
                  <Building2 size={22} />
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-gray-900 m-0 leading-tight">
                    {assignedBranch} Branch
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-500 font-medium m-0 mt-0.5">
                    Assigned store branch and operational contact information
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto pl-10 sm:pl-0">
                <span className="px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-full border border-emerald-200 flex items-center gap-1.5 shadow-2xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Active Branch
                </span>
                <span className="px-3 py-1 bg-purple-50 text-[#BF00FF] text-xs font-bold rounded-full border border-purple-200">
                  Read Only
                </span>
              </div>
            </div>

            {/* Branch Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              
              {/* Branch Address */}
              <div className="p-5 rounded-2xl bg-gray-50/80 border border-gray-200/80 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  <MapPin size={16} className="text-[#BF00FF]" />
                  Branch Address
                </div>
                <p className="text-base font-bold text-gray-900 m-0">
                  {branchDetails?.address || `${assignedBranch}, Misamis Oriental, Philippines`}
                </p>
              </div>

              {/* Branch Contact Phone */}
              <div className="p-5 rounded-2xl bg-gray-50/80 border border-gray-200/80 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  <Phone size={16} className="text-[#BF00FF]" />
                  Contact Number
                </div>
                <p className="text-base font-bold text-gray-900 m-0">
                  {branchDetails?.phone || '0967 123 4567'}
                </p>
              </div>

              {/* Branch Email */}
              <div className="p-5 rounded-2xl bg-gray-50/80 border border-gray-200/80 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  <Mail size={16} className="text-[#BF00FF]" />
                  Official Email
                </div>
                <p className="text-base font-bold text-gray-900 m-0">
                  {branchDetails?.email || `${assignedBranch.toLowerCase()}@graphix.com`}
                </p>
              </div>

              {/* Cashier Assignment Context */}
              <div className="p-5 rounded-2xl bg-gray-50/80 border border-gray-200/80 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  <ShieldCheck size={16} className="text-[#BF00FF]" />
                  Staff Role
                </div>
                <p className="text-base font-bold text-gray-900 m-0">
                  Authorized POS Cashier • {user?.name || 'Staff Member'}
                </p>
              </div>

            </div>

            {/* GCash Payment Information Card */}
            <div className="mt-2 p-6 rounded-3xl bg-gradient-to-br from-purple-50/60 to-purple-100/30 border border-purple-200/80 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-2xl bg-white text-[#BF00FF] border border-purple-200 flex items-center justify-center shadow-xs shrink-0">
                  <QrCode size={30} />
                </div>
                <div>
                  <span className="text-xs font-extrabold text-[#BF00FF] uppercase tracking-wider bg-white px-2.5 py-0.5 rounded-full border border-purple-200">
                    Official Branch GCash
                  </span>
                  <h4 className="text-lg font-black text-gray-900 mt-2 m-0">
                    {branchDetails?.gcashName || 'GRAPHIX MANAGEMENT'}
                  </h4>
                  <p className="text-base font-bold text-purple-900 tracking-wide mt-1 m-0">
                    {branchDetails?.gcashNumber || '0967 123 4567'}
                  </p>
                  <p className="text-xs text-gray-500 mt-1 font-medium m-0">
                    Customers can scan or transfer directly for in-store purchases and repair settlements.
                  </p>
                </div>
              </div>

              {branchDetails?.gcashQrCode && (
                <div className="p-2 bg-white rounded-2xl border border-purple-200 shadow-sm shrink-0">
                  <img 
                    src={branchDetails.gcashQrCode} 
                    alt="GCash QR Code" 
                    className="w-28 h-28 object-contain rounded-xl"
                  />
                </div>
              )}
            </div>

            <div className="bg-gray-50 rounded-2xl p-4 text-xs font-semibold text-gray-500 flex items-center gap-2 border border-gray-200">
              <Lock size={14} className="text-[#BF00FF] shrink-0" />
              <span>
                Branch configuration and GCash merchant parameters are maintained by Branch Administrators. If any details need updating, please contact your store supervisor.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3. Help & Support Sub-View */}
      {activeSection === 'help' && (
        <div className="flex flex-col gap-4 sm:gap-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border-2 border-[#BF00FF] flex flex-col gap-5 sm:gap-6">
            
            {/* Header with Consistent Back Button */}
            <div className="flex flex-col gap-4 border-b border-gray-100 pb-4 sm:pb-5">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                  onClick={() => setActiveSection('menu')}
                  className="text-black hover:text-[#bd00ff] transition-colors border-none bg-transparent cursor-pointer p-1 -ml-1 shrink-0"
                  title="Back to Settings"
                >
                  <ChevronLeft size={28} />
                </button>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-purple-100 text-[#BF00FF] flex items-center justify-center shrink-0">
                  <HelpCircle size={22} />
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-gray-900 m-0 leading-tight">Help & Support</h3>
                  <p className="text-xs sm:text-sm text-gray-500 font-medium m-0 mt-0.5">
                    Frequently asked questions, operation guides, and management contacts
                  </p>
                </div>
              </div>

              {/* Tabs: Sleek Horizontal Scroll Strip on Mobile */}
              <div className="flex bg-gray-100/90 p-1.5 rounded-2xl border border-gray-200 overflow-x-auto no-scrollbar gap-1 w-full max-w-full">
                <button
                  onClick={() => setActiveHelpTab('faqs')}
                  className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeHelpTab === 'faqs' 
                      ? 'bg-white text-[#BF00FF] shadow-xs' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  FAQs
                </button>
                <button
                  onClick={() => setActiveHelpTab('questions')}
                  className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeHelpTab === 'questions' 
                      ? 'bg-white text-[#BF00FF] shadow-xs' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Customer Inquiries ({supportQuestions.length})
                </button>
                <button
                  onClick={() => setActiveHelpTab('guide')}
                  className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeHelpTab === 'guide' 
                      ? 'bg-white text-[#BF00FF] shadow-xs' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Cashier Guide
                </button>
                <button
                  onClick={() => setActiveHelpTab('contact')}
                  className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeHelpTab === 'contact' 
                      ? 'bg-white text-[#BF00FF] shadow-xs' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Contact Admin
                </button>
              </div>
            </div>

            {/* TAB 1: FAQs */}
            {activeHelpTab === 'faqs' && (
              <div className="flex flex-col gap-4">
                <div className="relative">
                  <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={faqSearch}
                    onChange={(e) => setFaqSearch(e.target.value)}
                    placeholder="Search frequently asked questions..."
                    className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-2xl text-xs sm:text-sm font-semibold text-gray-900 placeholder-gray-400 outline-none focus:border-[#BF00FF] focus:ring-2 focus:ring-purple-500/20 transition-all shadow-2xs"
                  />
                </div>

                <div className="flex flex-col gap-2.5 sm:gap-3 mt-1">
                  {filteredFaqs.length > 0 ? (
                    filteredFaqs.map((faq) => {
                      const isOpen = expandedFaq === faq.id;
                      return (
                        <div 
                          key={faq.id || faq.question}
                          className="border border-purple-100/80 rounded-2xl overflow-hidden transition-all bg-white hover:border-purple-300 shadow-2xs"
                        >
                          <button
                            onClick={() => setExpandedFaq(isOpen ? null : (faq.id || faq.question))}
                            className="w-full p-3.5 sm:p-4 text-left flex items-center justify-between gap-3 sm:gap-4 font-bold text-gray-900 cursor-pointer bg-transparent border-none"
                          >
                            <span className="text-xs sm:text-sm md:text-base text-gray-900 leading-snug">{faq.question}</span>
                            {isOpen ? (
                              <ChevronUp size={18} className="text-[#BF00FF] shrink-0" />
                            ) : (
                              <ChevronDown size={18} className="text-gray-400 shrink-0" />
                            )}
                          </button>
                          {isOpen && (
                            <div className="px-3.5 sm:px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-600 font-medium leading-relaxed border-t border-purple-50 bg-purple-50/20">
                              {faq.answer}
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-10 text-gray-400 font-semibold text-xs sm:text-sm">
                      No frequently asked questions matched your search.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: Cashier Operations Guide */}
            {activeHelpTab === 'guide' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-gray-50 border border-gray-200 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#BF00FF]">
                    <Smartphone size={18} />
                    1. POS Sale & Device Checkout
                  </div>
                  <p className="text-xs text-gray-600 font-medium leading-relaxed m-0">
                    Scan device barcodes or select items from the inventory catalog. Confirm storage and color options, choose Cash or GCash payment, input customer details, and generate the digital receipt upon full payment.
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-gray-50 border border-gray-200 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#BF00FF]">
                    <CreditCard size={18} />
                    2. Downpayment & Layaways
                  </div>
                  <p className="text-xs text-gray-600 font-medium leading-relaxed m-0">
                    For reservation downpayments, accept the required deposit amount. Once the customer visits for item pickup, navigate to Order History or Verify Pickup to settle remaining balance.
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-gray-50 border border-gray-200 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#BF00FF]">
                    <Wrench size={18} />
                    3. Gadget Repair Intake & Status
                  </div>
                  <p className="text-xs text-gray-600 font-medium leading-relaxed m-0">
                    Log repair tickets with device brand, model, defect description, and customer contact. Update job statuses as technicians progress through Diagnostic, In-Repair, and Ready for Pickup.
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-gray-50 border border-gray-200 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#BF00FF]">
                    <CheckCircle2 size={18} />
                    4. Verify Customer Pickups
                  </div>
                  <p className="text-xs text-gray-600 font-medium leading-relaxed m-0">
                    Always cross-check customer valid IDs or purchase Reference IDs using the Verify Pickup tool on the POS top bar before releasing physical devices.
                  </p>
                </div>
              </div>
            )}

            {/* TAB 3: Contact Admin / Management */}
            {activeHelpTab === 'contact' && (
              <div className="flex flex-col gap-4">
                <div className="p-6 rounded-2xl bg-purple-50/50 border border-purple-200 flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white text-[#BF00FF] border border-purple-200 flex items-center justify-center shrink-0">
                      <Headphones size={24} />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-gray-900 m-0">Store Supervisor & Branch Admin</h4>
                      <p className="text-xs text-gray-500 font-medium mt-0.5 m-0">
                        For inventory discrepancies, product transfers, price overrides, or staff shifts.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <span className="px-3 py-1.5 bg-white text-[#BF00FF] font-bold text-xs rounded-xl border border-purple-200 shadow-2xs">
                      {branchDetails?.phone || '0967 123 4567'}
                    </span>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-gray-50 border border-gray-200 flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white text-gray-700 border border-gray-200 flex items-center justify-center shrink-0">
                      <Sparkles size={24} className="text-[#BF00FF]" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-gray-900 m-0">Graphix IT & Technical Desk</h4>
                      <p className="text-xs text-gray-500 font-medium mt-0.5 m-0">
                        For system outages, printer configuration, or POS synchronization support.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <span className="px-3 py-1.5 bg-white text-gray-700 font-bold text-xs rounded-xl border border-gray-200">
                      support@graphix.com
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: CUSTOMER INQUIRIES (Cashier Read-Only) */}
            {activeHelpTab === 'questions' && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-bold text-gray-900 leading-snug">
                      Customer Inquiries for {assignedBranch} Branch
                    </span>
                    <span className="px-2.5 py-0.5 bg-purple-50 text-[#BF00FF] font-extrabold text-[10px] sm:text-[11px] rounded-full border border-purple-200 whitespace-nowrap shrink-0 shadow-2xs">
                      Read Only
                    </span>
                  </div>
                  <button
                    onClick={fetchSupportQuestions}
                    disabled={loadingSupportQuestions}
                    className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-purple-50 active:scale-95 text-[#BF00FF] border border-purple-200 rounded-xl font-bold text-xs shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                    title="Refresh inquiries"
                  >
                    <RotateCw size={13} className={`${loadingSupportQuestions ? 'animate-spin' : 'transition-transform duration-300'}`} />
                    <span>{loadingSupportQuestions ? 'Refreshing...' : 'Refresh'}</span>
                  </button>
                </div>

                {loadingSupportQuestions ? (
                  <div className="py-12 flex justify-center items-center gap-2 text-gray-400 font-semibold text-sm">
                    <FadeArc size={20} className="text-[#BF00FF]" />
                    <span>Loading inquiries...</span>
                  </div>
                ) : supportQuestions.length === 0 ? (
                  <div className="p-8 bg-gray-50 border border-gray-200 rounded-2xl text-center text-gray-500 font-medium text-xs sm:text-sm">
                    No customer support inquiries submitted to {assignedBranch} Branch yet.
                  </div>
                ) : (
                  <>
                    {/* Desktop Table View */}
                    <div className="hidden md:block border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                            <th className="py-3 px-4">Customer</th>
                            <th className="py-3 px-4">Subject</th>
                            <th className="py-3 px-4">Branch</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                          {supportQuestions.map((q) => (
                            <tr key={q.id} className="hover:bg-purple-50/30 transition-colors">
                              <td className="py-3 px-4 font-bold text-gray-900">{q.customerName}</td>
                              <td className="py-3 px-4 max-w-xs truncate font-semibold">{q.subject}</td>
                              <td className="py-3 px-4 whitespace-nowrap">{q.branchName} Branch</td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                  q.status === 'Answered'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : q.status === 'Closed'
                                    ? 'bg-gray-100 text-gray-600'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}>
                                  {q.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
                                {new Date(q.createdAt).toLocaleDateString()}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setActiveQuestionModal(q)}
                                  className="px-3 py-1 bg-purple-50 hover:bg-[#BF00FF] text-[#BF00FF] hover:text-white font-bold text-xs rounded-lg border border-purple-200 transition-colors cursor-pointer"
                                >
                                  View
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Inquiries Card View */}
                    <div className="block md:hidden flex flex-col gap-2.5">
                      {supportQuestions.map((q) => (
                        <div 
                          key={`mob-q-${q.id}`} 
                          onClick={() => setActiveQuestionModal(q)}
                          className="bg-white border border-purple-100 rounded-2xl p-3.5 shadow-2xs flex flex-col gap-2 hover:border-purple-300 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-xs text-gray-900 truncate">{q.customerName}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              q.status === 'Answered'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : q.status === 'Closed'
                                ? 'bg-gray-100 text-gray-600'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}>
                              {q.status}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-gray-700 m-0 line-clamp-2 leading-snug">
                            {q.subject}
                          </p>
                          <div className="flex items-center justify-between pt-1 border-t border-gray-100 text-[11px] text-gray-500">
                            <span>{new Date(q.createdAt).toLocaleDateString()}</span>
                            <span className="text-[#BF00FF] font-bold text-xs">View Thread →</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

          </div>
        </div>
      )}

      {/* Cashier Read-Only Conversation Modal */}
      {activeQuestionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-gray-100 flex flex-col gap-4 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-hidden">
            <div className="flex items-start justify-between pb-3.5 border-b border-gray-100">
              <div className="flex flex-col gap-1 min-w-0 pr-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-black text-gray-900 m-0 truncate">
                    {activeQuestionModal.subject}
                  </h3>
                  <span className="px-2.5 py-0.5 bg-purple-50 text-[#BF00FF] text-xs font-bold rounded-full border border-purple-200">
                    {activeQuestionModal.branchName} Branch
                  </span>
                  <span className="px-2.5 py-0.5 bg-gray-100 text-gray-600 text-xs font-bold rounded-full">
                    Read Only
                  </span>
                </div>
                <div className="text-xs text-gray-500 font-medium">
                  Customer: <strong className="text-gray-800">{activeQuestionModal.customerName}</strong> • {new Date(activeQuestionModal.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveQuestionModal(null)}
                className="w-8 h-8 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center cursor-pointer border-none bg-transparent"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3.5 bg-gray-50 rounded-2xl border border-gray-200 max-h-[380px]">
              {activeQuestionModal.replies && activeQuestionModal.replies.length > 0 ? (
                activeQuestionModal.replies.map((msg: any, idx: number) => {
                  const isStaff = msg.senderRole === 'ADMIN' || msg.senderRole === 'SUPER_ADMIN';
                  const isSuper = msg.senderRole === 'SUPER_ADMIN';
                  return (
                    <div
                      key={msg.id || idx}
                      className={`flex flex-col gap-1 max-w-[85%] ${
                        isStaff ? 'self-end items-end' : 'self-start'
                      }`}
                    >
                      <div className="flex items-center gap-2 px-1 text-[11px] font-bold text-gray-700">
                        <span>{isSuper ? 'Super Admin' : (isStaff ? `${activeQuestionModal.branchName} Branch Admin` : activeQuestionModal.customerName)}</span>
                        <span className="text-[10px] text-gray-400 font-normal">
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className={`p-3.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                        isStaff
                          ? 'bg-gradient-to-r from-[#BF00FF] to-[#6B21A8] text-white shadow-xs'
                          : 'bg-white border border-gray-200 text-gray-900 shadow-xs'
                      }`}>
                        {msg.message}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-4 bg-white rounded-xl border text-sm text-gray-700">
                  {activeQuestionModal.question}
                </div>
              )}
            </div>

            <div className="bg-gray-50 rounded-xl p-3 text-center text-xs font-semibold text-gray-500 border border-gray-200">
              Cashiers have read-only view. Responses are handled by Branch Admin & Super Admin.
            </div>
          </div>
        </div>
      )}

      {/* 4. Terms & Privacy Sub-View */}
      {activeSection === 'terms' && (
        <div className="flex flex-col gap-4 sm:gap-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border-2 border-[#BF00FF] flex flex-col gap-5 sm:gap-6">
            
            <div className="flex flex-col gap-4 border-b border-gray-100 pb-4 sm:pb-5">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                  onClick={() => setActiveSection('menu')}
                  className="text-black hover:text-[#bd00ff] transition-colors border-none bg-transparent cursor-pointer p-1 -ml-1 shrink-0"
                  title="Back to Settings"
                >
                  <ChevronLeft size={28} />
                </button>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-purple-100 text-[#BF00FF] flex items-center justify-center shrink-0">
                  <FileText size={22} />
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-gray-900 m-0 leading-tight">Terms & Privacy</h3>
                  <p className="text-xs sm:text-sm text-gray-500 font-medium m-0 mt-0.5">
                    Official Graphix store policies, warranty specifications, and customer privacy protocols
                  </p>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex bg-gray-100/90 p-1.5 rounded-2xl border border-gray-200 overflow-x-auto no-scrollbar gap-1 w-full max-w-full">
                <button
                  onClick={() => setActivePolicyTab('terms')}
                  className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activePolicyTab === 'terms' 
                      ? 'bg-white text-[#BF00FF] shadow-xs' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Terms & Conditions
                </button>
                <button
                  onClick={() => setActivePolicyTab('privacy')}
                  className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activePolicyTab === 'privacy' 
                      ? 'bg-white text-[#BF00FF] shadow-xs' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Privacy Policy
                </button>
              </div>
            </div>

            {/* TAB 1: Terms & Conditions */}
            {activePolicyTab === 'terms' && (
              <div className="flex flex-col gap-4 sm:gap-5">
                <div className="p-4 sm:p-5 rounded-2xl bg-purple-50/40 border border-purple-100">
                  <h4 className="text-xs sm:text-sm font-bold text-[#BF00FF] mb-1.5 m-0">1. Terms of Service</h4>
                  <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-medium m-0">
                    {purchasePolicy}
                  </p>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-purple-50/40 border border-purple-100">
                  <h4 className="text-xs sm:text-sm font-bold text-[#BF00FF] mb-1.5 m-0">2. Refund Policy</h4>
                  <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-medium m-0">
                    {refundPolicy}
                  </p>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-purple-50/40 border border-purple-100">
                  <h4 className="text-xs sm:text-sm font-bold text-[#BF00FF] mb-1.5 m-0">3. Payment & Settlement Guidelines</h4>
                  <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-medium m-0">
                    {paymentPolicy}
                  </p>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-purple-50/40 border border-purple-100">
                  <h4 className="text-xs sm:text-sm font-bold text-[#BF00FF] mb-1.5 m-0">4. Repair Service Terms & Diagnostic Coverage</h4>
                  <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-medium m-0">
                    {repairPolicy}
                  </p>
                </div>
              </div>
            )}

            {/* TAB 2: Privacy Policy */}
            {activePolicyTab === 'privacy' && (
              <div className="flex flex-col gap-4">
                <div className="p-4 sm:p-6 rounded-2xl bg-gray-50 border border-gray-200">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#BF00FF] mb-3">
                    <ShieldCheck size={20} />
                    Customer Data Confidentiality
                  </div>
                  <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-medium m-0">
                    {privacyPolicy}
                  </p>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-purple-50/30 border border-purple-100">
                  <h4 className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 m-0">Staff Compliance Notice</h4>
                  <p className="text-xs text-gray-600 leading-relaxed font-medium m-0">
                    Cashiers must handle customer phone numbers, receipts, and device credentials with strict confidentiality. Do not store customer payment screenshots on personal devices.
                  </p>
                </div>
              </div>
            )}

            <div className="bg-gray-50 rounded-2xl p-3.5 sm:p-4 text-[11px] sm:text-xs font-semibold text-gray-500 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border border-gray-200">
              <span className="flex items-center gap-2">
                <Lock size={14} className="text-[#BF00FF] shrink-0" />
                View-Only Document • Governed by Graphix Management
              </span>
              <span>Updated {new Date().getFullYear()}</span>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

function SettingsItem({ 
  icon, 
  label, 
  sublabel, 
  badge, 
  onClick 
}: { 
  icon: React.ReactNode; 
  label: string; 
  sublabel?: string; 
  badge?: string; 
  onClick: () => void;
}) {
  return (
    <li 
      onClick={onClick}
      className="flex items-center p-4 sm:p-5 rounded-2xl border border-purple-100/90 hover:border-purple-300 hover:shadow-md transition-all group bg-white cursor-pointer w-full text-left"
    >
      <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-100/80 flex justify-center items-center mr-4 sm:mr-5 shrink-0 group-hover:bg-gradient-to-r group-hover:from-[#8b00cc] group-hover:to-[#bd00ff] transition-all shadow-xs">
        {icon}
      </div>
      <div className="flex flex-col flex-1 min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-sm sm:text-base font-bold text-gray-900 group-hover:text-[#8b00cc] transition-colors truncate">{label}</span>
          {badge && (
            <span className="px-2.5 py-0.5 bg-purple-50 text-[#8b00cc] font-extrabold text-[11px] rounded-full border border-purple-200 shadow-2xs">
              {badge}
            </span>
          )}
        </div>
        {sublabel && (
          <span className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">{sublabel}</span>
        )}
      </div>
      <ChevronRight size={20} className="text-gray-400 group-hover:text-[#8b00cc] group-hover:translate-x-1 transition-all shrink-0 ml-2" />
    </li>
  );
}
