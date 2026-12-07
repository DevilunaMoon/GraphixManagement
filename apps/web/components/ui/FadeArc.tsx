"use client";

import React from "react";

export interface FadeArcProps {
  /** Additional Tailwind classes (e.g. "w-10 h-10 text-[#8b00cc]" or "w-4 h-4 text-white") */
  className?: string;
  /** Optional explicit pixel size (sets both width and height) */
  size?: number;
  /** Rotation duration in seconds (default: 0.85) */
  duration?: number;
  /** Spin direction (default: "clockwise") */
  direction?: "clockwise" | "counterclockwise";
  /** Accessible label for screen readers */
  label?: string;
}

/**
 * Loading UI — Fade arc spinner:
 * A sleek gradient arc spinner with a soft trailing fade that inherits
 * `currentColor` so it adapts cleanly to purple page loaders, white button
 * spinners, and modal loading states across the entire system.
 */
export function FadeArc({
  className = "w-8 h-8 text-[#8b00cc]",
  size,
  duration = 0.85,
  direction = "clockwise",
  label = "Loading",
}: FadeArcProps) {
  const inlineSize = size ? { width: `${size}px`, height: `${size}px` } : undefined;
  const ringThickness = size ? Math.max(2, Math.round(size * 0.13)) : 3;

  return (
    <span
      role="status"
      aria-label={label}
      className={`inline-block relative shrink-0 rounded-full ${className}`}
      style={{
        ...inlineSize,
        animation: `spin ${duration}s linear infinite`,
        animationDirection: direction === "counterclockwise" ? "reverse" : "normal",
      }}
    >
      {/* Conic gradient arc with soft trailing fade masked into a crisp ring */}
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, transparent 60deg, currentColor 355deg, transparent 360deg)",
          WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - ${ringThickness}px), #000 calc(100% - ${ringThickness - 0.5}px))`,
          mask: `radial-gradient(farthest-side, transparent calc(100% - ${ringThickness}px), #000 calc(100% - ${ringThickness - 0.5}px))`,
        }}
      />
      {/* Soft rounded leading cap at 12 o'clock */}
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-0 -translate-x-1/2 rounded-full bg-current"
        style={{
          width: `${ringThickness}px`,
          height: `${ringThickness}px`,
        }}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export default FadeArc;

