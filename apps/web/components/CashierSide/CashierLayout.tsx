"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { List, X, LogOut, Paintbrush, ChevronLeft, ChevronRight, ShoppingCart, Smartphone, Bell, ReceiptText, ChevronDown, ChevronUp, User, Settings, KeyRound, CreditCard } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { BranchProvider, useBranch } from '../../context/BranchContext';

function CashierLayoutContent({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { styles, bgClass } = useTheme();
  
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingInstallmentsCount, setPendingInstallmentsCount] = useState(0);
  const [isOrderHistoryOpen, setIsOrderHistoryOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const scrollToAbsoluteTop = () => {
    if (typeof window === 'undefined') return;
    const html = document.documentElement;
    const prevScrollBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    html.scrollTop = 0;
    document.body.scrollTop = 0;

    const scrollables = document.querySelectorAll('main, .overflow-y-auto');
    scrollables.forEach((el) => {
      if (!el.closest('aside')) {
        (el as HTMLElement).scrollTop = 0;
      }
    });

    requestAnimationFrame(() => {
      html.style.scrollBehavior = prevScrollBehavior;
    });
  };

  useEffect(() => {
    scrollToAbsoluteTop();
    const rafId = requestAnimationFrame(scrollToAbsoluteTop);
    const timer = setTimeout(scrollToAbsoluteTop, 120);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timer);
    };
  }, [pathname]);

  useEffect(() => {
    if (isLogoutModalOpen) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      const scrollables = document.querySelectorAll('main, .overflow-y-auto');
      scrollables.forEach((el) => {
        if (!el.closest('.fixed.inset-0')) {
          (el as HTMLElement).style.overflow = 'hidden';
        }
      });
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      const scrollables = document.querySelectorAll('main, .overflow-y-auto');
      scrollables.forEach((el) => {
        (el as HTMLElement).style.overflow = '';
      });
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      const scrollables = document.querySelectorAll('main, .overflow-y-auto');
      scrollables.forEach((el) => {
        (el as HTMLElement).style.overflow = '';
      });
    };
  }, [isLogoutModalOpen]);
  const [cashier, setCashier] = useState<any>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch('/api/profile');
        if (res.ok) {
          const data = await res.json();
          if (data && !data.error) {
            setCashier(data);
          }
        }
      } catch (err) {
        console.error('Failed to fetch cashier profile:', err);
      }
    };
    fetchProfile();
  }, [pathname]);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await fetch('/api/notifications');
        const data = await res.json();
        if (data && typeof data.unreadCount === 'number') {
          setUnreadCount(data.unreadCount);
        } else if (Array.isArray(data)) {
          const unread = data.filter((n: any) => !n.isRead).length;
          setUnreadCount(unread);
        }
      } catch (err) {
        console.error('Failed to fetch unread count:', err);
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (pathname.includes('/cashier/records') || pathname.includes('/cashier/repairs')) {
      setIsOrderHistoryOpen(true);
    }
  }, [pathname]);

  useEffect(() => {
    const fetchPendingInstallments = async () => {
      try {
        const res = await fetch('/api/admin/installment-applications?limit=1', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setPendingInstallmentsCount(data.pendingCount || 0);
        }
      } catch {}
    };
    fetchPendingInstallments();
    const interval = setInterval(fetchPendingInstallments, 30000);
    window.addEventListener('installmentsUpdated', fetchPendingInstallments);
    return () => {
      clearInterval(interval);
      window.removeEventListener('installmentsUpdated', fetchPendingInstallments);
    };
  }, [pathname]);

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);
  const toggleCollapse = () => setIsCollapsed(!isCollapsed);

  const navItems = [
    { href: '/cashier/dashboard', label: 'POS', icon: ShoppingCart },
    { href: '/cashier/devices', label: 'Product Inventory', icon: Smartphone },
    { href: '/cashier/installments', label: 'Installments', icon: CreditCard },
    { href: '/cashier/notifications', label: 'Notifications', icon: Bell },
    { href: '/cashier/records', label: 'Order History', icon: ReceiptText },
    { href: '/cashier/profile', label: 'My Profile', icon: User },
    { href: '/cashier/settings', label: 'Settings', icon: Settings },
  ];

  const renderProfileDropdown = () => (
    <>
      <div className="fixed inset-0 z-40" onClick={() => setIsProfileMenuOpen(false)} />
      <div className="absolute right-0 mt-3 w-64 bg-white rounded-2xl shadow-2xl border border-purple-100 py-3 z-50 text-gray-900 animate-in fade-in zoom-in-95 duration-150">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-purple-100 border border-purple-200 flex items-center justify-center overflow-hidden shrink-0 text-[#9b1fe8] font-bold text-base shadow-sm">
            {cashier?.image ? (
              <img src={cashier.image} alt={cashier?.name || 'Cashier'} className="w-full h-full object-cover" />
            ) : (
              (cashier?.name || 'C').charAt(0).toUpperCase()
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-gray-900 truncate">{cashier?.name || 'Cashier'}</p>
            <span className="inline-block text-[11px] font-bold text-[#9b1fe8] bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200/60 mt-0.5">
              Cashier
            </span>
            <p className="text-[11px] text-gray-500 font-semibold truncate mt-1">
              {cashier?.branch || 'Tagoloan'} Branch
            </p>
          </div>
        </div>

        <div className="p-1.5 space-y-0.5">
          <Link
            href="/cashier/profile"
            onClick={() => {
              setIsProfileMenuOpen(false);
              scrollToAbsoluteTop();
            }}
            className="flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-gray-700 hover:text-[#9b1fe8] hover:bg-purple-50 rounded-xl transition-colors"
          >
            <User size={16} className="text-[#9b1fe8]" />
            My Profile
          </Link>
          <Link
            href="/cashier/change-password"
            onClick={() => {
              setIsProfileMenuOpen(false);
              scrollToAbsoluteTop();
            }}
            className="flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-gray-700 hover:text-[#9b1fe8] hover:bg-purple-50 rounded-xl transition-colors"
          >
            <KeyRound size={16} className="text-[#9b1fe8]" />
            Change Password
          </Link>
        </div>

        <div className="pt-1 mt-1 border-t border-gray-100 p-1.5">
          <button
            type="button"
            onClick={() => {
              setIsProfileMenuOpen(false);
              setIsLogoutModalOpen(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer border-none bg-transparent"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className={`${bgClass} min-h-screen flex overflow-x-hidden font-['Inter'] transition-colors duration-300`}>
      {/* Mobile Header (Single unified header bar on mobile) */}
      <div className={`md:hidden w-full h-[60px] bg-gradient-to-r ${styles.gradient} px-3 sm:px-4 flex items-center justify-between fixed top-0 left-0 z-40 shadow-md transition-all duration-300`}>
        <div className="flex items-center gap-2.5">
          <button 
            onClick={toggleSidebar} 
            className="text-white p-1 hover:bg-white/10 rounded-lg outline-none bg-transparent border-none cursor-pointer flex items-center justify-center"
            title="Menu"
          >
            <List size={24} />
          </button>
          <img 
            src="/Images/graphix-logo.jpg" 
            alt="Graphix Logo" 
            onClick={() => {
              router.push('/cashier/dashboard');
              scrollToAbsoluteTop();
            }}
            className="w-[28px] h-[28px] rounded-full object-cover cursor-pointer border border-white/30" 
          />
          <span className="text-white text-[15px] font-bold tracking-wide">Graphix POS</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] px-2.5 py-0.5 bg-white/20 border border-white/30 rounded-full font-bold uppercase tracking-wider text-white">
            {cashier?.branch || 'Tagoloan'}
          </span>

          <Link
            href="/cashier/notifications"
            title="Notifications"
            className="relative text-white hover:scale-105 transition-transform p-1.5 cursor-pointer bg-white/10 hover:bg-white/20 rounded-full border border-white/20 flex items-center justify-center"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-black rounded-full w-4 h-4 flex items-center justify-center shadow-md">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
              title="Cashier Profile"
              className={`relative text-white p-1.5 cursor-pointer rounded-full border border-white/20 flex items-center justify-center overflow-hidden ${
                isProfileMenuOpen ? 'bg-white/30 ring-2 ring-white/50' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              {cashier?.image ? (
                <img src={cashier.image} alt={cashier?.name || 'Cashier'} className="w-[18px] h-[18px] rounded-full object-cover" />
              ) : (
                <User size={18} />
              )}
            </button>
            {isProfileMenuOpen && renderProfileDropdown()}
          </div>
        </div>
      </div>

      {/* Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/50 z-40 transition-opacity" 
          onClick={toggleSidebar}
        />
      )}

      {/* Cashier Sidebar */}
      <aside 
        style={{
          background: 'linear-gradient(180deg, #faf5ff 0%, #ede4ff 100%)',
          borderRight: '1px solid #e4d8fb'
        }}
        className={`fixed top-0 left-0 h-screen flex flex-col z-50 transition-all duration-300 shadow-[4px_0_24px_rgba(0,0,0,0.06)] ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } ${isCollapsed ? 'md:w-[80px]' : 'w-[240px]'}`}
      >
        {/* Desktop Shrink Toggle Button */}
        <button 
          onClick={toggleCollapse}
          className="hidden md:flex absolute -right-3.5 top-[23px] bg-white text-[#7e22ce] rounded-full p-1.5 shadow-md border border-[#e4d8fb] hover:scale-110 hover:text-[#9b1fe8] transition-all z-50 outline-none cursor-pointer"
          title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {isCollapsed ? <ChevronRight size={18} strokeWidth={3} className="text-[#7e22ce]" /> : <ChevronLeft size={18} strokeWidth={3} className="text-[#7e22ce]" />}
        </button>

        {/* Brand Header inside Sidebar */}
        <div className={`p-5 flex ${isCollapsed ? 'flex-col items-center' : 'items-center gap-3'} border-b border-[#e4d8fb] h-[80px]`}>
          <img 
            src="/Images/graphix-logo.jpg" 
            alt="Graphix Logo" 
            onClick={() => router.push('/cashier/dashboard')}
            className={`${isCollapsed ? 'w-[35px] h-[35px] mt-1' : 'w-[35px] h-[35px]'} rounded-full border-2 border-[#e4d8fb] object-cover shadow-sm cursor-pointer hover:scale-105 transition-transform`} 
          />
          {!isCollapsed && <span className="text-[20px] font-black tracking-wide uppercase text-[#3b1d6b]">Graphix</span>}
          {!isCollapsed && (
            <button onClick={toggleSidebar} className="md:hidden text-[#7e22ce] ml-auto bg-transparent border-none cursor-pointer">
              <X size={22} />
            </button>
          )}
        </div>

        <nav className={`flex flex-col py-4 flex-1 overflow-y-auto overflow-x-hidden ${isCollapsed ? 'px-2' : ''}`}>
          {navItems.map((item: any, idx) => {
            const Icon = item.icon;
            
            if (item.subItems) {
              const isAnySubActive = item.subItems.some((s: any) => pathname === s.href);
              return (
                <div key={idx} className="flex flex-col w-full">
                  <button
                    onClick={() => {
                      if (isCollapsed) toggleCollapse();
                      setIsOrderHistoryOpen(!isOrderHistoryOpen);
                    }}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full cursor-pointer bg-transparent border-none ${isCollapsed ? 'px-0 py-4 justify-center rounded-xl my-1 border-b border-b-transparent' : 'text-left px-5 py-3.5 border-b border-[#e4d8fb]/40'} flex items-center font-semibold transition-all hover:bg-[rgba(155,31,232,0.08)] hover:text-[#7e22ce] ${
                      isAnySubActive && !isOrderHistoryOpen
                        ? isCollapsed 
                          ? 'bg-white text-[#7e22ce] shadow-[0_1px_3px_rgba(126,34,206,0.12)]' 
                          : 'bg-white text-[#7e22ce] border-l-4 border-l-[#9b1fe8] shadow-[0_1px_3px_rgba(126,34,206,0.12)]' 
                        : isCollapsed
                          ? 'text-[#5b4a7a]'
                          : 'text-[#5b4a7a] border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className={`flex ${isCollapsed ? 'justify-center' : 'justify-start pl-2 gap-3'} items-center w-full transition-all duration-300 relative text-left`}>
                      <Icon size={isCollapsed ? 22 : 20} strokeWidth={2} className={`${isCollapsed ? "mx-auto" : ""} ${isAnySubActive && !isOrderHistoryOpen ? 'text-[#9b1fe8]' : 'text-[#5b4a7a]'}`} />
                      {!isCollapsed && (
                        <div className="flex items-center justify-between flex-1">
                          <span className={`text-[15px] tracking-wide ${isAnySubActive && !isOrderHistoryOpen ? 'text-[#7e22ce] font-bold' : 'text-[#5b4a7a]'}`}>{item.label}</span>
                          {isOrderHistoryOpen ? <ChevronUp size={16} className="text-[#8b7aa8]" /> : <ChevronDown size={16} className="text-[#8b7aa8]" />}
                        </div>
                      )}
                    </div>
                  </button>
                  {!isCollapsed && isOrderHistoryOpen && (
                    <div className="flex flex-col bg-[#ede4ff]/50">
                      {item.subItems.map((sub: any) => {
                        const isSubActive = pathname === sub.href;
                        return (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            onClick={() => {
                              setIsSidebarOpen(false);
                              scrollToAbsoluteTop();
                            }}
                            className={`pl-14 py-3 text-[14px] font-semibold transition-colors border-l-4 text-left ${
                              isSubActive 
                                ? 'text-[#7e22ce] bg-white border-[#9b1fe8] shadow-[0_1px_3px_rgba(126,34,206,0.12)] font-bold' 
                                : 'text-[#5b4a7a] hover:text-[#7e22ce] hover:bg-[rgba(155,31,232,0.08)] border-transparent'
                            }`}
                          >
                            {sub.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            const isActive = pathname.includes(item.href);
            return (
              <button
                key={item.href}
                onClick={() => {
                   router.push(item.href);
                   setIsSidebarOpen(false);
                   scrollToAbsoluteTop();
                }}
                title={isCollapsed ? item.label : undefined}
                className={`w-full cursor-pointer bg-transparent border-none ${isCollapsed ? 'px-0 py-4 justify-center rounded-xl my-1 border-b border-b-transparent' : 'text-left px-5 py-3.5 border-b border-[#e4d8fb]/40'} flex items-center font-semibold transition-all hover:bg-[rgba(155,31,232,0.08)] hover:text-[#7e22ce] ${
                  isActive 
                    ? isCollapsed 
                      ? 'bg-white text-[#7e22ce] shadow-[0_1px_3px_rgba(126,34,206,0.12)]' 
                      : 'bg-white text-[#7e22ce] border-l-4 border-l-[#9b1fe8] shadow-[0_1px_3px_rgba(126,34,206,0.12)]' 
                    : isCollapsed
                      ? 'text-[#5b4a7a]'
                      : 'text-[#5b4a7a] border-l-4 border-l-transparent'
                }`}
              >
                <div className={`flex ${isCollapsed ? 'justify-center' : 'justify-start pl-2 gap-3'} items-center w-full transition-all duration-300 relative text-left`}>
                  <Icon size={isCollapsed ? 22 : 20} strokeWidth={2} className={`${isCollapsed ? "mx-auto" : ""} ${isActive ? 'text-[#9b1fe8]' : 'text-[#5b4a7a]'}`} />
                  {item.label === 'Notifications' && unreadCount > 0 && (
                    <span className={`absolute bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-md ${isCollapsed ? 'top-[-8px] right-[4px] w-4 h-4' : 'top-1/2 -translate-y-1/2 right-4 w-5 h-5'}`}>
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                  {item.label === 'Installments' && pendingInstallmentsCount > 0 && (
                    <span className={`absolute bg-amber-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-md ${isCollapsed ? 'top-[-8px] right-[4px] w-4 h-4' : 'top-1/2 -translate-y-1/2 right-4 w-5 h-5'}`}>
                      {pendingInstallmentsCount > 9 ? '9+' : pendingInstallmentsCount}
                    </span>
                  )}
                  {!isCollapsed && <span className={`text-[15px] tracking-wide ${isActive ? 'text-[#7e22ce] font-bold' : 'text-[#5b4a7a]'}`}>{item.label}</span>}
                </div>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className={`flex-1 w-full min-h-screen flex flex-col pt-[60px] md:pt-0 transition-all duration-300 ${isCollapsed ? 'md:ml-[80px]' : 'md:ml-[240px]'}`}>
        {/* Main Content Desktop Header Bar (Hidden on mobile) */}
        <header className={`hidden md:flex bg-gradient-to-r ${styles.gradient} text-white p-4 md:px-8 h-[80px] justify-between items-center shadow-sm transition-all duration-300`}>
          <div>
            <h1 className="text-[20px] font-bold tracking-wide uppercase">Point of Sale System</h1>
          </div>
          <div className="flex gap-3 items-center">
            {/* 1. Branch Badge */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold uppercase tracking-wider text-white border border-white/30">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              {cashier?.branch || 'Tagoloan'} Branch
            </div>

            {/* 2. Notifications Button */}
            <Link
              href="/cashier/notifications"
              title="Notifications"
              className="relative text-white hover:scale-110 transition-transform p-2 cursor-pointer bg-white/10 hover:bg-white/20 rounded-full border border-white/20 flex items-center justify-center"
            >
              <Bell size={22} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-black rounded-full w-4 h-4 flex items-center justify-center shadow-md">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            {/* 3. Cashier Profile Button & Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                title="Cashier Profile"
                className={`relative text-white hover:scale-110 transition-all p-2 cursor-pointer rounded-full border border-white/20 flex items-center justify-center overflow-hidden ${
                  isProfileMenuOpen ? 'bg-white/30 ring-2 ring-white/50' : 'bg-white/10 hover:bg-white/20'
                }`}
              >
                {cashier?.image ? (
                  <img src={cashier.image} alt={cashier?.name || 'Cashier'} className="w-[22px] h-[22px] rounded-full object-cover" />
                ) : (
                  <User size={22} />
                )}
              </button>

              {isProfileMenuOpen && renderProfileDropdown()}
            </div>

            {/* 4. Logout Button */}
            <button 
              onClick={() => setIsLogoutModalOpen(true)}
              className="text-white hover:scale-110 transition-transform p-2 cursor-pointer bg-transparent border-none outline-none flex items-center justify-center"
              title="Log Out"
            >
              <LogOut size={22} />
            </button>
          </div>
        </header>

        {/* Dashboard Content Container */}
        <div className="flex-1 p-2 sm:p-4 md:p-8 w-full overflow-y-auto">
          {children}
        </div>
      </main>

      {/* Logout Confirmation Modal */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200 overscroll-contain" onWheel={(e) => e.stopPropagation()} onClick={() => setIsLogoutModalOpen(false)}>
          <div className="bg-white rounded-3xl shadow-2xl overflow-hidden w-full max-w-sm border border-gray-100 animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
            <div className="p-6 text-center">
              <div className="w-16 h-16 bg-purple-50 text-[#bd00ff] rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm animate-pulse">
                <LogOut size={32} />
              </div>
              <h3 className="text-2xl font-black text-gray-900 mb-2">Confirm Log Out</h3>
              <p className="text-gray-500 font-semibold text-sm leading-relaxed mb-6">
                Are you sure you want to log out? You will need to sign back in to access your cashier POS portal.
              </p>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setIsLogoutModalOpen(false)}
                  className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-2xl transition-colors cursor-pointer border-none outline-none"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const { logoutUser } = await import('../../actions/auth');
                    await logoutUser();
                    window.location.href = '/login';
                  }}
                  className="flex-1 py-3 px-4 bg-[#bd00ff] hover:bg-[#9c00d6] text-white font-bold rounded-2xl transition-colors shadow-md hover:shadow-lg cursor-pointer border-none outline-none"
                >
                  Log Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CashierLayout({ children }: { children: React.ReactNode }) {
  return (
    <BranchProvider>
      <CashierLayoutContent>{children}</CashierLayoutContent>
    </BranchProvider>
  );
}
