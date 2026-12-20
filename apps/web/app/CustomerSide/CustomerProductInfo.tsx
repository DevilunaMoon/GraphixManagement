"use client";

import { useState, useEffect, useMemo, useRef } from 'react';
import {
  ChevronLeft, ChevronRight, Minus, Plus, UserCircle2, ShoppingCart,
  CheckCircle, Star, CreditCard, MapPin, Clock, Lock, FileText,
  UploadCloud, X, ShieldCheck, AlertCircle, Sparkles, Phone, User, Calendar, Briefcase, Hash, ZoomIn
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import CountdownTimer from '../../components/Common/CountdownTimer';
import { FadeArc } from '../../components/ui/FadeArc';
import CustomDropdown, { DropdownOption } from '../../components/ui/CustomDropdown';
import {
  compareRamStorage,
  getRamCapacityGb,
  getStorageCapacityGb,
  parseRamStorageLabel,
} from '../../lib/ram-storage';

const INSTALLMENT_PROVIDER_OPTIONS: DropdownOption[] = [
  { value: '', label: 'Installment Option', icon: CreditCard, iconColor: 'text-[#8b00cc]', badgeBg: 'bg-purple-100/80' },
  { value: 'Skyro', label: 'Skyro', imageSrc: '/Images/skyro-logo.jpg', imageClassName: 'object-cover bg-blue-600' },
  { value: 'Home Credit', label: 'Home Credit', imageSrc: '/Images/home-credit-logo.jpg', imageClassName: 'object-contain bg-white p-0.5' },
];

const INCOME_SOURCE_OPTIONS: DropdownOption[] = [
  { value: 'Business', label: 'Business', icon: Briefcase, iconColor: 'text-[#8b00cc]', badgeBg: 'bg-purple-50' },
  { value: 'Salary', label: 'Salary', icon: Briefcase, iconColor: 'text-indigo-600', badgeBg: 'bg-indigo-50' },
];

interface Comment {
  id: string;
  user: { name: string | null; image?: string | null };
  createdAt: string;
  text: string;
  adminReply?: string | null;
  adminReplyBy?: string | null;
  adminReplyRole?: string | null;
  adminReplyDate?: string | null;
}

interface InstallmentConfig {
  name: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  headerAccent: string;
  btnGradient: string;
  dropzoneBorder: string;
  dropzoneBg: string;
  iconBg: string;
  iconText: string;
  minAge: number;
  maxAge: number;
  ageNotice: string;
  acceptedIds: { label: string; note?: string }[];
  helperNotice?: string;
}

const DEFAULT_INSTALLMENT_CONFIG: InstallmentConfig = {
  name: 'Skyro',
  badgeBg: 'bg-blue-50',
  badgeText: 'text-blue-700',
  badgeBorder: 'border-blue-200',
  headerAccent: 'text-blue-600',
  btnGradient: 'from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 shadow-blue-500/25',
  dropzoneBorder: 'border-blue-200 hover:border-blue-500',
  dropzoneBg: 'bg-blue-50/20 hover:bg-blue-50/50',
  iconBg: 'bg-blue-100',
  iconText: 'text-blue-600',
  minAge: 18,
  maxAge: 70,
  ageNotice: 'Skyro accepts installment applications for applicants aged 18 to 70.',
  acceptedIds: [
    { label: 'PhilSys ID (National ID)' },
    { label: 'UMID' },
    { label: 'PRC ID' },
    { label: 'SSS ID' },
    { label: "Driver's License" },
    { label: 'Passport' },
    { label: 'Postal ID' },
  ],
  helperNotice: undefined,
};

const INSTALLMENT_CONFIGS: Record<string, InstallmentConfig> = {
  Skyro: DEFAULT_INSTALLMENT_CONFIG,
  'Home Credit': {
    name: 'Home Credit',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-700',
    badgeBorder: 'border-rose-200',
    headerAccent: 'text-rose-600',
    btnGradient: 'from-rose-600 via-red-600 to-red-700 hover:from-rose-700 hover:to-red-800 shadow-rose-500/25',
    dropzoneBorder: 'border-rose-200 hover:border-rose-500',
    dropzoneBg: 'bg-rose-50/20 hover:bg-rose-50/50',
    iconBg: 'bg-rose-100',
    iconText: 'text-rose-600',
    minAge: 18,
    maxAge: 68,
    ageNotice: 'Home Credit accepts installment applications for applicants aged 18 to 68.',
    acceptedIds: [
      { label: 'National ID' },
      { label: "Driver's License" },
      { label: 'PRC ID', note: 'with supporting details like brgy address' },
      { label: 'UMID ID' },
      { label: 'Postal ID' },
      { label: "Voter's ID" },
    ],
    helperNotice: 'For PRC ID, supporting details like Barangay address or proof of billing are required.',
  },
};

import { Suspense } from 'react';

function CustomerProductInfoContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  const urlBranch = searchParams.get('branch');
  const navigate = router.push;
  const [qty, setQty] = useState(1);
  const [newComment, setNewComment] = useState('');
  const [product, setProduct] = useState<any>(null);
  const [selectedBranch, setSelectedBranch] = useState<string>(urlBranch || 'Tagoloan');
  const [hasSelectedBranch, setHasSelectedBranch] = useState<boolean>(Boolean(urlBranch));
  const [loading, setLoading] = useState(true);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [selectedVariations, setSelectedVariations] = useState<Record<string, any>>({});
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isImageLightboxOpen, setIsImageLightboxOpen] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // Installment & Send Requirements States
  const [installmentProvider, setInstallmentProvider] = useState<string>('');
  const [isRequirementsModalOpen, setIsRequirementsModalOpen] = useState(false);
  const [reqName, setReqName] = useState('');
  const [reqAge, setReqAge] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqAddress, setReqAddress] = useState('');
  const [reqReferenceNo, setReqReferenceNo] = useState('');
  const [reqIncomeSource, setReqIncomeSource] = useState<string>('');
  const [reqSelectedIdType, setReqSelectedIdType] = useState<string>('');
  const [reqBranch, setReqBranch] = useState<string>('');
  const [reqIdFrontFile, setReqIdFrontFile] = useState<File | null>(null);
  const [reqIdFrontPreview, setReqIdFrontPreview] = useState<string | null>(null);
  const [reqIdBackFile, setReqIdBackFile] = useState<File | null>(null);
  const [reqIdBackPreview, setReqIdBackPreview] = useState<string | null>(null);
  const [expandedReqIdSide, setExpandedReqIdSide] = useState<'front' | 'back' | null>(null);
  const [isSubmittingReq, setIsSubmittingReq] = useState(false);
  const [reqSuccess, setReqSuccess] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const frontFileInputRef = useRef<HTMLInputElement>(null);
  const backFileInputRef = useRef<HTMLInputElement>(null);

  const activeInstallmentConfig: InstallmentConfig = (installmentProvider && INSTALLMENT_CONFIGS[installmentProvider])
    ? INSTALLMENT_CONFIGS[installmentProvider]!
    : DEFAULT_INSTALLMENT_CONFIG;

  const isAgeOutOfRange = useMemo(() => {
    if (!reqAge) return false;
    const a = parseInt(reqAge, 10);
    return isNaN(a) || a < activeInstallmentConfig.minAge || a > activeInstallmentConfig.maxAge;
  }, [reqAge, activeInstallmentConfig]);

  useEffect(() => {
    fetch('/api/profile')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          setUserProfile(data);
          if (data.name) setReqName(data.name);
          if (data.phone) setReqPhone(data.phone);
          if (data.dateOfBirth) {
            const birth = new Date(data.dateOfBirth);
            if (!isNaN(birth.getTime())) {
              const ageCalc = Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
              if (ageCalc >= 18) setReqAge(ageCalc.toString());
            }
          }
        }
      })
      .catch(() => { });
  }, []);

  const brandName = useMemo(() => {
    if (!product) return 'Graphix';
    return product.category?.name || product.name.split(' ')[0] || 'Graphix';
  }, [product]);

  useEffect(() => {
    if (!expandedReqIdSide) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedReqIdSide(null);
      } else if (
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
        reqIdFrontPreview &&
        reqIdBackPreview
      ) {
        setExpandedReqIdSide((prev) => (prev === 'front' ? 'back' : 'front'));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expandedReqIdSide, reqIdFrontPreview, reqIdBackPreview]);

  useEffect(() => {
    if (showSuccessModal || isRequirementsModalOpen) {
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
  }, [showSuccessModal, isRequirementsModalOpen]);

  const branchData = useMemo(() => {
    if (!product) return null;
    return product.branchAvailability?.[selectedBranch] || null;
  }, [product, selectedBranch]);

  const branchAvailabilityMap = product?.branchAvailability || {};
  const branchNames = useMemo(
    () => Array.from(new Set(['Tagoloan', 'Villanueva', 'Jasaan', ...Object.keys(branchAvailabilityMap)])),
    [branchAvailabilityMap]
  );

  const getBranchStockCount = (bName: string) => {
    const entry = branchAvailabilityMap[bName];
    if (entry && typeof entry.stock === 'number') return entry.stock;
    if ((product?.branch || 'Tagoloan').toLowerCase() === bName.toLowerCase()) {
      return typeof product?.stock === 'number' ? product.stock : 0;
    }
    return 0;
  };

  useEffect(() => {
    if (!product || !hasSelectedBranch) return;
    if (getBranchStockCount(selectedBranch) <= 0) {
      setHasSelectedBranch(false);
    }
  }, [product, hasSelectedBranch, selectedBranch]);

  const availableVariations = useMemo(() => {
    if (branchData && branchData.variations && branchData.variations.length > 0) {
      return branchData.variations;
    }
    if ((product?.branch || 'Tagoloan').toLowerCase() === selectedBranch.toLowerCase()) {
      return product?.variations || [];
    }
    return [];
  }, [branchData, product, selectedBranch]);

  const variationGroups = useMemo(() => {
    if (!availableVariations || availableVariations.length === 0) return null;
    return availableVariations.reduce((acc: any, curr: any) => {
      if (!acc[curr.type]) acc[curr.type] = [];
      acc[curr.type].push(curr);
      return acc;
    }, {});
  }, [availableVariations]);

  const selectedVariationsArray = Object.values(selectedVariations);
  const variantColorStock: Record<string, Record<string, number>> = branchData?.variantColorStock || {};

  const selectedStorageVar = useMemo(() => {
    const entry = Object.entries(selectedVariations).find(
      ([sec]) =>
        sec.toLowerCase() === 'storage' ||
        sec.toLowerCase() === 'unit' ||
        sec.toLowerCase() === 'option'
    );
    return entry ? entry[1] : null;
  }, [selectedVariations]);

  const selectedColorVar = useMemo(() => {
    const entry = Object.entries(selectedVariations).find(
      ([sec]) => sec.toLowerCase() === 'color'
    );
    return entry ? entry[1] : null;
  }, [selectedVariations]);

  const hasPerStorageColorMap = Object.keys(variantColorStock).length > 0;

  const getEffectiveOptionStock = (section: string, v: any): number => {
    if (section.toLowerCase() === 'color' && selectedStorageVar?.id && hasPerStorageColorMap) {
      const colorMap = variantColorStock[selectedStorageVar.id];
      const rawCount = colorMap ? (colorMap[(v.name || '').trim().toLowerCase()] ?? 0) : 0;
      return Math.min(selectedStorageVar.stock ?? rawCount, rawCount);
    }
    if (section.toLowerCase() !== 'color' && selectedColorVar && v?.id && hasPerStorageColorMap) {
      const colorMap = variantColorStock[v.id];
      const rawCount = colorMap ? (colorMap[(selectedColorVar.name || '').trim().toLowerCase()] ?? 0) : 0;
      return Math.min(v.stock ?? rawCount, rawCount);
    }
    return v.stock ?? 0;
  };

  // Auto-select when a section has exactly 1 in-stock option (e.g., 128 GB + Red)
  useEffect(() => {
    if (!variationGroups) return;
    setSelectedVariations((prev) => {
      let changed = false;
      const next = { ...prev };

      // First resolve non-color sections (Storage)
      const storageKey = Object.keys(variationGroups).find((k) => k.toLowerCase() !== 'color');
      if (storageKey) {
        const opts: any[] = variationGroups[storageKey] || [];
        const inStockOpts = opts.filter((o) => (o.stock ?? 0) > 0);
        const currentSel = next[storageKey];
        if (currentSel && !opts.some((o) => o.id === currentSel.id && (o.stock ?? 0) > 0)) {
          delete next[storageKey];
          changed = true;
        }
        if (!next[storageKey] && inStockOpts.length === 1) {
          next[storageKey] = inStockOpts[0];
          changed = true;
        }
      }

      // Next resolve Color strictly based on selected storage
      const colorKey = Object.keys(variationGroups).find((k) => k.toLowerCase() === 'color');
      if (colorKey) {
        const colorOpts: any[] = variationGroups[colorKey] || [];
        const activeStorage = storageKey ? next[storageKey] : null;
        const colorMap = activeStorage?.id ? variantColorStock[activeStorage.id] : null;
        const getColorCount = (c: any) => {
          if (activeStorage?.id && hasPerStorageColorMap) {
            const raw = colorMap ? (colorMap[(c.name || '').trim().toLowerCase()] ?? 0) : 0;
            return Math.min(activeStorage.stock ?? raw, raw);
          }
          return c.stock ?? 0;
        };

        const inStockColors = colorOpts.filter((c) => getColorCount(c) > 0);
        const currentColor = next[colorKey];
        if (currentColor && getColorCount(currentColor) <= 0) {
          delete next[colorKey];
          changed = true;
        }
        if (!next[colorKey] && inStockColors.length === 1 && (!storageKey || Boolean(activeStorage))) {
          next[colorKey] = inStockColors[0];
          changed = true;
        }
      }

      return changed ? next : prev;
    });
  }, [variationGroups, branchData, hasPerStorageColorMap]);

  const currentPrice = selectedVariationsArray.length > 0
    ? selectedVariationsArray.reduce((acc, v) => acc + (v.price > 0 ? v.price : 0), 0) || (branchData?.price || product?.price)
    : (branchData?.price || product?.price);

  const currentStock = useMemo(() => {
    if (!product) return 0;
    if (selectedVariationsArray.length > 0) {
      const selectedColorEntry = Object.entries(selectedVariations).find(
        ([sec]) => sec.toLowerCase() === 'color'
      );
      if (selectedStorageVar?.id && selectedColorEntry) {
        const colorMap = variantColorStock[selectedStorageVar.id];
        if (colorMap && Object.keys(colorMap).length > 0) {
          const exactPairCount = colorMap[(selectedColorEntry[1]?.name || '').trim().toLowerCase()] ?? 0;
          return Math.min(selectedStorageVar.stock ?? exactPairCount, exactPairCount);
        }
      }
      return Math.min(...selectedVariationsArray.map(v => v.stock));
    }
    if (branchData !== null && branchData !== undefined) {
      return branchData.stock;
    }
    if ((product.branch || 'Tagoloan').toLowerCase() === selectedBranch.toLowerCase()) {
      return product.stock;
    }
    return 0;
  }, [product, branchData, selectedBranch, selectedVariations, selectedVariationsArray, selectedStorageVar, variantColorStock]);

  // Clamp quantity automatically whenever the selected variant's available stock changes
  useEffect(() => {
    if (currentStock > 0 && qty > currentStock) {
      setQty(currentStock);
    } else if (currentStock > 0 && qty < 1) {
      setQty(1);
    }
  }, [currentStock, qty]);

  const targetDeviceId = branchData?.deviceId || product?.id;
  const requiredSections = variationGroups
    ? Object.entries(variationGroups)
      .filter(([sec, opts]: [string, any]) =>
        Array.isArray(opts) && opts.some((opt) => getEffectiveOptionStock(sec, opt) > 0)
      )
      .map(([sec]) => sec)
    : [];
  const hasSelectedAllSections = requiredSections.every((sec) => Boolean(selectedVariations[sec]));

  const handleAddToCart = async () => {
    if (!product || currentStock === 0 || !hasSelectedAllSections) return;
    setIsAddingToCart(true);
    try {
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: targetDeviceId,
          quantity: qty,
          variations: selectedVariationsArray.length > 0 ? JSON.stringify(selectedVariationsArray) : null
        })
      });
      if (res.ok) {
        window.dispatchEvent(new Event('cartUpdated'));
        setShowSuccessModal(true);
        setTimeout(() => setShowSuccessModal(false), 3000);
      } else {
        alert('Failed to add to cart.');
      }
    } catch (err) {
      console.error(err);
      alert('Error adding to cart.');
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleFrontFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setReqIdFrontFile(file);
      if (reqIdFrontPreview) {
        URL.revokeObjectURL(reqIdFrontPreview);
      }
      setReqIdFrontPreview(URL.createObjectURL(file));
      setReqError(null);
    }
  };

  const handleBackFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setReqIdBackFile(file);
      if (reqIdBackPreview) {
        URL.revokeObjectURL(reqIdBackPreview);
      }
      setReqIdBackPreview(URL.createObjectURL(file));
      setReqError(null);
    }
  };

  const handleResetReqForm = () => {
    setReqIdFrontFile(null);
    if (reqIdFrontPreview) {
      URL.revokeObjectURL(reqIdFrontPreview);
      setReqIdFrontPreview(null);
    }
    setReqIdBackFile(null);
    if (reqIdBackPreview) {
      URL.revokeObjectURL(reqIdBackPreview);
      setReqIdBackPreview(null);
    }
    setReqSelectedIdType('');
    setReqBranch('');
    setReqIncomeSource('');
    setReqAddress('');
    setReqReferenceNo('');
    setExpandedReqIdSide(null);
    setReqSuccess(false);
    setReqError(null);
    setIsRequirementsModalOpen(false);
  };

  const handleSubmitRequirements = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError(null);

    if (!reqBranch) {
      setReqError('Please choose a pickup branch before submitting your installment requirements.');
      return;
    }
    if (getBranchStockCount(reqBranch) <= 0) {
      setReqError(`${reqBranch} Branch is currently out of stock. Please choose an available branch.`);
      return;
    }

    if (!reqIdFrontFile) {
      setReqError('Please upload the FRONT side of your valid ID.');
      return;
    }
    if (!reqIdBackFile) {
      setReqError('Please upload the BACK side of your valid ID.');
      return;
    }
    if (!reqName.trim()) {
      setReqError('Please enter your full legal name.');
      return;
    }
    if (!reqAddress.trim()) {
      setReqError('Please enter your Home Address based on your submitted valid ID.');
      return;
    }
    const ageNum = parseInt(reqAge, 10);
    if (!ageNum || ageNum < activeInstallmentConfig.minAge || ageNum > activeInstallmentConfig.maxAge) {
      setReqError(`${activeInstallmentConfig.name} installment requires applicant age to be between ${activeInstallmentConfig.minAge} and ${activeInstallmentConfig.maxAge} years old.`);
      return;
    }
    if (!reqPhone.trim()) {
      setReqError('Please provide your active phone number.');
      return;
    }
    if (!reqIncomeSource) {
      setReqError('Please select your source of income (Business or Salary).');
      return;
    }

    setIsSubmittingReq(true);
    try {
      // 1. Upload ID Images (Front & Back) with resilient Base64 fallback if server upload endpoint fails
      let validIdUrl = '';
      let validIdBackUrl = '';

      // Upload Front
      try {
        const formData = new FormData();
        formData.append('file', reqIdFrontFile);
        formData.append('folder', 'installment-ids');

        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          validIdUrl = uploadData.url;
        }
      } catch (uploadFetchErr) {
        console.warn("Front upload attempt failed, falling back to local encoding:", uploadFetchErr);
      }

      if (!validIdUrl) {
        validIdUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error('Failed to process Front Valid ID image.'));
          reader.readAsDataURL(reqIdFrontFile);
        });
      }

      // Upload Back
      try {
        const formData = new FormData();
        formData.append('file', reqIdBackFile);
        formData.append('folder', 'installment-ids');

        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          validIdBackUrl = uploadData.url;
        }
      } catch (uploadFetchErr) {
        console.warn("Back upload attempt failed, falling back to local encoding:", uploadFetchErr);
      }

      if (!validIdBackUrl) {
        validIdBackUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error('Failed to process Back Valid ID image.'));
          reader.readAsDataURL(reqIdBackFile);
        });
      }

      // 2. Submit Application
      const reqDeviceId = branchAvailabilityMap[reqBranch]?.deviceId || product?.id;
      const appRes = await fetch('/api/customer/installment-requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: reqName.trim(),
          age: ageNum,
          phone: reqPhone.trim(),
          address: reqAddress.trim(),
          referenceNo: reqReferenceNo.trim() || undefined,
          validIdUrl,
          validIdBackUrl,
          provider: installmentProvider,
          deviceId: reqDeviceId,
          deviceName: product?.name || 'Selected Device',
          branch: reqBranch,
          idType: reqSelectedIdType || undefined,
          incomeSource: reqIncomeSource,
        }),
      });

      const appData = await appRes.json();
      if (!appRes.ok) {
        throw new Error(appData.error || 'Failed to submit requirements.');
      }

      setReqSuccess(true);
    } catch (err: any) {
      console.error("Installment submission error:", err);
      setReqError(err.message || 'An unexpected error occurred while submitting.');
    } finally {
      setIsSubmittingReq(false);
    }
  };

  useEffect(() => {
    if (id) {
      Promise.all([
        fetch(`/api/devices/${id}`, { cache: 'no-store' }).then(res => res.json()),
        fetch(`/api/devices/${id}/reviews`, { cache: 'no-store' }).then(res => res.json())
      ])
        .then(([productData, reviewsData]) => {
          setProduct(productData);
          if (urlBranch) {
            setSelectedBranch(urlBranch);
            setHasSelectedBranch(true);
          } else if (productData.branch) {
            setSelectedBranch(productData.branch);
          }
          if (Array.isArray(reviewsData)) {
            setComments(reviewsData);
          }
          setLoading(false);
        })
        .catch(err => {
          console.error(err);
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, [id]);

  const [comments, setComments] = useState<Comment[]>([]);

  const updateQty = (change: number) => {
    if (!product || currentStock <= 0) return;
    setQty(prev => Math.min(Math.max(1, prev + change), currentStock));
  };

  const galleryImages = useMemo<string[]>(() => {
    const imgs = Array.isArray(product?.images) ? product.images.filter(Boolean) : [];
    if (imgs.length > 0) return imgs;
    if (product?.image) return [product.image];
    return [];
  }, [product]);

  const handlePrevImage = () => {
    if (galleryImages.length > 1) {
      setActiveImageIndex((prev) => (prev <= 0 ? galleryImages.length - 1 : prev - 1));
    }
  };

  const handleNextImage = () => {
    if (galleryImages.length > 1) {
      setActiveImageIndex((prev) => (prev >= galleryImages.length - 1 ? 0 : prev + 1));
    }
  };

  useEffect(() => {
    if (!isImageLightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsImageLightboxOpen(false);
      } else if (e.key === 'ArrowLeft' && galleryImages.length > 1) {
        setActiveImageIndex((prev) => (prev <= 0 ? galleryImages.length - 1 : prev - 1));
      } else if (e.key === 'ArrowRight' && galleryImages.length > 1) {
        setActiveImageIndex((prev) => (prev >= galleryImages.length - 1 ? 0 : prev + 1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isImageLightboxOpen, galleryImages.length]);

  const handlePostComment = async () => {
    if (!newComment.trim() || !id) return;
    try {
      const res = await fetch(`/api/devices/${id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: newComment })
      });
      if (res.ok) {
        const comment = await res.json();
        setComments([comment, ...comments]);
        setNewComment('');
      } else {
        const errorData = await res.json();
        alert(errorData.error || 'Failed to post review');
      }
    } catch (err) {
      console.error('Error posting review:', err);
      alert('An error occurred while posting your review.');
    }
  };

  if (loading) {
    return (
      <main className="flex-1 p-6 md:p-10 font-['Inter'] flex justify-center items-center bg-[#f8fafc]">
        <div className="flex flex-col items-center gap-4">
          <FadeArc className="w-16 h-16 text-[#8b00cc]" />
          <span className="text-gray-500 font-extrabold tracking-wide">Loading Product Details...</span>
        </div>
      </main>
    );
  }

  if (!product || product.error) {
    return (
      <main className="flex-1 p-6 md:p-10 font-['Inter'] flex flex-col justify-center items-center gap-6 bg-[#f8fafc]">
        <div className="bg-red-50 border border-red-200 p-8 rounded-3xl text-center max-w-md shadow-sm">
          <h3 className="text-red-700 font-extrabold text-2xl m-0 mb-2">Device Not Found</h3>
          <p className="text-gray-600 font-medium m-0">The requested device details could not be loaded. It may have been removed or is currently unavailable.</p>
        </div>
        <button
          onClick={() => navigate('/customer/products')}
          className="px-8 py-3.5 bg-[#bd00ff] hover:bg-[#9c00d6] text-white rounded-xl border-none cursor-pointer font-extrabold shadow-lg shadow-purple-500/20 transition-all active:scale-95"
        >
          Back to Products
        </button>
      </main>
    );
  }

  return (
    <div className="flex-1 p-4 sm:p-6 md:p-10 font-['Inter'] flex justify-center bg-[#fbfaff]">
      <div className="w-full max-w-5xl flex flex-col gap-6">

        {/* Header Options */}
        <div className="flex items-center gap-3.5">
          <button
            onClick={() => navigate('/customer/products')}
            className="w-10 h-10 rounded-2xl bg-white hover:bg-purple-50 border border-purple-100/80 hover:border-purple-300 text-gray-700 hover:text-[#8b00cc] transition-all flex items-center justify-center cursor-pointer shadow-xs active:scale-95"
            title="Back to products"
          >
            <ChevronLeft size={20} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col">
            <span className="text-[10px] font-black text-[#8b00cc] tracking-widest uppercase">Customer Portal</span>
            <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight m-0">Product Details</h2>
          </div>
        </div>

        {/* Product Details Section Card */}
        <section className="bg-white rounded-3xl p-6 md:p-10 shadow-sm border border-purple-100/90 flex flex-col gap-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-start">

            {/* Gallery Left Component */}
            <div className="flex flex-col gap-4 w-full">
              <div
                onClick={() => galleryImages.length > 0 && setIsImageLightboxOpen(true)}
                className={`w-full aspect-[4/3] bg-gradient-to-br from-purple-50/20 via-white to-gray-50/50 rounded-3xl flex justify-center items-center p-6 border border-purple-100/80 relative group/gallery overflow-hidden shadow-xs ${galleryImages.length > 0 ? 'cursor-zoom-in' : ''}`}
              >
                {galleryImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePrevImage();
                      }}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/95 hover:bg-white rounded-full shadow-md flex items-center justify-center text-gray-700 hover:text-[#8b00cc] transition-all opacity-0 group-hover/gallery:opacity-100 border border-purple-100 cursor-pointer z-10 hover:scale-105 active:scale-95"
                      title="Previous Image"
                    >
                      <ChevronLeft size={20} strokeWidth={2.5} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNextImage();
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/95 hover:bg-white rounded-full shadow-md flex items-center justify-center text-gray-700 hover:text-[#8b00cc] transition-all opacity-0 group-hover/gallery:opacity-100 border border-purple-100 cursor-pointer z-10 hover:scale-105 active:scale-95"
                      title="Next Image"
                    >
                      <ChevronRight size={20} strokeWidth={2.5} />
                    </button>
                  </>
                )}
                {(product.isPreOwned || (product.name || '').toLowerCase().includes('pre-owned') || (product.name || '').toLowerCase().includes('pre owned')) ? (
                  <span className="absolute top-3.5 left-3.5 bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-black px-3 py-0.8 rounded-full shadow-xs uppercase tracking-wider z-10">
                    PRE-OWNED
                  </span>
                ) : (
                  <span className="absolute top-3.5 left-3.5 bg-emerald-50 text-emerald-800 border border-emerald-300 text-[10px] font-black px-3 py-0.8 rounded-full shadow-xs uppercase tracking-wider z-10">
                    NEW
                  </span>
                )}
                {galleryImages.length > 0 && (
                  <span className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 bg-black/60 backdrop-blur-xs text-white text-[10px] font-bold px-2.5 py-1 rounded-full opacity-0 group-hover/gallery:opacity-100 transition-opacity pointer-events-none z-10">
                    <ZoomIn size={12} />
                    Click to view full size
                  </span>
                )}
                {galleryImages.length > 0 ? (
                  <img
                    src={galleryImages[activeImageIndex] || galleryImages[0]}
                    alt={product.name}
                    className="w-full h-full object-contain mix-blend-multiply transition-all duration-300 group-hover/gallery:scale-[1.03]"
                  />
                ) : (
                  <div className="w-full h-full bg-gray-100 rounded-2xl flex items-center justify-center text-gray-400 font-extrabold">No Image Provided</div>
                )}
              </div>
              {galleryImages.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto py-1 scrollbar-thin justify-center w-full">
                  {galleryImages.map((img: string, idx: number) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      className={`shrink-0 w-16 h-16 rounded-xl border-2 overflow-hidden bg-white ${activeImageIndex === idx ? 'border-[#8b00cc] shadow-md shadow-purple-500/15 scale-95' : 'border-gray-200/80 opacity-70'} transition-all hover:border-[#8b00cc] hover:opacity-100 p-1 cursor-pointer hover:scale-95`}
                    >
                      <img src={img} alt={`Preview ${idx + 1}`} className="w-full h-full object-contain mix-blend-multiply" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Meta Info Right */}
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2.5">
                <h3 className="text-2xl sm:text-3xl font-black text-gray-950 border-none m-0 tracking-tight leading-snug">{product.name}</h3>

                {/* Condition, Stock & Installment Row */}
                <div className="flex flex-wrap items-center gap-2.5 mt-0.5">
                  {hasSelectedBranch && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.8 rounded-full text-[11px] font-black uppercase tracking-wider bg-purple-50 text-[#8b00cc] border border-purple-200">
                      <MapPin size={11} className="text-[#8b00cc]" />
                      {selectedBranch} Branch
                    </span>
                  )}

                  {/* Product Condition Display */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-black text-gray-500 uppercase tracking-wider">
                      Condition:
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.8 rounded-full text-[11px] font-black uppercase tracking-wider ${product.isPreOwned || (product.name || '').toLowerCase().includes('pre-owned') || (product.name || '').toLowerCase().includes('pre owned')
                        ? 'bg-amber-50 text-amber-900 border border-amber-300'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                      }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${product.isPreOwned || (product.name || '').toLowerCase().includes('pre-owned') || (product.name || '').toLowerCase().includes('pre owned')
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                        }`} />
                      {product.isPreOwned || (product.name || '').toLowerCase().includes('pre-owned') || (product.name || '').toLowerCase().includes('pre owned')
                        ? 'Pre-Owned'
                        : 'Brand New'}
                    </span>
                  </div>

                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.8 rounded-full text-[11px] font-black uppercase tracking-wider transition-all ${!hasSelectedBranch ? 'bg-amber-50 text-amber-800 border border-amber-200 shadow-2xs' : currentStock > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs' : 'bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${!hasSelectedBranch ? 'bg-amber-500' : currentStock > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                    {!hasSelectedBranch ? 'Select a Branch Below' : currentStock > 0 ? `Available (${currentStock} in stock)` : 'Out of Stock'}
                  </span>

                  {/* Installment Provider Dropdown (Skyro / Home Credit) */}
                  <CustomDropdown
                    value={installmentProvider}
                    onChange={(val) => {
                      setInstallmentProvider(val);
                      setReqSelectedIdType('');
                    }}
                    options={INSTALLMENT_PROVIDER_OPTIONS}
                    size="sm"
                    variant="rounded"
                    className="!w-auto min-w-[172px]"
                    buttonClassName="!h-[32px] !rounded-xl !border !border-purple-200 hover:!border-[#8b00cc] !bg-purple-50/70 hover:!bg-purple-50 !px-2.5 shadow-2xs"
                    menuClassName="min-w-[195px]"
                  />

                  {/* Send Requirements Button (Locked until Skyro or Home Credit is chosen) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (installmentProvider) {
                        const isPageBranchValid = hasSelectedBranch && getBranchStockCount(selectedBranch) > 0;
                        setReqBranch(isPageBranchValid ? selectedBranch : '');
                        setReqError(null);
                        setReqSuccess(false);
                        setIsRequirementsModalOpen(true);
                      }
                    }}
                    disabled={!installmentProvider}
                    title={!installmentProvider ? "Select Skyro or Home Credit to unlock" : `Submit ${installmentProvider} installment requirements`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all border ${installmentProvider
                        ? installmentProvider === 'Skyro'
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-transparent shadow-xs hover:shadow-md hover:scale-[1.02] active:scale-95 cursor-pointer animate-in fade-in'
                          : 'bg-gradient-to-r from-rose-600 to-red-600 text-white border-transparent shadow-xs hover:shadow-md hover:scale-[1.02] active:scale-95 cursor-pointer animate-in fade-in'
                        : 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-60'
                      }`}
                  >
                    {installmentProvider ? <FileText size={13} strokeWidth={2.5} /> : <Lock size={12} />}
                    <span>Send {installmentProvider ? `${installmentProvider} Req.` : 'Requirements'}</span>
                  </button>
                </div>
              </div>

              {/* Dynamic Price Box */}
              {(() => {
                const now = new Date();
                const discountPercent = branchData?.discount !== undefined ? branchData.discount : (product?.discount || 0);
                const discountStartDate = branchData?.discountStartDate !== undefined ? branchData.discountStartDate : product?.discountStartDate;
                const discountEndDate = branchData?.discountEndDate !== undefined ? branchData.discountEndDate : product?.discountEndDate;

                const isDiscountActive = Boolean(
                  discountPercent > 0 &&
                  (!discountStartDate || new Date(discountStartDate) <= now) &&
                  (!discountEndDate || new Date(discountEndDate) >= now)
                );

                const unitRawPrice = currentPrice || 0;
                const unitDiscountedPrice = isDiscountActive ? (unitRawPrice * (1 - discountPercent / 100)) : unitRawPrice;

                const totalRawPrice = unitRawPrice * qty;
                const totalDiscountedPrice = unitDiscountedPrice * qty;
                const totalSavings = isDiscountActive ? ((unitRawPrice * discountPercent / 100) * qty) : 0;

                return (
                  <div className="flex flex-col gap-1 p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-purple-50/70 via-indigo-50/30 to-purple-50/40 border border-purple-100 shadow-xs w-full">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black text-[#8b00cc] uppercase tracking-widest">Special Portal Price</span>
                      {isDiscountActive && (
                        <span className="bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-xs">
                          {discountPercent}% OFF
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <div className="flex items-baseline text-[#8b00cc]">
                        <span className="text-xl sm:text-2xl font-black mr-0.5">₱</span>
                        <span className="text-3xl sm:text-4xl font-black tracking-tight">{totalDiscountedPrice?.toLocaleString()}</span>
                      </div>
                      {isDiscountActive && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm text-gray-400 line-through font-semibold">
                            ₱ {totalRawPrice?.toLocaleString()}
                          </span>
                          <span className="text-[10px] font-black text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                            Save ₱ {totalSavings.toLocaleString()}
                          </span>
                        </div>
                      )}
                    </div>
                    {isDiscountActive && discountEndDate && (
                      <div className="mt-1.5 pt-1.5 border-t border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs text-amber-900 font-bold bg-amber-50/80 p-2 rounded-xl border border-amber-200/60">
                        <div className="flex items-center gap-1.5">
                          <Clock size={13} className="text-amber-700 shrink-0" />
                          <span className="text-[11px]">Sale Ends {new Date(discountEndDate).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[9px] uppercase tracking-wider text-purple-900 font-black">Ends in:</span>
                          <CountdownTimer targetDate={discountEndDate} format="short" className="text-rose-700 font-black text-xs" />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="flex flex-col gap-4">
                {/* STEP 1: Select Pickup Branch (Required before Variations) */}
                {(() => {
                  return (
                    <div className={`flex flex-col gap-2.5 p-3.5 sm:p-4 rounded-2xl border transition-all ${!hasSelectedBranch
                        ? 'bg-purple-50/50 border-[#8b00cc]/40 ring-2 ring-purple-100'
                        : 'bg-white border-purple-100'
                      }`}>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full bg-[#8b00cc] text-white text-[10px] font-black inline-flex items-center justify-center">
                            1
                          </span>
                          <MapPin size={13} className="text-[#8b00cc]" />
                          Choose Pickup Branch
                        </span>
                        {!hasSelectedBranch ? (
                          <span className="text-[10px] font-extrabold text-[#8b00cc] bg-purple-100 px-2 py-0.5 rounded-full">
                            Required first
                          </span>
                        ) : (
                          <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <CheckCircle size={11} />
                            {selectedBranch} selected
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {branchNames.map((bName) => {
                          const bStock = getBranchStockCount(bName);
                          const isOutOfStock = bStock <= 0;
                          const isChosen = !isOutOfStock && hasSelectedBranch && selectedBranch.toLowerCase() === bName.toLowerCase();
                          return (
                            <button
                              key={bName}
                              type="button"
                              disabled={isOutOfStock}
                              aria-disabled={isOutOfStock}
                              title={isOutOfStock ? `${bName} Branch is currently out of stock` : `Select ${bName} Branch`}
                              onClick={() => {
                                if (isOutOfStock) return;
                                setSelectedBranch(bName);
                                setHasSelectedBranch(true);
                                setSelectedVariations({});
                                setQty(1);
                              }}
                              className={`p-2.5 rounded-xl border text-left transition-all flex flex-col gap-0.5 ${
                                isOutOfStock
                                  ? 'border-gray-200 bg-gray-50/80 text-gray-400 opacity-60 cursor-not-allowed'
                                  : isChosen
                                    ? 'border-[#8b00cc] bg-gradient-to-r from-[#8b00cc] to-[#9d00e6] text-white shadow-sm shadow-purple-500/20 cursor-pointer'
                                    : 'border-gray-200 bg-white hover:border-purple-400 text-gray-800 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-black truncate">{bName}</span>
                                {isChosen && <CheckCircle size={13} className="text-white shrink-0" />}
                              </div>
                              <span className={`text-[10px] font-bold ${
                                isOutOfStock
                                  ? 'text-rose-500'
                                  : isChosen
                                    ? 'text-purple-100'
                                    : 'text-emerald-600'
                              }`}>
                                {bStock > 0 ? `${bStock} in stock` : 'Out of stock'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* STEP 2: Variation Controls (Locked until Branch is chosen) */}
                {variationGroups && (
                  <div className={`flex flex-col gap-3.5 border-t border-b border-purple-100/70 py-3.5 transition-all ${!hasSelectedBranch ? 'opacity-55 select-none' : ''
                    }`}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-black text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                        <span className={`w-5 h-5 rounded-full text-[10px] font-black inline-flex items-center justify-center ${hasSelectedBranch ? 'bg-[#8b00cc] text-white' : 'bg-gray-200 text-gray-500'
                          }`}>
                          2
                        </span>
                        Select Variations
                      </span>
                      {!hasSelectedBranch && (
                        <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                          <Lock size={11} />
                          Select a branch above to unlock
                        </span>
                      )}
                    </div>
                    {Object.entries(variationGroups).map(([section, vars]: [string, any]) => {
                      const isStorageSection = section.toLowerCase() !== 'color';
                      const parsedItems = isStorageSection
                        ? (vars as any[]).map((v: any) => ({
                            v,
                            parsed: parseRamStorageLabel(v.name),
                          }))
                        : [];
                      const hasRamVariants =
                        isStorageSection && parsedItems.some((item) => Boolean(item.parsed.ram));

                      if (hasRamVariants) {
                        const colorKey = Object.keys(variationGroups || {}).find(
                          (k) => k.toLowerCase() === 'color'
                        );

                        const applyStorageSelection = (targetVar: any | null) => {
                          setSelectedVariations((prev) => {
                            const updated = { ...prev };
                            if (!targetVar) {
                              delete updated[section];
                            } else {
                              updated[section] = targetVar;
                              if (hasPerStorageColorMap && colorKey) {
                                const cMap = variantColorStock[targetVar.id];
                                if (updated[colorKey]) {
                                  const cCount = cMap
                                    ? (cMap[(updated[colorKey].name || '').trim().toLowerCase()] ?? 0)
                                    : 0;
                                  if (cCount <= 0) delete updated[colorKey];
                                }
                                if (!updated[colorKey] && cMap) {
                                  const colorOpts: any[] = variationGroups[colorKey] || [];
                                  const availColors = colorOpts.filter(
                                    (co) => (cMap[(co.name || '').trim().toLowerCase()] ?? 0) > 0
                                  );
                                  if (availColors.length === 1) {
                                    updated[colorKey] = availColors[0];
                                  }
                                }
                              }
                            }
                            return updated;
                          });
                          setQty(1);
                        };

                        const currentVar = selectedVariations[section];
                        const currentParsed = currentVar
                          ? parseRamStorageLabel(currentVar.name)
                          : { ram: '', storage: '' };

                        // Ordered unique RAM options
                        const uniqueRams = Array.from(
                          new Set(parsedItems.map((item) => item.parsed.ram))
                        ).sort((a, b) => getRamCapacityGb(a) - getRamCapacityGb(b));

                        // Ordered unique Storage options
                        const uniqueStorages = Array.from(
                          new Set(parsedItems.map((item) => item.parsed.storage))
                        ).sort((a, b) => getStorageCapacityGb(a) - getStorageCapacityGb(b));

                        const ramDropdownOptions: DropdownOption[] = uniqueRams.map((ramVal) => {
                          const matching = parsedItems.filter((item) => item.parsed.ram === ramVal);
                          const totalStock = matching.reduce(
                            (sum, item) => sum + Math.max(0, getEffectiveOptionStock(section, item.v)),
                            0
                          );
                          return {
                            value: ramVal || '__NONE__',
                            label: ramVal || 'Standard',
                            sublabel: totalStock > 0 ? `${totalStock} in stock` : 'Out of stock',
                            disabled: totalStock === 0,
                          };
                        });

                        const storageDropdownOptions: DropdownOption[] = uniqueStorages.map((storageVal) => {
                          const matched = currentVar
                            ? parsedItems.find(
                                (item) =>
                                  item.parsed.ram === currentParsed.ram &&
                                  item.parsed.storage === storageVal
                              )
                            : parsedItems.find((item) => item.parsed.storage === storageVal);

                          if (!matched) {
                            return {
                              value: storageVal,
                              label: storageVal,
                              sublabel: currentParsed.ram
                                ? `Unavailable for ${currentParsed.ram}`
                                : 'Unavailable',
                              disabled: true,
                            };
                          }
                          const st = getEffectiveOptionStock(section, matched.v);
                          return {
                            value: storageVal,
                            label: storageVal,
                            sublabel: st > 0 ? `${st} in stock • ₱${Number(matched.v.price || 0).toLocaleString()}` : 'Out of stock',
                            disabled: st === 0,
                          };
                        });

                        return (
                          <div key={section} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="flex flex-col gap-1.5">
                              <span className="text-[11px] font-black text-gray-400 uppercase tracking-wider">
                                RAM:
                              </span>
                              <CustomDropdown
                                value={currentVar ? (currentParsed.ram || '__NONE__') : ''}
                                onChange={(val) => {
                                  if (!hasSelectedBranch) return;
                                  const targetRam = val === '__NONE__' ? '' : val;
                                  const candidates = parsedItems
                                    .filter((item) => item.parsed.ram === targetRam)
                                    .sort((a, b) => compareRamStorage(a.v.name, b.v.name));
                                  const sameStorage = currentParsed.storage
                                    ? candidates.find(
                                        (c) =>
                                          c.parsed.storage === currentParsed.storage &&
                                          getEffectiveOptionStock(section, c.v) > 0
                                      )
                                    : null;
                                  const firstInStock = candidates.find(
                                    (c) => getEffectiveOptionStock(section, c.v) > 0
                                  );
                                  applyStorageSelection(sameStorage?.v || firstInStock?.v || candidates[0]?.v || null);
                                }}
                                options={ramDropdownOptions}
                                placeholder="Select RAM"
                                disabled={!hasSelectedBranch}
                                className="w-full sm:w-full"
                                buttonClassName="border border-gray-200 bg-white hover:border-purple-400 rounded-xl"
                              />
                            </div>

                            <div className="flex flex-col gap-1.5">
                              <span className="text-[11px] font-black text-gray-400 uppercase tracking-wider">
                                Storage:
                              </span>
                              <CustomDropdown
                                value={currentVar ? currentParsed.storage : ''}
                                onChange={(storageVal) => {
                                  if (!hasSelectedBranch) return;
                                  const exactMatch = currentVar
                                    ? parsedItems.find(
                                        (item) =>
                                          item.parsed.ram === currentParsed.ram &&
                                          item.parsed.storage === storageVal
                                      )
                                    : parsedItems
                                        .filter((item) => item.parsed.storage === storageVal)
                                        .sort((a, b) => compareRamStorage(a.v.name, b.v.name))[0];
                                  applyStorageSelection(exactMatch?.v || null);
                                }}
                                options={storageDropdownOptions}
                                placeholder="Select Storage"
                                disabled={!hasSelectedBranch}
                                className="w-full sm:w-full"
                                buttonClassName="border border-gray-200 bg-white hover:border-purple-400 rounded-xl"
                              />
                            </div>
                          </div>
                        );
                      }

                      return (
                      <div key={section} className="flex flex-col gap-2">
                        <span className="text-[11px] font-black text-gray-400 uppercase tracking-wider">{section}:</span>
                        <div className="flex flex-wrap gap-2">
                          {vars.map((v: any) => {
                            const isSelected = hasSelectedBranch && selectedVariations[section]?.id === v.id;
                            const effectiveStock = getEffectiveOptionStock(section, v);
                            return (
                              <button
                                key={v.id}
                                onClick={() => {
                                  if (!hasSelectedBranch) return;
                                  setSelectedVariations(prev => {
                                    const updated = { ...prev };
                                    if (updated[section]?.id === v.id) {
                                      delete updated[section];
                                    } else {
                                      updated[section] = v;
                                      // If Storage changed, strictly sync Color to the new Storage's available colors
                                      if (section.toLowerCase() !== 'color' && hasPerStorageColorMap) {
                                        const colorKey = Object.keys(variationGroups || {}).find((k) => k.toLowerCase() === 'color');
                                        if (colorKey) {
                                          const cMap = variantColorStock[v.id];
                                          if (updated[colorKey]) {
                                            const cCount = cMap ? (cMap[(updated[colorKey].name || '').trim().toLowerCase()] ?? 0) : 0;
                                            if (cCount <= 0) delete updated[colorKey];
                                          }
                                          if (!updated[colorKey] && cMap) {
                                            const colorOpts: any[] = variationGroups[colorKey] || [];
                                            const availColors = colorOpts.filter((co) => (cMap[(co.name || '').trim().toLowerCase()] ?? 0) > 0);
                                            if (availColors.length === 1) {
                                              updated[colorKey] = availColors[0];
                                            }
                                          }
                                        }
                                      }
                                      // If Color changed, clear any incompatible Storage selection
                                      if (section.toLowerCase() === 'color' && hasPerStorageColorMap) {
                                        const storageKey = Object.keys(variationGroups || {}).find((k) => k.toLowerCase() !== 'color');
                                        if (storageKey && updated[storageKey]?.id) {
                                          const cMap = variantColorStock[updated[storageKey].id];
                                          const sCount = cMap ? (cMap[(v.name || '').trim().toLowerCase()] ?? 0) : 0;
                                          if (sCount <= 0) delete updated[storageKey];
                                        }
                                      }
                                    }
                                    return updated;
                                  });
                                  setQty(1);
                                }}
                                disabled={!hasSelectedBranch || effectiveStock === 0}
                                className={`px-4 py-2 rounded-xl border font-black text-xs transition-all duration-200 inline-flex items-center gap-1.5 ${!hasSelectedBranch
                                    ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                                    : effectiveStock === 0
                                      ? 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed line-through'
                                      : isSelected
                                        ? 'border-[#8b00cc] bg-gradient-to-r from-[#8b00cc] to-[#9d00e6] text-white shadow-sm shadow-purple-500/20'
                                        : 'border-gray-200 bg-white text-gray-700 hover:border-purple-300 hover:text-[#8b00cc] cursor-pointer'
                                  }`}
                              >
                                <span>{v.name}</span>
                                {hasSelectedBranch && effectiveStock > 0 && (
                                  <span className={`text-[10px] font-bold ${isSelected ? 'text-purple-100' : 'text-gray-400'}`}>
                                    ({effectiveStock})
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}

                {/* Quantity Control */}
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-[11px] font-black text-gray-400 uppercase tracking-wider w-16">Quantity:</span>
                  <div className="flex items-center bg-gray-50 border border-gray-200/80 rounded-xl p-0.5 w-max">
                    <button
                      onClick={() => updateQty(-1)}
                      disabled={!hasSelectedBranch || qty <= 1 || currentStock <= 0}
                      className="w-8 h-8 rounded-lg bg-white border border-gray-200 text-gray-700 cursor-pointer hover:bg-gray-100 hover:text-black transition-all flex items-center justify-center shadow-2xs active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Minus size={14} strokeWidth={2.5} />
                    </button>
                    <span className="w-10 text-center font-black text-gray-900 text-sm">{qty}</span>
                    <button
                      onClick={() => updateQty(1)}
                      disabled={!hasSelectedBranch || qty >= currentStock || currentStock <= 0}
                      className="w-8 h-8 rounded-lg bg-white border border-gray-200 text-gray-700 cursor-pointer hover:bg-gray-100 hover:text-black transition-all flex items-center justify-center shadow-2xs active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Plus size={14} strokeWidth={2.5} />
                    </button>
                  </div>
                  <span className="text-[11px] font-bold text-gray-500">
                    {!hasSelectedBranch ? (
                      <span className="text-amber-700">Choose a branch first to see exact stock</span>
                    ) : selectedVariationsArray.length > 0 ? (
                      currentStock > 0 ? (
                        <span className="text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-lg">
                          {currentStock} available for {selectedVariationsArray.map((v) => v.name).join(' • ')}
                        </span>
                      ) : (
                        <span className="text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg">
                          Out of stock for selected option
                        </span>
                      )
                    ) : variationGroups ? (
                      <span className="text-gray-400">Select variant to see exact stock</span>
                    ) : (
                      <span className="text-gray-500">{currentStock} available</span>
                    )}
                  </span>
                </div>
              </div>

              {/* Purchase Call-To-Actions */}
              <div className="flex flex-col sm:flex-row items-center gap-2.5 mt-auto pt-4 border-t border-purple-100/70 w-full">
                <button
                  onClick={handleAddToCart}
                  disabled={!hasSelectedBranch || currentStock === 0 || !hasSelectedAllSections || isAddingToCart}
                  title={!hasSelectedBranch ? 'Select a branch first' : undefined}
                  className="w-full sm:flex-1 py-3 px-4 flex items-center justify-center gap-2 border-2 border-[#8b00cc] bg-purple-50/50 rounded-xl text-[#8b00cc] font-black text-xs sm:text-sm hover:bg-purple-100/60 transition-all cursor-pointer text-center disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] shadow-xs"
                >
                  <ShoppingCart size={18} strokeWidth={2.5} />
                  {isAddingToCart ? 'Adding...' : 'Add to Cart'}
                </button>
                <button
                  onClick={() => navigate(`/customer/payment?deviceId=${targetDeviceId}${selectedVariationsArray.length > 0 ? `&variationIds=${selectedVariationsArray.map(v => v.id).join(',')}` : ''}&quantity=${qty}`)}
                  disabled={!hasSelectedBranch || currentStock === 0 || !hasSelectedAllSections}
                  title={!hasSelectedBranch ? 'Select a branch first' : undefined}
                  className="w-full sm:flex-1 py-3 px-4 border-none bg-gradient-to-r from-[#8b00cc] via-[#9d00e6] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] rounded-xl text-white font-black text-xs sm:text-sm shadow-md shadow-purple-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer text-center disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
                >
                  Buy Now
                </button>
              </div>
            </div>
          </div>

          {/* Expandable Specifications Section */}
          {product.specs && (
            <div className="flex flex-col gap-3 pt-6 border-t border-purple-100/70">
              <h3 className="text-lg font-black text-gray-900 border-none m-0 tracking-tight">Technical Specifications</h3>
              <div className={`relative transition-all duration-300 ${!isDescriptionExpanded ? 'max-h-[120px] overflow-hidden' : ''}`}>
                <p className="text-gray-600 font-medium whitespace-pre-wrap m-0 leading-relaxed text-xs sm:text-sm">{product.specs}</p>
                {!isDescriptionExpanded && (
                  <div className="absolute bottom-0 left-0 right-0 h-14 bg-gradient-to-t from-white to-transparent pointer-events-none" />
                )}
              </div>
              <button
                onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                className="self-center px-4 py-1.5 border border-purple-200 hover:border-purple-400 text-[#8b00cc] font-extrabold text-xs bg-white rounded-full cursor-pointer hover:shadow-xs transition-all"
              >
                {isDescriptionExpanded ? 'Show Less Specs' : 'View Full Details'}
              </button>
            </div>
          )}
        </section>

        {/* Customer Reviews Section */}
        <section id="reviews" className="bg-white rounded-[2.5rem] p-6 md:p-10 shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-gray-100 mt-2">
          <h3 className="text-2xl font-black text-gray-900 border-none m-0 mb-6 tracking-tight">Customer Reviews ({comments.length})</h3>

          <div className="flex items-start gap-4 mb-8">
            <UserCircle2 size={46} className="text-[#4B0082] shrink-0" />
            <div className="flex-1 flex flex-col gap-3">
              {product.hasPurchased ? (
                <>
                  <textarea
                    value={newComment}
                    onChange={e => setNewComment(e.target.value)}
                    placeholder="Write your honest review about this product..."
                    className="w-full min-h-[110px] border-2 border-gray-100 focus:border-purple-300 rounded-2xl p-4 text-black outline-none font-['Inter'] font-medium resize-vertical transition-colors bg-gray-50/30"
                  />
                  <button
                    onClick={handlePostComment}
                    className="self-end px-7 py-3 bg-[#4B0082] hover:bg-[#3a0066] text-white font-extrabold rounded-xl transition-all cursor-pointer border-none shadow-md hover:shadow-lg active:scale-95"
                  >
                    Submit Review
                  </button>
                </>
              ) : (
                <div className="w-full bg-gray-50/50 border border-gray-200/80 rounded-2xl p-6 flex flex-col items-center justify-center text-center">
                  <p className="text-gray-500 font-bold m-0 text-sm">Only verified buyers who completed a purchase can submit a review.</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-5">
            {comments.map(comment => (
              <div key={comment.id} className="flex flex-col gap-3 p-5 bg-gray-50/60 rounded-2xl border border-gray-100 shadow-xs">
                {/* Customer Review Section */}
                <div className="flex items-start gap-4">
                  {comment.user?.image ? (
                    <img src={comment.user.image} alt={comment.user?.name || 'User'} className="w-11 h-11 rounded-full object-cover shrink-0 border border-gray-200" />
                  ) : (
                    <UserCircle2 size={44} className="text-gray-400 shrink-0" />
                  )}
                  <div className="flex flex-col gap-1.5 w-full">
                    <div className="flex justify-between items-center">
                      <span className="font-extrabold text-gray-900 text-base">{comment.user?.name || 'Anonymous'}</span>
                      <span className="text-gray-400 text-xs font-bold bg-white px-2.5 py-0.5 rounded-full border border-gray-100">{new Date(comment.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    </div>
                    <p className="text-gray-600 font-medium leading-relaxed m-0 text-sm whitespace-pre-wrap">{comment.text}</p>
                  </div>
                </div>

                {/* Graphix Admin / Super Admin Response */}
                {comment.adminReply && (
                  <div className="mt-1 ml-4 sm:ml-12 p-4 bg-gradient-to-r from-purple-50/90 to-fuchsia-50/40 rounded-2xl border-l-4 border-[#bd00ff] border-y border-r border-purple-100 shadow-xs flex flex-col gap-1.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span className="bg-gradient-to-r from-purple-600 to-[#bd00ff] text-white text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                          {comment.adminReplyRole || 'Admin'}
                        </span>
                        <span className="font-extrabold text-gray-900 text-xs sm:text-sm">
                          Graphix {comment.adminReplyRole || 'Admin'} Response
                        </span>
                      </div>
                      {comment.adminReplyDate && (
                        <span className="text-gray-400 text-[11px] font-semibold bg-white/80 px-2 py-0.5 rounded-full border border-purple-100/60">
                          {new Date(comment.adminReplyDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      )}
                    </div>
                    <p className="text-gray-700 font-medium leading-relaxed m-0 text-xs sm:text-sm whitespace-pre-wrap">
                      {comment.adminReply}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>

        </section>

      </div>

      {/* Add to Cart Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200 overscroll-contain" onWheel={(e) => e.stopPropagation()}>
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center gap-4 animate-in zoom-in-95 duration-200 border border-gray-100 overscroll-contain">
            <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mb-2 border border-emerald-100">
              <CheckCircle size={44} className="text-emerald-500" strokeWidth={2.5} />
            </div>
            <h3 className="text-2xl font-black text-gray-900 m-0 text-center tracking-tight">Added to Cart!</h3>
            <p className="text-gray-500 text-center font-bold text-sm m-0">Your item has been successfully added to your shopping cart.</p>
          </div>
        </div>
      )}

      {/* Send Requirements Modal */}
      {isRequirementsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 overscroll-contain overflow-y-auto"
          onWheel={(e) => e.stopPropagation()}
        >
          <div
            className={`bg-white rounded-3xl p-6 sm:p-8 ${reqSuccess ? 'max-w-lg' : 'max-w-4xl'} w-full shadow-2xl flex flex-col gap-6 animate-in zoom-in-95 duration-200 border border-purple-100 my-auto relative max-h-[92vh] overflow-y-auto`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={handleResetReqForm}
              className="absolute top-5 right-5 p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer border-none bg-transparent"
              title="Close"
            >
              <X size={20} />
            </button>

            {reqSuccess ? (
              <div className="flex flex-col items-center text-center gap-4 py-4">
                <div className="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center border-2 border-emerald-200 shadow-sm">
                  <CheckCircle size={44} strokeWidth={2.5} />
                </div>
                <div>
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${activeInstallmentConfig.badgeBg} ${activeInstallmentConfig.badgeText} ${activeInstallmentConfig.badgeBorder} border mb-2`}>
                    <Sparkles size={13} />
                    {activeInstallmentConfig.name} Installment Application
                  </span>
                  <h3 className="text-2xl font-black text-gray-900 m-0 tracking-tight">Requirements Submitted!</h3>
                  <p className="text-gray-600 font-medium text-sm mt-2 leading-relaxed">
                    Thank you, <strong className="text-gray-900">{reqName}</strong>! Your {activeInstallmentConfig.name} requirements for <strong className="text-purple-900">{product?.name}</strong> have been forwarded to the <strong className="text-gray-900">{reqBranch || selectedBranch} Branch</strong> team.
                  </p>
                  <p className="text-xs text-gray-500 font-semibold mt-2">
                    Our installment officer will review your Valid ID {reqSelectedIdType ? `(${reqSelectedIdType}) ` : ''}and contact you at <strong className="text-black">{reqPhone}</strong> within 24 hours.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetReqForm}
                  className={`w-full mt-2 py-3 bg-gradient-to-r ${activeInstallmentConfig.btnGradient} text-white font-extrabold rounded-xl shadow-md cursor-pointer border-none transition-all active:scale-95`}
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                {/* Header */}
                <div className="border-b border-gray-100 pb-4 pr-8">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black uppercase tracking-wider border ${activeInstallmentConfig.badgeBg} ${activeInstallmentConfig.badgeText} ${activeInstallmentConfig.badgeBorder}`}>
                      {activeInstallmentConfig.name}
                    </span>
                    <span className="text-xs font-bold text-gray-500">
                      {reqBranch ? `• ${reqBranch} Branch` : '• Select Pickup Branch'}
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-gray-900 m-0 mt-1.5 tracking-tight">
                    Send {activeInstallmentConfig.name} Requirements
                  </h3>
                  <p className="text-xs text-gray-500 font-medium m-0 mt-0.5">
                    Submit required details for <strong className="text-gray-800">{product?.name}</strong> pre-approval.
                  </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmitRequirements} className="flex flex-col gap-5">
                  {/* Error Alert */}
                  {reqError && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                      <AlertCircle size={16} className="shrink-0 text-rose-500" />
                      <span>{reqError}</span>
                    </div>
                  )}

                  {/* Choose Pickup Branch (Required before submitting) */}
                  <div className={`flex flex-col gap-2.5 p-3.5 sm:p-4 rounded-2xl border transition-all ${!reqBranch
                      ? 'bg-purple-50/50 border-[#8b00cc]/40 ring-2 ring-purple-100'
                      : 'bg-white border-purple-100'
                    }`}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                        <MapPin size={13} className="text-[#8b00cc]" />
                        Choose Pickup Branch <span className="text-rose-500">*</span>
                      </span>
                      {!reqBranch ? (
                        <span className="text-[10px] font-extrabold text-[#8b00cc] bg-purple-100 px-2 py-0.5 rounded-full">
                          Required
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <CheckCircle size={11} />
                          {reqBranch} selected
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {branchNames.map((bName) => {
                        const bStock = getBranchStockCount(bName);
                        const isOutOfStock = bStock <= 0;
                        const isChosen = reqBranch.toLowerCase() === bName.toLowerCase();
                        return (
                          <button
                            key={bName}
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() => {
                              if (isOutOfStock) return;
                              setReqBranch(bName);
                              setSelectedBranch(bName);
                              setHasSelectedBranch(true);
                              setSelectedVariations({});
                              setQty(1);
                              setReqError(null);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all flex flex-col gap-0.5 ${isOutOfStock
                                ? 'border-gray-200 bg-gray-50/80 text-gray-400 opacity-60 cursor-not-allowed'
                                : isChosen
                                  ? 'border-[#8b00cc] bg-gradient-to-r from-[#8b00cc] to-[#9d00e6] text-white shadow-sm shadow-purple-500/20 cursor-pointer'
                                  : 'border-gray-200 bg-white hover:border-purple-400 text-gray-800 cursor-pointer'
                              }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-black truncate">{bName}</span>
                              {isChosen && !isOutOfStock && <CheckCircle size={13} className="text-white shrink-0" />}
                            </div>
                            <span className={`text-[10px] font-bold ${isOutOfStock
                                ? 'text-rose-500'
                                : isChosen
                                  ? 'text-purple-100'
                                  : 'text-emerald-600'
                              }`}>
                              {bStock > 0 ? `${bStock} in stock` : 'Out of stock'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2-Column Responsive Layout */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left Column: Valid ID Upload & Guidelines (6 cols) */}
                    <div className="lg:col-span-6 flex flex-col gap-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <label className="text-xs font-extrabold text-gray-700 uppercase tracking-wider">
                          1. Valid ID Photos (Front & Back) <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                          {activeInstallmentConfig.name} Accepted
                        </span>
                      </div>

                      {/* Accepted Valid IDs Box */}
                      <div className="bg-gray-50/90 rounded-2xl p-3 border border-gray-200/90 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                            <CheckCircle size={13} className={activeInstallmentConfig.headerAccent} />
                            Accepted Valid IDs:
                          </span>
                          <span className="text-[10px] text-gray-400 font-semibold">
                            Click to tag ID
                          </span>
                        </div>

                        {/* Pill badges */}
                        <div className="flex flex-wrap gap-1.5">
                          {activeInstallmentConfig.acceptedIds.map((item, idx) => {
                            const isSelected = reqSelectedIdType === item.label;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setReqSelectedIdType(isSelected ? '' : item.label)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border flex items-center gap-1.5 ${isSelected
                                    ? `${activeInstallmentConfig.badgeBg} ${activeInstallmentConfig.badgeText} ${activeInstallmentConfig.badgeBorder} ring-2 ring-purple-300 shadow-2xs`
                                    : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-100'
                                  }`}
                              >
                                <span className={`text-[10px] ${isSelected ? 'font-black' : 'text-gray-400'}`}>
                                  {isSelected ? '✓' : '•'}
                                </span>
                                <span>{item.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Special Notice (e.g. Home Credit PRC Address requirement) */}
                        {activeInstallmentConfig.helperNotice && (
                          <div className="pt-2 border-t border-gray-200/70 flex items-start gap-1.5 text-[11px] text-amber-800 font-semibold">
                            <AlertCircle size={14} className="text-amber-600 shrink-0 mt-0.5" />
                            <span>{activeInstallmentConfig.helperNotice}</span>
                          </div>
                        )}
                      </div>

                      {/* Front & Back ID Warning Banner */}
                      <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-300 text-amber-900 flex items-start gap-2 shadow-2xs">
                        <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                        <div className="text-[11px] leading-relaxed font-semibold">
                          <span className="font-black text-amber-950">⚠️ Warning:</span> Please upload <strong className="underline decoration-amber-400 font-black">BOTH</strong> the <strong className="text-gray-900">FRONT</strong> and <strong className="text-gray-900">BACK</strong> sides of your selected Valid ID. Ensure all text and details are clear and legible.
                        </div>
                      </div>

                      {/* Hidden File Inputs */}
                      <input
                        type="file"
                        ref={frontFileInputRef}
                        accept="image/*"
                        onChange={handleFrontFileChange}
                        className="hidden"
                      />
                      <input
                        type="file"
                        ref={backFileInputRef}
                        accept="image/*"
                        onChange={handleBackFileChange}
                        className="hidden"
                      />

                      {/* 2 Upload Slots: Front & Back */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {/* Front Side Upload Slot */}
                        {reqIdFrontPreview ? (
                          <div className="flex flex-col gap-1.5 p-2.5 rounded-2xl bg-purple-50/40 border-2 border-purple-200 relative group">
                            <div className="flex items-center justify-between text-[11px] font-bold text-gray-700 px-0.5">
                              <span className="flex items-center gap-1 text-emerald-700 font-black">
                                <CheckCircle size={12} className="text-emerald-600" /> Front Side
                              </span>
                              <button
                                type="button"
                                onClick={() => frontFileInputRef.current?.click()}
                                className="text-[10px] font-bold text-[#8b00cc] hover:underline cursor-pointer bg-transparent border-none p-0"
                              >
                                Change
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => setExpandedReqIdSide('front')}
                              title="Click to expand Front Side"
                              aria-label="Expand Front Side Valid ID preview"
                              className="w-full h-28 rounded-xl overflow-hidden bg-white border border-purple-100 hover:border-[#8b00cc] flex items-center justify-center relative cursor-zoom-in group/preview p-0 transition-all"
                            >
                              <img src={reqIdFrontPreview} alt="Valid ID Front Preview" className="w-full h-full object-contain transition-transform duration-200 group-hover/preview:scale-105" />
                              <span className="absolute inset-0 bg-black/35 opacity-0 group-hover/preview:opacity-100 transition-opacity flex items-center justify-center">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-gray-900 text-[10px] font-black shadow-md">
                                  <ZoomIn size={12} className="text-[#8b00cc]" /> Expand
                                </span>
                              </span>
                            </button>
                            <p className="text-[10px] text-gray-500 font-semibold truncate m-0 px-0.5" title={reqIdFrontFile?.name}>
                              {reqIdFrontFile?.name}
                            </p>
                          </div>
                        ) : (
                          <div
                            onClick={() => frontFileInputRef.current?.click()}
                            className={`border-2 border-dashed rounded-2xl p-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all text-center group min-h-[140px] ${activeInstallmentConfig.dropzoneBorder} ${activeInstallmentConfig.dropzoneBg}`}
                          >
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center group-hover:scale-105 transition-transform ${activeInstallmentConfig.iconBg} ${activeInstallmentConfig.iconText}`}>
                              <UploadCloud size={18} />
                            </div>
                            <div>
                              <p className="text-xs font-black text-gray-900 m-0">Upload Front Side <span className="text-rose-500">*</span></p>
                              <p className="text-[10px] text-gray-500 font-medium m-0 mt-0.5">Click or drag image</p>
                            </div>
                          </div>
                        )}

                        {/* Back Side Upload Slot */}
                        {reqIdBackPreview ? (
                          <div className="flex flex-col gap-1.5 p-2.5 rounded-2xl bg-purple-50/40 border-2 border-purple-200 relative group">
                            <div className="flex items-center justify-between text-[11px] font-bold text-gray-700 px-0.5">
                              <span className="flex items-center gap-1 text-emerald-700 font-black">
                                <CheckCircle size={12} className="text-emerald-600" /> Back Side
                              </span>
                              <button
                                type="button"
                                onClick={() => backFileInputRef.current?.click()}
                                className="text-[10px] font-bold text-[#8b00cc] hover:underline cursor-pointer bg-transparent border-none p-0"
                              >
                                Change
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => setExpandedReqIdSide('back')}
                              title="Click to expand Back Side"
                              aria-label="Expand Back Side Valid ID preview"
                              className="w-full h-28 rounded-xl overflow-hidden bg-white border border-purple-100 hover:border-[#8b00cc] flex items-center justify-center relative cursor-zoom-in group/preview p-0 transition-all"
                            >
                              <img src={reqIdBackPreview} alt="Valid ID Back Preview" className="w-full h-full object-contain transition-transform duration-200 group-hover/preview:scale-105" />
                              <span className="absolute inset-0 bg-black/35 opacity-0 group-hover/preview:opacity-100 transition-opacity flex items-center justify-center">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-gray-900 text-[10px] font-black shadow-md">
                                  <ZoomIn size={12} className="text-[#8b00cc]" /> Expand
                                </span>
                              </span>
                            </button>
                            <p className="text-[10px] text-gray-500 font-semibold truncate m-0 px-0.5" title={reqIdBackFile?.name}>
                              {reqIdBackFile?.name}
                            </p>
                          </div>
                        ) : (
                          <div
                            onClick={() => backFileInputRef.current?.click()}
                            className={`border-2 border-dashed rounded-2xl p-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all text-center group min-h-[140px] ${activeInstallmentConfig.dropzoneBorder} ${activeInstallmentConfig.dropzoneBg}`}
                          >
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center group-hover:scale-105 transition-transform ${activeInstallmentConfig.iconBg} ${activeInstallmentConfig.iconText}`}>
                              <UploadCloud size={18} />
                            </div>
                            <div>
                              <p className="text-xs font-black text-gray-900 m-0">Upload Back Side <span className="text-rose-500">*</span></p>
                              <p className="text-[10px] text-gray-500 font-medium m-0 mt-0.5">Click or drag image</p>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Tagged ID Pill Display */}
                      {reqSelectedIdType && (
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-purple-50/60 border border-purple-200">
                          <span className="text-[11px] text-gray-600 font-semibold">Selected Valid ID:</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black border ${activeInstallmentConfig.badgeBg} ${activeInstallmentConfig.badgeText} ${activeInstallmentConfig.badgeBorder}`}>
                            ✓ {reqSelectedIdType}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Right Column: Applicant Personal & Contact Details (6 cols) */}
                    <div className="lg:col-span-6 flex flex-col gap-3.5">
                      {/* 2. Your Name */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-extrabold text-gray-700 uppercase tracking-wider">
                          2. Your Full Legal Name <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                          <input
                            type="text"
                            required
                            value={reqName}
                            onChange={(e) => setReqName(e.target.value)}
                            placeholder="e.g. Juan Dela Cruz"
                            className="w-full h-11 pl-10 pr-4 bg-gray-50/60 focus:bg-white border-2 border-gray-200 focus:border-[#8b00cc] rounded-xl text-sm font-semibold text-gray-900 outline-none transition-colors"
                          />
                        </div>
                      </div>

                      {/* 3. Home Address */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5">
                          <label className="text-xs font-extrabold text-gray-700 uppercase tracking-wider">
                            3. Home Address <span className="text-rose-500">*</span>
                          </label>
                          <span className="text-[10px] text-amber-700 font-bold flex items-center gap-1">
                            <AlertCircle size={11} className="shrink-0" />
                            Must match address on Valid ID
                          </span>
                        </div>
                        <div className="relative">
                          <MapPin size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                          <input
                            type="text"
                            required
                            value={reqAddress}
                            onChange={(e) => setReqAddress(e.target.value)}
                            placeholder="e.g. House No., Street, Barangay, City, Province"
                            className="w-full h-11 pl-10 pr-4 bg-gray-50/60 focus:bg-white border-2 border-gray-200 focus:border-[#8b00cc] rounded-xl text-sm font-semibold text-gray-900 outline-none transition-colors"
                          />
                        </div>
                        <p className="text-[11px] text-amber-900 font-medium m-0 flex items-center gap-1.5 bg-amber-50/90 px-2.5 py-1.5 rounded-lg border border-amber-200/80">
                          <span>⚠️ <strong>Warning:</strong> Please enter your Home Address based on the address shown on your submitted Valid ID.</span>
                        </p>
                      </div>

                      {/* Age Warning Notice Banner */}
                      <div className="p-2.5 rounded-xl bg-purple-50/70 border border-purple-200 text-purple-950 text-[11px] font-semibold flex items-center gap-2">
                        <AlertCircle size={15} className={`shrink-0 ${activeInstallmentConfig.headerAccent}`} />
                        <span>⚠️ <strong>Notice:</strong> {activeInstallmentConfig.ageNotice}</span>
                      </div>

                      {/* 4. Age & 5. Phone Number (2 cols) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {/* 4. Your Age */}
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-extrabold text-gray-700 uppercase tracking-wider">
                              4. Your Age <span className="text-rose-500">*</span>
                            </label>
                            <span className="text-[10px] text-gray-400 font-bold">
                              {activeInstallmentConfig.minAge}–{activeInstallmentConfig.maxAge} yrs
                            </span>
                          </div>
                          <div className="relative">
                            <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                              type="number"
                              required
                              min={activeInstallmentConfig.minAge}
                              max={activeInstallmentConfig.maxAge}
                              value={reqAge}
                              onChange={(e) => setReqAge(e.target.value)}
                              placeholder={`e.g. 25 (${activeInstallmentConfig.minAge}–${activeInstallmentConfig.maxAge})`}
                              className={`w-full h-11 pl-10 pr-4 bg-gray-50/60 focus:bg-white border-2 rounded-xl text-sm font-semibold text-gray-900 outline-none transition-colors ${isAgeOutOfRange
                                  ? 'border-rose-400 focus:border-rose-500 bg-rose-50/30'
                                  : 'border-gray-200 focus:border-[#8b00cc]'
                                }`}
                            />
                          </div>
                          {isAgeOutOfRange && (
                            <p className="text-[10.5px] text-rose-600 font-bold m-0 flex items-center gap-1">
                              <AlertCircle size={12} className="shrink-0" />
                              Age must be between {activeInstallmentConfig.minAge} and {activeInstallmentConfig.maxAge} for {activeInstallmentConfig.name}.
                            </p>
                          )}
                        </div>

                        {/* 5. Your Phone Number */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-extrabold text-gray-700 uppercase tracking-wider">
                            5. Phone Number <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                              type="tel"
                              required
                              value={reqPhone}
                              onChange={(e) => setReqPhone(e.target.value)}
                              placeholder="e.g. 09123456789"
                              className="w-full h-11 pl-10 pr-4 bg-gray-50/60 focus:bg-white border-2 border-gray-200 focus:border-[#8b00cc] rounded-xl text-sm font-semibold text-gray-900 outline-none transition-colors"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 6. Source of Income & 7. Reference No. (2 cols) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {/* 6. Source of Income */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-extrabold text-gray-700 uppercase tracking-wider">
                            6. Source of Income <span className="text-rose-500">*</span>
                          </label>
                          <CustomDropdown
                            value={reqIncomeSource}
                            onChange={(val) => setReqIncomeSource(val)}
                            options={INCOME_SOURCE_OPTIONS}
                            placeholder="Select Income"
                            placeholderIcon={Briefcase}
                            direction="up"
                            className="w-full"
                            buttonClassName="!h-11 !rounded-xl !bg-gray-50/60 hover:!bg-white !border-gray-200 hover:!border-[#8b00cc] !text-sm"
                            menuClassName="w-full !max-w-none"
                          />
                        </div>

                        {/* 7. Reference No. */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-extrabold text-gray-700 uppercase tracking-wider flex items-center justify-between">
                            <span>7. Reference No.</span>
                            <span className="text-[10px] text-gray-400 font-semibold">Optional</span>
                          </label>
                          <div className="relative">
                            <Hash size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            <input
                              type="text"
                              value={reqReferenceNo}
                              onChange={(e) => setReqReferenceNo(e.target.value)}
                              placeholder="e.g. REF-2026-0012"
                              className="w-full h-11 pl-10 pr-4 bg-gray-50/60 focus:bg-white border-2 border-gray-200 focus:border-[#8b00cc] rounded-xl text-sm font-semibold text-gray-900 outline-none transition-colors"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3 mt-1">
                    <button
                      type="button"
                      onClick={handleResetReqForm}
                      disabled={isSubmittingReq}
                      className="px-6 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingReq || isAgeOutOfRange}
                      title={isAgeOutOfRange ? `Applicant age must be between ${activeInstallmentConfig.minAge} and ${activeInstallmentConfig.maxAge}` : undefined}
                      className={`px-7 py-2.5 rounded-xl bg-gradient-to-r ${activeInstallmentConfig.btnGradient} text-white font-extrabold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 active:scale-95 border-none`}
                    >
                      {isSubmittingReq ? (
                        <>
                          <FadeArc className="w-3.5 h-3.5 text-white" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={14} />
                          <span>Submit Requirements</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
      {/* Full-View Image Lightbox Modal (Messenger-style with Center Chevrons & Bottom Mini-Images) */}
      {isImageLightboxOpen && galleryImages.length > 0 && (
        <div
          onClick={() => setIsImageLightboxOpen(false)}
          className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-label="Full view product image"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3 w-full max-w-6xl mx-auto shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-white font-bold text-sm sm:text-base truncate">
                {product.name}
              </span>
              <span className="shrink-0 text-xs font-bold text-white/80 bg-white/10 border border-white/15 px-2.5 py-0.5 rounded-full">
                {Math.min(activeImageIndex + 1, galleryImages.length)} / {galleryImages.length}
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsImageLightboxOpen(false);
              }}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all cursor-pointer active:scale-95 border border-white/15"
              title="Close (Esc)"
              aria-label="Close full view"
            >
              <X size={20} strokeWidth={2.5} />
            </button>
          </div>

          {/* Center Image Stage with Side-by-Side Center Chevrons */}
          <div className="relative flex-1 flex items-center justify-center w-full max-w-6xl mx-auto my-3 min-h-0">
            {galleryImages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrevImage();
                }}
                className="absolute left-1 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/90 hover:bg-white text-gray-900 hover:text-[#8b00cc] shadow-xl flex items-center justify-center transition-all cursor-pointer hover:scale-105 active:scale-95 border border-white/40"
                title="Previous image (Left Arrow)"
                aria-label="Previous image"
              >
                <ChevronLeft size={24} strokeWidth={2.5} />
              </button>
            )}

            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center max-w-[82vw] sm:max-w-[78vw] max-h-[72vh] rounded-2xl bg-white p-2 sm:p-4 shadow-2xl overflow-hidden"
            >
              <img
                src={galleryImages[activeImageIndex] || galleryImages[0]}
                alt={`${product.name} - Image ${activeImageIndex + 1}`}
                className="max-w-full max-h-[68vh] object-contain select-none"
              />
            </div>

            {galleryImages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNextImage();
                }}
                className="absolute right-1 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/90 hover:bg-white text-gray-900 hover:text-[#8b00cc] shadow-xl flex items-center justify-center transition-all cursor-pointer hover:scale-105 active:scale-95 border border-white/40"
                title="Next image (Right Arrow)"
                aria-label="Next image"
              >
                <ChevronRight size={24} strokeWidth={2.5} />
              </button>
            )}
          </div>

          {/* Messenger-Style Bottom Mini-Image Filmstrip */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-center w-full shrink-0 pb-1"
          >
            <div className="flex items-center gap-2 overflow-x-auto max-w-full px-3 py-2 rounded-2xl bg-black/50 backdrop-blur-md border border-white/10 scrollbar-thin">
              {galleryImages.map((img: string, idx: number) => {
                const isActive = idx === activeImageIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden bg-white p-0.5 transition-all cursor-pointer ${isActive
                        ? 'ring-2 ring-white scale-105 opacity-100 shadow-lg'
                        : 'opacity-50 hover:opacity-90'
                      }`}
                    title={`View image ${idx + 1}`}
                    aria-label={`View image ${idx + 1}`}
                  >
                    <img
                      src={img}
                      alt={`Thumbnail ${idx + 1}`}
                      className="w-full h-full object-contain rounded-md"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Valid ID Full-View Lightbox */}
      {expandedReqIdSide &&
        ((expandedReqIdSide === 'front' && reqIdFrontPreview) ||
          (expandedReqIdSide === 'back' && reqIdBackPreview)) && (() => {
          const isFront = expandedReqIdSide === 'front';
          const activeUrl = isFront ? reqIdFrontPreview! : reqIdBackPreview!;
          const activeFileName = isFront ? reqIdFrontFile?.name : reqIdBackFile?.name;
          const hasBothSides = Boolean(reqIdFrontPreview && reqIdBackPreview);

          return (
            <div
              className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 animate-in fade-in duration-150"
              onClick={() => setExpandedReqIdSide(null)}
            >
              {/* Top Bar */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex items-center justify-between gap-3 w-full max-w-6xl mx-auto shrink-0"
              >
                <div className="flex flex-col min-w-0">
                  <span className="text-xs sm:text-sm font-black text-white tracking-wide">
                    Valid ID — {isFront ? 'Front Side' : 'Back Side'}
                  </span>
                  {activeFileName && (
                    <span className="text-[11px] text-white/65 font-medium truncate max-w-[60vw]">
                      {activeFileName}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {hasBothSides && (
                    <div className="flex items-center gap-1 bg-white/10 p-1 rounded-full border border-white/15">
                      <button
                        type="button"
                        onClick={() => setExpandedReqIdSide('front')}
                        className={`px-3 py-1 rounded-full text-[11px] font-black transition-all cursor-pointer border-none ${
                          isFront ? 'bg-white text-gray-900 shadow-xs' : 'bg-transparent text-white/80 hover:text-white'
                        }`}
                      >
                        Front
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedReqIdSide('back')}
                        className={`px-3 py-1 rounded-full text-[11px] font-black transition-all cursor-pointer border-none ${
                          !isFront ? 'bg-white text-gray-900 shadow-xs' : 'bg-transparent text-white/80 hover:text-white'
                        }`}
                      >
                        Back
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setExpandedReqIdSide(null)}
                    className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all cursor-pointer active:scale-95 border border-white/15"
                    title="Close (Esc)"
                    aria-label="Close ID preview"
                  >
                    <X size={20} strokeWidth={2.5} />
                  </button>
                </div>
              </div>

              {/* Center Image Stage */}
              <div className="relative flex-1 flex items-center justify-center w-full max-w-6xl mx-auto my-3 min-h-0">
                {hasBothSides && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedReqIdSide(isFront ? 'back' : 'front');
                    }}
                    className="absolute left-1 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/90 hover:bg-white text-gray-900 hover:text-[#8b00cc] shadow-xl flex items-center justify-center transition-all cursor-pointer hover:scale-105 active:scale-95 border border-white/40"
                    title="Switch ID side (Left Arrow)"
                    aria-label="Previous ID side"
                  >
                    <ChevronLeft size={24} strokeWidth={2.5} />
                  </button>
                )}

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center justify-center max-w-[90vw] sm:max-w-[80vw] max-h-[78vh] rounded-2xl bg-white p-2 sm:p-4 shadow-2xl overflow-hidden"
                >
                  <img
                    src={activeUrl}
                    alt={`Valid ID ${isFront ? 'Front' : 'Back'} Full View`}
                    className="max-w-full max-h-[74vh] object-contain select-none"
                  />
                </div>

                {hasBothSides && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedReqIdSide(isFront ? 'back' : 'front');
                    }}
                    className="absolute right-1 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/90 hover:bg-white text-gray-900 hover:text-[#8b00cc] shadow-xl flex items-center justify-center transition-all cursor-pointer hover:scale-105 active:scale-95 border border-white/40"
                    title="Switch ID side (Right Arrow)"
                    aria-label="Next ID side"
                  >
                    <ChevronRight size={24} strokeWidth={2.5} />
                  </button>
                )}
              </div>

              <div className="shrink-0 h-2" />
            </div>
          );
        })()}
    </div>
  );
}

export default function CustomerProductInfo() {
  return (
    <Suspense fallback={<div className="flex-1 flex justify-center items-center h-screen"><FadeArc className="w-12 h-12 text-[#8b00cc]" /></div>}>
      <CustomerProductInfoContent />
    </Suspense>
  );
}
