"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Trash, Minus, Plus, ChevronLeft } from 'lucide-react';

export default function CartPage() {
  const router = useRouter();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCart = async () => {
    try {
      const res = await fetch('/api/cart');
      if (res.ok) {
        const data = await res.json();
        setCartItems(Array.isArray(data) ? data : []);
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

  const updateQuantity = async (id: string, newQty: number) => {
    if (newQty < 1) return;
    try {
      // optimistic update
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

  const toggleSelect = (id: string) => {
    setSelectedItemIds(prev => 
      prev.includes(id) ? prev.filter(itemId => itemId !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedItemIds.length === cartItems.length) {
      setSelectedItemIds([]);
    } else {
      setSelectedItemIds(cartItems.map(item => item.id));
    }
  };

  const selectedItems = cartItems.filter(item => selectedItemIds.includes(item.id));
  
  const subtotalOriginal = selectedItems.reduce((acc, item) => {
    const vars = item.variations ? JSON.parse(item.variations) : [];
    const price = vars.length > 0 ? vars.reduce((sum: number, v: any) => sum + (v.price || 0), 0) : item.device.price;
    return acc + (price * item.quantity);
  }, 0);

  const now = new Date();

  const totalDiscountSaved = selectedItems.reduce((acc, item) => {
    const vars = item.variations ? JSON.parse(item.variations) : [];
    const basePrice = vars.length > 0 ? vars.reduce((sum: number, v: any) => sum + (v.price || 0), 0) : item.device.price;
    const isDiscountActive = Boolean(
      item.device.discount && 
      item.device.discount > 0 &&
      (!item.device.discountStartDate || new Date(item.device.discountStartDate) <= now) &&
      (!item.device.discountEndDate || new Date(item.device.discountEndDate) >= now)
    );
    const discount = isDiscountActive ? item.device.discount : 0;
    const saved = discount > 0 ? (basePrice * (discount / 100)) * item.quantity : 0;
    return acc + saved;
  }, 0);

  const totalPrice = Math.max(0, subtotalOriginal - totalDiscountSaved);

  const handleCheckout = () => {
    if (selectedItemIds.length === 0) return;
    const ids = selectedItemIds.join(',');
    router.push(`/customer/payment?cartItemIds=${ids}`);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-full min-h-[400px]">
        <div className="w-10 h-10 border-4 border-purple-200 border-t-[#8b00cc] rounded-full animate-spin"></div>
      </div>
    );
  }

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
          <p className="text-gray-500 font-medium text-xs sm:text-sm m-0 max-w-xs">Looks like you haven't added any devices or accessories to your cart yet.</p>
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
                checked={selectedItemIds.length === cartItems.length && cartItems.length > 0}
                onChange={toggleSelectAll}
                className="w-4.5 h-4.5 accent-[#8b00cc] cursor-pointer rounded"
              />
              <span className="text-gray-700">Product</span>
            </div>
            <div className="col-span-2 text-center">Unit Price</div>
            <div className="col-span-2 text-center">Quantity</div>
            <div className="col-span-2 text-center">Total Price</div>
            <div className="col-span-1 text-center">Actions</div>
          </div>

          {/* Cart Items Card */}
          <div className="w-full bg-white rounded-2xl shadow-xs border border-purple-100/90 overflow-hidden divide-y divide-purple-100/70">
            {/* Store / Brand Group Header (Shopee-style) */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 bg-purple-50/40">
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={selectedItemIds.length === cartItems.length && cartItems.length > 0}
                  onChange={toggleSelectAll}
                  className="w-4.5 h-4.5 accent-[#8b00cc] cursor-pointer rounded"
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
            {cartItems.map(item => {
              const vars = item.variations ? JSON.parse(item.variations) : [];
              const basePrice = vars.length > 0 ? vars.reduce((sum: number, v: any) => sum + (v.price || 0), 0) : item.device.price;
              const maxStock = vars.length > 0
                ? Math.min(...vars.map((v: any) => v.stock !== undefined ? v.stock : item.device.stock))
                : item.device.stock;
              const isDiscountActive = Boolean(
                item.device.discount &&
                item.device.discount > 0 &&
                (!item.device.discountStartDate || new Date(item.device.discountStartDate) <= now) &&
                (!item.device.discountEndDate || new Date(item.device.discountEndDate) >= now)
              );
              const discountPercent = isDiscountActive ? item.device.discount : 0;
              const effectiveUnitPrice = discountPercent > 0 ? (basePrice * (1 - discountPercent / 100)) : basePrice;
              const img = item.device.images?.[0] || item.device.image;
              const isChecked = selectedItemIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  className={`grid grid-cols-1 md:grid-cols-12 items-center gap-4 px-5 sm:px-6 py-4 transition-colors ${
                    isChecked ? 'bg-purple-50/30' : 'bg-white hover:bg-gray-50/60'
                  }`}
                >
                  {/* Product Info Column */}
                  <div className="md:col-span-5 flex items-center gap-3.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelect(item.id)}
                      className="w-4.5 h-4.5 accent-[#8b00cc] cursor-pointer shrink-0 rounded"
                    />

                    <div
                      onClick={() => router.push(`/customer/product-info?id=${item.device.id}`)}
                      className="w-20 h-20 bg-white rounded-xl overflow-hidden shrink-0 border border-purple-100 p-1.5 flex items-center justify-center relative cursor-pointer hover:border-purple-300 transition-colors"
                    >
                      {discountPercent > 0 && (
                        <span className="absolute top-1 left-1 bg-rose-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded shadow-2xs">
                          {discountPercent}% OFF
                        </span>
                      )}
                      {img ? (
                        <img src={img} alt={item.device.name} className="w-full h-full object-contain mix-blend-multiply" />
                      ) : (
                        <span className="text-[10px] text-gray-400 font-bold">No Image</span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <h4
                        onClick={() => router.push(`/customer/product-info?id=${item.device.id}`)}
                        className="font-bold text-sm sm:text-base text-gray-950 m-0 leading-snug truncate cursor-pointer hover:text-[#8b00cc] transition-colors"
                      >
                        {item.device.name}
                      </h4>
                      {vars.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {vars.map((v: any, vIdx: number) => (
                            <span
                              key={vIdx}
                              className="inline-block text-[11px] font-semibold text-purple-700 bg-purple-50 border border-purple-100 px-2 py-0.5 rounded-md"
                            >
                              {v.name}
                            </span>
                          ))}
                        </div>
                      )}
                      {/* Mobile-only price display */}
                      <div className="flex md:hidden items-baseline gap-2 mt-0.5">
                        <span className="text-[#8b00cc] font-black text-base">₱{(effectiveUnitPrice * item.quantity).toLocaleString()}</span>
                        {discountPercent > 0 && (
                          <span className="text-xs text-gray-400 line-through font-semibold">₱{(basePrice * item.quantity).toLocaleString()}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Unit Price Column (Desktop) */}
                  <div className="hidden md:flex md:col-span-2 flex-col items-center justify-center">
                    <span className="text-sm font-bold text-gray-800">₱{effectiveUnitPrice.toLocaleString()}</span>
                    {discountPercent > 0 && (
                      <span className="text-xs text-gray-400 line-through font-medium">₱{basePrice.toLocaleString()}</span>
                    )}
                  </div>

                  {/* Quantity Column */}
                  <div className="md:col-span-2 flex items-center justify-between md:justify-center gap-3 pl-8 md:pl-0">
                    <div className="flex items-center border border-gray-200 rounded-lg bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="w-8 h-8 bg-transparent border-none text-gray-700 hover:bg-purple-50 hover:text-[#8b00cc] cursor-pointer disabled:opacity-30 flex items-center justify-center transition-colors"
                        disabled={item.quantity <= 1}
                      >
                        <Minus size={13} strokeWidth={2.5} />
                      </button>
                      <span className="w-9 text-center font-bold text-xs text-gray-900 border-x border-gray-200 py-1.5">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="w-8 h-8 bg-transparent border-none text-gray-700 hover:bg-purple-50 hover:text-[#8b00cc] cursor-pointer disabled:opacity-30 flex items-center justify-center transition-colors"
                        disabled={item.quantity >= maxStock || maxStock <= 0}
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
                    <span className="text-[#8b00cc] font-black text-base">
                      ₱{(effectiveUnitPrice * item.quantity).toLocaleString()}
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
              {/* Left Controls: Select All + Delete */}
              <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={selectedItemIds.length === cartItems.length && cartItems.length > 0}
                    onChange={toggleSelectAll}
                    className="w-4.5 h-4.5 accent-[#8b00cc] cursor-pointer rounded"
                  />
                  <span className="font-bold text-gray-800 text-xs sm:text-sm">
                    Select All ({cartItems.length})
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
                  disabled={selectedItemIds.length === 0}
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
