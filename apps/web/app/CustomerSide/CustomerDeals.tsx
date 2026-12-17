"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Clock,
  Percent,
  Search,
  Tag,
  MapPin,
  Sparkles,
  RefreshCw,
  ArrowUpDown,
  ArrowRight,
  Package,
  X,
} from 'lucide-react';
import CountdownTimer from '../../components/Common/CountdownTimer';
import CustomDropdown, { DropdownOption } from '../../components/ui/CustomDropdown';
import { AppPagination } from '../../components/ui/pagination';
import { FadeArc } from '../../components/ui/FadeArc';

const ITEMS_PER_PAGE = 10;

const optimizeCloudinaryUrl = (url: string, width = 400) => {
  if (!url || !url.includes('cloudinary.com')) return url;
  return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width}/`);
};

const isDeviceDiscountActive = (p: any): boolean => {
  if (!p || !p.discount || Number(p.discount) <= 0) return false;
  const now = new Date();
  if (p.discountStartDate && new Date(p.discountStartDate) > now) return false;
  if (p.discountEndDate && new Date(p.discountEndDate) < now) return false;
  return true;
};

const normalizeBranch = (b?: string | null) =>
  (b || 'Tagoloan').replace(/\s*Branch$/i, '').trim();

export default function CustomerDeals() {
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [categoriesData, setCategoriesData] = useState<any[]>([]);
  const [branchNames, setBranchNames] = useState<string[]>(['Tagoloan', 'Villanueva', 'Jasaan']);
  const [isLoading, setIsLoading] = useState(true);
  const [expireTick, setExpireTick] = useState(0);

  // Filters & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [conditionFilter, setConditionFilter] = useState<'ALL' | 'new' | 'pre-owned'>('ALL');
  const [sortBy, setSortBy] = useState<'discount-desc' | 'ending-soon' | 'price-asc' | 'savings-desc'>('discount-desc');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setIsLoading(true);
    Promise.all([
      fetch('/api/devices').then((res) => res.json()),
      fetch('/api/categories').then((res) => res.json()),
      fetch('/api/branches')
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(([productsData, catsData, branchesData]) => {
        setProducts(Array.isArray(productsData) ? productsData : []);
        setCategoriesData(Array.isArray(catsData) ? catsData : []);
        const rawBranches = Array.isArray(branchesData?.branches)
          ? branchesData.branches
          : Array.isArray(branchesData)
            ? branchesData
            : [];
        if (rawBranches.length > 0) {
          const names = rawBranches
            .map((b: any) => (typeof b === 'string' ? b : b?.name))
            .filter(Boolean);
          if (names.length > 0) setBranchNames(names);
        }
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  const activeDeals = useMemo(
    () => products.filter(isDeviceDiscountActive),
    [products, expireTick]
  );

  // Client-side guard: if no active discounted products remain, redirect away
  useEffect(() => {
    if (!isLoading && activeDeals.length === 0) {
      router.replace('/customer/dashboard');
    }
  }, [isLoading, activeDeals.length, router]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, brandFilter, branchFilter, conditionFilter, sortBy]);

  const handleDealExpired = () => {
    setExpireTick((t) => t + 1);
  };

  const brandOptions: DropdownOption[] = useMemo(() => {
    const dealBrandNames = Array.from(
      new Set(
        activeDeals
          .map((p) => p.category?.name)
          .filter(Boolean)
      )
    );
    const list =
      dealBrandNames.length > 0
        ? dealBrandNames
        : categoriesData.map((c: any) => c.name).filter(Boolean);

    return [
      { value: 'ALL', label: 'All Brands', icon: Tag, iconColor: 'text-gray-700', badgeBg: 'bg-gray-100' },
      ...list.map((name) => ({
        value: String(name),
        label: String(name),
        icon: Tag,
        iconColor: 'text-purple-600',
        badgeBg: 'bg-purple-50',
      })),
    ];
  }, [activeDeals, categoriesData]);

  const branchOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'ALL', label: 'All Branches', icon: MapPin, iconColor: 'text-gray-700', badgeBg: 'bg-gray-100' },
      ...branchNames.map((name) => ({
        value: normalizeBranch(name),
        label: `${normalizeBranch(name)} Branch`,
        icon: MapPin,
        iconColor: 'text-purple-600',
        badgeBg: 'bg-purple-50',
      })),
    ],
    [branchNames]
  );

  const conditionOptions: DropdownOption[] = [
    { value: 'ALL', label: 'All Conditions', icon: Package, iconColor: 'text-gray-700', badgeBg: 'bg-gray-100' },
    { value: 'new', label: 'Brand New', icon: Sparkles, iconColor: 'text-emerald-600', badgeBg: 'bg-emerald-50' },
    { value: 'pre-owned', label: 'Pre-Owned', icon: RefreshCw, iconColor: 'text-amber-600', badgeBg: 'bg-amber-50' },
  ];

  const sortOptions: DropdownOption[] = [
    { value: 'discount-desc', label: 'Biggest Discount (%)', icon: ArrowUpDown, iconColor: 'text-gray-700', badgeBg: 'bg-gray-100' },
    { value: 'ending-soon', label: 'Ending Soonest', icon: Clock, iconColor: 'text-rose-600', badgeBg: 'bg-rose-50' },
    { value: 'price-asc', label: 'Lowest Sale Price', icon: ArrowUpDown, iconColor: 'text-purple-600', badgeBg: 'bg-purple-50' },
    { value: 'savings-desc', label: 'Highest Savings (₱)', icon: Percent, iconColor: 'text-emerald-600', badgeBg: 'bg-emerald-50' },
  ];

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeDeals.filter((p) => {
      if (q) {
        const hay = `${p.name || ''} ${p.category?.name || ''} ${p.type || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (brandFilter !== 'ALL') {
        if ((p.category?.name || '').toLowerCase() !== brandFilter.toLowerCase()) return false;
      }
      if (branchFilter !== 'ALL') {
        const branchStockVal = p.branchStocks?.[branchFilter];
        const matchesPrimaryBranch = normalizeBranch(p.branch).toLowerCase() === branchFilter.toLowerCase();
        const hasStockInBranch = typeof branchStockVal === 'number' && branchStockVal > 0;
        if (!matchesPrimaryBranch && !hasStockInBranch) return false;
      }
      if (conditionFilter === 'new' && p.isPreOwned) return false;
      if (conditionFilter === 'pre-owned' && !p.isPreOwned) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      const aSale = Math.round(Number(a.price || 0) * (1 - Number(a.discount || 0) / 100));
      const bSale = Math.round(Number(b.price || 0) * (1 - Number(b.discount || 0) / 100));
      const aSave = Number(a.price || 0) - aSale;
      const bSave = Number(b.price || 0) - bSale;

      if (sortBy === 'discount-desc') return Number(b.discount || 0) - Number(a.discount || 0);
      if (sortBy === 'ending-soon') {
        const aEnd = a.discountEndDate ? new Date(a.discountEndDate).getTime() : Number.MAX_SAFE_INTEGER;
        const bEnd = b.discountEndDate ? new Date(b.discountEndDate).getTime() : Number.MAX_SAFE_INTEGER;
        return aEnd - bEnd;
      }
      if (sortBy === 'price-asc') return aSale - bSale;
      if (sortBy === 'savings-desc') return bSave - aSave;
      return 0;
    });
  }, [activeDeals, searchQuery, brandFilter, branchFilter, conditionFilter, sortBy]);

  const maxDiscount = useMemo(
    () =>
      activeDeals.reduce(
        (max, p) => Math.max(max, Math.round(Number(p.discount || 0))),
        0
      ),
    [activeDeals]
  );

  const totalPages = Math.max(1, Math.ceil(filteredDeals.length / ITEMS_PER_PAGE));
  const paginatedDeals = filteredDeals.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    brandFilter !== 'ALL' ||
    branchFilter !== 'ALL' ||
    conditionFilter !== 'ALL' ||
    sortBy !== 'discount-desc';

  const resetFilters = () => {
    setSearchQuery('');
    setBrandFilter('ALL');
    setBranchFilter('ALL');
    setConditionFilter('ALL');
    setSortBy('discount-desc');
  };

  if (isLoading) {
    return (
      <div className="flex flex-col justify-center items-center py-24 gap-3 text-gray-500 font-semibold text-sm">
        <FadeArc size={36} />
        <span>Loading discounted products...</span>
      </div>
    );
  }

  if (activeDeals.length === 0) {
    return null;
  }

  const startIdx = filteredDeals.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const endIdx = Math.min(currentPage * ITEMS_PER_PAGE, filteredDeals.length);

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 flex flex-col gap-5">
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.push('/customer/dashboard')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-xs font-bold text-gray-700 shadow-2xs transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back to Dashboard</span>
        </button>

        <button
          type="button"
          onClick={() => router.push('/customer/products')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-[#7a00cc] bg-transparent border-none cursor-pointer transition-colors"
        >
          <span>Browse All Products</span>
          <ArrowRight size={13} />
        </button>
      </div>

      {/* Storefront Header Card */}
      <section className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gray-900 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Percent size={20} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-gray-950 tracking-tight m-0 leading-tight">
              Discounted Products
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 font-medium m-0 mt-0.5">
              Limited-time promotional offers across GraphiX branches
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="px-3 py-1.5 rounded-full bg-gray-100 border border-gray-200 text-gray-800 text-xs font-bold">
            {activeDeals.length} Active {activeDeals.length === 1 ? 'Deal' : 'Deals'}
          </span>
          {maxDiscount > 0 && (
            <span className="px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-extrabold">
              Up to {maxDiscount}% OFF
            </span>
          )}
        </div>
      </section>

      {/* Filter & Sort Toolbar */}
      <section className="bg-white rounded-2xl border border-gray-200/80 shadow-2xs p-3.5 sm:p-4 flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
          <div className="lg:col-span-4 relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search discounted models or brands..."
              className="w-full h-[38px] pl-9 pr-8 rounded-2xl border border-gray-200 bg-gray-50/70 focus:bg-white focus:border-purple-400 focus:ring-2 focus:ring-purple-500/15 text-xs font-semibold text-gray-900 outline-none transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 bg-transparent border-none cursor-pointer"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="lg:col-span-2">
            <CustomDropdown
              value={brandFilter}
              onChange={setBrandFilter}
              options={brandOptions}
              size="sm"
              menuClassName="!max-w-none"
            />
          </div>

          <div className="lg:col-span-2">
            <CustomDropdown
              value={branchFilter}
              onChange={setBranchFilter}
              options={branchOptions}
              size="sm"
              menuClassName="!max-w-none"
            />
          </div>

          <div className="lg:col-span-2">
            <CustomDropdown
              value={conditionFilter}
              onChange={(val) => setConditionFilter(val as 'ALL' | 'new' | 'pre-owned')}
              options={conditionOptions}
              size="sm"
              menuClassName="!max-w-none"
            />
          </div>

          <div className="lg:col-span-2">
            <CustomDropdown
              value={sortBy}
              onChange={(val) => setSortBy(val as typeof sortBy)}
              options={sortOptions}
              size="sm"
              align="right"
              menuClassName="!max-w-none"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-1 border-t border-gray-100 text-xs">
            <span className="text-gray-500 font-medium">
              Showing {filteredDeals.length} of {activeDeals.length} deals
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-bold text-[#7a00cc] hover:underline bg-transparent border-none cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}
      </section>

      {/* Deals Grid or Filter Empty State */}
      {filteredDeals.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-200/80 p-12 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gray-100 text-gray-500 flex items-center justify-center">
            <Percent size={22} />
          </div>
          <h3 className="text-base font-black text-gray-900 m-0">
            No matching deals found
          </h3>
          <p className="text-xs text-gray-500 max-w-sm m-0">
            Try clearing your search or choosing another branch, brand, or condition filter.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-1 px-4 py-2 rounded-xl bg-gray-900 hover:bg-[#7a00cc] text-white text-xs font-bold border-none cursor-pointer transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5">
          {paginatedDeals.map((product) => {
            const basePrice = Number(product.price || 0);
            const discountedPrice = Math.round(basePrice * (1 - Number(product.discount || 0) / 100));
            const savingsAmount = Math.max(0, basePrice - discountedPrice);
            const branchName = product.branch
              ? product.branch.includes('Branch')
                ? product.branch
                : `${product.branch} Branch`
              : 'Tagoloan Branch';
            const conditionText = product.isPreOwned ? 'Pre-Owned' : 'Brand New';

            return (
              <div
                key={product.id}
                onClick={() => router.push(`/customer/product-info?id=${product.id}`)}
                className="bg-white rounded-2xl p-3 sm:p-4 border border-gray-200/90 hover:border-gray-900/30 hover:shadow-lg md:hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between gap-2.5 group"
              >
                <div>
                  <div className="aspect-square w-full bg-gray-50 rounded-xl flex justify-center items-center overflow-hidden relative p-2">
                    <span
                      className={`absolute top-2 left-2 text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider z-10 border ${
                        product.isPreOwned
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {conditionText}
                    </span>

                    <span className="absolute top-2 right-2 bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-xs uppercase tracking-wider z-10">
                      -{Math.round(Number(product.discount || 0))}%
                    </span>

                    {product.image ? (
                      <img
                        src={optimizeCloudinaryUrl(product.image, 360)}
                        alt={product.name}
                        className="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="h-full w-full bg-gray-100 rounded-lg" />
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-col gap-0.5">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider truncate">
                      {product.category?.name || product.type || 'Device'}
                    </span>
                    <h4 className="text-gray-950 font-bold text-xs sm:text-sm leading-snug line-clamp-2 h-8 sm:h-10 m-0 group-hover:text-[#7a00cc] transition-colors">
                      {product.name}
                    </h4>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-gray-400 line-through text-[11px] font-semibold">
                      ₱ {basePrice.toLocaleString()}
                    </span>
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <span className="text-gray-950 font-black text-base sm:text-lg leading-none">
                        ₱ {discountedPrice.toLocaleString()}
                      </span>
                      {savingsAmount > 0 && (
                        <span className="text-[10px] text-rose-700 font-bold bg-rose-50 border border-rose-200/70 px-1.5 py-0.5 rounded-md">
                          Save ₱{savingsAmount.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-0.5 text-[10px] text-gray-500 font-semibold border-t border-gray-100 pt-2">
                    <span className="text-gray-700 truncate font-bold inline-flex items-center gap-1">
                      <MapPin size={10} className="text-gray-400 shrink-0" />
                      {branchName}
                    </span>
                    <span className="text-gray-400">Stock: {product.stock || 0} pcs</span>
                  </div>

                  {product.discountEndDate && (
                    <div className="bg-gray-50 rounded-xl px-2.5 py-1.5 border border-gray-200/80">
                      <span className="text-[9px] text-gray-500 font-bold uppercase tracking-wider flex items-center gap-1 mb-0.5">
                        <Clock size={10} className="text-gray-500" /> Ends in
                      </span>
                      <CountdownTimer
                        targetDate={product.discountEndDate}
                        format="short"
                        onExpire={handleDealExpired}
                        className="text-[11px] text-rose-600 font-bold"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push(`/customer/product-info?id=${product.id}`);
                    }}
                    className="w-full py-2 bg-purple-50 text-[#8b00cc] hover:bg-gradient-to-r hover:from-[#8b00cc] hover:to-[#bd00ff] hover:text-white hover:border-transparent group-hover:bg-gradient-to-r group-hover:from-[#8b00cc] group-hover:to-[#bd00ff] group-hover:text-white group-hover:border-transparent font-bold rounded-xl transition-all text-xs border border-purple-100/90 shadow-sm cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <span>View Deal</span>
                    <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-2xs px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs font-semibold text-gray-500">
            Showing <strong className="text-gray-900">{startIdx}</strong> to{' '}
            <strong className="text-gray-900">{endIdx}</strong> of{' '}
            <strong className="text-gray-900">{filteredDeals.length}</strong> discounted products
          </span>
          <AppPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      )}
    </div>
  );
}

