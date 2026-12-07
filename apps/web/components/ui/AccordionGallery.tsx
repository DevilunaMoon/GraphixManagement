"use client";

import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

export interface AccordionGalleryItem {
  id?: string;
  image: string;
  label?: string;
  caption?: string;
  link?: string;
}

export interface AccordionGalleryProps {
  items: AccordionGalleryItem[];
  defaultIndex?: number;
  activeIndex?: number;
  onActiveChange?: (index: number) => void;
  expandRatio?: number;
  trigger?: 'hover' | 'click';
  accentColor?: string;
  overlayColor?: string;
  heightClassName?: string;
  className?: string;
}

/**
 * React Bits-inspired Accordion Gallery powered by GSAP.
 * Panels expand smoothly on hover, click, or focus, revealing full-color
 * parallax imagery and animated caption bars while inactive panels compress
 * into sleek desaturated strips.
 */
export default function AccordionGallery({
  items,
  defaultIndex = 0,
  activeIndex: controlledIndex,
  onActiveChange,
  expandRatio = 0.52,
  trigger = 'hover',
  accentColor = '#ffffff',
  overlayColor = '#060010',
  heightClassName = 'h-[360px] sm:h-[440px]',
  className = '',
}: AccordionGalleryProps) {
  const safeDefault = items.length > 0 ? Math.min(Math.max(0, defaultIndex), items.length - 1) : 0;
  const [internalIndex, setInternalIndex] = useState<number>(safeDefault);

  const isControlled = typeof controlledIndex === 'number';
  const currentIndex = isControlled
    ? Math.min(Math.max(0, controlledIndex), Math.max(0, items.length - 1))
    : Math.min(Math.max(0, internalIndex), Math.max(0, items.length - 1));

  const panelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const imageRefs = useRef<Array<HTMLImageElement | null>>([]);
  const overlayRefs = useRef<Array<HTMLDivElement | null>>([]);
  const labelRefs = useRef<Array<HTMLDivElement | null>>([]);

  const selectIndex = (idx: number) => {
    if (idx < 0 || idx >= items.length) return;
    if (!isControlled) {
      setInternalIndex(idx);
    }
    onActiveChange?.(idx);
  };

  useEffect(() => {
    if (!items || items.length === 0) return;

    const total = items.length;
    const clampedRatio = total === 1 ? 1 : Math.min(Math.max(expandRatio, 0.35), 0.72);
    const activeGrow = total === 1 ? 1 : clampedRatio * total;
    const inactiveGrow = total === 1 ? 1 : ((1 - clampedRatio) / (total - 1)) * total;

    items.forEach((_, idx) => {
      const panel = panelRefs.current[idx];
      const img = imageRefs.current[idx];
      const overlay = overlayRefs.current[idx];
      const label = labelRefs.current[idx];
      const isActive = idx === currentIndex;

      if (panel) {
        gsap.to(panel, {
          flexGrow: isActive ? activeGrow : inactiveGrow,
          duration: 0.65,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }

      if (img) {
        gsap.to(img, {
          scale: isActive ? 1.0 : 1.12,
          filter: isActive ? 'grayscale(0%) brightness(1)' : 'grayscale(85%) brightness(0.62)',
          duration: 0.65,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }

      if (overlay) {
        gsap.to(overlay, {
          opacity: isActive ? 0.18 : 0.55,
          duration: 0.55,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }

      if (label) {
        gsap.to(label, {
          opacity: isActive ? 1 : 0,
          y: isActive ? 0 : 16,
          duration: isActive ? 0.45 : 0.25,
          delay: isActive ? 0.1 : 0,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }
    });
  }, [currentIndex, items, expandRatio]);

  if (!items || items.length === 0) return null;

  return (
    <div
      className={`w-full flex flex-col sm:flex-row gap-2.5 sm:gap-3 select-none ${heightClassName} ${className}`}
      role="region"
      aria-label="Interactive Accordion Photo Gallery"
    >
      {items.map((item, idx) => {
        const isActive = idx === currentIndex;
        return (
          <div
            key={item.id || `${item.image}-${idx}`}
            ref={(el) => {
              panelRefs.current[idx] = el;
            }}
            role="button"
            tabIndex={0}
            aria-pressed={isActive}
            aria-label={item.label || `Photo ${idx + 1}`}
            onMouseEnter={() => {
              if (trigger === 'hover') selectIndex(idx);
            }}
            onFocus={() => selectIndex(idx)}
            onClick={() => selectIndex(idx)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                selectIndex(idx);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                selectIndex((currentIndex + 1) % items.length);
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                selectIndex((currentIndex - 1 + items.length) % items.length);
              }
            }}
            style={{ flexGrow: isActive ? 3 : 1, flexBasis: '0%' }}
            className={`relative min-h-[60px] sm:min-h-0 min-w-0 overflow-hidden rounded-2xl cursor-pointer outline-none border transition-colors duration-300 ${
              isActive
                ? 'border-purple-400/50 shadow-2xl shadow-purple-950/50'
                : 'border-white/10 hover:border-white/25'
            }`}
          >
            {/* Parallax Image */}
            <img
              ref={(el) => {
                imageRefs.current[idx] = el;
              }}
              src={item.image}
              alt={item.label || `Branch Photo ${idx + 1}`}
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover will-change-transform"
              style={{
                transform: isActive ? 'scale(1)' : 'scale(1.12)',
                filter: isActive ? 'grayscale(0%) brightness(1)' : 'grayscale(85%) brightness(0.62)',
              }}
            />

            {/* Dark Tinted Overlay */}
            <div
              ref={(el) => {
                overlayRefs.current[idx] = el;
              }}
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundColor: overlayColor,
                opacity: isActive ? 0.18 : 0.55,
              }}
            />

            {/* Bottom Gradient for Caption Legibility */}
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none" />

            {/* Index Pill for Collapsed Strips */}
            {!isActive && items.length > 1 && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[10px] font-bold text-white/80 pointer-events-none">
                {idx + 1}
              </div>
            )}

            {/* Animated Accent Bar + Label Overlay (React Bits style) */}
            <div
              ref={(el) => {
                labelRefs.current[idx] = el;
              }}
              className="absolute bottom-4 left-4 right-4 flex items-stretch gap-3 pointer-events-none"
              style={{
                opacity: isActive ? 1 : 0,
                transform: isActive ? 'translateY(0px)' : 'translateY(16px)',
              }}
            >
              <span
                className="w-1 rounded-full shrink-0"
                style={{ backgroundColor: accentColor }}
              />
              <div className="min-w-0 flex flex-col justify-center">
                <span className="text-base sm:text-xl font-extrabold text-white tracking-tight truncate drop-shadow">
                  {item.label || `Photo ${idx + 1}`}
                </span>
                {item.caption && (
                  <span className="text-xs sm:text-sm text-gray-200/90 font-medium line-clamp-1 mt-0.5 drop-shadow">
                    {item.caption}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

