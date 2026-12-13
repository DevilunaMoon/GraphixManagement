"use client";

import React from 'react';
import {
  X,
  Percent,
  AlertCircle,
  Clock,
  Tag,
  Layers,
  Building2,
  MapPin,
  Smartphone,
  Lock,
} from 'lucide-react';
import CustomDropdown, { DropdownOption } from '../ui/CustomDropdown';
import DatePicker from '../ui/DatePicker';
import CountdownTimer from './CountdownTimer';
import { FadeArc } from '../ui/FadeArc';

export interface AddDiscountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  products: any[];
  categories: { id: string; name: string }[];
  discountBrandFilter: string;
  setDiscountBrandFilter: (val: string) => void;
  discountDeviceId: string;
  setDiscountDeviceId: (val: string) => void;
  discountVariantId: string;
  setDiscountVariantId: (val: string) => void;
  discountType: 'PERCENTAGE' | 'FIXED';
  setDiscountType: (val: 'PERCENTAGE' | 'FIXED') => void;
  discountValue: string;
  setDiscountValue: (val: string) => void;
  discountStartDate: string;
  setDiscountStartDate: (val: string) => void;
  discountStartTime: string;
  setDiscountStartTime: (val: string) => void;
  discountEndDate: string;
  setDiscountEndDate: (val: string) => void;
  discountEndTime: string;
  setDiscountEndTime: (val: string) => void;
  discountError: string | null;
  isSavingDiscount: boolean;
  isSuperAdmin?: boolean;
  userBranch?: string;
  branches?: { name: string }[] | string[];
  discountBranch?: string;
  setDiscountBranch?: (val: string) => void;
}

const PERCENTAGE_PRESETS = [5, 10, 15, 20];
const FIXED_PRESETS = [500, 1000, 1500];

