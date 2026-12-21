"use client";

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
  icon?: React.ElementType;
  iconColor?: string;
  badgeBg?: string;
  dotColor?: string; // e.g. 'bg-emerald-500' for active status
  imageSrc?: string;
  imageClassName?: string;
  customContent?: React.ReactNode;
}

export interface CustomDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  prefix?: string;
  placeholder?: string;
  placeholderIcon?: React.ElementType;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  variant?: 'rounded' | 'pill'; // 'rounded' = rounded-2xl, 'pill' = rounded-full
  size?: 'sm' | 'md' | 'lg';
  align?: 'left' | 'right';
  direction?: 'down' | 'up';
  disabled?: boolean;
  usePortal?: boolean;
  footerAction?: {
    label: string;
    icon?: React.ElementType;
    onClick: () => void;
  };
}

export default function CustomDropdown({
  value,
  onChange,
  options,
  prefix,
  placeholder = 'Select option',
  placeholderIcon,
  className = '',
  buttonClassName = '',
  menuClassName = '',
  variant = 'rounded',
  size = 'md',
  align = 'left',
  direction = 'down',
  disabled = false,
  usePortal = false,
  footerAction
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [portalStyle, setPortalStyle] = useState<React.CSSProperties>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const matchedOption = options.find(opt => opt.value === value);
  const isPlaceholderActive = !matchedOption && value === '';
  const fallbackOption: DropdownOption = options[0] || { value: '', label: placeholder };
  const selectedOption: DropdownOption =
    matchedOption || (isPlaceholderActive ? { value: '', label: placeholder, icon: placeholderIcon } : fallbackOption);
  const SelectedIcon = selectedOption.icon;

  const updatePortalPosition = useCallback(() => {
    if (!containerRef.current || typeof window === 'undefined') return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = direction === 'up' || (spaceBelow < 220 && spaceAbove > 220);
    const minWidth = Math.max(rect.width, 130);
    const left =
      align === 'right'
        ? Math.max(8, rect.right - minWidth)
        : Math.min(Math.max(8, rect.left), window.innerWidth - minWidth - 8);

    setPortalStyle({
      position: 'fixed',
      zIndex: 9999,
      width: minWidth,
      maxWidth: window.innerWidth - 16,
      left,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  }, [align, direction]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = (event: Event) => {
      if (!usePortal) return;
      if (event.type === 'scroll' && menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) {
        return;
      }
      updatePortalPosition();
    };

    if (isOpen) {
      if (usePortal) {
        updatePortalPosition();
        window.addEventListener('resize', handleScrollOrResize);
        window.addEventListener('scroll', handleScrollOrResize, true);
      }
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, usePortal, updatePortalPosition]);

  useEffect(() => {
    if (disabled) {
      setIsOpen(false);
    }
  }, [disabled]);

  const handleSelect = (opt: DropdownOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setIsOpen(false);
  };

  const roundedClasses = variant === 'pill' ? 'rounded-full' : 'rounded-2xl';
  
  const sizeClasses = {
    sm: 'h-[36px] px-3 text-xs',
    md: 'h-[42px] sm:h-[48px] px-3.5 sm:px-4 text-xs',
    lg: 'h-[48px] sm:h-[52px] px-4 sm:px-5 text-sm'
  }[size];

  const safeMenuClassName = usePortal
    ? menuClassName
        .split(/\s+/)
        .filter((cls) => cls && !/^!?(min-w-full|w-full)$/.test(cls))
        .join(' ')
    : menuClassName;

  const menuContent = (
    <div
      ref={menuRef}
      role="listbox"
      style={usePortal ? portalStyle : undefined}
      className={`${
        usePortal
          ? 'bg-white rounded-2xl border border-purple-100 shadow-2xl p-1.5 flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-150'
          : `absolute ${
              direction === 'up' ? 'bottom-full mb-2 origin-bottom' : 'top-full mt-2 origin-top'
            } z-50 min-w-[200px] w-full max-w-xs bg-white/95 backdrop-blur-md rounded-2xl border border-purple-100 shadow-xl p-1.5 flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-150 ${
              align === 'right' ? 'right-0' : 'left-0'
            }`
      } ${safeMenuClassName}`}
    >
      <div className="max-h-60 overflow-y-auto pr-0.5 flex flex-col gap-0.5 scrollbar-thin scrollbar-thumb-purple-200">
        {options.map((opt) => {
          const isSelected = opt.value === value;
          const isOptDisabled = Boolean(opt.disabled);
          const OptIcon = opt.icon;

          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              disabled={isOptDisabled}
              aria-selected={isSelected}
              aria-disabled={isOptDisabled}
              onClick={() => handleSelect(opt)}
              className={`w-full px-2.5 py-2 rounded-xl text-left text-xs transition-all flex items-center justify-between gap-2 border-none ${
                isOptDisabled
                  ? 'opacity-45 cursor-not-allowed bg-transparent text-gray-400 font-medium'
                  : isSelected
                    ? 'bg-purple-50 text-purple-950 font-extrabold shadow-2xs cursor-pointer'
                    : 'text-gray-700 hover:bg-purple-50/60 hover:text-purple-900 font-semibold bg-transparent cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {opt.imageSrc ? (
                  <span className="w-5 h-5 rounded-md overflow-hidden border border-gray-200/80 shrink-0 flex items-center justify-center">
                    <img
                      src={opt.imageSrc}
                      alt={opt.label}
                      className={`w-full h-full block ${opt.imageClassName || 'object-cover'}`}
                    />
                  </span>
                ) : OptIcon ? (
                  <div className={`p-1.5 rounded-lg ${opt.badgeBg || 'bg-purple-50'} ${opt.iconColor || 'text-purple-600'} shrink-0`}>
                    <OptIcon size={13} />
                  </div>
                ) : null}

                {opt.dotColor && (
                  <span className={`w-2 h-2 rounded-full ${opt.dotColor} shrink-0`} />
                )}

                <div className="flex flex-col min-w-0">
                  <span className="truncate">{opt.label}</span>
                  {opt.sublabel && (
                    <span className="text-[10px] font-medium text-gray-400 truncate">{opt.sublabel}</span>
                  )}
                </div>
              </div>

              {isSelected && !isOptDisabled && (
                <Check size={14} className="text-[#bd00ff] shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {footerAction && (
        <div className="border-t border-purple-100 mt-1 pt-1">
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              footerAction.onClick();
            }}
            className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-[#5c0099] hover:bg-purple-50 flex items-center gap-1.5 transition-colors cursor-pointer border-none bg-transparent"
          >
            {footerAction.icon && <footerAction.icon size={14} />}
            <span>{footerAction.label}</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div ref={containerRef} className={`relative min-w-0 w-full sm:w-auto ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) setIsOpen(prev => !prev);
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen && !disabled}
        className={`w-full ${sizeClasses} ${roundedClasses} bg-gray-50/90 hover:bg-white border-2 text-gray-800 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs flex items-center justify-between gap-2 outline-none select-none ${
          isOpen && !disabled
            ? 'border-[#bd00ff] ring-2 ring-purple-100 bg-white'
            : 'border-gray-100 hover:border-purple-300'
        } ${buttonClassName}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {selectedOption.imageSrc ? (
            <span className="w-5 h-5 rounded-md overflow-hidden border border-gray-200/80 shrink-0 flex items-center justify-center">
              <img
                src={selectedOption.imageSrc}
                alt={selectedOption.label}
                className={`w-full h-full block ${selectedOption.imageClassName || 'object-cover'}`}
              />
            </span>
          ) : SelectedIcon ? (
            <div className={`p-1 rounded-lg ${selectedOption.badgeBg || 'bg-purple-50'} ${selectedOption.iconColor || 'text-purple-600'} shrink-0`}>
              <SelectedIcon size={14} />
            </div>
          ) : null}

          {selectedOption.dotColor && (
            <span className={`w-2 h-2 rounded-full ${selectedOption.dotColor} shrink-0`} />
          )}

          <div className="flex items-center gap-1 min-w-0 text-left">
            {prefix && (
              <span className="text-gray-500 font-semibold truncate">
                {prefix}
              </span>
            )}
            <span className={`truncate ${isPlaceholderActive ? 'font-semibold text-gray-400' : 'font-bold text-gray-900'}`}>
              {selectedOption.label}
            </span>
          </div>
        </div>

        <ChevronDown
          size={14}
          className={`text-gray-400 transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-180 text-purple-600' : ''
          }`}
        />
      </button>

      {/* Floating Menu */}
      {isOpen && !disabled && (usePortal && typeof document !== 'undefined' ? createPortal(menuContent, document.body) : menuContent)}
    </div>
  );
}

