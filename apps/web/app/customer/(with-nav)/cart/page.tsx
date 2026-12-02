"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Trash, Minus, Plus, ChevronLeft, ChevronDown, AlertTriangle, Check } from 'lucide-react';

interface StorageOption {
  id: string;
  type: string;
  name: string;
  productId?: string | null;
  price: number;
  stock: number;
}

interface ColorOption {
  id: string;
  type: string;
  name: string;
  price: number;
  stock: number;
}

export default function CartPage() {
  const router = useRouter();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Shopee-style Inline Variation Picker Popover State
  const [openVariationItemId, setOpenVariationItemId] = useState<string | null>(null);
  const [draftStorage, setDraftStorage] = useState<StorageOption | null>(null);
  const [draftColor, setDraftColor] = useState<ColorOption | null>(null);
  const [variationError, setVariationError] = useState<string | null>(null);
  const [isUpdatingVariation, setIsUpdatingVariation] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const fetchCart = async () => {
    try {
      const res = await fetch('/api/cart');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setCartItems(list);
        // Automatically deselect any item that became sold out or disappeared
        setSelectedItemIds((prev) =>
          prev.filter((id) => list.some((item: any) => item.id === id && !item.isSoldOut))
        );
      }
    } catch (err) {
      console.error('Failed to fetch cart', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, []);

  // Close variation popover on outside click or Escape key
  useEffect(() => {
    if (!openVariationItemId) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpenVariationItemId(null);
        setVariationError(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenVariationItemId(null);
        setVariationError(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openVariationItemId]);

  const openVariationPicker = (item: any) => {
    if (openVariationItemId === item.id) {
      setOpenVariationItemId(null);
      setVariationError(null);
      return;
    }

    const opts = item.variationOptions || { storages: [], colors: [], variantColorStock: {} };
    const storages: StorageOption[] = opts.storages || [];
    const colors: ColorOption[] = opts.colors || [];

    let parsedVars: any[] = [];
    if (item.variations) {
      try {
        const p = JSON.parse(item.variations);
        if (Array.isArray(p)) parsedVars = p;
      } catch (e) {}
    }

    const curStorageRaw = parsedVars.find((v) => String(v.type || '').toLowerCase() !== 'color');
    const curColorRaw = parsedVars.find((v) => String(v.type || '').toLowerCase() === 'color');

    const matchedStorage = curStorageRaw
      ? storages.find(
          (s) =>
            (curStorageRaw.id && s.id === curStorageRaw.id) ||
            s.name.trim().toLowerCase() === String(curStorageRaw.name || '').trim().toLowerCase()
        ) || null
      : null;

    const matchedColor = curColorRaw
      ? colors.find(
          (c) => c.name.trim().toLowerCase() === String(curColorRaw.name || '').trim().toLowerCase()
        ) || null
      : null;

    setDraftStorage(matchedStorage && matchedStorage.stock > 0 ? matchedStorage : null);
    setDraftColor(matchedColor && matchedColor.stock > 0 ? matchedColor : null);
    setVariationError(null);
    setOpenVariationItemId(item.id);
  };

  const getDraftOptionStock = (
    item: any,
    kind: 'storage' | 'color',
    opt: StorageOption | ColorOption
  ): number => {
    const opts = item.variationOptions || { storages: [], colors: [], variantColorStock: {} };
    const vcs: Record<string, Record<string, number>> = opts.variantColorStock || {};
    const hasMap = Object.keys(vcs).length > 0;

    if (kind === 'color' && draftStorage?.id && hasMap) {
      const cMap = vcs[draftStorage.id] || {};
      const raw = cMap[(opt.name || '').trim().toLowerCase()] ?? 0;
      return Math.min(draftStorage.stock, raw);
    }
    if (kind === 'storage' && draftColor && hasMap) {
      const cMap = vcs[opt.id] || {};
      const raw = cMap[(draftColor.name || '').trim().toLowerCase()] ?? 0;
      return Math.min(opt.stock, raw);
    }
    return opt.stock ?? 0;
  };

  const getDraftCombinedStock = (item: any): number => {
    const opts = item.variationOptions || { storages: [], colors: [], variantColorStock: {} };
    const vcs: Record<string, Record<string, number>> = opts.variantColorStock || {};
    const hasMap = Object.keys(vcs).length > 0;

    if (draftStorage && draftColor && hasMap) {
      const cMap = vcs[draftStorage.id] || {};
      const raw = cMap[(draftColor.name || '').trim().toLowerCase()] ?? 0;
      return Math.min(draftStorage.stock, raw);
    }
    if (draftStorage) return draftStorage.stock;
    if (draftColor) return draftColor.stock;
    return item.liveMaxStock ?? item.device?.stock ?? 0;
  };

  const handleConfirmVariation = async (item: any) => {
    const opts = item.variationOptions || { storages: [], colors: [], variantColorStock: {} };
    const storages: StorageOption[] = opts.storages || [];
    const colors: ColorOption[] = opts.colors || [];
    const vcs: Record<string, Record<string, number>> = opts.variantColorStock || {};
    const hasMap = Object.keys(vcs).length > 0;

    const needsStorage = storages.some((s) => s.stock > 0);
    const needsColor = draftStorage && hasMap
      ? colors.some((c) => ((vcs[draftStorage.id]?.[(c.name || '').trim().toLowerCase()] ?? 0) > 0))
      : colors.some((c) => c.stock > 0);

    if (needsStorage && !draftStorage) {
      setVariationError('Please select a storage option.');
      return;
    }
    if (needsColor && !draftColor) {
      setVariationError('Please select a color option.');
      return;
    }

    const combinedStock = getDraftCombinedStock(item);
    if (combinedStock <= 0) {
      setVariationError('This variation is sold out. Please choose another.');
      return;
    }

    const nextVariations: any[] = [];
    if (draftStorage) {
      nextVariations.push({
        id: draftStorage.id,
        type: draftStorage.type || 'Storage',
        name: draftStorage.name,
        price: draftStorage.price,
        stock: draftStorage.stock
      });
    }
    if (draftColor) {
      nextVariations.push({
        id: draftColor.id,
        type: 'Color',
        name: draftColor.name,
        price: 0,
        stock: combinedStock
      });
    }

    setIsUpdatingVariation(true);
    setVariationError(null);
    try {
      const res = await fetch(`/api/cart/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variations: nextVariations,
          quantity: Math.min(item.quantity, combinedStock)
        })
      });
      if (res.ok) {
        setOpenVariationItemId(null);
        await fetchCart();
        window.dispatchEvent(new Event('cartUpdated'));
      } else {
        const data = await res.json().catch(() => ({}));
        setVariationError(data.error || 'Could not update variation.');
      }
    } catch (err) {
      console.error('Failed to update variation:', err);
      setVariationError('Network error while updating variation.');
    } finally {
      setIsUpdatingVariation(false);
    }
  };

  const updateQuantity = async (id: string, newQty: number) => {
    if (newQty < 1) return;
    try {
      setCartItems(prev => prev.map(item => item.id === id ? { ...item, quantity: newQty } : item));
      const res = await fetch(`/api/cart/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: newQty })
      });
      if (res.ok) window.dispatchEvent(new Event('cartUpdated'));
    } catch (err) {
      console.error(err);
    }
  };

  const removeItem = async (id: string) => {
    try {
      setCartItems(prev => prev.filter(item => item.id !== id));
      setSelectedItemIds(prev => prev.filter(selectedId => selectedId !== id));
      const res = await fetch(`/api/cart/${id}`, { method: 'DELETE' });
      if (res.ok) window.dispatchEvent(new Event('cartUpdated'));
    } catch (err) {
      console.error(err);
    }
  };

  const removeSelectedItems = async () => {
    if (selectedItemIds.length === 0) return;
    const idsToDelete = [...selectedItemIds];
    setCartItems(prev => prev.filter(item => !idsToDelete.includes(item.id)));
    setSelectedItemIds([]);
    try {
      await Promise.all(
        idsToDelete.map(id => fetch(`/api/cart/${id}`, { method: 'DELETE' }))
      );
      window.dispatchEvent(new Event('cartUpdated'));
    } catch (err) {
      console.error('Failed to bulk delete cart items:', err);
      fetchCart();
    }
  };

  const availableItems = cartItems.filter((item) => !item.isSoldOut);
  const soldOutItems = cartItems.filter((item) => Boolean(item.isSoldOut));

  const removeSoldOutItems = async () => {
    if (soldOutItems.length === 0) return;
    const idsToDelete = soldOutItems.map((i) => i.id);
    setCartItems(prev => prev.filter(item => !idsToDelete.includes(item.id)));
    setSelectedItemIds(prev => prev.filter(id => !idsToDelete.includes(id)));
    try {
      await Promise.all(
        idsToDelete.map(id => fetch(`/api/cart/${id}`, { method: 'DELETE' }))
      );
      window.dispatchEvent(new Event('cartUpdated'));
    } catch (err) {
      console.error('Failed to remove sold-out items:', err);
      fetchCart();
    }
  };

  const toggleSelect = (id: string) => {
    const target = cartItems.find((i) => i.id === id);
    if (!target || target.isSoldOut) return;
    setSelectedItemIds(prev =>
      prev.includes(id) ? prev.filter(itemId => itemId !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (availableItems.length === 0) return;
    if (selectedItemIds.length === availableItems.length) {
      setSelectedItemIds([]);
    } else {
      setSelectedItemIds(availableItems.map(item => item.id));
    }
  };

  const getItemUnitBasePrice = (item: any): number => {
    if (typeof item.liveUnitPrice === 'number' && item.liveUnitPrice > 0) {
      return item.liveUnitPrice;
    }
    const vars = item.variations ? JSON.parse(item.variations) : [];
    const sum = vars.length > 0 ? vars.reduce((s: number, v: any) => s + (v.price || 0), 0) : 0;
    return sum > 0 ? sum : (item.device?.price || 0);
  };

  const getEffectiveQty = (item: any): number => {
    const maxS = typeof item.liveMaxStock === 'number' ? item.liveMaxStock : (item.device?.stock ?? item.quantity);
    if (maxS <= 0) return item.quantity;
    return Math.min(item.quantity, maxS);
  };

  const selectedItems = cartItems.filter(item => selectedItemIds.includes(item.id) && !item.isSoldOut);
  const now = new Date();

  const subtotalOriginal = selectedItems.reduce((acc, item) => {
    const basePrice = getItemUnitBasePrice(item);
    return acc + (basePrice * getEffectiveQty(item));
  }, 0);

  const totalDiscountSaved = selectedItems.reduce((acc, item) => {
    const basePrice = getItemUnitBasePrice(item);
    const isDiscountActive = Boolean(
      item.device.discount &&
      item.device.discount > 0 &&
      (!item.device.discountStartDate || new Date(item.device.discountStartDate) <= now) &&
      (!item.device.discountEndDate || new Date(item.device.discountEndDate) >= now)
    );
    const discount = isDiscountActive ? item.device.discount : 0;
    const saved = discount > 0 ? (basePrice * (discount / 100)) * getEffectiveQty(item) : 0;
    return acc + saved;
  }, 0);

  const totalPrice = Math.max(0, subtotalOriginal - totalDiscountSaved);

  const handleCheckout = () => {
    if (selectedItems.length === 0) return;
    const ids = selectedItems.map((i) => i.id).join(',');
    router.push(`/customer/payment?cartItemIds=${ids}`);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-full min-h-[400px]">
        <div className="w-10 h-10 border-4 border-purple-200 border-t-[#8b00cc] rounded-full animate-spin"></div>
      </div>
    );
  }

  const allAvailableSelected =
    availableItems.length > 0 && selectedItemIds.length === availableItems.length;

  return (
    <div className="p-4 sm:p-6 md:p-8 font-['Inter'] max-w-7xl mx-auto flex flex-col gap-6 w-full">
      <div className="flex items-center gap-3.5">
        <button
          onClick={() => router.back()}
          className="w-10 h-10 rounded-2xl bg-white hover:bg-purple-50 border border-purple-100/80 hover:border-purple-300 text-gray-700 hover:text-[#8b00cc] transition-all flex items-center justify-center cursor-pointer shadow-xs active:scale-95"
          title="Back"
        >
          <ChevronLeft size={20} strokeWidth={2.5} />
        </button>
        <div className="flex flex-col">
          <span className="text-[10px] font-black text-[#8b00cc] tracking-widest uppercase">Shopping Bag</span>
          <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight m-0">My Cart</h2>
        </div>
      </div>

      {cartItems.length === 0 ? (
        <div className="bg-white p-12 sm:p-16 rounded-3xl shadow-sm border border-purple-100/90 flex flex-col items-center justify-center text-center gap-4 max-w-lg mx-auto w-full my-6">
          <div className="w-20 h-20 bg-purple-50 rounded-full flex items-center justify-center text-[#8b00cc] mb-1">
            <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </div>
          <h3 className="text-2xl font-black text-gray-950 tracking-tight m-0">Your cart is empty</h3>
          <p className="text-gray-500 font-medium text-xs sm:text-sm m-0 max-w-xs">Looks like you haven&apos;t added any devices or accessories to your cart yet.</p>
          <button
            onClick={() => router.push('/customer/products')}
            className="mt-2 px-8 py-3.5 bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white rounded-2xl font-black text-sm shadow-md shadow-purple-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer border-none"
          >
            Browse Products
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 w-full pb-28 sm:pb-24">
          {/* Shopee-Style Desktop Column Header Bar */}
          <div className="hidden md:grid grid-cols-12 items-center gap-4 bg-white rounded-2xl px-6 py-3.5 shadow-xs border border-purple-100/90 text-xs font-bold text-gray-500 uppercase tracking-wider">
            <div className="col-span-5 flex items-center gap-3">
              <input
                type="checkbox"
                checked={allAvailableSelected}
                disabled={availableItems.length === 0}
                onChange={toggleSelectAll}
                className="w-4.5 h-4.5 accent-[#8b00cc] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed rounded"
              />
              <span className="text-gray-700">Product</span>
            </div>
            <div className="col-span-2 text-center">Unit Price</div>
            <div className="col-span-2 text-center">Quantity</div>
            <div className="col-span-2 text-center">Total Price</div>
            <div className="col-span-1 text-center">Actions</div>
          </div>

          {/* Cart Items Card (no overflow-hidden so variation popovers float cleanly) */}
          <div className="w-full bg-white rounded-2xl shadow-xs border border-purple-100/90 divide-y divide-purple-100/70">
            {/* Store / Brand Group Header */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 bg-purple-50/40 rounded-t-2xl">
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allAvailableSelected}
                  disabled={availableItems.length === 0}
                  onChange={toggleSelectAll}
                  className="w-4.5 h-4.5 accent-[#8b00cc] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed rounded"
                />
                <span className="inline-flex items-center gap-1.5 bg-[#8b00cc] text-white text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider">
                  GraphiX
                </span>
                <span className="font-extrabold text-gray-900 text-sm">GraphiX Official Store</span>
              </label>
              <span className="text-xs font-semibold text-gray-500">
                {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {/* Individual Cart Rows */}
            {cartItems.map((item, idx) => {
              const vars = item.variations ? JSON.parse(item.variations) : [];
              const basePrice = getItemUnitBasePrice(item);
              const maxStock = typeof item.liveMaxStock === 'number'
                ? item.liveMaxStock
                : (item.device?.stock ?? 0);
              const isSoldOut = Boolean(item.isSoldOut || maxStock <= 0);
              const isLowStockOverQty = !isSoldOut && item.quantity > maxStock;
              const displayQty = getEffectiveQty(item);
              const isDiscountActive = Boolean(
                item.device.discount &&
                item.device.discount > 0 &&
                (!item.device.discountStartDate || new Date(item.device.discountStartDate) <= now) &&
                (!item.device.discountEndDate || new Date(item.device.discountEndDate) >= now)
              );
              const discountPercent = isDiscountActive ? item.device.discount : 0;
              const effectiveUnitPrice = discountPercent > 0 ? (basePrice * (1 - discountPercent / 100)) : basePrice;
              const img = item.device.images?.[0] || item.device.image;
              const isChecked = selectedItemIds.includes(item.id) && !isSoldOut;

              const opts = item.variationOptions || { storages: [], colors: [], variantColorStock: {} };
              const hasVariationsToPick = (opts.storages?.length || 0) > 0 || (opts.colors?.length || 0) > 0;
              const isPopoverOpen = openVariationItemId === item.id;
              const isLastRow = idx === cartItems.length - 1;

              return (
                <div
                  key={item.id}
                  className={`grid grid-cols-1 md:grid-cols-12 items-center gap-4 px-5 sm:px-6 py-4 transition-colors ${
                    isLastRow ? 'rounded-b-2xl' : ''
                  } ${
                    isSoldOut
                      ? 'bg-gray-50/80'
                      : isChecked
                        ? 'bg-purple-50/30'
                        : 'bg-white hover:bg-gray-50/60'
                  }`}
                >
                  {/* Product Info + Shopee-style Variation Picker Column */}
                  <div className="md:col-span-5 flex items-start sm:items-center gap-3.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={isSoldOut}
                      onChange={() => toggleSelect(item.id)}
                      title={isSoldOut ? 'This variation is sold out' : 'Select item'}
                      className="w-4.5 h-4.5 accent-[#8b00cc] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 mt-1 sm:mt-0 rounded"
                    />

                    <div
                      onClick={() => router.push(`/customer/product-info?id=${item.device.id}`)}
                      className={`w-20 h-20 bg-white rounded-xl overflow-hidden shrink-0 border border-purple-100 p-1.5 flex items-center justify-center relative cursor-pointer hover:border-purple-300 transition-colors ${
                        isSoldOut ? 'opacity-65 grayscale-[40%]' : ''
                      }`}
                    >
                      {isSoldOut ? (
                        <span className="absolute inset-x-1 bottom-1 bg-rose-600/95 text-white text-[9px] font-black px-1.5 py-0.5 rounded text-center uppercase tracking-wider z-10 shadow-xs">
                          Sold Out
                        </span>
                      ) : discountPercent > 0 ? (
                        <span className="absolute top-1 left-1 bg-rose-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded shadow-2xs z-10">
                          {discountPercent}% OFF
                        </span>
                      ) : null}
                      {img ? (
                        <img src={img} alt={item.device.name} className="w-full h-full object-contain mix-blend-multiply" />
                      ) : (
                        <span className="text-[10px] text-gray-400 font-bold">No Image</span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                      <h4
                        onClick={() => router.push(`/customer/product-info?id=${item.device.id}`)}
                        className={`font-bold text-sm sm:text-base m-0 leading-snug truncate cursor-pointer hover:text-[#8b00cc] transition-colors ${
                          isSoldOut ? 'text-gray-500' : 'text-gray-950'
                        }`}
                      >
                        {item.device.name}
                      </h4>

                      {/* Shopee-Style Clickable Variations Trigger + Popover */}
                      {hasVariationsToPick && (
                        <div className="relative w-fit">
                          <button
                            type="button"
                            onClick={() => openVariationPicker(item)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                              isPopoverOpen
                                ? 'border-[#8b00cc] bg-purple-50 text-[#8b00cc] ring-2 ring-purple-100'
                                : isSoldOut
                                  ? 'border-rose-200 bg-rose-50/70 text-rose-700 hover:border-rose-400'
                                  : 'border-purple-100 bg-purple-50/50 text-gray-700 hover:border-purple-300 hover:text-[#8b00cc]'
                            }`}
                          >
                            <span className="text-[11px] text-gray-500 font-bold">Variations:</span>
                            <span className="font-bold text-[#8b00cc]">
                              {vars.length > 0 ? vars.map((v: any) => v.name).join(', ') : 'Select'}
                            </span>
                            <ChevronDown
                              size={13}
                              className={`transition-transform duration-200 ${isPopoverOpen ? 'rotate-180 text-[#8b00cc]' : 'text-gray-400'}`}
                            />
                          </button>

                          {/* Floating Shopee-Style Variation Popover */}
                          {isPopoverOpen && (
                            <div
                              ref={popoverRef}
                              className="absolute left-0 top-full mt-2 z-40 w-[290px] sm:w-[340px] bg-white rounded-2xl border border-purple-200 shadow-2xl p-4 flex flex-col gap-3.5 animate-in fade-in zoom-in-95 duration-150"
                            >
                              {/* Storage Options */}
                              {opts.storages && opts.storages.length > 0 && (
                                <div className="flex flex-col gap-1.5">
                                  <span className="text-[11px] font-black text-gray-500 uppercase tracking-wider">Storage</span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {opts.storages.map((s: StorageOption) => {
                                      const effStock = getDraftOptionStock(item, 'storage', s);
                                      const isSelected = draftStorage?.id === s.id;
                                      return (
                                        <button
                                          key={s.id}
                                          type="button"
                                          disabled={effStock <= 0}
                                          onClick={() => {
                                            setVariationError(null);
                                            if (isSelected) {
                                              setDraftStorage(null);
                                            } else {
                                              setDraftStorage(s);
                                              // Clear incompatible color if needed
                                              const vcs = opts.variantColorStock || {};
                                              if (draftColor && Object.keys(vcs).length > 0) {
                                                const cMap = vcs[s.id] || {};
                                                if ((cMap[(draftColor.name || '').trim().toLowerCase()] ?? 0) <= 0) {
                                                  setDraftColor(null);
                                                }
                                              }
                                            }
                                          }}
                                          className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all inline-flex items-center gap-1 ${
                                            effStock <= 0
                                              ? 'border-gray-100 bg-gray-50 text-gray-300 line-through cursor-not-allowed'
                                              : isSelected
                                                ? 'border-[#8b00cc] bg-purple-50 text-[#8b00cc] ring-1 ring-[#8b00cc] cursor-pointer'
                                                : 'border-gray-200 bg-white text-gray-700 hover:border-purple-300 hover:text-[#8b00cc] cursor-pointer'
                                          }`}
                                        >
                                          {isSelected && <Check size={12} strokeWidth={3} />}
                                          <span>{s.name}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* Color Options */}
                              {opts.colors && opts.colors.length > 0 && (
                                <div className="flex flex-col gap-1.5">
                                  <span className="text-[11px] font-black text-gray-500 uppercase tracking-wider">Color</span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {opts.colors.map((c: ColorOption) => {
                                      const effStock = getDraftOptionStock(item, 'color', c);
                                      const isSelected = draftColor?.name.toLowerCase() === c.name.toLowerCase();
                                      return (
                                        <button
                                          key={c.id}
                                          type="button"
                                          disabled={effStock <= 0}
                                          onClick={() => {
                                            setVariationError(null);
                                            if (isSelected) {
                                              setDraftColor(null);
                                            } else {
                                              setDraftColor(c);
                                              // Clear incompatible storage if needed
                                              const vcs = opts.variantColorStock || {};
                                              if (draftStorage && Object.keys(vcs).length > 0) {
                                                const cMap = vcs[draftStorage.id] || {};
                                                if ((cMap[(c.name || '').trim().toLowerCase()] ?? 0) <= 0) {
                                                  setDraftStorage(null);
                                                }
                                              }
                                            }
                                          }}
                                          className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all inline-flex items-center gap-1 ${
                                            effStock <= 0
                                              ? 'border-gray-100 bg-gray-50 text-gray-300 line-through cursor-not-allowed'
                                              : isSelected
                                                ? 'border-[#8b00cc] bg-purple-50 text-[#8b00cc] ring-1 ring-[#8b00cc] cursor-pointer'
                                                : 'border-gray-200 bg-white text-gray-700 hover:border-purple-300 hover:text-[#8b00cc] cursor-pointer'
                                          }`}
                                        >
                                          {isSelected && <Check size={12} strokeWidth={3} />}
                                          <span>{c.name}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* Live Stock & Price Readout */}
                              <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                                <span className="text-gray-500 font-semibold">
                                  Stock:{' '}
                                  <strong className={getDraftCombinedStock(item) > 0 ? 'text-gray-900' : 'text-rose-600'}>
                                    {getDraftCombinedStock(item)}
                                  </strong>
                                </span>
                                {draftStorage && (
                                  <span className="font-black text-[#8b00cc]">
                                    ₱{(discountPercent > 0 ? draftStorage.price * (1 - discountPercent / 100) : draftStorage.price).toLocaleString()}
                                  </span>
                                )}
                              </div>

                              {variationError && (
                                <p className="text-[11px] font-bold text-rose-600 m-0 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                                  {variationError}
                                </p>
                              )}

                              {/* CANCEL / CONFIRM Footer (Shopee-style) */}
                              <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenVariationItemId(null);
                                    setVariationError(null);
                                  }}
                                  className="px-4 py-2 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-100 bg-transparent border-none cursor-pointer uppercase tracking-wide"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={isUpdatingVariation}
                                  onClick={() => handleConfirmVariation(item)}
                                  className="px-5 py-2 rounded-lg text-xs font-black text-white bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] border-none cursor-pointer uppercase tracking-wide shadow-sm disabled:opacity-50"
                                >
                                  {isUpdatingVariation ? 'Saving...' : 'Confirm'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Sold Out / Low Stock Alerts */}
                      {isSoldOut ? (
                        item.hasOtherAvailableVariations && hasVariationsToPick ? (
                          <button
                            type="button"
                            onClick={() => openVariationPicker(item)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg w-fit cursor-pointer transition-colors"
                          >
                            <AlertTriangle size={12} className="shrink-0" />
                            <span>Sold out — Choose another variation</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg w-fit">
                            <AlertTriangle size={12} className="shrink-0" />
                            <span>Sold out — Currently unavailable</span>
                          </span>
                        )
                      ) : isLowStockOverQty ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md w-fit">
                          <AlertTriangle size={11} className="shrink-0" />
                          <span>Only {maxStock} left in stock</span>
                        </span>
                      ) : null}

                      {/* Mobile-only price display */}
                      <div className="flex md:hidden items-baseline gap-2 mt-0.5">
                        <span className={`font-black text-base ${isSoldOut ? 'text-gray-400 line-through' : 'text-[#8b00cc]'}`}>
                          ₱{(effectiveUnitPrice * displayQty).toLocaleString()}
                        </span>
                        {!isSoldOut && discountPercent > 0 && (
                          <span className="text-xs text-gray-400 line-through font-semibold">
                            ₱{(basePrice * displayQty).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Unit Price Column (Desktop) */}
                  <div className="hidden md:flex md:col-span-2 flex-col items-center justify-center">
                    <span className={`text-sm font-bold ${isSoldOut ? 'text-gray-400' : 'text-gray-800'}`}>
                      ₱{effectiveUnitPrice.toLocaleString()}
                    </span>
                    {discountPercent > 0 && (
                      <span className="text-xs text-gray-400 line-through font-medium">₱{basePrice.toLocaleString()}</span>
                    )}
                  </div>

                  {/* Quantity Column */}
                  <div className="md:col-span-2 flex items-center justify-between md:justify-center gap-3 pl-8 md:pl-0">
                    <div className={`flex items-center border border-gray-200 rounded-lg bg-white overflow-hidden ${isSoldOut ? 'opacity-50 pointer-events-none' : ''}`}>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, displayQty - 1)}
                        className="w-8 h-8 bg-transparent border-none text-gray-700 hover:bg-purple-50 hover:text-[#8b00cc] cursor-pointer disabled:opacity-30 flex items-center justify-center transition-colors"
                        disabled={isSoldOut || displayQty <= 1}
                      >
                        <Minus size={13} strokeWidth={2.5} />
                      </button>
                      <span className="w-9 text-center font-bold text-xs text-gray-900 border-x border-gray-200 py-1.5">
                        {displayQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, displayQty + 1)}
                        className="w-8 h-8 bg-transparent border-none text-gray-700 hover:bg-purple-50 hover:text-[#8b00cc] cursor-pointer disabled:opacity-30 flex items-center justify-center transition-colors"
                        disabled={isSoldOut || displayQty >= maxStock || maxStock <= 0}
                      >
                        <Plus size={13} strokeWidth={2.5} />
                      </button>
                    </div>

                    {/* Mobile-only delete button */}
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer bg-transparent border-none transition-colors"
                    >
                      <Trash size={14} />
                      <span>Delete</span>
                    </button>
                  </div>

                  {/* Line Total Price Column (Desktop) */}
                  <div className="hidden md:flex md:col-span-2 items-center justify-center">
                    <span className={`font-black text-base ${isSoldOut ? 'text-gray-400 line-through' : 'text-[#8b00cc]'}`}>
                      ₱{(effectiveUnitPrice * displayQty).toLocaleString()}
                    </span>
                  </div>

                  {/* Actions Column (Desktop) */}
                  <div className="hidden md:flex md:col-span-1 items-center justify-center">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-xs font-semibold text-gray-500 hover:text-rose-600 hover:underline cursor-pointer bg-transparent border-none transition-colors"
                      title="Delete item"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Shopee-Style Fixed Bottom Order Summary Navbar */}
          <div className="fixed bottom-0 left-0 right-0 md:left-[var(--customer-sidebar-w,260px)] z-30 transition-all duration-300 bg-white/95 backdrop-blur-md border-t border-purple-200/90 shadow-[0_-8px_30px_rgba(92,0,153,0.10)]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-3.5 sm:py-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
              {/* Left Controls: Select All + Delete + Remove Sold-Out Items */}
              <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
                <label className={`flex items-center gap-2.5 select-none ${availableItems.length === 0 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={allAvailableSelected}
                    disabled={availableItems.length === 0}
                    onChange={toggleSelectAll}
                    className="w-4.5 h-4.5 accent-[#8b00cc] cursor-pointer disabled:cursor-not-allowed rounded"
                  />
                  <span className="font-bold text-gray-800 text-xs sm:text-sm">
                    Select All ({availableItems.length})
                  </span>
                </label>

                <button
                  type="button"
                  onClick={removeSelectedItems}
                  disabled={selectedItemIds.length === 0}
                  className="text-xs sm:text-sm font-semibold text-gray-600 hover:text-rose-600 disabled:opacity-40 disabled:hover:text-gray-600 disabled:cursor-not-allowed cursor-pointer bg-transparent border-none transition-colors"
                >
                  Delete
                </button>

                {soldOutItems.length > 0 && (
                  <button
                    type="button"
                    onClick={removeSoldOutItems}
                    className="text-xs sm:text-sm font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer bg-transparent border-none transition-colors"
                  >
                    Remove sold-out items ({soldOutItems.length})
                  </button>
                )}
              </div>

              {/* Right Controls: Savings + Total + Check Out Button */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 sm:gap-5">
                <div className="flex flex-col items-end justify-center">
                  <div className="flex items-baseline gap-2 flex-wrap justify-end">
                    <span className="text-xs sm:text-sm font-semibold text-gray-700">
                      Total ({selectedItems.length} {selectedItems.length === 1 ? 'item' : 'items'}):
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-[#8b00cc] tracking-tight">
                      ₱{totalPrice.toLocaleString()}
                    </span>
                  </div>
                  {totalDiscountSaved > 0 && (
                    <span className="text-[11px] font-bold text-rose-600">
                      Saved ₱{totalDiscountSaved.toLocaleString()}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={selectedItems.length === 0}
                  className="px-8 sm:px-10 py-3 bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white font-black text-sm rounded-xl border-none cursor-pointer shadow-md shadow-purple-500/25 hover:shadow-lg transition-all active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  Check Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
