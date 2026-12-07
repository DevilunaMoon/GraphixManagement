"use client";

import React, { useEffect, useRef, useState } from "react";

export interface SpecularButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: "sm" | "md" | "lg";
  radius?: number;
  tint?: string;
  tintOpacity?: number;
  surfaceColor?: string;
  textColor?: string;
  lineColor?: string;
  baseColor?: string;
  intensity?: number;
  idleIntensity?: number;
  shineSize?: number;
  children: React.ReactNode;
}

/**
 * React Bits-inspired Specular Button:
 * A frosted glass button whose edge catches the light, with a razor-sharp
 * specular rim highlight and subtle inner sheen that glide smoothly toward
 * the cursor (plus a gentle resting edge glint when idle).
 */
export default function SpecularButton({
  size = "lg",
  radius = 18,
  tint = "#ffffff",
  tintOpacity = 0.08,
  surfaceColor = "rgba(20, 8, 38, 0.78)",
  textColor = "#ffffff",
  lineColor = "#ffffff",
  baseColor = "rgba(255, 255, 255, 0.24)",
  intensity = 1,
  idleIntensity = 0.45,
  shineSize = 140,
  className = "",
  style,
  children,
  onMouseMove,
  onMouseEnter,
  onMouseLeave,
  ...props
}: SpecularButtonProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  // Smooth cursor position interpolation using requestAnimationFrame
  const targetPos = useRef({ x: 35, y: 20 });
  const currentPos = useRef({ x: 35, y: 20 });
  const rafRef = useRef<number | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    let running = true;
    const animate = () => {
      if (!running) return;
      const dx = targetPos.current.x - currentPos.current.x;
      const dy = targetPos.current.y - currentPos.current.y;

      if (Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15) {
        currentPos.current.x += dx * 0.16;
        currentPos.current.y += dy * 0.16;
        setTick((t) => (t + 1) % 100000);
        rafRef.current = requestAnimationFrame(animate);
      } else {
        rafRef.current = null;
      }
    };

    if (isHovered && !rafRef.current) {
      rafRef.current = requestAnimationFrame(animate);
    }

    return () => {
      running = false;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isHovered]);

  const scheduleSmoothUpdate = () => {
    if (rafRef.current) return;
    const step = () => {
      const dx = targetPos.current.x - currentPos.current.x;
      const dy = targetPos.current.y - currentPos.current.y;
      if (Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15) {
        currentPos.current.x += dx * 0.18;
        currentPos.current.y += dy * 0.18;
        setTick((t) => (t + 1) % 100000);
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = buttonRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      targetPos.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
      scheduleSmoothUpdate();
    }
    onMouseMove?.(e);
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = buttonRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      targetPos.current = { x, y };
      currentPos.current = { x, y };
    }
    setIsHovered(true);
    onMouseEnter?.(e);
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    setIsHovered(false);
    onMouseLeave?.(e);
  };

  const sizeClasses =
    size === "sm"
      ? "px-5 py-2.5 text-xs sm:text-sm"
      : size === "md"
      ? "px-7 py-3 text-sm sm:text-base"
      : "px-9 sm:px-10 py-4 text-base sm:text-lg";

  const px = currentPos.current.x;
  const py = currentPos.current.y;
  const activeRimOpacity = isHovered ? Math.min(1, Math.max(0, intensity)) : 0;
  const restingRimOpacity = Math.min(1, Math.max(0, idleIntensity));

  return (
    <button
      ref={buttonRef}
      type={props.type || "button"}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        borderRadius: `${radius}px`,
        color: textColor,
        backgroundColor: surfaceColor,
        boxShadow: isHovered
          ? "0 16px 40px -8px rgba(10, 0, 28, 0.55), 0 0 24px rgba(255, 255, 255, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.18)"
          : "0 12px 30px -8px rgba(10, 0, 28, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
        ...style,
      }}
      className={`group relative inline-flex items-center justify-center gap-2.5 font-extrabold tracking-tight backdrop-blur-md transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] cursor-pointer border-none outline-none overflow-hidden select-none ${sizeClasses} ${className}`}
      {...props}
    >
      {/* Subtle Glass Surface Tint */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          borderRadius: `${radius}px`,
          background: `linear-gradient(180deg, ${tint} 0%, transparent 65%)`,
          opacity: tintOpacity,
        }}
      />

      {/* Cursor-Tracking Soft Inner Glass Sheen */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          borderRadius: `${radius}px`,
          opacity: isHovered ? 0.22 * intensity : 0,
          background: `radial-gradient(${shineSize * 1.15}px circle at ${px}px ${py}px, ${lineColor}, transparent 70%)`,
        }}
      />

      {/* Base Subtle Translucent Glass Border */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          borderRadius: `${radius}px`,
          border: `1px solid ${baseColor}`,
        }}
      />

      {/* Resting Ambient Specular Edge Glint (Top-Left & Bottom-Right Rim) */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          borderRadius: `${radius}px`,
          padding: "1.5px",
          opacity: isHovered ? restingRimOpacity * 0.55 : restingRimOpacity,
          background: `radial-gradient(110px circle at 14% 0%, ${lineColor}, transparent 70%), radial-gradient(110px circle at 88% 100%, ${lineColor}, transparent 70%)`,
          WebkitMask:
            "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />

      {/* Cursor-Tracking Specular Rim Highlight (Glides Along Glass Edge) */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          borderRadius: `${radius}px`,
          padding: "1.75px",
          opacity: activeRimOpacity,
          background: `radial-gradient(${shineSize}px circle at ${px}px ${py}px, ${lineColor}, rgba(233, 213, 255, 0.55) 40%, transparent 72%)`,
          WebkitMask:
            "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />

      {/* Foreground Content */}
      <span className="relative z-10 inline-flex items-center justify-center gap-2.5">
        {children}
      </span>
    </button>
  );
}

