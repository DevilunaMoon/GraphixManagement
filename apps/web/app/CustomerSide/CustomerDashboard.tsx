"use client";

import { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Clock, Percent, ArrowRight, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import CountdownTimer from '../../components/Common/CountdownTimer';
import { FadeArc } from '../../components/ui/FadeArc';

const optimizeCloudinaryUrl = (url: string, width = 1200) => {
  if (!url || !url.includes('cloudinary.com')) return url;
  // Insert f_auto,q_auto,w_[width] after '/upload/'
  return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width}/`);
};

export default function CustomerDashboard({ user }: { user?: { name: string; email: string } | null }) {
  const router = useRouter();
  const navigate = router.push;
  const [products, setProducts] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [categoriesData, setCategoriesData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const categoryScrollRef = useRef<HTMLDivElement>(null);

  const scrollCategories = (scrollOffset: number) => {
    if (categoryScrollRef.current) {
      categoryScrollRef.current.scrollBy({ left: scrollOffset, behavior: 'smooth' });
    }
  };

  const fallbackCategories = [
    { name: "Apple", logo: "/categories/Apple.jpg" },
    { name: "Samsung", logo: "/categories/Samsung.png" },
    { name: "Xiaomi", logo: "/categories/Xiaomi.png" },
    { name: "Oppo", logo: "/categories/Oppo.png" },
    { name: "Vivo", logo: "/categories/Vivo.jpg" },
    { name: "Realme", logo: "/categories/Realme.png" },
    { name: "Mobile Accessories", logo: "https://img.icons8.com/color/96/headphones.png" }
  ];

  const nextBanner = () => {
    if (banners.length > 0) {
      setDirection(1);
      setCurrentBannerIndex((prev) => (prev + 1) % banners.length);
    }
  };
  
  const prevBanner = () => {
    if (banners.length > 0) {
      setDirection(-1);
      setCurrentBannerIndex((prev) => (prev - 1 + banners.length) % banners.length);
    }
  };
  
  const handleDotClick = (idx: number) => {
    setDirection(idx > currentBannerIndex ? 1 : -1);
    setCurrentBannerIndex(idx);
  };

  const bannerVariants = {
    enter: (direction: number) => {
      return {
        x: direction > 0 ? "100%" : "-100%",
        opacity: 0
      };
    },
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1
    },
    exit: (direction: number) => {
      return {
        zIndex: 0,
        x: direction < 0 ? "100%" : "-100%",
        opacity: 0
      };
    }
  };

  // Optional auto-slide for banners
  useEffect(() => {
    if (banners.length === 0) return;
    const timer = setInterval(nextBanner, 8000);
    return () => clearInterval(timer);
  }, [banners.length]);

  // Load cached banners immediately upon mount (Stale-While-Revalidate)
  useEffect(() => {
    try {
      const cached = localStorage.getItem('cached_banners');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setBanners(parsed);
          // Preload first banner image from cache
          if (parsed[0] && parsed[0].imageUrl) {
            const optimizedFirstBanner = optimizeCloudinaryUrl(parsed[0].imageUrl, 1200);
            ReactDOM.preload(optimizedFirstBanner, { as: 'image' });
          }
        }
      }
    } catch (e) {
      console.warn('Failed to load cached banners:', e);
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    
    Promise.all([
      fetch('/api/devices').then(res => res.json()),
      fetch('/api/banners').then(res => res.json()),
      fetch('/api/categories').then(res => res.json())
    ])
    .then(([productsData, bannersData, catsData]) => {
      setProducts(Array.isArray(productsData) ? productsData : []);
      setCategoriesData(Array.isArray(catsData) ? catsData : []);
      
      if (Array.isArray(bannersData)) {
        setBanners(bannersData);
        // Preload first banner image from fresh database data
        if (bannersData[0] && bannersData[0].imageUrl) {
          const optimizedFirstBanner = optimizeCloudinaryUrl(bannersData[0].imageUrl, 1200);
          ReactDOM.preload(optimizedFirstBanner, { as: 'image' });
        }
        // Save fresh banners to cache
        try {
          localStorage.setItem('cached_banners', JSON.stringify(bannersData));
        } catch (e) {
          console.warn('Failed to save banners to cache:', e);
        }
      }
    })
    .catch(console.error)
    .finally(() => setIsLoading(false));
  }, []);

  const displayCategories = categoriesData.length > 0 ? categoriesData : fallbackCategories;

  return (
    <main className="flex-1 p-3.5 sm:p-6 md:p-10 font-['Inter'] flex flex-col gap-6 sm:gap-10">
      

      {/* Banner Carousel Section */}
      {banners.length > 0 && (
      <section className="relative w-full max-w-7xl mx-auto rounded-3xl shadow-sm overflow-hidden group border border-purple-100/80 bg-white">
        <div className="relative w-full h-[200px] sm:h-[280px] md:h-[350px] bg-gradient-to-br from-purple-50/40 via-purple-100/20 to-white overflow-hidden flex items-center justify-center">
          <AnimatePresence initial={false} custom={direction}>
            {banners.length > 0 && banners[currentBannerIndex] && (
              <motion.div
                key={currentBannerIndex}
                custom={direction}
                variants={bannerVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{
                  x: { type: "spring", stiffness: 120, damping: 25 },
                  opacity: { duration: 0.4 }
                }}
                className="absolute w-full h-full flex items-center justify-center pointer-events-auto overflow-hidden"
              >
                {/* Ambient Soft Glow Backdrop */}
                <div 
                  className="absolute inset-0 bg-cover bg-center blur-2xl opacity-25 scale-125 pointer-events-none"
                  style={{ backgroundImage: `url(${optimizeCloudinaryUrl(banners[currentBannerIndex].imageUrl, 400)})` }}
                />

                {banners[currentBannerIndex].linkUrl ? (
                  <a href={banners[currentBannerIndex].linkUrl} target="_blank" rel="noopener noreferrer" className="relative z-10 w-full h-full flex items-center justify-center cursor-pointer p-2 sm:p-4">
                    <img 
                      src={optimizeCloudinaryUrl(banners[currentBannerIndex].imageUrl, 1200)} 
                      alt={banners[currentBannerIndex].name || `Promotional Banner`} 
                      className="max-h-full max-w-full object-contain rounded-2xl drop-shadow-md hover:scale-[1.01] transition-transform duration-300"
                    />
                  </a>
                ) : (
                  <div className="relative z-10 w-full h-full flex items-center justify-center p-2 sm:p-4">
                    <img 
                      src={optimizeCloudinaryUrl(banners[currentBannerIndex].imageUrl, 1200)} 
                      alt={banners[currentBannerIndex].name || `Promotional Banner`} 
                      className="max-h-full max-w-full object-contain rounded-2xl drop-shadow-md"
                    />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
        {/* Navigation Buttons */}
        <button 
          onClick={prevBanner}
          className="absolute z-20 left-3 sm:left-5 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-[#7e22ce] p-2.5 sm:p-3 rounded-full shadow-[0_4px_16px_rgba(0,0,0,0.12)] backdrop-blur-md transition-all opacity-70 group-hover:opacity-100 hover:scale-110 cursor-pointer border border-white/60"
          title="Previous Banner"
        >
          <ChevronLeft size={20} strokeWidth={2.5} />
        </button>
        <button 
          onClick={nextBanner}
          className="absolute z-20 right-3 sm:right-5 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-[#7e22ce] p-2.5 sm:p-3 rounded-full shadow-[0_4px_16px_rgba(0,0,0,0.12)] backdrop-blur-md transition-all opacity-70 group-hover:opacity-100 hover:scale-110 cursor-pointer border border-white/60"
          title="Next Banner"
        >
          <ChevronRight size={20} strokeWidth={2.5} />
        </button>

        {/* Indicators */}
        <div className="absolute z-20 bottom-3.5 left-1/2 -translate-x-1/2 flex gap-1.5 bg-black/20 backdrop-blur-md px-3 py-1.5 rounded-full">
          {banners.map((_, idx) => (
             <button 
               key={idx}
               onClick={() => handleDotClick(idx)}
               className={`h-2 rounded-full transition-all border-none cursor-pointer p-0 ${idx === currentBannerIndex ? 'bg-[#8b00cc] w-6' : 'bg-white/70 hover:bg-white w-2'}`} 
               title={`Slide ${idx + 1}`}
             />
          ))}
        </div>
      </section>
      )}

      {/* Brands Section */}
      <section className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-purple-100/90 flex flex-col gap-4 w-full max-w-7xl mx-auto relative group/cats">
        <div className="flex items-center justify-between">
          <h2 className="text-xs sm:text-sm font-black text-[#8b00cc] uppercase tracking-widest m-0 border-none">Explore Brands</h2>
          <button 
            onClick={() => navigate('/customer/products')} 
            className="text-xs font-bold text-gray-500 hover:text-[#8b00cc] bg-transparent border-none cursor-pointer transition-colors"
          >
            View All Products &rarr;
          </button>
        </div>
        
        {/* Left Chevron */}
        <button 
          onClick={() => scrollCategories(-300)}
          className="absolute left-2 md:left-4 top-[92px] md:top-[108px] -translate-y-1/2 w-9 h-9 bg-white rounded-full shadow-md flex items-center justify-center border border-purple-100 z-10 text-gray-600 hover:text-[#8b00cc] hover:scale-110 transition-all opacity-0 group-hover/cats:opacity-100 cursor-pointer hidden md:flex"
        >
          <ChevronLeft size={20} strokeWidth={2.5} />
        </button>

        {/* Right Chevron */}
        <button 
          onClick={() => scrollCategories(300)}
          className="absolute right-2 md:right-4 top-[92px] md:top-[108px] -translate-y-1/2 w-9 h-9 bg-white rounded-full shadow-md flex items-center justify-center border border-purple-100 z-10 text-gray-600 hover:text-[#8b00cc] hover:scale-110 transition-all opacity-0 group-hover/cats:opacity-100 cursor-pointer hidden md:flex"
        >
          <ChevronRight size={20} strokeWidth={2.5} />
        </button>

        <div 
          ref={categoryScrollRef}
          className="flex gap-4 sm:gap-6 overflow-x-auto pb-2 [&::-webkit-scrollbar]:hidden items-start"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {displayCategories.map((category, idx) => (
            <div 
              key={category.id || idx} 
              onClick={() => navigate(`/customer/products?category=${encodeURIComponent(category.name || category.id)}`)}
              className="flex flex-col items-center gap-2.5 min-w-[85px] sm:min-w-[95px] max-w-[110px] cursor-pointer group"
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-purple-50/40 flex items-center justify-center shadow-xs border border-purple-100/80 group-hover:border-[#8b00cc] group-hover:bg-white group-hover:shadow-md group-hover:-translate-y-1 transition-all ease-out duration-300 p-3.5 shrink-0">
                {category.logoUrl || category.logo ? (
                  <img 
                    src={optimizeCloudinaryUrl(category.logoUrl || category.logo, 100)} 
                    alt={category.name} 
                    className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-300"
                    style={category.name === 'Apple' ? { paddingBottom: '2px' } : {}}
                  />
                ) : (
                  <span className="text-[10px] text-gray-400 font-bold">No Img</span>
                )}
              </div>
              <div className="w-full min-h-[2.5rem] flex items-start justify-center">
                <span className="text-xs sm:text-sm font-bold text-gray-700 text-center group-hover:text-[#8b00cc] transition-colors leading-tight break-words">
                  {category.name}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Exclusive Deals & Discounts Section (Visible if any product has an active discount) */}
      {(() => {
        const now = new Date();
        const isDeviceDiscountActive = (p: any) => {
          if (!p || !p.discount || p.discount <= 0) return false;
          if (p.discountStartDate && new Date(p.discountStartDate) > now) return false;
          if (p.discountEndDate && new Date(p.discountEndDate) < now) return false;
          return true;
        };

        const activeDiscountedProducts = products.filter(isDeviceDiscountActive);
        if (activeDiscountedProducts.length === 0) return null;

        return (
          <section className="bg-white rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border border-gray-200/90 flex flex-col gap-5 sm:gap-6 w-full max-w-7xl mx-auto">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-gray-100 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-gray-900 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Percent size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg sm:text-xl md:text-2xl font-black text-gray-950 uppercase tracking-tight m-0 border-none">
                      Discounted Products
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-gray-100 border border-gray-200 text-gray-700 text-[11px] font-bold">
                      {activeDiscountedProducts.length} Active {activeDiscountedProducts.length === 1 ? 'Deal' : 'Deals'}
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs md:text-sm text-gray-500 font-medium m-0 mt-0.5">
                    Limited-time promotional offers
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/customer/deals')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 hover:bg-[#7a00cc] text-white text-xs font-bold transition-colors border-none cursor-pointer self-end sm:self-auto shrink-0 shadow-2xs"
              >
                <span>See All Deals</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5">
              {activeDiscountedProducts.slice(0, 5).map(product => {
                const basePrice = Number(product.price || 0);
                const discountedPrice = Math.round(basePrice * (1 - Number(product.discount || 0) / 100));
                const savingsAmount = Math.max(0, basePrice - discountedPrice);
                const branchName = product.branch ? (product.branch.includes('Branch') ? product.branch : `${product.branch} Branch`) : 'Tagoloan Branch';
                const conditionText = product.isPreOwned ? 'Pre-Owned' : 'Brand New';

                return (
                  <div
                    key={product.id}
                    onClick={() => navigate(`/customer/product-info?id=${product.id}`)}
                    className="bg-white rounded-2xl p-3 sm:p-4 border border-gray-200/90 hover:border-gray-900/30 hover:shadow-lg md:hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between gap-2.5 group text-gray-900"
                  >
                    <div>
                      <div className="aspect-square w-full md:h-36 bg-gray-50 rounded-xl flex justify-center items-center overflow-hidden relative p-2">
                        <span className={`absolute top-1.5 left-1.5 text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider z-10 border ${
                          product.isPreOwned
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}>
                          {conditionText}
                        </span>
                        <span className="absolute top-1.5 right-1.5 bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-xs uppercase tracking-wider z-10">
                          -{Math.round(Number(product.discount || 0))}%
                        </span>
                        {product.image ? (
                          <img src={optimizeCloudinaryUrl(product.image, 300)} alt={product.name} className="w-full h-full object-contain mix-blend-multiply md:group-hover:scale-105 transition-transform duration-300" />
                        ) : (
                          <div className="h-full w-full bg-gray-100 rounded-lg" />
                        )}
                      </div>

                      <div className="mt-2.5 flex flex-col gap-0.5">
                        <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider truncate">
                          {product.category?.name || product.type || 'Smartphone'}
                        </span>
                        <p className="text-gray-950 font-bold text-xs sm:text-sm leading-snug line-clamp-2 h-8 sm:h-10 m-0 group-hover:text-[#7a00cc] transition-colors">
                          {product.name}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-gray-400 line-through text-[11px] font-semibold">
                          ₱ {basePrice.toLocaleString()}
                        </span>
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <p className="text-gray-950 font-black text-sm sm:text-base m-0 leading-tight">
                            ₱ {discountedPrice.toLocaleString()}
                          </p>
                          {savingsAmount > 0 && (
                            <span className="text-[10px] text-rose-700 font-bold bg-rose-50 border border-rose-200/70 px-1.5 py-0.5 rounded-md">
                              Save ₱{savingsAmount.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-0.5 text-[10px] text-gray-500 font-semibold border-t border-gray-100 pt-1.5">
                        <span className="text-gray-700 truncate font-bold inline-flex items-center gap-1">
                          <MapPin size={10} className="text-gray-400 shrink-0" />
                          {branchName}
                        </span>
                        <span className="text-gray-400">Stock: {product.stock || 0} pcs</span>
                      </div>

                      {product.discountEndDate && (
                        <div className="bg-gray-50 rounded-xl p-1.5 px-2 border border-gray-200/80">
                          <span className="text-[9px] text-gray-500 font-bold uppercase tracking-wider mb-0.5 flex items-center gap-1">
                            <Clock size={10} className="text-gray-500" /> Ends in
                          </span>
                          <CountdownTimer
                            targetDate={product.discountEndDate}
                            format="short"
                            className="text-[11px] text-rose-600 font-bold"
                          />
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/customer/product-info?id=${product.id}`);
                        }}
                        className="w-full mt-0.5 py-2 bg-purple-50 text-[#8b00cc] hover:bg-gradient-to-r hover:from-[#8b00cc] hover:to-[#bd00ff] hover:text-white hover:border-transparent group-hover:bg-gradient-to-r group-hover:from-[#8b00cc] group-hover:to-[#bd00ff] group-hover:text-white group-hover:border-transparent font-bold rounded-xl transition-all text-xs border border-purple-100/90 shadow-sm cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
                      >
                        <span>View Deal</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* Shop Our Products Section */}
      <section className="bg-white rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border border-purple-100/90 flex flex-col gap-5 sm:gap-6 w-full max-w-7xl mx-auto mb-10">
        <div className="flex items-start sm:items-center justify-between border-b border-purple-100/80 pb-3.5 sm:pb-4 gap-2">
          <div className="flex-1 min-w-0">
            <h2 className="text-lg sm:text-xl md:text-2xl font-black text-gray-900 uppercase tracking-wide m-0 border-none truncate">
              Shop Our Products
            </h2>
            <p className="text-[11px] sm:text-xs md:text-sm text-gray-500 font-medium m-0 mt-0.5 line-clamp-1">
              Explore our latest devices and certified electronics
            </p>
          </div>
          <button 
            onClick={() => navigate('/customer/products')}
            className="text-xs sm:text-sm font-bold text-[#8b00cc] hover:underline bg-transparent border-none cursor-pointer flex items-center gap-1 shrink-0 whitespace-nowrap pt-0.5 sm:pt-0"
          >
            <span>View All</span>
            <span>&rarr;</span>
          </button>
        </div>
        
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5 md:gap-6">
          {isLoading ? (
            <div className="col-span-full py-16 flex flex-col items-center justify-center gap-4">
              <FadeArc className="w-12 h-12 text-[#8b00cc]" />
              <p className="text-gray-500 font-semibold animate-pulse text-base">Loading products...</p>
            </div>
          ) : products.length > 0 ? (
            products.slice(0, 15).map(product => {
              const now = new Date();
              const hasDiscount = Boolean(
                product.discount && 
                product.discount > 0 &&
                (!product.discountStartDate || new Date(product.discountStartDate) <= now) &&
                (!product.discountEndDate || new Date(product.discountEndDate) >= now)
              );
              const discountedPrice = hasDiscount ? Math.round(product.price * (1 - product.discount / 100)) : product.price;

              return (
                <div 
                  key={product.id} 
                  onClick={() => navigate(`/customer/product-info?id=${product.id}`)} 
                  className="bg-white rounded-2xl p-3 sm:p-4 shadow-sm hover:shadow-xl border border-purple-100/90 hover:border-purple-300 md:hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between group relative"
                >
                  <div>
                    {/* Product Image Box */}
                    <div className="aspect-square w-full bg-gray-50/70 rounded-xl flex justify-center items-center overflow-hidden relative p-2 sm:p-3 mb-2.5 sm:mb-3">
                      {(product.isPreOwned || (product.name || '').toLowerCase().includes('pre-owned') || (product.name || '').toLowerCase().includes('pre owned')) && (
                        <span className="absolute top-2 left-2 bg-gradient-to-r from-purple-700 to-indigo-800 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full shadow-sm uppercase tracking-wider z-10 border border-purple-300/60">
                          PRE-OWNED
                        </span>
                      )}
                      {hasDiscount && (
                        <span className="absolute top-2 right-2 bg-rose-600 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full shadow-sm uppercase tracking-wider z-10">
                          {Math.round(product.discount)}% OFF
                        </span>
                      )}
                      {product.image ? (
                        <img 
                          src={optimizeCloudinaryUrl(product.image, 300)} 
                          alt={product.name} 
                          className="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300" 
                        />
                      ) : (
                        <div className="h-full w-full bg-gray-100 rounded-lg" />
                      )}
                    </div>

                    {/* Category/Type Tag */}
                    <span className="text-[10px] sm:text-[11px] text-gray-400 font-bold uppercase tracking-wider truncate block mb-1">
                      {product.category?.name || product.type || 'Device'}
                    </span>

                    {/* Product Name */}
                    <h3 className="text-gray-900 font-bold text-xs sm:text-sm leading-snug line-clamp-2 h-8 sm:h-10 group-hover:text-[#8b00cc] transition-colors m-0 border-none">
                      {product.name}
                    </h3>
                  </div>

                  {/* Bottom Meta & Action */}
                  <div className="mt-2.5 sm:mt-3 pt-2 sm:pt-2.5 border-t border-gray-100 flex flex-col gap-2">
                    <div className="flex items-baseline justify-between gap-1 min-w-0">
                      <div className="flex flex-col min-w-0">
                        {hasDiscount ? (
                          <>
                            <span className="text-gray-400 line-through text-[10px] sm:text-[11px] font-semibold leading-none truncate whitespace-nowrap">
                              ₱{product.price?.toLocaleString()}
                            </span>
                            <span className="text-[#8b00cc] font-black text-xs sm:text-sm md:text-base leading-tight whitespace-nowrap">
                              ₱{discountedPrice.toLocaleString()}
                            </span>
                          </>
                        ) : (
                          <span className="text-[#8b00cc] font-black text-xs sm:text-sm md:text-base leading-tight whitespace-nowrap">
                            ₱{product.price?.toLocaleString() || '0'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col items-end text-right shrink-0">
                        <span className="text-[9px] sm:text-[10px] text-gray-400 font-medium whitespace-nowrap">
                          {product.sold || 0} sold
                        </span>
                        <span className={`inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold whitespace-nowrap ${Number(product.stock) > 0 ? 'text-emerald-600' : 'text-gray-400'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${Number(product.stock) > 0 ? 'bg-emerald-500' : 'bg-gray-400'}`}></span>
                          <span>{product.stock || 0} stock</span>
                        </span>
                      </div>
                    </div>

                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/customer/product-info?id=${product.id}`);
                      }}
                      className="w-full mt-0.5 sm:mt-1 py-1.5 sm:py-2 bg-purple-50 text-[#8b00cc] hover:bg-gradient-to-r hover:from-[#8b00cc] hover:to-[#bd00ff] hover:text-white font-bold rounded-xl transition-all text-xs border border-purple-100/90 shadow-sm flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                    >
                      View Product
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full py-12 text-center text-gray-500 font-bold bg-white rounded-2xl border border-purple-100">
              No products available.
            </div>
          )}
        </div>

        <div className="flex justify-center mt-4">
          <button 
            onClick={() => navigate('/customer/products')}
            className="px-8 py-3 bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] text-white font-bold rounded-xl hover:brightness-110 shadow-md hover:shadow-lg transition-all cursor-pointer border-none flex items-center gap-2"
          >
            Explore All Products &rarr;
          </button>
        </div>
      </section>

    </main>
  );
}
