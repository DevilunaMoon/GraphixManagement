"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export type CodeSlotsStatus = "idle" | "verifying" | "success" | "error";

export interface CodeSlotsProps {
  length?: number;
  status?: CodeSlotsStatus;
  disabled?: boolean;
  autoFocus?: boolean;
  onChange?: (code: string) => void;
  onComplete?: (code: string) => void | Promise<void>;
  className?: string;
}

/**
 * React Bits-inspired Code Slots micro-interaction:
 * Tactile OTP input whose digits spring into their slots, with full paste
 * support, SMS/email autofill, Backspace/Arrow navigation, and animated
 * success & error states.
 */
export default function CodeSlots({
  length = 6,
  status = "idle",
  disabled = false,
  autoFocus = true,
  onChange,
  onComplete,
  className = "",
}: CodeSlotsProps) {
  const [digits, setDigits] = useState<string[]>(() => Array(length).fill(""));
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const lastSubmittedRef = useRef<string>("");

  useEffect(() => {
    if (autoFocus && inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, [autoFocus]);

  // Reset lastSubmittedRef when status returns to error/idle so user can retry
  useEffect(() => {
    if (status === "error" || status === "idle") {
      lastSubmittedRef.current = "";
    }
  }, [status]);

  const updateDigits = (nextDigits: string[]) => {
    setDigits(nextDigits);
    const joined = nextDigits.join("");
    onChange?.(joined);

    if (
      joined.length === length &&
      nextDigits.every((d) => /^\d$/.test(d)) &&
      lastSubmittedRef.current !== joined
    ) {
      lastSubmittedRef.current = joined;
      onComplete?.(joined);
    }
  };

  const handleInputChange = (index: number, rawValue: string) => {
    if (disabled || status === "verifying" || status === "success") return;

    const clean = rawValue.replace(/\D/g, "");

    // Handle multi-digit paste or SMS/email autofill directly into an input
    if (clean.length > 1) {
      const next = [...digits];
      for (let i = 0; i < length; i++) {
        next[i] = clean[i] || "";
      }
      updateDigits(next);
      const nextFocus = Math.min(clean.length, length - 1);
      inputRefs.current[nextFocus]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    updateDigits(next);

    if (clean && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled || status === "verifying" || status === "success") return;

    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = "";
        updateDigits(next);
      } else if (index > 0) {
        next[index - 1] = "";
        updateDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < length - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (disabled || status === "verifying" || status === "success") return;
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;

    const next = Array(length).fill("");
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i] || "";
    }
    updateDigits(next);
    const nextFocus = Math.min(pasted.length, length - 1);
    inputRefs.current[nextFocus]?.focus();
  };

  const containerAnimation =
    status === "error"
      ? { x: [0, -8, 8, -6, 6, -3, 3, 0] }
      : status === "success"
      ? { scale: [1, 1.03, 1] }
      : { x: 0, scale: 1 };

  return (
    <motion.div
      animate={containerAnimation}
      transition={{ duration: status === "error" ? 0.42 : 0.35, ease: "easeInOut" }}
      className={`flex items-center justify-center gap-2 sm:gap-2.5 ${className}`}
      role="group"
      aria-label={`${length}-digit verification code`}
    >
      {digits.map((digit, idx) => {
        const isFocused = focusedIndex === idx;
        const isFilled = Boolean(digit);

        const slotBorderClass =
          status === "success"
            ? "border-emerald-500 bg-emerald-50/70 ring-4 ring-emerald-100"
            : status === "error"
            ? "border-rose-500 bg-rose-50/70 ring-4 ring-rose-100"
            : isFocused
            ? "border-[#8b00cc] bg-white ring-4 ring-purple-100"
            : isFilled
            ? "border-purple-300 bg-purple-50/40"
            : "border-gray-200 bg-white hover:border-purple-200";

        return (
          <motion.div
            key={idx}
            animate={
              status === "success"
                ? { scale: [1, 1.08, 1] }
                : isFocused
                ? { scale: 1.04 }
                : { scale: 1 }
            }
            transition={{
              type: "spring",
              stiffness: 420,
              damping: 26,
              delay: status === "success" ? idx * 0.04 : 0,
            }}
            className={`relative w-11 h-13 sm:w-12 sm:h-14 rounded-2xl border-2 shadow-2xs transition-colors flex items-center justify-center overflow-hidden ${slotBorderClass}`}
          >
            {/* Visually rendered spring-animated digit */}
            <AnimatePresence mode="popLayout" initial={false}>
              {digit ? (
                <motion.span
                  key={`${idx}-${digit}`}
                  initial={{ y: 16, opacity: 0, scale: 0.65 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  exit={{ y: -14, opacity: 0, scale: 0.65 }}
                  transition={{ type: "spring", stiffness: 520, damping: 24 }}
                  className={`text-xl sm:text-2xl font-black font-mono pointer-events-none select-none ${
                    status === "success"
                      ? "text-emerald-700"
                      : status === "error"
                      ? "text-rose-700"
                      : "text-gray-900"
                  }`}
                >
                  {digit}
                </motion.span>
              ) : (
                isFocused && (
                  <motion.span
                    key={`caret-${idx}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ repeat: Infinity, duration: 1 }}
                    className="w-0.5 h-6 bg-[#8b00cc] rounded-full pointer-events-none"
                  />
                )
              )}
            </AnimatePresence>

            {/* Transparent native input overlay for keyboard, paste & autofill */}
            <input
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={idx === 0 ? "one-time-code" : "off"}
              maxLength={length}
              value={digit}
              disabled={disabled || status === "verifying" || status === "success"}
              aria-label={`Digit ${idx + 1} of ${length}`}
              onFocus={() => setFocusedIndex(idx)}
              onBlur={() => setFocusedIndex(-1)}
              onChange={(e) => handleInputChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={handlePaste}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
            />
          </motion.div>
        );
      })}
    </motion.div>
  );
}

