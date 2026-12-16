"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  Mail, 
  Lock, 
  User, 
  Phone, 
  ArrowLeft, 
  CheckSquare, 
  Square, 
  Eye, 
  EyeOff, 
  CheckCircle, 
  Scale, 
  ShieldCheck, 
  X, 
  FileText,
  Sparkles,
  Check,
  ArrowRight,
  Wrench,
  Store,
  CreditCard
} from "lucide-react";
import { login, register } from "../../actions/auth";
import PasswordRequirements from "../../components/PasswordRequirements";
import { validatePassword, detectInvalidPasswordChars } from "../../lib/passwordPolicy";
import { FadeArc } from "../../components/ui/FadeArc";

interface PolicyItem {
  id?: string;
  type: string;
  content: string;
}

function LoginContent() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [rememberMe, setRememberMe] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  
  // Registration form states (3-Step Guided Sign-Up Wizard)
  const [signUpStep, setSignUpStep] = useState<1 | 2 | 3>(1);
  const [signUpName, setSignUpName] = useState("");
  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpPhone, setSignUpPhone] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [signUpConfirmPassword, setSignUpConfirmPassword] = useState("");
  const [isSignUpPasswordFocused, setIsSignUpPasswordFocused] = useState(false);
  const [isSignUpConfirmFocused, setIsSignUpConfirmFocused] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [showSignUpConfirmPassword, setShowSignUpConfirmPassword] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // Policy modal states
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [policies, setPolicies] = useState<PolicyItem[]>([]);
  const [isLoadingPolicies, setIsLoadingPolicies] = useState(false);

  const searchParams = useSearchParams();
  const urlError = searchParams?.get("error");
  
  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem("graphix_remembered_email");
      if (savedEmail && savedEmail.trim()) {
        setLoginEmail(savedEmail.trim());
        setRememberMe(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (urlError) setErrorMsg(decodeURIComponent(urlError));
  }, [urlError]);

  useEffect(() => {
    const handleAuthMessage = (event: MessageEvent) => {
      if (event.data?.type === "GOOGLE_AUTH_SUCCESS") {
        window.location.href = event.data.url;
      } else if (event.data?.type === "GOOGLE_AUTH_ERROR") {
        setErrorMsg(event.data.error);
      }
    };
    window.addEventListener("message", handleAuthMessage);
    return () => window.removeEventListener("message", handleAuthMessage);
  }, [router]);

  // Load latest policies from database
  const loadPolicies = async () => {
    setIsLoadingPolicies(true);
    try {
      const res = await fetch('/api/policies');
      const data = await res.json();
      if (Array.isArray(data)) {
        setPolicies(data);
      }
    } catch (err) {
      console.error('Failed to load policies:', err);
    } finally {
      setIsLoadingPolicies(false);
    }
  };

  const handleOpenTermsModal = () => {
    loadPolicies();
    setTermsModalOpen(true);
  };

  const handleOpenPrivacyModal = () => {
    loadPolicies();
    setPrivacyModalOpen(true);
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg("");
    setIsLoading(true);
    const formData = new FormData(e.currentTarget);
    formData.set("rememberMe", String(rememberMe));
    const result = await login(formData);

    if (result?.error) {
      setErrorMsg(result.error);
      setIsLoading(false);
    } else if (result?.success) {
      try {
        if (rememberMe && loginEmail.trim()) {
          localStorage.setItem("graphix_remembered_email", loginEmail.trim());
        } else {
          localStorage.removeItem("graphix_remembered_email");
        }
      } catch {}

      const redirectUrl = searchParams?.get("redirect");
      const isLoggingIntoMonitoring = redirectUrl && redirectUrl.includes("/monitoring");
      const userRole = (result.role || "").toUpperCase();

      if (userRole === "SUPER_ADMIN" || userRole === "ADMIN" || userRole === "BRANCH_ADMIN") {
        window.location.href = isLoggingIntoMonitoring ? "/admin/monitoring" : "/admin/dashboard";
      } else if (userRole === "CASHIER") {
        window.location.href = "/cashier/dashboard";
      } else if (userRole === "TECHNICIAN") {
        window.location.href = isLoggingIntoMonitoring ? "/technician/monitoring" : "/technician/dashboard";
      } else {
        window.location.href = redirectUrl || "/customer/dashboard";
      }
    }
  };

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signUpEmail.trim());
  const isPhoneValid = /^09\d{9}$/.test(signUpPhone.replace(/\D/g, ""));

  const getPasswordStrength = (pwd: string): { score: number; label: string; color: string; textColor: string } => {
    if (!pwd) return { score: 0, label: "", color: "bg-gray-200", textColor: "text-gray-400" };
    let checks = 0;
    if (pwd.length >= 8) checks += 1;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) checks += 1;
    if (/\d/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) checks += 1;
    if (checks <= 1) return { score: 1, label: "Weak", color: "bg-rose-500", textColor: "text-rose-600" };
    if (checks === 2) return { score: 2, label: "Fair", color: "bg-amber-500", textColor: "text-amber-600" };
    return { score: 3, label: "Strong", color: "bg-emerald-500", textColor: "text-emerald-600" };
  };

  const passwordStrength = getPasswordStrength(signUpPassword);

  const handleNextStep = () => {
    setErrorMsg("");
    if (signUpStep === 1) {
      if (!signUpName.trim()) {
        setErrorMsg("Please enter your full name.");
        return;
      }
      if (!isEmailValid) {
        setErrorMsg("Please enter a valid email address.");
        return;
      }
      if (!isPhoneValid) {
        setErrorMsg("Please enter a valid 11-digit PH mobile number starting with 09 (e.g. 09171234567).");
        return;
      }
      setSignUpStep(2);
      return;
    }

    if (signUpStep === 2) {
      const pwdVal = validatePassword(signUpPassword);
      if (!pwdVal.isValid) {
        setErrorMsg(pwdVal.error || "Password does not meet security requirements.");
        return;
      }
      if (signUpPassword !== signUpConfirmPassword) {
        setErrorMsg("Passwords do not match.");
        return;
      }
      setSignUpStep(3);
    }
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (signUpStep < 3) {
      handleNextStep();
      return;
    }

    // 1. Validate Agreement Checkbox
    if (!acceptTerms) {
      setErrorMsg("Please agree to the Terms and Conditions and Privacy Policy before creating your account.");
      return;
    }

    // 2. Validate Password Policy Requirements
    const pwdVal = validatePassword(signUpPassword);
    if (!pwdVal.isValid) {
      setErrorMsg(pwdVal.error || "Password does not meet security requirements.");
      setSignUpStep(2);
      return;
    }

    // 3. Validate Password and Confirm Password match
    if (signUpPassword !== signUpConfirmPassword) {
      setErrorMsg("Passwords do not match.");
      setSignUpStep(2);
      return;
    }

    setErrorMsg("");
    setIsLoading(true);
    const formData = new FormData();
    formData.append("name", signUpName.trim());
    formData.append("email", signUpEmail.trim().toLowerCase());
    formData.append("phone", signUpPhone.replace(/\D/g, ""));
    formData.append("password", signUpPassword);
    formData.append("confirmPassword", signUpConfirmPassword);
    formData.append("acceptTerms", "true");

    const result = await register(formData);

    if (result?.error) {
      setErrorMsg(result.error);
      setIsLoading(false);
    } else if (result?.success) {
      setIsLoading(false);
      setShowSuccessModal(true);
      setSignUpStep(1);
      setSignUpName("");
      setSignUpEmail("");
      setSignUpPhone("");
      setSignUpPassword("");
      setSignUpConfirmPassword("");
      setAcceptTerms(false);
    }
  };

  // Helper function to clear errors when switching tabs
  const toggleView = (viewIsLogin: boolean) => {
    setErrorMsg("");
    setIsLogin(viewIsLogin);
    setSignUpStep(1);
    setIsSignUpPasswordFocused(false);
    setIsSignUpConfirmFocused(false);
  };

  // Filter policies for Terms and Conditions modal (excluding privacy and about-page policies)
  const termsPolicies = policies.filter(p => {
    const pType = (p.type || '').toUpperCase();
    return pType !== 'PRIVACY' && !pType.startsWith('ABOUT_');
  });
  // Privacy policy for Privacy modal
  const privacyPolicy = policies.find(p => (p.type || '').toUpperCase() === 'PRIVACY');

  const policyTitles: Record<string, string> = {
    'PURCHASE': 'Terms of Service',
    'REFUND': 'Refund Policy',
    'PAYMENT': 'Payment Policy',
    'REPAIR': 'Repair Policy'
  };

  return (
    <div 
      className="min-h-[100dvh] w-full flex items-center justify-center p-3 sm:p-6 md:p-8 font-['Inter'] relative overflow-y-auto bg-cover bg-center"
      style={{ backgroundImage: "linear-gradient(rgba(14, 4, 26, 0.6), rgba(14, 4, 26, 0.65)), url('/Images/storefront-bg.jpg')" }}
    >
      {/* Ambient background blur circles */}
      <div className="absolute top-1/4 left-1/6 w-96 h-96 bg-[#8b00cc]/30 rounded-full blur-3xl pointer-events-none -z-0" />
      <div className="absolute bottom-1/4 right-1/6 w-96 h-96 bg-[#bd00ff]/20 rounded-full blur-3xl pointer-events-none -z-0" />

      {/* Back to Homepage Button */}
      <button
        onClick={() => router.push('/')}
        className="absolute top-4 left-4 sm:top-6 sm:left-6 z-40 flex items-center gap-2 text-[#8b00cc] font-extrabold hover:text-[#bd00ff] bg-white/95 hover:bg-white backdrop-blur-md px-4 py-2.5 rounded-full shadow-[0_4px_15px_rgba(0,0,0,0.15)] hover:shadow-[0_6px_20px_rgba(139,0,204,0.25)] hover:-translate-y-0.5 active:translate-y-0 transition-all text-xs sm:text-sm cursor-pointer border border-white/80 ring-1 ring-purple-100"
      >
        <ArrowLeft size={18} />
        <span className="hidden sm:inline">Back to Homepage</span>
        <span className="inline sm:hidden">Home</span>
      </button>

      {/* Main Glassmorphic Container */}
      <div className="bg-white/95 sm:bg-white/92 backdrop-blur-2xl rounded-[2.2rem] sm:rounded-[2.6rem] shadow-[0_25px_70px_-15px_rgba(25,0,55,0.45)] overflow-hidden w-full max-w-md md:max-w-4xl h-auto min-h-[580px] md:h-[720px] max-h-[96dvh] flex flex-col relative transition-all duration-700 border border-white/80 ring-1 ring-purple-100 z-10">

        {/* --- Sign In Form --- */}
        <div 
          className={`w-full h-full flex-1 md:w-1/2 p-6 sm:p-8 md:p-10 flex flex-col justify-center bg-transparent transition-all duration-700 ease-in-out md:absolute md:top-0 md:h-full md:left-0 overflow-y-auto overscroll-contain [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-purple-200 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent
            ${isLogin ? 'opacity-100 z-10 translate-x-0' : 'opacity-0 z-0 -translate-x-[20%] pointer-events-none hidden md:flex'}
            ${isLogin ? 'flex' : 'hidden md:flex'}
          `}
        >
          <div className="text-center mb-5 sm:mb-6">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-purple-50 text-[#8b00cc] mb-3 shadow-2xs border border-purple-100">
              <Sparkles size={20} className="text-[#8b00cc]" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-gray-950 tracking-tight m-0">Sign In</h2>
            <p className="text-xs sm:text-sm text-gray-500 font-medium mt-1 m-0">Access your Graphix Account & Portal</p>
          </div>

          {errorMsg && isLogin && (
            <div className="bg-rose-50 text-rose-700 p-3 rounded-2xl mb-3 text-xs sm:text-sm font-bold border border-rose-200 text-center animate-in fade-in shadow-xs">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
            {/* Email or Username Input */}
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#8b00cc] transition-colors z-10">
                <User size={18} strokeWidth={2.2} />
              </div>
              <input 
                type="text" 
                name="email" 
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required 
                placeholder="Email or Username" 
                className="w-full pl-10 pr-4 py-3 bg-white border-2 border-gray-150 hover:border-gray-300 focus:border-[#8b00cc] focus:ring-4 focus:ring-purple-100 shadow-2xs rounded-2xl transition-all text-gray-900 font-semibold placeholder-gray-400 text-sm outline-none" 
              />
            </div>

            {/* Password Input */}
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#8b00cc] transition-colors z-10">
                <Lock size={18} strokeWidth={2.2} />
              </div>
              <input 
                type={showPassword ? "text" : "password"} 
                name="password" 
                required 
                placeholder="Password" 
                className="w-full pl-10 pr-11 py-3 bg-white border-2 border-gray-150 hover:border-gray-300 focus:border-[#8b00cc] focus:ring-4 focus:ring-purple-100 shadow-2xs rounded-2xl transition-all text-gray-900 font-semibold placeholder-gray-400 text-sm outline-none" 
              />
              <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center z-10">
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)} 
                  className="text-gray-400 hover:text-[#8b00cc] focus:outline-none transition-colors bg-transparent border-none cursor-pointer p-1"
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} strokeWidth={2} /> : <Eye size={18} strokeWidth={2} />}
                </button>
              </div>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between mt-1 select-none">
              <button
                type="button"
                role="checkbox"
                aria-checked={rememberMe}
                className="flex items-center gap-2 cursor-pointer text-xs sm:text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors bg-transparent border-none p-0"
                onClick={() => setRememberMe((prev) => !prev)}
              >
                <div className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${rememberMe ? 'bg-[#8b00cc] border-[#8b00cc] text-white shadow-2xs' : 'border-gray-300 bg-white hover:border-gray-400'}`}>
                  {rememberMe && <CheckSquare size={13} className="stroke-[3]" />}
                </div>
                <span>Remember Me</span>
              </button>
              <a 
                href="/forgot-password"
                className="text-xs sm:text-sm font-bold text-[#8b00cc] hover:text-[#bd00ff] transition-colors text-decoration-none"
              >
                Forgot Password?
              </a>
            </div>

            {/* Sign In Submit Button */}
            <div className="mt-2">
              <button 
                disabled={isLoading} 
                type="submit" 
                className="bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white w-full py-3 rounded-2xl font-bold text-sm sm:text-base shadow-[0_8px_20px_rgba(139,0,204,0.3)] hover:shadow-[0_12px_28px_rgba(139,0,204,0.45)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer border-none"
              >
                {isLoading ? "Signing In..." : "Sign In"}
              </button>
            </div>

            {/* Divider */}
            <div className="flex items-center justify-center my-1 w-full mx-auto">
              <div className="h-px bg-gray-200 flex-1" />
              <span className="px-3 text-gray-400 text-xs font-black uppercase tracking-wider">OR</span>
              <div className="h-px bg-gray-200 flex-1" />
            </div>

            {/* Google Sign-In */}
            <div>
              <a 
                href={`/api/auth/google${searchParams?.get("redirect") ? `?redirect=${encodeURIComponent(searchParams.get("redirect")!)}` : ""}`} 
                className="flex items-center justify-center gap-3 bg-white hover:bg-gray-50/80 border border-gray-200 text-gray-800 w-full py-3 rounded-2xl font-bold text-xs sm:text-sm shadow-xs hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 transition-all text-decoration-none"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                <span>Continue with Google</span>
              </a>
            </div>

            {/* Mobile-only View Toggle */}
            <div className="md:hidden mt-3 text-center">
              <p className="text-gray-500 text-xs mb-1 font-medium">Don't have an account yet?</p>
              <button 
                type="button" 
                onClick={() => toggleView(false)} 
                className="text-[#8b00cc] font-black text-sm bg-transparent border-none cursor-pointer hover:underline"
              >
                Create Account &rarr;
              </button>
            </div>
          </form>
        </div>

        {/* --- Sign Up Form (3-Step Guided Wizard) --- */}
        <div 
          className={`w-full h-full flex-1 md:w-1/2 p-6 sm:p-7 md:p-8 flex flex-col justify-center bg-transparent transition-all duration-700 ease-in-out md:absolute md:top-0 md:h-full md:right-0 overflow-y-auto overscroll-contain [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-purple-200 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent
            ${!isLogin ? 'opacity-100 z-10 translate-x-0' : 'opacity-0 z-0 translate-x-[20%] pointer-events-none hidden md:flex'}
            ${!isLogin ? 'flex' : 'hidden md:flex'}
          `}
        >
          <div className="text-center mb-3.5">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-purple-50 text-[#8b00cc] mb-2 shadow-2xs border border-purple-100">
              <Sparkles size={18} className="text-[#8b00cc]" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight m-0">Create Account</h2>
            <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5 m-0">Join the Graphix Customer Community</p>
          </div>

          {/* 3-Step Visual Progress Bar */}
          <div className="flex items-center justify-between gap-1.5 mb-4 px-1">
            {[
              { step: 1, label: "Account Info" },
              { step: 2, label: "Security" },
              { step: 3, label: "Confirm" },
            ].map((s, idx) => {
              const isDone = signUpStep > s.step;
              const isCurrent = signUpStep === s.step;
              return (
                <React.Fragment key={s.step}>
                  <button
                    type="button"
                    onClick={() => {
                      if (s.step < signUpStep) {
                        setErrorMsg("");
                        setSignUpStep(s.step as 1 | 2 | 3);
                      }
                    }}
                    disabled={s.step > signUpStep}
                    className={`flex items-center gap-1.5 bg-transparent border-none p-0 ${
                      s.step < signUpStep ? "cursor-pointer" : "cursor-default"
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black transition-all ${
                        isDone
                          ? "bg-[#8b00cc] text-white shadow-xs"
                          : isCurrent
                            ? "bg-purple-100 text-[#8b00cc] ring-2 ring-[#8b00cc]"
                            : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      {isDone ? <Check size={12} strokeWidth={3} /> : s.step}
                    </span>
                    <span
                      className={`text-[11px] font-bold whitespace-nowrap ${
                        isCurrent || isDone ? "text-gray-900" : "text-gray-400"
                      }`}
                    >
                      {s.label}
                    </span>
                  </button>
                  {idx < 2 && (
                    <div
                      className={`flex-1 h-0.5 rounded-full transition-colors ${
                        signUpStep > s.step ? "bg-[#8b00cc]" : "bg-gray-200"
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {errorMsg && !isLogin && (
            <div className="bg-rose-50 text-rose-700 p-2.5 rounded-2xl mb-3 text-xs font-bold border border-rose-200 text-center animate-in fade-in shadow-xs">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleRegister} className="flex flex-col gap-3">
            {/* STEP 1: Account Info */}
            {signUpStep === 1 && (
              <div className="flex flex-col gap-2.5 animate-in fade-in duration-200">
                {/* Full Name */}
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#8b00cc] transition-colors z-10">
                    <User size={17} strokeWidth={2.2} />
                  </div>
                  <input
                    type="text"
                    name="name"
                    required
                    value={signUpName}
                    onChange={(e) => {
                      setSignUpName(e.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    placeholder="Full Name"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-white border-2 border-gray-150 hover:border-gray-300 focus:border-[#8b00cc] focus:ring-4 focus:ring-purple-100 shadow-2xs rounded-2xl transition-all text-gray-900 font-semibold placeholder-gray-400 text-xs sm:text-sm outline-none"
                  />
                </div>

                {/* Email */}
                <div className="flex flex-col gap-1">
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#8b00cc] transition-colors z-10">
                      <Mail size={17} strokeWidth={2.2} />
                    </div>
                    <input
                      type="email"
                      name="email"
                      required
                      value={signUpEmail}
                      onChange={(e) => {
                        setSignUpEmail(e.target.value);
                        if (errorMsg) setErrorMsg("");
                      }}
                      placeholder="Email Address"
                      className={`w-full pl-10 pr-9 py-2.5 bg-white border-2 shadow-2xs rounded-2xl focus:ring-4 transition-all text-gray-900 font-semibold placeholder-gray-400 text-xs sm:text-sm outline-none ${
                        signUpEmail.length > 0 && !isEmailValid
                          ? "border-rose-300 focus:border-rose-500 focus:ring-rose-100"
                          : "border-gray-150 hover:border-gray-300 focus:border-[#8b00cc] focus:ring-purple-100"
                      }`}
                    />
                    {signUpEmail.length > 0 && isEmailValid && (
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-emerald-500">
                        <CheckCircle size={16} />
                      </div>
                    )}
                  </div>
                </div>

                {/* Phone Number (Format check only, no SMS) */}
                <div className="flex flex-col gap-1">
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#8b00cc] transition-colors z-10">
                      <Phone size={17} strokeWidth={2.2} />
                    </div>
                    <input
                      type="tel"
                      name="phone"
                      inputMode="numeric"
                      maxLength={11}
                      required
                      value={signUpPhone}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 11);
                        setSignUpPhone(digitsOnly);
                        if (errorMsg) setErrorMsg("");
                      }}
                      placeholder="Phone Number (09XXXXXXXXX)"
                      className={`w-full pl-10 pr-9 py-2.5 bg-white border-2 shadow-2xs rounded-2xl focus:ring-4 transition-all text-gray-900 font-semibold placeholder-gray-400 text-xs sm:text-sm outline-none ${
                        signUpPhone.length > 0 && !isPhoneValid
                          ? "border-amber-300 focus:border-amber-500 focus:ring-amber-100"
                          : "border-gray-150 hover:border-gray-300 focus:border-[#8b00cc] focus:ring-purple-100"
                      }`}
                    />
                    {isPhoneValid && (
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-emerald-500">
                        <CheckCircle size={16} />
                      </div>
                    )}
                  </div>
                  {signUpPhone.length > 0 && !isPhoneValid && (
                    <span className="text-[11px] font-semibold text-amber-700 ml-1">
                      Enter an 11-digit PH mobile number starting with 09 ({signUpPhone.length}/11)
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleNextStep}
                  className="mt-1 bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white w-full py-2.5 rounded-2xl font-bold text-xs sm:text-sm shadow-[0_8px_18px_rgba(139,0,204,0.3)] hover:shadow-[0_10px_25px_rgba(139,0,204,0.45)] hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer border-none flex items-center justify-center gap-1.5"
                >
                  <span>Next: Set Password</span>
                  <ArrowRight size={15} />
                </button>

                {/* Divider */}
                <div className="flex items-center justify-center my-0.5 w-full mx-auto">
                  <div className="h-px bg-gray-200 flex-1" />
                  <span className="px-2.5 text-gray-400 text-[11px] font-black uppercase tracking-wider">OR</span>
                  <div className="h-px bg-gray-200 flex-1" />
                </div>

                {/* Google Sign-Up */}
                <a
                  href={`/api/auth/google${searchParams?.get("redirect") ? `?redirect=${encodeURIComponent(searchParams.get("redirect")!)}` : ""}`}
                  className="flex items-center justify-center gap-2.5 bg-white hover:bg-gray-50/80 border border-gray-200 text-gray-800 w-full py-2.5 rounded-2xl font-bold text-xs shadow-xs hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 transition-all text-decoration-none"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                  <span>Continue with Google</span>
                </a>
              </div>
            )}

            {/* STEP 2: Security (Password + Strength Meter + Confirm) */}
            {signUpStep === 2 && (
              <div className="flex flex-col gap-2.5 animate-in fade-in duration-200">
                {/* Password */}
                <div className="flex flex-col gap-1.5">
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#8b00cc] transition-colors z-10">
                      <Lock size={17} strokeWidth={2.2} />
                    </div>
                    <input
                      type={showSignUpPassword ? "text" : "password"}
                      name="password"
                      required
                      value={signUpPassword}
                      onChange={(e) => {
                        setSignUpPassword(e.target.value);
                        if (errorMsg) setErrorMsg("");
                      }}
                      onFocus={() => setIsSignUpPasswordFocused(true)}
                      onBlur={() => setIsSignUpPasswordFocused(false)}
                      placeholder="Create Password"
                      className="w-full pl-10 pr-10 py-2.5 bg-white border-2 border-gray-150 hover:border-gray-300 focus:border-[#8b00cc] focus:ring-4 focus:ring-purple-100 shadow-2xs rounded-2xl transition-all text-gray-900 font-semibold placeholder-gray-400 text-xs sm:text-sm outline-none"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center z-10">
                      <button
                        type="button"
                        onClick={() => setShowSignUpPassword(!showSignUpPassword)}
                        className="text-gray-400 hover:text-[#8b00cc] focus:outline-none transition-colors bg-transparent border-none cursor-pointer p-1"
                      >
                        {showSignUpPassword ? <EyeOff size={17} strokeWidth={2} /> : <Eye size={17} strokeWidth={2} />}
                      </button>
                    </div>
                  </div>

                  {/* Visual 3-Segment Password Strength Meter */}
                  {signUpPassword.length > 0 && (
                    <div className="flex items-center gap-2 px-1">
                      <div className="flex-1 grid grid-cols-3 gap-1.5">
                        {[1, 2, 3].map((seg) => (
                          <div
                            key={seg}
                            className={`h-1.5 rounded-full transition-colors duration-300 ${
                              passwordStrength.score >= seg ? passwordStrength.color : "bg-gray-200"
                            }`}
                          />
                        ))}
                      </div>
                      <span className={`text-[11px] font-extrabold ${passwordStrength.textColor}`}>
                        {passwordStrength.label}
                      </span>
                    </div>
                  )}

                  {/* Real-time Password Requirements */}
                  <PasswordRequirements
                    password={signUpPassword}
                    isFocused={isSignUpPasswordFocused || signUpPassword.length > 0}
                    variant="clean"
                  />
                </div>

                {/* Confirm Password */}
                <div className="flex flex-col gap-1">
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#8b00cc] transition-colors z-10">
                      <Lock size={17} strokeWidth={2.2} />
                    </div>
                    <input
                      type={showSignUpConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      required
                      value={signUpConfirmPassword}
                      onChange={(e) => {
                        setSignUpConfirmPassword(e.target.value);
                        if (errorMsg) setErrorMsg("");
                      }}
                      onFocus={() => setIsSignUpConfirmFocused(true)}
                      onBlur={() => setIsSignUpConfirmFocused(false)}
                      placeholder="Confirm Password"
                      className={`w-full pl-10 pr-10 py-2.5 bg-white border-2 shadow-2xs rounded-2xl focus:ring-4 transition-all text-gray-900 font-semibold placeholder-gray-400 text-xs sm:text-sm outline-none ${
                        signUpConfirmPassword && signUpPassword !== signUpConfirmPassword
                          ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                          : signUpConfirmPassword && signUpPassword === signUpConfirmPassword
                            ? "border-emerald-400 focus:border-emerald-500 focus:ring-emerald-100"
                            : "border-gray-150 hover:border-gray-300 focus:border-[#8b00cc] focus:ring-purple-100"
                      }`}
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center z-10">
                      <button
                        type="button"
                        onClick={() => setShowSignUpConfirmPassword(!showSignUpConfirmPassword)}
                        className="text-gray-400 hover:text-[#8b00cc] focus:outline-none transition-colors bg-transparent border-none cursor-pointer p-1"
                      >
                        {showSignUpConfirmPassword ? <EyeOff size={17} strokeWidth={2} /> : <Eye size={17} strokeWidth={2} />}
                      </button>
                    </div>
                  </div>

                  {signUpConfirmPassword.length > 0 && (
                    signUpPassword !== signUpConfirmPassword ? (
                      <div className="text-[11px] font-bold text-rose-600 ml-1 animate-in fade-in">
                        Passwords do not match.
                      </div>
                    ) : (
                      <div className="text-[11px] font-bold text-emerald-600 ml-1 flex items-center gap-1 animate-in fade-in">
                        <Check size={12} strokeWidth={3} />
                        <span>Passwords match</span>
                      </div>
                    )
                  )}
                </div>

                {/* Back & Next Buttons */}
                <div className="flex items-center gap-2.5 mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg("");
                      setSignUpStep(1);
                    }}
                    className="px-4 py-2.5 rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-bold text-xs sm:text-sm cursor-pointer transition-colors flex items-center gap-1"
                  >
                    <ArrowLeft size={15} />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="flex-1 bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white py-2.5 rounded-2xl font-bold text-xs sm:text-sm shadow-[0_8px_18px_rgba(139,0,204,0.3)] hover:shadow-[0_10px_25px_rgba(139,0,204,0.45)] hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer border-none flex items-center justify-center gap-1.5"
                  >
                    <span>Next: Review</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Review & Confirm */}
            {signUpStep === 3 && (
              <div className="flex flex-col gap-3 animate-in fade-in duration-200">
                {/* Summary Card */}
                <div className="bg-purple-50/60 border border-purple-200/80 rounded-2xl p-4 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between border-b border-purple-200/60 pb-2">
                    <span className="text-xs font-black text-purple-900 uppercase tracking-wider">
                      Review Your Details
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg("");
                        setSignUpStep(1);
                      }}
                      className="text-xs font-bold text-[#8b00cc] hover:underline bg-transparent border-none p-0 cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-semibold">Full Name</span>
                    <span className="text-gray-900 font-bold truncate max-w-[200px]">{signUpName}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-semibold">Email</span>
                    <span className="text-gray-900 font-bold truncate max-w-[200px]">{signUpEmail.trim().toLowerCase()}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-semibold">Phone</span>
                    <span className="text-gray-900 font-mono font-bold">{signUpPhone}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-semibold">Password</span>
                    <span className="text-emerald-700 font-bold flex items-center gap-1">
                      <Check size={12} strokeWidth={3} /> Ready ({passwordStrength.label})
                    </span>
                  </div>
                </div>

                {/* Agreement Checkbox */}
                <div className="flex items-start gap-2 select-none">
                  <button
                    type="button"
                    onClick={() => setAcceptTerms(!acceptTerms)}
                    className="mt-0.5 bg-transparent border-none p-0 cursor-pointer shrink-0"
                  >
                    <div className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${acceptTerms ? 'bg-[#8b00cc] border-[#8b00cc] text-white shadow-2xs' : 'border-gray-300 bg-white hover:border-gray-400'}`}>
                      {acceptTerms && <CheckSquare size={13} className="stroke-[3]" />}
                    </div>
                  </button>
                  <label className="text-[11px] sm:text-xs font-semibold text-gray-700 leading-tight cursor-pointer">
                    <span onClick={() => setAcceptTerms(!acceptTerms)}>I agree to the </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenTermsModal();
                      }}
                      className="text-[#8b00cc] font-bold underline hover:text-[#bd00ff] transition-colors bg-transparent border-none p-0 cursor-pointer inline"
                    >
                      Terms and Conditions
                    </button>
                    <span onClick={() => setAcceptTerms(!acceptTerms)}> and </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenPrivacyModal();
                      }}
                      className="text-[#8b00cc] font-bold underline hover:text-[#bd00ff] transition-colors bg-transparent border-none p-0 cursor-pointer inline"
                    >
                      Privacy Policy
                    </button>
                  </label>
                </div>

                {/* Back & Create Account Buttons */}
                <div className="flex items-center gap-2.5 mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg("");
                      setSignUpStep(2);
                    }}
                    className="px-4 py-2.5 rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-bold text-xs sm:text-sm cursor-pointer transition-colors flex items-center gap-1"
                  >
                    <ArrowLeft size={15} />
                    <span>Back</span>
                  </button>
                  <button
                    disabled={isLoading}
                    type="submit"
                    className="flex-1 bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white py-2.5 rounded-2xl font-bold text-xs sm:text-sm shadow-[0_8px_18px_rgba(139,0,204,0.3)] hover:shadow-[0_10px_25px_rgba(139,0,204,0.45)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer border-none"
                  >
                    {isLoading ? "Creating Account..." : "Create Account"}
                  </button>
                </div>
              </div>
            )}

            {/* Mobile View Toggle */}
            <div className="md:hidden mt-1 text-center">
              <p className="text-gray-500 text-[11px] mb-0.5 font-medium">Already have an account?</p>
              <button
                type="button"
                onClick={() => toggleView(true)}
                className="text-[#8b00cc] font-black text-xs sm:text-sm bg-transparent border-none cursor-pointer hover:underline"
              >
                Sign In &rarr;
              </button>
            </div>
          </form>
        </div>

        {/* --- Sliding Overlay (Purple Box) --- */}
        <div 
          className={`hidden md:block absolute top-0 left-0 w-1/2 h-full z-30 transition-transform duration-700 ease-in-out bg-gradient-to-br from-[#8b00cc] via-[#7500b3] to-[#4c0070] shadow-[-10px_0_35px_rgba(0,0,0,0.25)] border-l border-white/20
            ${isLogin ? 'translate-x-[100%]' : 'translate-x-0'}
          `}
        >
            {/* Facing SIGN IN -> Prompt to go to Sign Up */}
            <div className={`absolute inset-0 w-full h-full flex flex-col items-center justify-center p-10 text-white text-center transition-all duration-700 delay-100 ease-in-out ${isLogin ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-[20%] pointer-events-none'}`}>
              <div className="w-28 h-28 bg-white rounded-full flex items-center justify-center mb-6 shadow-2xl p-2.5 transform hover:scale-105 transition-transform duration-300 ring-4 ring-white/30">
                <img src="/Images/graphix-logo.jpg" alt="Logo" className="w-full h-full object-contain rounded-full" />
              </div>
              <h2 className="text-4xl font-black mb-2 tracking-tight drop-shadow-sm">Welcome Friend</h2>
              <p className="text-purple-100 mb-8 text-base font-medium max-w-xs">Don't have an account yet? Create one now to track your repairs and purchases.</p>

              <div className="w-full flex justify-center">
                <button
                  onClick={() => toggleView(false)}
                  className="bg-white/10 hover:bg-white text-white hover:text-[#8b00cc] border-2 border-white px-12 py-3 rounded-full font-black text-base transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.15)] hover:shadow-2xl hover:scale-105 active:scale-100 cursor-pointer"
                >
                  Sign Up
                </button>
              </div>
            </div>

            {/* Facing SIGN UP -> Prompt to go to Sign In */}
            <div className={`absolute inset-0 w-full h-full flex flex-col items-center justify-center p-10 text-white text-center transition-all duration-700 delay-100 ease-in-out ${!isLogin ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-[20%] pointer-events-none'}`}>
              <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center mb-5 shadow-2xl p-2 transform hover:scale-105 transition-transform duration-300 ring-4 ring-white/30">
                <img src="/Images/graphix-logo.jpg" alt="Logo" className="w-full h-full object-contain rounded-full" />
              </div>
              <h2 className="text-3xl font-black mb-2 tracking-tight drop-shadow-sm">Hello, User</h2>
              <p className="text-purple-100 mb-6 text-sm font-medium max-w-xs">Already have an account? Sign in to access your portal and services.</p>

              {/* Compact GraphiX Value Highlights */}
              <div className="w-full max-w-xs flex flex-col gap-2 mb-7 text-left">
                <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-3.5 py-2 text-xs font-semibold text-purple-50">
                  <Wrench size={14} className="text-purple-200 shrink-0" />
                  <span>Live Repair Tracking &amp; Updates</span>
                </div>
                <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-3.5 py-2 text-xs font-semibold text-purple-50">
                  <Store size={14} className="text-purple-200 shrink-0" />
                  <span>Shop Across All 3 Store Branches</span>
                </div>
                <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-3.5 py-2 text-xs font-semibold text-purple-50">
                  <CreditCard size={14} className="text-purple-200 shrink-0" />
                  <span>Skyro &amp; Home Credit Ready</span>
                </div>
              </div>

              <div className="w-full flex justify-center">
                <button
                  onClick={() => toggleView(true)}
                  className="bg-white/10 hover:bg-white text-white hover:text-[#8b00cc] border-2 border-white px-12 py-3 rounded-full font-black text-base transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.15)] hover:shadow-2xl hover:scale-105 active:scale-100 cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </div>
        </div>

      </div>

      {/* --- Terms & Conditions Modal --- */}
      {termsModalOpen && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border-2 border-purple-500/30 animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] p-5 sm:p-6 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white">
                  <Scale size={22} />
                </div>
                <div>
                  <h3 className="text-xl font-black m-0 text-white">Terms and Conditions</h3>
                  <p className="text-purple-100 text-xs mt-0.5 font-medium">Graphix Management System Policies</p>
                </div>
              </div>
              <button 
                onClick={() => setTermsModalOpen(false)}
                className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors bg-transparent border-none cursor-pointer"
              >
                <X size={22} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-5">
              {isLoadingPolicies ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3">
                  <FadeArc className="w-10 h-10 text-[#8b00cc]" />
                  <p className="text-gray-500 font-bold text-sm">Loading latest terms & conditions...</p>
                </div>
              ) : termsPolicies.length > 0 ? (
                termsPolicies.map((p, idx) => {
                  const title = policyTitles[p.type.toUpperCase()] || p.type.replace(/_/g, ' ');
                  return (
                    <div key={idx} className="bg-purple-50/50 rounded-2xl p-5 border border-purple-100">
                      <h4 className="text-base font-black text-gray-900 mb-2 flex items-center gap-2">
                        <FileText size={16} className="text-[#8b00cc]" />
                        <span>{title}</span>
                      </h4>
                      <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap m-0 font-normal">
                        {p.content}
                      </p>
                    </div>
                  );
                })
              ) : (
                <p className="text-gray-500 text-sm text-center py-10">No Terms and Conditions configured yet.</p>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center shrink-0">
              <span className="text-xs text-gray-400 font-medium">Synced in real-time from Super Admin</span>
              <button
                onClick={() => {
                  setAcceptTerms(true);
                  setTermsModalOpen(false);
                }}
                className="px-6 py-2.5 bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] text-white rounded-xl font-bold text-sm shadow-md hover:opacity-95 transition-opacity cursor-pointer border-none"
              >
                I Understand & Agree
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- Privacy Policy Modal --- */}
      {privacyModalOpen && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden border-2 border-purple-500/30 animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] p-5 sm:p-6 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h3 className="text-xl font-black m-0 text-white">Privacy Policy</h3>
                  <p className="text-purple-100 text-xs mt-0.5 font-medium">Customer Information & Data Protection</p>
                </div>
              </div>
              <button 
                onClick={() => setPrivacyModalOpen(false)}
                className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors bg-transparent border-none cursor-pointer"
              >
                <X size={22} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1">
              {isLoadingPolicies ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3">
                  <FadeArc className="w-10 h-10 text-[#8b00cc]" />
                  <p className="text-gray-500 font-bold text-sm">Loading latest privacy policy...</p>
                </div>
              ) : privacyPolicy?.content ? (
                <div className="bg-purple-50/50 rounded-2xl p-5 border border-purple-100 text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                  {privacyPolicy.content}
                </div>
              ) : (
                <div className="bg-purple-50/50 rounded-2xl p-5 border border-purple-100 text-sm text-gray-700 leading-relaxed">
                  Graphix values your privacy and is committed to protecting your personal data. We collect customer information including name, email, phone number, and branch preferences solely for account authentication, order fulfillment, repair tracking, and service notifications. We do not sell or disclose your personal data to unauthorized third parties.
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center shrink-0">
              <span className="text-xs text-gray-400 font-medium">Synced in real-time from Super Admin</span>
              <button
                onClick={() => {
                  setAcceptTerms(true);
                  setPrivacyModalOpen(false);
                }}
                className="px-6 py-2.5 bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] text-white rounded-xl font-bold text-sm shadow-md hover:opacity-95 transition-opacity cursor-pointer border-none"
              >
                I Understand & Agree
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal Overlay */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[2rem] shadow-2xl p-8 max-w-sm w-full text-center animate-in zoom-in duration-300 border-2 border-emerald-500">
            <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
              <CheckCircle size={40} className="text-emerald-500" />
            </div>
            <h3 className="text-3xl font-black text-gray-900 mb-2 tracking-tight">Success!</h3>
            <p className="text-gray-600 font-medium mb-8 text-[0.95rem]">
              Your account has been created successfully. You can now log in.
            </p>
            <button
              onClick={() => {
                setShowSuccessModal(false);
                setIsLogin(true);
              }}
              className="w-full bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] text-white py-3.5 rounded-full font-black shadow-[0_8px_18px_rgba(139,0,204,0.4)] hover:shadow-[0_12px_25px_rgba(139,0,204,0.6)] hover:-translate-y-0.5 active:translate-y-0 transition-all text-base cursor-pointer border-none"
            >
              Continue to Sign In
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><FadeArc className="w-12 h-12 text-[#8b00cc]" /></div>}>
      <LoginContent />
    </Suspense>
  );
}
