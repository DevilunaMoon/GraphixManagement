"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Mail,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  Send,
  KeyRound,
} from "lucide-react";
import CodeSlots, { CodeSlotsStatus } from "../../components/ui/CodeSlots";
import { FadeArc } from "../../components/ui/FadeArc";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // OTP Verification State
  const [otpCode, setOtpCode] = useState("");
  const [otpStatus, setOtpStatus] = useState<CodeSlotsStatus>("idle");
  const [otpResetKey, setOtpResetKey] = useState(0);

  // Email format validation
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setIsLoading(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to send verification code");
      }

      setOtpCode("");
      setOtpStatus("idle");
      setOtpResetKey((k) => k + 1);
      setStep("otp");
      setCooldown(60);
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    if (!email || code.length !== 6) return;

    setOtpStatus("verifying");
    setErrorMsg("");

    try {
      const res = await fetch("/api/auth/verify-reset-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), otp: code }),
      });
      const data = await res.json();

      if (!res.ok || !data.resetToken) {
        setOtpStatus("error");
        setErrorMsg(data.error || "Invalid or expired verification code.");
        return;
      }

      setOtpStatus("success");
      setTimeout(() => {
        router.push(`/reset-password?token=${encodeURIComponent(data.resetToken)}`);
      }, 650);
    } catch (err: any) {
      setOtpStatus("error");
      setErrorMsg(err.message || "Failed to verify code. Please try again.");
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || isResending || !email) return;

    setIsResending(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to resend verification code");
      }

      setOtpCode("");
      setOtpStatus("idle");
      setOtpResetKey((k) => k + 1);
      setCooldown(60);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to resend verification code.");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div
      className="min-h-[100dvh] w-full flex items-center justify-center p-4 sm:p-8 font-['Inter'] relative overflow-y-auto bg-cover bg-center"
      style={{
        backgroundImage:
          "linear-gradient(rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.65)), url('/Images/storefront-bg.jpg')",
      }}
    >
      {/* Floating Top-Left Back Button */}
      <button
        type="button"
        onClick={() => router.push("/login")}
        className="absolute top-4 left-4 sm:top-6 sm:left-6 z-40 flex items-center gap-2 text-[#8b00cc] font-extrabold hover:text-[#bd00ff] bg-white/95 hover:bg-white backdrop-blur-md px-4 py-2.5 rounded-full shadow-[0_4px_15px_rgba(0,0,0,0.15)] hover:shadow-[0_6px_20px_rgba(139,0,204,0.25)] hover:-translate-y-0.5 active:translate-y-0 transition-all text-xs sm:text-sm cursor-pointer border border-white/80 ring-1 ring-purple-100"
      >
        <ArrowLeft size={16} />
        <span className="hidden sm:inline">Back to Login</span>
        <span className="inline sm:hidden">Login</span>
      </button>

      {/* Main Glassmorphic Porcelain Card */}
      <div className="bg-white/95 sm:bg-white/92 backdrop-blur-2xl rounded-[2.2rem] sm:rounded-[2.6rem] shadow-[0_25px_70px_-15px_rgba(25,0,55,0.45)] w-full max-w-md p-7 sm:p-10 relative border border-white/80 ring-1 ring-purple-100 z-10 my-auto overflow-hidden">
        {/* Ambient Decorative Glow */}
        <div className="absolute -top-12 -left-12 w-44 h-44 bg-purple-300/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 -right-12 w-44 h-44 bg-pink-300/25 rounded-full blur-3xl pointer-events-none" />

        {step === "email" ? (
          <>
            {/* Header / Security Badge */}
            <div className="flex flex-col items-center mb-6 relative z-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-50 text-[#8b00cc] rounded-full text-[11px] font-black uppercase tracking-wider mb-4 border border-purple-100 shadow-2xs">
                <ShieldCheck size={13} className="text-[#8b00cc]" />
                <span>Account Recovery</span>
              </div>
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-100 via-purple-50 to-pink-50 text-[#8b00cc] flex items-center justify-center shadow-xs border border-purple-200/80 mb-3 group transition-transform hover:scale-105">
                <Mail className="w-8 h-8 text-[#8b00cc]" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-gray-950 mb-1.5 text-center tracking-tight">
                Forgot Password?
              </h2>
              <p className="text-gray-500 text-center text-xs sm:text-sm font-medium max-w-xs leading-relaxed">
                Enter your email address and we'll send you a 6-digit verification code to reset your password.
              </p>
            </div>

            {/* Error Banner */}
            {errorMsg && (
              <div className="bg-rose-50 text-rose-700 p-3 rounded-2xl mb-4 text-xs sm:text-sm font-bold border border-rose-200 text-center flex items-center justify-center gap-2 animate-in fade-in shadow-xs relative z-10">
                <AlertCircle size={16} className="shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmitEmail} className="flex flex-col gap-4 relative z-10">
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#8b00cc] transition-colors z-10">
                  <Mail size={18} strokeWidth={2.2} />
                </div>
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-10 py-3.5 bg-white border-2 border-gray-150 hover:border-gray-300 focus:border-[#8b00cc] focus:ring-4 focus:ring-purple-100 shadow-2xs rounded-2xl transition-all text-gray-900 font-semibold placeholder-gray-400 text-sm outline-none"
                />
                {isEmailValid && (
                  <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none z-10 animate-in fade-in">
                    <CheckCircle2 size={18} className="text-emerald-500" strokeWidth={2.5} />
                  </div>
                )}
              </div>

              <div className="mt-1">
                <button
                  disabled={isLoading || !email}
                  type="submit"
                  className="bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white w-full py-3.5 rounded-2xl font-bold text-sm sm:text-base shadow-[0_8px_20px_rgba(139,0,204,0.3)] hover:shadow-[0_12px_28px_rgba(139,0,204,0.45)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer border-none flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <FadeArc size={18} className="text-white" />
                      <span>Sending Code...</span>
                    </>
                  ) : (
                    <>
                      <span>Send Verification Code</span>
                      <Send size={16} />
                    </>
                  )}
                </button>
              </div>

              {/* Bottom Return to Sign In */}
              <div className="text-center mt-2 pt-3 border-t border-gray-100">
                <p className="text-xs text-gray-500 font-medium">
                  Remember your password?{" "}
                  <button
                    type="button"
                    onClick={() => router.push("/login")}
                    className="font-bold text-[#8b00cc] hover:text-[#bd00ff] hover:underline bg-transparent border-none p-0 cursor-pointer inline transition-colors"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            </form>
          </>
        ) : (
          /* Step 2: 6-Digit OTP Verification with React Bits CodeSlots */
          <div className="animate-in fade-in flex flex-col items-center relative z-10 py-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-50 text-[#8b00cc] rounded-full text-[11px] font-black uppercase tracking-wider mb-4 border border-purple-100 shadow-2xs">
              <ShieldCheck size={13} className="text-[#8b00cc]" />
              <span>OTP Verification</span>
            </div>

            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-xs border mb-3 transition-colors ${
                otpStatus === "success"
                  ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                  : otpStatus === "error"
                  ? "bg-rose-50 text-rose-600 border-rose-200"
                  : "bg-gradient-to-tr from-purple-100 via-purple-50 to-pink-50 text-[#8b00cc] border-purple-200/80"
              }`}
            >
              {otpStatus === "success" ? (
                <CheckCircle2 className="w-8 h-8 text-emerald-600" />
              ) : (
                <KeyRound className="w-8 h-8" />
              )}
            </div>

            <h3 className="text-xl sm:text-2xl font-black text-gray-950 mb-1.5 text-center tracking-tight">
              Enter 6-Digit Code
            </h3>

            <p className="text-gray-500 text-center text-xs sm:text-sm font-medium mb-3 max-w-xs leading-relaxed">
              We sent a 6-digit verification code to:
            </p>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-purple-50 text-[#8b00cc] rounded-full text-xs font-bold border border-purple-100 mb-5 max-w-full truncate shadow-2xs">
              <Mail size={14} className="shrink-0" />
              <span className="truncate">{email}</span>
            </div>

            {/* React Bits CodeSlots OTP Input */}
            <div className="w-full mb-5">
              <CodeSlots
                key={otpResetKey}
                length={6}
                status={otpStatus}
                onChange={(code) => {
                  setOtpCode(code);
                  if (otpStatus === "error") {
                    setOtpStatus("idle");
                    setErrorMsg("");
                  }
                }}
                onComplete={handleVerifyOtp}
              />
            </div>

            {/* Live Status Feedback */}
            {otpStatus === "verifying" && (
              <div className="flex items-center gap-2 text-xs font-bold text-[#8b00cc] mb-4">
                <FadeArc size={14} className="text-[#8b00cc]" />
                <span>Verifying your code...</span>
              </div>
            )}

            {otpStatus === "success" && (
              <div className="bg-emerald-50 text-emerald-700 p-2.5 rounded-xl mb-4 text-xs font-bold border border-emerald-200 text-center w-full flex items-center justify-center gap-1.5 animate-in fade-in">
                <CheckCircle2 size={15} className="shrink-0" />
                <span>Code verified! Redirecting to reset password...</span>
              </div>
            )}

            {errorMsg && (
              <div className="bg-rose-50 text-rose-700 p-2.5 rounded-xl mb-4 text-xs font-bold border border-rose-200 text-center w-full flex items-center justify-center gap-1.5 animate-in fade-in">
                <AlertCircle size={15} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Verify Button (also auto-triggers on 6th digit) */}
            <button
              type="button"
              disabled={otpCode.length !== 6 || otpStatus === "verifying" || otpStatus === "success"}
              onClick={() => handleVerifyOtp(otpCode)}
              className="bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white w-full py-3.5 rounded-2xl font-bold text-sm sm:text-base shadow-[0_8px_20px_rgba(139,0,204,0.3)] hover:-translate-y-0.5 active:translate-y-0 transition-all border-none cursor-pointer disabled:opacity-50 mb-4 flex items-center justify-center gap-2"
            >
              {otpStatus === "verifying" ? (
                <>
                  <FadeArc size={16} className="text-white" />
                  <span>Verifying...</span>
                </>
              ) : (
                <span>Verify &amp; Continue</span>
              )}
            </button>

            <p className="text-[11px] text-gray-400 text-center font-medium mb-4 leading-relaxed">
              Code expires in 10 minutes. Check your <span className="font-bold text-gray-600">Spam or Junk</span> folder if you don't see it.
            </p>

            {/* Resend & Change Email Actions */}
            <div className="w-full pt-3 border-t border-gray-100 flex flex-col items-center gap-2">
              {cooldown > 0 ? (
                <p className="text-xs text-gray-400 font-medium m-0">
                  Didn't receive the code? Resend in{" "}
                  <span className="font-bold text-purple-700">{cooldown}s</span>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isResending}
                  className="text-xs font-bold text-[#8b00cc] hover:text-[#bd00ff] hover:underline bg-transparent border-none p-0 cursor-pointer inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <RefreshCw size={13} className={isResending ? "animate-spin" : ""} />
                  <span>Resend 6-Digit Code</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setErrorMsg("");
                  setOtpCode("");
                  setOtpStatus("idle");
                }}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800 bg-transparent border-none p-0 cursor-pointer transition-colors"
              >
                Use a different email
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