const formatCurrency = (amount: number) =>
  `₱ ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Shared Add Discount Product modal used by Admin and Cashier inventory pages.
 */
export default function AddDiscountModal({
  isOpen,
  onClose,
  onSubmit,
  products,
  categories,
  discountBrandFilter,
  setDiscountBrandFilter,
  discountDeviceId,
  setDiscountDeviceId,
  discountVariantId,
  setDiscountVariantId,
  discountType,
  setDiscountType,
  discountValue,
  setDiscountValue,
  discountStartDate,
  setDiscountStartDate,
  discountStartTime,
  setDiscountStartTime,
  discountEndDate,
  setDiscountEndDate,
  discountEndTime,
  setDiscountEndTime,
  discountError,
  isSavingDiscount,
  isSuperAdmin = false,
  userBranch = 'Tagoloan',
  branches,
  discountBranch = 'Tagoloan',
  setDiscountBranch,
}: AddDiscountModalProps) {
  if (!isOpen) return null;

  const matchesBrand = (p: any, brandFilter: string) =>
    brandFilter === 'ALL' ||
    p.categoryId === brandFilter ||
    p.category?.id === brandFilter ||
    (p.category?.name || '').toLowerCase() === brandFilter.toLowerCase();

  const brandFiltered = products.filter((p) => matchesBrand(p, discountBrandFilter));
  const selectedProd =
    products.find((p) => p.id === discountDeviceId) || brandFiltered[0] || products[0];
  const variantsList: any[] = selectedProd?.variations || [];
  const selectedVar = variantsList.find((v) => v.id === discountVariantId);

  const originalBasePrice = Number(
    selectedVar?.price && Number(selectedVar.price) > 0
      ? selectedVar.price
      : selectedProd?.price || 0
  );
  const numDiscount = parseFloat(discountValue) || 0;

  let calculatedDiscountAmount = 0;
  let calculatedFinalPrice = originalBasePrice;

  if (discountType === 'FIXED') {
    calculatedDiscountAmount = Math.min(Math.max(0, numDiscount), originalBasePrice);
    calculatedFinalPrice = Math.max(0, originalBasePrice - calculatedDiscountAmount);
  } else {
    calculatedDiscountAmount = (originalBasePrice * Math.max(0, numDiscount)) / 100;
    calculatedFinalPrice = Math.max(0, originalBasePrice - calculatedDiscountAmount);
  }

  const effectivePercentOff =
    originalBasePrice > 0 ? (calculatedDiscountAmount / originalBasePrice) * 100 : 0;

  const previewEndIso =
    discountEndDate && discountEndTime
      ? `${discountEndDate}T${discountEndTime}:00`
      : discountEndDate
        ? `${discountEndDate}T23:59:00`
        : null;

  const brandOptions: DropdownOption[] = [
    {
      value: 'ALL',
      label: `All Brands (${products.length})`,
      icon: Tag,
      iconColor: 'text-purple-600',
      badgeBg: 'bg-purple-50',
    },
    ...categories.map((c) => ({
      value: c.id,
      label: c.name,
      icon: Tag,
      iconColor: 'text-purple-600',
      badgeBg: 'bg-purple-50',
    })),
  ];

  const productOptions: DropdownOption[] =
    brandFiltered.length > 0
      ? brandFiltered.map((p) => ({
          value: p.id,
          label: `${p.name} [${p.isPreOwned ? 'PRE-OWNED' : 'NEW'}] — ₱${Number(p.price || 0).toLocaleString()}`,
          icon: Smartphone,
          iconColor: p.isPreOwned ? 'text-purple-600' : 'text-amber-600',
          badgeBg: p.isPreOwned ? 'bg-purple-50' : 'bg-amber-50',
        }))
      : [
          {
            value: '',
            label: 'No products match selected brand',
            icon: Smartphone,
            iconColor: 'text-gray-400',
            badgeBg: 'bg-gray-100',
          },
        ];

  const variantOptions: DropdownOption[] = [
    {
      value: '',
      label: `Base Device (All Variants) — ₱${Number(selectedProd?.price || 0).toLocaleString()}`,
      icon: Layers,
      iconColor: 'text-purple-600',
      badgeBg: 'bg-purple-50',
    },
    ...variantsList.map((v) => ({
      value: v.id || '',
      label: `${v.name}${v.productId ? ` (${v.productId})` : ''} — ₱${Number(v.price || selectedProd?.price || 0).toLocaleString()}`,
      icon: Layers,
      iconColor: 'text-indigo-600',
      badgeBg: 'bg-indigo-50',
    })),
  ];

  const rawBranchNames =
    branches && branches.length > 0
      ? branches.map((b) => (typeof b === 'string' ? b : b.name)).filter(Boolean)
      : ['Tagoloan', 'Villanueva', 'Jasaan'];

  const branchOptions: DropdownOption[] = [
    ...rawBranchNames.map((name) => ({
      value: name,
      label: `${name} Branch`,
      icon: MapPin,
      iconColor: 'text-purple-600',
      badgeBg: 'bg-purple-50',
    })),
    {
      value: 'all',
      label: 'All Branches (Global)',
      icon: Building2,
      iconColor: 'text-indigo-600',
      badgeBg: 'bg-indigo-50',
    },
  ];

  const handleBrandChange = (newBrand: string) => {
    setDiscountBrandFilter(newBrand);
    const match = products.find((p) => matchesBrand(p, newBrand));
    if (match) {
      setDiscountDeviceId(match.id);
      setDiscountVariantId('');
    }
  };

  const handleProductChange = (newProductId: string) => {
    if (!newProductId) return;
    setDiscountDeviceId(newProductId);
    setDiscountVariantId('');
  };

  const selectedThumb =
    selectedProd?.imageUrl ||
    (Array.isArray(selectedProd?.images) ? selectedProd.images[0] : null);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-gray-100 bg-gradient-to-r from-purple-50/80 via-gray-50/40 to-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-purple-100/80 text-[#7a00cc] border border-purple-200/80 flex items-center justify-center shrink-0 shadow-2xs">
              <Percent size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-black text-base sm:text-lg text-gray-950 m-0 tracking-tight leading-tight">
                  Add Discount Product
                </h3>
                <span className="bg-purple-100 text-[#7a00cc] border border-purple-200 text-[10px] px-2.5 py-0.5 rounded-full uppercase tracking-wider font-extrabold whitespace-nowrap">
                  Limited Time Offer
                </span>
              </div>
              <p className="text-xs text-gray-500 font-medium m-0 mt-0.5 truncate">
                Apply a scheduled promotion to an existing product or storage variant.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-colors border-none bg-transparent cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form Body + Sticky Footer */}
        <form onSubmit={onSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 text-left">
            {discountError && (
              <div className="bg-rose-50 border border-rose-200 p-3 rounded-2xl flex items-center gap-2.5 text-rose-700 text-xs font-bold">
                <AlertCircle size={17} className="shrink-0 text-rose-600" />
                <span>{discountError}</span>
              </div>
            )}

            {/* Section 1: Target Product & Branch */}
            <div className="bg-gray-50/70 border border-gray-100 rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-purple-800 uppercase tracking-wider">
                  1. Target Product &amp; Branch
                </span>
                <span className="text-[11px] font-semibold text-gray-400">
                  {brandFiltered.length} eligible
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wide block mb-1.5">
                    Filter Brand
                  </label>
                  <CustomDropdown
                    value={discountBrandFilter}
                    onChange={handleBrandChange}
                    options={brandOptions}
                    size="sm"
                    menuClassName="!max-w-none"
                    buttonClassName="!bg-white !border !border-gray-200 hover:!border-purple-300"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wide block mb-1.5">
                    Select Existing Product <span className="text-rose-500">*</span>
                  </label>
                  <CustomDropdown
                    value={selectedProd?.id || discountDeviceId}
                    onChange={handleProductChange}
                    options={productOptions}
                    size="sm"
                    disabled={brandFiltered.length === 0}
                    menuClassName="!max-w-none"
                    buttonClassName="!bg-white !border !border-gray-200 hover:!border-purple-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wide block mb-1.5">
                    Storage / Variant <span className="text-gray-400 font-medium normal-case">(Optional)</span>
                  </label>
                  <CustomDropdown
                    value={discountVariantId}
                    onChange={setDiscountVariantId}
                    options={variantOptions}
                    size="sm"
                    disabled={!selectedProd}
                    menuClassName="!max-w-none"
                    buttonClassName="!bg-white !border !border-gray-200 hover:!border-purple-300"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wide block mb-1.5">
                    Branch Application <span className="text-rose-500">*</span>
                  </label>
                  {isSuperAdmin && setDiscountBranch ? (
                    <CustomDropdown
                      value={discountBranch}
                      onChange={setDiscountBranch}
                      options={branchOptions}
                      size="sm"
                      menuClassName="!max-w-none"
                      buttonClassName="!bg-white !border !border-gray-200 hover:!border-purple-300"
                    />
                  ) : (
                    <div className="h-[36px] px-3 rounded-2xl border border-purple-100 bg-purple-50/70 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <MapPin size={14} className="text-[#7a00cc] shrink-0" />
                        <span className="font-bold text-gray-900 truncate">
                          {userBranch || 'Tagoloan'} Branch
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-purple-200 text-[10px] font-bold text-purple-700 shrink-0">
                        <Lock size={10} />
                        Assigned
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Selected Product Mini-Preview Strip */}
              {selectedProd && (
                <div className="bg-white rounded-xl border border-purple-100 p-2.5 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedThumb ? (
                      <img
                        src={selectedThumb}
                        alt={selectedProd.name}
                        className="w-10 h-10 rounded-xl object-cover border border-gray-100 shrink-0 bg-gray-50"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#7a00cc] flex items-center justify-center shrink-0 border border-purple-100">
                        <Smartphone size={18} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-extrabold text-gray-900 truncate">
                          {selectedProd.name}
                        </span>
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md border ${
                            selectedProd.isPreOwned
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {selectedProd.isPreOwned ? 'Pre-Owned' : 'Brand New'}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 font-medium m-0 truncate">
                        {selectedProd.category?.name || selectedProd.type || 'Device'}
                        {selectedVar ? ` • ${selectedVar.name}` : ' • All Variants'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] font-bold text-gray-400 uppercase block">
                      Base Price
                    </span>
                    <span className="text-xs font-black text-gray-900">
                      {formatCurrency(originalBasePrice)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Discount Offer & Live Price Breakdown */}
            <div className="bg-purple-50/40 border border-purple-100 rounded-2xl p-4 space-y-3.5">
              <span className="text-[11px] font-extrabold text-purple-800 uppercase tracking-wider block">
                2. Discount Offer &amp; Live Price Breakdown
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wide block mb-1.5">
                    Discount Type
                  </label>
                  <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-2xl border border-purple-200/80 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setDiscountType('PERCENTAGE')}
                      className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none ${
                        discountType === 'PERCENTAGE'
                          ? 'bg-gradient-to-r from-[#7a00cc] to-[#9b00ff] text-white shadow-xs'
                          : 'text-gray-600 hover:bg-purple-50/60 bg-transparent'
                      }`}
                    >
                      <Percent size={13} /> Percentage (%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountType('FIXED')}
                      className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none ${
                        discountType === 'FIXED'
                          ? 'bg-gradient-to-r from-[#7a00cc] to-[#9b00ff] text-white shadow-xs'
                          : 'text-gray-600 hover:bg-purple-50/60 bg-transparent'
                      }`}
                    >
                      <span className="font-extrabold">₱</span> Fixed Amount
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wide block mb-1.5">
                    Discount Value {discountType === 'FIXED' ? '(₱)' : '(%)'}{' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-extrabold text-[#7a00cc] text-xs">
                      {discountType === 'FIXED' ? '₱' : '%'}
                    </span>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      max={discountType === 'FIXED' ? '1999.99' : '99'}
                      placeholder={
                        discountType === 'FIXED'
                          ? 'e.g. 500 (Max ₱1,999.99)'
                          : 'e.g. 10 for 10% off'
                      }
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="w-full h-[42px] pl-8 pr-3 border border-gray-200 rounded-2xl text-sm font-extrabold text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 bg-white shadow-2xs"
                      required
                    />
                  </div>

                  {/* Quick-select Presets */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase mr-0.5">
                      Quick:
                    </span>
                    {(discountType === 'PERCENTAGE' ? PERCENTAGE_PRESETS : FIXED_PRESETS).map(
                      (preset) => {
                        const isActive = Number(discountValue) === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setDiscountValue(String(preset))}
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-all cursor-pointer border ${
                              isActive
                                ? 'bg-[#7a00cc] text-white border-[#7a00cc]'
                                : 'bg-white text-purple-700 border-purple-200 hover:bg-purple-50'
                            }`}
                          >
                            {discountType === 'PERCENTAGE' ? `${preset}%` : `₱${preset.toLocaleString()}`}
                          </button>
                        );
                      }
                    )}
                  </div>

                  {discountType === 'FIXED' && (
                    <span className="text-[10px] text-amber-700 font-bold block mt-1.5 leading-tight">
                      Fixed discount must be less than ₱2,000.
                    </span>
                  )}
                </div>
              </div>

              {/* Live Price Summary Card */}
              <div className="bg-white rounded-2xl p-3.5 border border-purple-200/80 shadow-2xs grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <div className="flex flex-col">
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                    Original Price
                  </span>
                  <span className="text-sm font-bold text-gray-500 line-through">
                    {formatCurrency(originalBasePrice)}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10px] text-rose-500 font-bold uppercase tracking-wider">
                    You Save
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-black text-rose-600">
                      &minus;{formatCurrency(calculatedDiscountAmount)}
                    </span>
                    {calculatedDiscountAmount > 0 && (
                      <span className="text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full">
                        {effectivePercentOff.toFixed(effectivePercentOff % 1 === 0 ? 0 : 1)}% OFF
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 bg-purple-50/90 px-3.5 py-2.5 rounded-xl border border-purple-200">
                  <span className="text-[10px] text-purple-900 font-extrabold uppercase tracking-wide">
                    Final Price
                  </span>
                  <span className="text-base sm:text-lg font-black text-[#6b00b3]">
                    {formatCurrency(calculatedFinalPrice)}
                  </span>
                </div>
              </div>
            </div>

            {/* Section 3: Schedule & Countdown Preview */}
            <div className="bg-gray-50/70 border border-gray-100 rounded-2xl p-4 space-y-3.5">
              <span className="text-[11px] font-extrabold text-purple-800 uppercase tracking-wider block">
                3. Promotion Schedule
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wide">
                    Discount Start <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    <DatePicker
                      value={discountStartDate}
                      onChange={setDiscountStartDate}
                      placeholder="Start date"
                      className="col-span-3 h-[40px] px-3 rounded-2xl border border-gray-200 bg-white hover:border-purple-300 text-xs font-semibold shadow-2xs"
                    />
                    <input
                      type="time"
                      value={discountStartTime}
                      onChange={(e) => setDiscountStartTime(e.target.value)}
                      className="col-span-2 h-[40px] border border-gray-200 rounded-2xl px-2.5 text-xs font-bold text-gray-800 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 bg-white min-w-0 shadow-2xs"
                      required
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wide">
                    Discount End <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    <DatePicker
                      value={discountEndDate}
                      onChange={setDiscountEndDate}
                      placeholder="End date"
                      className="col-span-3 h-[40px] px-3 rounded-2xl border border-gray-200 bg-white hover:border-purple-300 text-xs font-semibold shadow-2xs"
                    />
                    <input
                      type="time"
                      value={discountEndTime}
                      onChange={(e) => setDiscountEndTime(e.target.value)}
                      className="col-span-2 h-[40px] border border-gray-200 rounded-2xl px-2.5 text-xs font-bold text-gray-800 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 bg-white min-w-0 shadow-2xs"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Cohesive Light-Glass Countdown Preview */}
              <div className="bg-gradient-to-r from-purple-50/90 via-fuchsia-50/40 to-indigo-50/70 rounded-2xl p-3.5 border border-purple-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white text-[#7a00cc] border border-purple-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                    <Clock size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] text-purple-700 font-extrabold uppercase tracking-wider block">
                      Live Countdown Preview
                    </span>
                    <span className="text-xs text-gray-600 font-medium">
                      Automatic expiration and price restoration
                    </span>
                  </div>
                </div>

                <div className="w-full sm:w-auto text-center sm:text-right">
                  {previewEndIso ? (
                    <div className="inline-block w-full sm:w-auto">
                      <CountdownTimer
                        targetDate={previewEndIso}
                        format="full"
                        className="text-[#6b00b3] bg-white px-3 py-1.5 rounded-xl border border-purple-200 shadow-2xs font-mono text-[11px] font-extrabold justify-center sm:justify-start"
                      />
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400 font-semibold">
                      Select end date &amp; time
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Pinned Sticky Footer */}
          <div className="shrink-0 px-5 py-3.5 sm:px-6 sm:py-4 border-t border-gray-100 bg-gray-50/70 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2.5 rounded-2xl text-xs font-bold text-gray-700 bg-white hover:bg-gray-100 cursor-pointer transition-colors border border-gray-200 text-center"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingDiscount || !selectedProd}
              className="w-full sm:w-auto px-6 py-2.5 rounded-2xl text-xs font-bold text-white bg-gradient-to-r from-[#7a00cc] to-[#9b00ff] hover:brightness-105 transition-all disabled:opacity-50 cursor-pointer shadow-sm flex items-center justify-center gap-2 border-none"
            >
              {isSavingDiscount ? (
                <>
                  <FadeArc size={14} className="text-white" />
                  <span>Applying Discount...</span>
                </>
              ) : (
                <>
                  <Percent size={14} />
                  <span>Save &amp; Activate Discount</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

