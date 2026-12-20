"use client";

import React, { useState, useEffect, useRef, Fragment } from 'react';
import { 
  Search, Filter, ChevronDown, ChevronUp, Trash2, ChevronLeft, ChevronRight, 
  X, Plus, Pencil, Upload, AlertCircle, AlertTriangle, Trash, CheckCircle2, FileText, FileSpreadsheet,
  ArrowRightLeft, ArrowRight, RefreshCw, History, Smartphone, Building2, Package, Layers, ShieldCheck, MoreVertical,
  Image as ImageIcon, Sparkles, Percent, Clock, Tag, Flame, QrCode, ExternalLink, Eye, Phone, User,
  Laptop, Tablet, Tv, Speaker, Headphones, Box, MapPin
} from 'lucide-react';
import CustomDropdown, { DropdownOption } from '../../components/ui/CustomDropdown';
import { useTheme } from '../../context/ThemeContext';
import { useBranch } from '../../context/BranchContext';
import imageCompression from 'browser-image-compression';
import CountdownTimer from '../../components/Common/CountdownTimer';
import { generateProductInventoryPDF } from '../../lib/inventory-pdf';
import { downloadGraphixExcelReport, GraphixExcelColumn } from '../../lib/graphix-excel';
import { generateUniqueDeviceId } from '../../lib/unique-id';
import {
  RAM_PRESET_OPTIONS,
  STORAGE_PRESET_OPTIONS,
  ensureOptionExists,
  findDuplicateOptionNames,
  findDuplicateRamStorageLabels,
  formatRamStorageLabel,
  getNextUnusedRamStorage,
  isNonStorageDeviceType,
  parseRamStorageLabel,
} from '../../lib/ram-storage';
import { isAccessoryProduct, validateRequiredPhoneUnits } from '../../lib/imei';
import { focusFieldByKey } from '../../lib/form-focus';
import { formatPriceWithCommas, sanitizePriceInput } from '../../lib/price-format';
import InstallmentApplicantDetailsModal from '../../components/AdminSide/InstallmentApplicantDetailsModal';
import DocumentImageLightbox from '../../components/Common/DocumentImageLightbox';
import AddDiscountModal from '../../components/Common/AddDiscountModal';
import { AppPagination } from '../../components/ui/pagination';
import { FadeArc } from '../../components/ui/FadeArc';

const MODAL_CONDITION_OPTIONS: DropdownOption[] = [
  { value: 'new', label: 'Brand New', dotColor: 'bg-emerald-500' },
  { value: 'pre-owned', label: 'Pre-Owned', dotColor: 'bg-amber-500' },
];

const MODAL_ADD_DEVICE_TYPE_OPTIONS: DropdownOption[] = [
  { value: 'Smartphone', label: 'Smartphone', icon: Smartphone, iconColor: 'text-purple-600', badgeBg: 'bg-purple-50' },
  { value: 'Laptop', label: 'Laptop', icon: Laptop, iconColor: 'text-blue-600', badgeBg: 'bg-blue-50' },
  { value: 'Tablet', label: 'Tablet', icon: Tablet, iconColor: 'text-sky-600', badgeBg: 'bg-sky-50' },
  { value: 'TV', label: 'TV', icon: Tv, iconColor: 'text-amber-600', badgeBg: 'bg-amber-50' },
  { value: 'Speaker', label: 'Speaker', icon: Speaker, iconColor: 'text-rose-600', badgeBg: 'bg-rose-50' },
  { value: 'Accessories', label: 'Accessories', icon: Headphones, iconColor: 'text-emerald-600', badgeBg: 'bg-emerald-50' },
];

const MODAL_EDIT_DEVICE_TYPE_OPTIONS: DropdownOption[] = [
  { value: 'Smartphone', label: 'Smartphone', icon: Smartphone, iconColor: 'text-purple-600', badgeBg: 'bg-purple-50' },
  { value: 'Laptop', label: 'Laptop', icon: Laptop, iconColor: 'text-blue-600', badgeBg: 'bg-blue-50' },
  { value: 'iPad', label: 'iPad / Tablet', icon: Tablet, iconColor: 'text-sky-600', badgeBg: 'bg-sky-50' },
  { value: 'Tablet', label: 'Tablet', icon: Tablet, iconColor: 'text-sky-600', badgeBg: 'bg-sky-50' },
  { value: 'TV', label: 'TV', icon: Tv, iconColor: 'text-amber-600', badgeBg: 'bg-amber-50' },
  { value: 'Speaker', label: 'Speaker', icon: Speaker, iconColor: 'text-rose-600', badgeBg: 'bg-rose-50' },
  { value: 'Accessories', label: 'Accessories', icon: Headphones, iconColor: 'text-emerald-600', badgeBg: 'bg-emerald-50' },
];

const MODAL_ORIGIN_BRANCH_OPTIONS: DropdownOption[] = [
  { value: 'Tagoloan', label: 'Tagoloan Branch', dotColor: 'bg-purple-500' },
  { value: 'Villanueva', label: 'Villanueva Branch', dotColor: 'bg-indigo-500' },
  { value: 'Jasaan', label: 'Jasaan Branch', dotColor: 'bg-fuchsia-500' },
];

type VariantData = {
  id?: string;
  type: string;
  name: string;
  productId?: string;
  price: number | string;
  cost: number | string;
  stock: number;
  totalStock?: number;
  branchStocks?: Record<string, number>;
  tagoloanStock?: number;
  villanuevaStock?: number;
  jasaanStock?: number;
  isOutOfStock?: boolean;
  isLowStock?: boolean;
};

const DEVICE_TYPE_OPTIONS: DropdownOption[] = [
  { value: 'all', label: 'All Types', icon: Box },
  { value: 'smartphone', label: 'Smartphones', icon: Smartphone, iconColor: 'text-purple-600', badgeBg: 'bg-purple-50' },
  { value: 'laptop', label: 'Laptops', icon: Laptop, iconColor: 'text-blue-600', badgeBg: 'bg-blue-50' },
  { value: 'ipad', label: 'iPads/Tablets', icon: Tablet, iconColor: 'text-sky-600', badgeBg: 'bg-sky-50' },
  { value: 'tv', label: 'TVs', icon: Tv, iconColor: 'text-amber-600', badgeBg: 'bg-amber-50' },
  { value: 'speaker', label: 'Speakers', icon: Speaker, iconColor: 'text-rose-600', badgeBg: 'bg-rose-50' },
  { value: 'phone accessories', label: 'Accessories', icon: Headphones, iconColor: 'text-emerald-600', badgeBg: 'bg-emerald-50' },
];

const CONDITION_OPTIONS: DropdownOption[] = [
  { value: 'all', label: 'All Conditions' },
  { value: 'new', label: 'Brand New', icon: Sparkles, iconColor: 'text-amber-600', badgeBg: 'bg-amber-50' },
  { value: 'pre-owned', label: 'Pre-Owned', icon: RefreshCw, iconColor: 'text-purple-600', badgeBg: 'bg-purple-50' },
];

export default function AdminInventory() {
  const { styles } = useTheme();
  const { selectedBranch, setSelectedBranch, branches, isSuperAdmin, userBranch, userRole } = useBranch();

  // Action Menu State
  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);
  const [actionMenuPosition, setActionMenuPosition] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    const handleCloseMenu = () => {
      if (activeActionMenuId) {
        setActiveActionMenuId(null);
        setActionMenuPosition(null);
      }
    };
    window.addEventListener('resize', handleCloseMenu);
    return () => {
      window.removeEventListener('resize', handleCloseMenu);
    };
  }, [activeActionMenuId]);

  // Search, Filter & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedDeviceType, setSelectedDeviceType] = useState<string>('all');
  const [selectedCondition, setSelectedCondition] = useState<'all' | 'new' | 'pre-owned'>('all');
  const [stockStatusFilter, setStockStatusFilter] = useState<'all' | 'low' | 'out'>('all');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const itemsPerPage = 8;

  const prevPage = () => setCurrentPage(prev => Math.max(1, prev - 1));
  const nextPage = () => setCurrentPage(prev => Math.min(totalPages, prev + 1));

  const startItem = totalCount === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalCount);

  const getPageNumbers = () => {
    const total = Math.max(1, totalPages);
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    if (currentPage <= 3) {
      return [1, 2, 3, 4, '...', total];
    }
    if (currentPage >= total - 2) {
      return [1, '...', total - 3, total - 2, total - 1, total];
    }
    return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', total];
  };

  // Products Data
  const [products, setProducts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedModelId, setExpandedModelId] = useState<string | null>(null);

  // Variant Physical Units Dropdown State
  const [expandedVariantIds, setExpandedVariantIds] = useState<string[]>([]);
  const [variantUnitsMap, setVariantUnitsMap] = useState<Record<string, any[]>>({});
  const [loadingVariantUnits, setLoadingVariantUnits] = useState<Record<string, boolean>>({});
  const [variantUnitsImeiInput, setVariantUnitsImeiInput] = useState<Record<string, string>>({});
  const [savingUnitStatus, setSavingUnitStatus] = useState<Record<string, 'idle' | 'saving' | 'saved' | 'error'>>({});
  const [unitErrorMessage, setUnitErrorMessage] = useState<Record<string, string>>({});

  // Categories
  const [categories, setCategories] = useState<{ id: string, name: string, logoUrl?: string }[]>([]);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatImage, setNewCatImage] = useState<File | null>(null);
  const [newCatImagePreview, setNewCatImagePreview] = useState<string | null>(null);
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [isDeleteCatMode, setIsDeleteCatMode] = useState(false);
  const [selectedCatsToDelete, setSelectedCatsToDelete] = useState<string[]>([]);
  const [isDeletingCats, setIsDeletingCats] = useState(false);
  const [brandToDelete, setBrandToDelete] = useState<{ id: string; name: string; logoUrl?: string } | null>(null);
  const [brandDeleteError, setBrandDeleteError] = useState<string | null>(null);

  // Modals
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [productToDeleteName, setProductToDeleteName] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | undefined>();
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [successModalContent, setSuccessModalContent] = useState({ title: '', message: '' });
  const [viewMoreProduct, setViewMoreProduct] = useState<any | null>(null);
  const [selectedMobileProduct, setSelectedMobileProduct] = useState<any | null>(null);

  // Transfer Modal State (Super Admin & Authorized)
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferDeviceId, setTransferDeviceId] = useState('');
  const [transferVariationId, setTransferVariationId] = useState('');
  const [transferFromBranch, setTransferFromBranch] = useState('Tagoloan');
  const [transferToBranch, setTransferToBranch] = useState('Villanueva');
  const [transferQuantity, setTransferQuantity] = useState('1');
  const [transferNotes, setTransferNotes] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);

  // Quick Stock Adjustment Modal State
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustItem, setAdjustItem] = useState<{ device: any, variant?: VariantData } | null>(null);
  const [adjustBranch, setAdjustBranch] = useState('Tagoloan');
  const [adjustStockVal, setAdjustStockVal] = useState('');
  const [adjustType, setAdjustType] = useState<'SET' | 'ADD'>('SET');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // History / Movements Modal State
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [movements, setMovements] = useState<any[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyBranchFilter, setHistoryBranchFilter] = useState('all');
  const [historyTypeFilter, setHistoryTypeFilter] = useState('ALL');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyTotalCount, setHistoryTotalCount] = useState(0);
  const HISTORY_ITEMS_PER_PAGE = 10;

  // Physical Units / IMEI Modal State
  const [unitsModalOpen, setUnitsModalOpen] = useState(false);
  const [deviceUnits, setDeviceUnits] = useState<any[]>([]);
  const [isUnitsLoading, setIsUnitsLoading] = useState(false);
  const [unitsSearch, setUnitsSearch] = useState('');
  const [unitsStatusFilter, setUnitsStatusFilter] = useState('ALL');
  const [newImeiInput, setNewImeiInput] = useState('');
  const [newImeiDeviceId, setNewImeiDeviceId] = useState('');
  const [newImeiVariantId, setNewImeiVariantId] = useState('');
  const [newImeiBranch, setNewImeiBranch] = useState('Tagoloan');
  const [isRegisteringImei, setIsRegisteringImei] = useState(false);
  const [imeiError, setImeiError] = useState<string | null>(null);

  // Discount Product Feature States
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [discountDeviceId, setDiscountDeviceId] = useState('');
  const [discountVariantId, setDiscountVariantId] = useState('');
  const [discountBrandFilter, setDiscountBrandFilter] = useState('ALL');
  const [discountBranch, setDiscountBranch] = useState('Tagoloan');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('');
  const [discountStartDate, setDiscountStartDate] = useState(getTodayDateString());
  const [discountStartTime, setDiscountStartTime] = useState('00:00');
  const [discountEndDate, setDiscountEndDate] = useState('');
  const [discountEndTime, setDiscountEndTime] = useState('23:59');
  const [isSavingDiscount, setIsSavingDiscount] = useState(false);
  const [discountError, setDiscountError] = useState<string | null>(null);

  // Active / Expired Discounts Manager Modal State
  const [discountsListModalOpen, setDiscountsListModalOpen] = useState(false);
  const [discountsList, setDiscountsList] = useState<any[]>([]);
  const [isDiscountsLoading, setIsDiscountsLoading] = useState(false);
  const [discountFilterStatus, setDiscountFilterStatus] = useState<'ALL' | 'ACTIVE' | 'SCHEDULED' | 'EXPIRED'>('ALL');
  const [allEligibleProducts, setAllEligibleProducts] = useState<any[]>([]);

  // Installment Applications State (Skyro / Home Credit)
  const [installmentModalOpen, setInstallmentModalOpen] = useState(false);
  const [installmentApplications, setInstallmentApplications] = useState<any[]>([]);
  const [isInstallmentLoading, setIsInstallmentLoading] = useState(false);
  const [installmentSearch, setInstallmentSearch] = useState('');
  const [installmentStatusFilter, setInstallmentStatusFilter] = useState('all');
  const [installmentProviderFilter, setInstallmentProviderFilter] = useState('all');
  const [installmentBranchFilter, setInstallmentBranchFilter] = useState('all');
  const [installmentPendingCount, setInstallmentPendingCount] = useState(0);
  const [installmentCurrentPage, setInstallmentCurrentPage] = useState(1);
  const [installmentTotalPages, setInstallmentTotalPages] = useState(1);
  const [installmentTotalCount, setInstallmentTotalCount] = useState(0);
  const installmentItemsPerPage = 6;
  const [viewingValidIdUrl, setViewingValidIdUrl] = useState<string | null>(null);
  const [viewingValidIdTitle, setViewingValidIdTitle] = useState<string>('Verified Customer Valid ID');
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);
  const [selectedApplicantDetails, setSelectedApplicantDetails] = useState<any | null>(null);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const openValidIdViewer = (url: string, title: string = 'Verified Customer Valid ID') => {
    setViewingValidIdUrl(url);
    setViewingValidIdTitle(title);
  };

  // Add Product State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newDeviceName, setNewDeviceName] = useState('');
  const [newDeviceCost, setNewDeviceCost] = useState('');
  const [newDevicePrice, setNewDevicePrice] = useState('');
  const [newDeviceDiscount, setNewDeviceDiscount] = useState('');
  const [newDeviceDiscountStartDate, setNewDeviceDiscountStartDate] = useState(getTodayDateString());
  const [newDeviceDiscountEndDate, setNewDeviceDiscountEndDate] = useState('');
  const [newDeviceStocks, setNewDeviceStocks] = useState('0');
  const [newDeviceCategory, setNewDeviceCategory] = useState('');
  const [newDeviceType, setNewDeviceType] = useState('Smartphone');
  const [newDeviceSpecs, setNewDeviceSpecs] = useState('');
  const [newDeviceAsLowAs, setNewDeviceAsLowAs] = useState('');
  const [newDeviceWarranty, setNewDeviceWarranty] = useState('');
  const [newDeviceDownpayment, setNewDeviceDownpayment] = useState('');
  const [addUnitValidationError, setAddUnitValidationError] = useState<string | null>(null);
  const [addInvalidUnitFields, setAddInvalidUnitFields] = useState<string[]>([]);
  const [editUnitValidationError, setEditUnitValidationError] = useState<string | null>(null);
  const [editInvalidUnitFields, setEditInvalidUnitFields] = useState<string[]>([]);
  const [addImageValidationError, setAddImageValidationError] = useState(false);
  const [editImageValidationError, setEditImageValidationError] = useState(false);
  const [isDraggingAddImages, setIsDraggingAddImages] = useState(false);
  const [isDraggingEditImages, setIsDraggingEditImages] = useState(false);
  const [newDeviceIsPreOwned, setNewDeviceIsPreOwned] = useState(false);
  const [newDeviceImages, setNewDeviceImages] = useState<File[]>([]);
  const [newDeviceImagePreviews, setNewDeviceImagePreviews] = useState<string[]>([]);
  const [newDeviceDownpaymentImage, setNewDeviceDownpaymentImage] = useState<File | null>(null);
  const [newDeviceDownpaymentImagePreview, setNewDeviceDownpaymentImagePreview] = useState<string | null>(null);

  // New Product Real-time Notification Alert State
  const [newProductAlert, setNewProductAlert] = useState<{
    id?: string;
    title: string;
    message?: string;
    branch?: string;
  } | null>(null);
  const lastCheckedNotifTimeRef = useRef<number>(Date.now());

  // Helpers for Add Product Images (1 to 5)
  const handleAddProductImages = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const validFiles = fileArray.filter(f => {
      const isImg = f.type.startsWith('image/');
      const isValidSize = f.size <= 10 * 1024 * 1024;
      if (!isImg) alert(`${f.name} is not a valid image format (JPG, PNG, WEBP).`);
      else if (!isValidSize) alert(`${f.name} exceeds the 10MB file size limit.`);
      return isImg && isValidSize;
    });

    if (validFiles.length === 0) return;

    const remainingSlots = 5 - newDeviceImages.length;
    if (remainingSlots <= 0) {
      alert('You have already added the maximum limit of 5 product images.');
      return;
    }

    const filesToAdd = validFiles.slice(0, remainingSlots);
    if (validFiles.length > remainingSlots) {
      alert(`Only ${remainingSlots} more image(s) could be added. Maximum 5 images allowed per product.`);
    }

    const newPreviews = filesToAdd.map(f => URL.createObjectURL(f));
    setNewDeviceImages(prev => [...prev, ...filesToAdd]);
    setNewDeviceImagePreviews(prev => [...prev, ...newPreviews]);
    setAddImageValidationError(false);
  };

  const handleRemoveAddProductImage = (idx: number) => {
    setNewDeviceImages(prev => prev.filter((_, i) => i !== idx));
    setNewDeviceImagePreviews(prev => prev.filter((_, i) => i !== idx));
  };

  const handleMoveAddProductImage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= newDeviceImages.length) return;
    setNewDeviceImages(prev => {
      const updated = [...prev];
      const [item] = updated.splice(fromIdx, 1);
      if (item) updated.splice(toIdx, 0, item);
      return updated;
    });
    setNewDeviceImagePreviews(prev => {
      const updated = [...prev];
      const [item] = updated.splice(fromIdx, 1);
      if (item) updated.splice(toIdx, 0, item);
      return updated;
    });
  };

  function parseUnitDetails(prodName: string, v: any): {
    unitLabel: string;
    color: string;
    storage: string;
  } {
    if (!v) return { unitLabel: prodName, color: '—', storage: '—' };
    
    const rawName = String(v.name || '').trim();
    const rawType = String(v.type || '').trim().toLowerCase();
    
    const knownColors = [
      'red', 'blue', 'black', 'white', 'green', 'gold', 'silver', 'purple', 
      'yellow', 'pink', 'gray', 'grey', 'midnight', 'starlight', 'titanium', 
      'natural', 'orange', 'bronze', 'emerald', 'cyan', 'violet'
    ];
    
    let color = '—';
    let storage = '—';
    
    const isColorType = rawType === 'color' || knownColors.includes(rawName.toLowerCase());
    const storageMatch = rawName.match(/(\d+)\s*(GB|TB|gb|tb)?/i);
    const parsedRamStorage = parseRamStorageLabel(rawName);
    
    if (isColorType) {
      color = rawName;
      if (storageMatch && !knownColors.includes(storageMatch[1] || '')) {
        const num = storageMatch[1];
        const unit = storageMatch[2] ? String(storageMatch[2]).toUpperCase() : 'GB';
        storage = `${num} ${unit}`;
      }
    } else if (parsedRamStorage.ram) {
      storage = formatRamStorageLabel(parsedRamStorage.ram, parsedRamStorage.storage);
    } else if (rawType === 'storage' || storageMatch) {
      if (storageMatch) {
        const num = storageMatch[1];
        const unit = storageMatch[2] ? String(storageMatch[2]).toUpperCase() : 'GB';
        storage = `${num} ${unit}`;
      } else {
        storage = rawName;
      }
      for (const c of knownColors) {
        if (rawName.toLowerCase().includes(c)) {
          color = c.charAt(0).toUpperCase() + c.slice(1);
          break;
        }
      }
    } else {
      if (knownColors.includes(rawName.toLowerCase())) {
        color = rawName;
      } else if (storageMatch) {
        const num = storageMatch[1];
        const unit = storageMatch[2] ? String(storageMatch[2]).toUpperCase() : 'GB';
        storage = `${num} ${unit}`;
      }
    }
    
    const unitLabel = rawName ? `${prodName} – ${rawName}` : prodName;
    return { unitLabel, color, storage };
  }

  // Dynamic Variants for Add Product (Storage Units & Branch Stocks)
  const [newDeviceBranch, setNewDeviceBranch] = useState<string>('Tagoloan');
  const [addVariants, setAddVariants] = useState<{
    type: string;
    name: string;
    ram?: string;
    color: string;
    storage: string;
    productId: string;
    uniqueId?: string;
    uniqueIds?: string[];
    unitDetails?: Array<{ uniqueId?: string; imei?: string; color?: string }>;
    price: string;
    cost: string;
    tagoloanStock: string;
    villanuevaStock: string;
    jasaanStock: string;
  }[]>([
    { type: 'Storage', name: '32 GB', ram: '', color: '', storage: '32 GB', productId: '', uniqueIds: [], unitDetails: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
    { type: 'Storage', name: '64 GB', ram: '', color: '', storage: '64 GB', productId: '', uniqueIds: [], unitDetails: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
    { type: 'Storage', name: '128 GB', ram: '', color: '', storage: '128 GB', productId: '', uniqueIds: [], unitDetails: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
    { type: 'Storage', name: '256 GB', ram: '', color: '', storage: '256 GB', productId: '', uniqueIds: [], unitDetails: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' }
  ]);

  function getVariantStockCount(v: { tagoloanStock?: string; villanuevaStock?: string; jasaanStock?: string }): number {
    if (!v) return 0;
    if (isSuperAdmin) {
      const t = parseInt(v.tagoloanStock || '0', 10) || 0;
      const vil = parseInt(v.villanuevaStock || '0', 10) || 0;
      const j = parseInt(v.jasaanStock || '0', 10) || 0;
      return Math.max(0, t + vil + j);
    }
    const b = (userBranch || 'Tagoloan').toLowerCase();
    if (b === 'villanueva') return Math.max(0, parseInt(v.villanuevaStock || '0', 10) || 0);
    if (b === 'jasaan') return Math.max(0, parseInt(v.jasaanStock || '0', 10) || 0);
    return Math.max(0, parseInt(v.tagoloanStock || '0', 10) || 0);
  }

  const [addSequenceOffset, setAddSequenceOffset] = useState<number>(0);
  const [editSequenceOffset, setEditSequenceOffset] = useState<number>(0);

  function getVariantStartUnitIndex(
    variants: { tagoloanStock?: string; villanuevaStock?: string; jasaanStock?: string }[], 
    vIndex: number,
    baseOffset: number = 0
  ): number {
    let count = baseOffset + 1;
    for (let i = 0; i < vIndex; i++) {
      const v = variants[i];
      if (!v) continue;
      count += getVariantStockCount(v);
    }
    return count;
  }

  // Dynamically resolve next available unit sequence for Add Product
  useEffect(() => {
    if (!isAddModalOpen) return;
    const targetBranch = isSuperAdmin
      ? (newDeviceBranch && newDeviceBranch !== 'all' ? newDeviceBranch : (selectedBranch !== 'all' ? selectedBranch : 'Tagoloan'))
      : (userBranch || 'Tagoloan');

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/inventory/units/next-sequence?model=${encodeURIComponent(newDeviceName || 'MODEL')}&branch=${encodeURIComponent(targetBranch)}`);
        if (res.ok) {
          const data = await res.json();
          setAddSequenceOffset(Math.max(0, (data.nextIndex || 1) - 1));
        }
      } catch (e) {
        console.warn('Failed to fetch next unit sequence:', e);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [isAddModalOpen, newDeviceName, newDeviceBranch, selectedBranch, isSuperAdmin, userBranch]);

  // Edit Product State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<any | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editDeviceName, setEditDeviceName] = useState('');
  const [editDeviceCost, setEditDeviceCost] = useState('');
  const [editDevicePrice, setEditDevicePrice] = useState('');
  const [editDeviceDiscount, setEditDeviceDiscount] = useState('0');
  const [editDeviceDiscountStartDate, setEditDeviceDiscountStartDate] = useState(getTodayDateString());
  const [editDeviceDiscountEndDate, setEditDeviceDiscountEndDate] = useState('');
  const [editDeviceCategory, setEditDeviceCategory] = useState('');
  const [editDeviceType, setEditDeviceType] = useState('Smartphone');
  const [editDeviceSpecs, setEditDeviceSpecs] = useState('');
  const [editDeviceIsPreOwned, setEditDeviceIsPreOwned] = useState(false);
  const [editDeviceAsLowAs, setEditDeviceAsLowAs] = useState('');
  const [editDeviceWarranty, setEditDeviceWarranty] = useState('');
  const [editDeviceDownpayment, setEditDeviceDownpayment] = useState('');
  
  // Unified Edit Product Images (1 to 5)
  const [editImages, setEditImages] = useState<{ id: string; type: 'existing' | 'new'; url: string; file?: File }[]>([]);

  // Dynamically resolve next available unit sequence for Edit Product
  useEffect(() => {
    if (!isEditModalOpen || !productToEdit) return;
    const targetBranch = isSuperAdmin ? (selectedBranch !== 'all' ? selectedBranch : 'Tagoloan') : (userBranch || 'Tagoloan');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/inventory/units/next-sequence?model=${encodeURIComponent(editDeviceName || productToEdit.name || 'MODEL')}&branch=${encodeURIComponent(targetBranch)}&deviceId=${encodeURIComponent(productToEdit.id)}`);
        if (res.ok) {
          const data = await res.json();
          setEditSequenceOffset(Math.max(0, (data.nextIndex || 1) - 1));
        }
      } catch (e) {
        console.warn('Failed to fetch edit unit sequence:', e);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [isEditModalOpen, editDeviceName, productToEdit, selectedBranch, isSuperAdmin, userBranch]);

  const handleAddEditImages = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const validFiles = fileArray.filter(f => {
      const isImg = f.type.startsWith('image/');
      const isValidSize = f.size <= 10 * 1024 * 1024;
      if (!isImg) alert(`${f.name} is not a valid image format (JPG, PNG, WEBP).`);
      else if (!isValidSize) alert(`${f.name} exceeds 10MB.`);
      return isImg && isValidSize;
    });

    if (validFiles.length === 0) return;

    const remainingSlots = 5 - editImages.length;
    if (remainingSlots <= 0) {
      alert('You have already added the maximum limit of 5 product images.');
      return;
    }

    const filesToAdd = validFiles.slice(0, remainingSlots);
    if (validFiles.length > remainingSlots) {
      alert(`Only ${remainingSlots} more image(s) could be added. Maximum 5 images allowed.`);
    }

    const newItems = filesToAdd.map(file => ({
      id: `new-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      type: 'new' as const,
      url: URL.createObjectURL(file),
      file
    }));

    setEditImages(prev => [...prev, ...newItems]);
    setEditImageValidationError(false);
  };

  const handleRemoveEditImage = (idx: number) => {
    setEditImages(prev => prev.filter((_, i) => i !== idx));
  };

  const handleMoveEditImage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= editImages.length) return;
    setEditImages(prev => {
      const updated = [...prev];
      const [item] = updated.splice(fromIdx, 1);
      if (item) updated.splice(toIdx, 0, item);
      return updated;
    });
  };

  const [editDeviceDownpaymentImage, setEditDeviceDownpaymentImage] = useState<File | null>(null);
  const [editDeviceDownpaymentImagePreview, setEditDeviceDownpaymentImagePreview] = useState<string | null>(null);
  const [editVariants, setEditVariants] = useState<{
    id?: string;
    type: string;
    name: string;
    ram?: string;
    color: string;
    storage: string;
    productId: string;
    uniqueId?: string;
    uniqueIds?: string[];
    unitDetails?: Array<{ id?: string; uniqueId?: string; imei?: string; color?: string }>;
    price: string;
    cost: string;
    tagoloanStock: string;
    villanuevaStock: string;
    jasaanStock: string;
  }[]>([]);

  // Discard / Form Termination Modal State
  const [discardModalState, setDiscardModalState] = useState<{
    isOpen: boolean;
    target: 'add_product' | 'edit_product' | 'discount' | null;
  }>({ isOpen: false, target: null });

  const resetAddProductForm = () => {
    setIsAddModalOpen(false);
    setNewDeviceName('');
    setNewDeviceCost('');
    setNewDevicePrice('');
    setNewDeviceDiscount('');
    setNewDeviceDiscountStartDate(getTodayDateString());
    setNewDeviceDiscountEndDate('');
    setNewDeviceCategory('');
    setNewDeviceType('Smartphone');
    setNewDeviceSpecs('');
    setNewDeviceIsPreOwned(false);
    setNewDeviceAsLowAs('');
    setNewDeviceWarranty('');
    setNewDeviceDownpayment('');
    setNewDeviceImages([]);
    setNewDeviceImagePreviews([]);
    setNewDeviceDownpaymentImage(null);
    setNewDeviceDownpaymentImagePreview(null);
    setAddUnitValidationError(null);
    setAddInvalidUnitFields([]);
    setAddImageValidationError(false);
    setAddVariants([
      { type: 'Storage', name: '32 GB', ram: '', color: '', storage: '32 GB', productId: '', uniqueIds: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
      { type: 'Storage', name: '64 GB', ram: '', color: '', storage: '64 GB', productId: '', uniqueIds: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
      { type: 'Storage', name: '128 GB', ram: '', color: '', storage: '128 GB', productId: '', uniqueIds: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
      { type: 'Storage', name: '256 GB', ram: '', color: '', storage: '256 GB', productId: '', uniqueIds: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' }
    ]);
  };

  const resetEditProductForm = () => {
    setIsEditModalOpen(false);
    setProductToEdit(null);
    setEditDeviceName('');
    setEditDeviceCost('');
    setEditDevicePrice('');
    setEditDeviceDiscount('0');
    setEditDeviceDiscountStartDate(getTodayDateString());
    setEditDeviceDiscountEndDate('');
    setEditDeviceCategory('');
    setEditDeviceType('Smartphone');
    setEditDeviceSpecs('');
    setEditDeviceIsPreOwned(false);
    setEditDeviceAsLowAs('');
    setEditDeviceWarranty('');
    setEditDeviceDownpayment('');
    setEditImages([]);
    setEditDeviceDownpaymentImage(null);
    setEditDeviceDownpaymentImagePreview(null);
    setEditVariants([]);
    setEditUnitValidationError(null);
    setEditInvalidUnitFields([]);
    setEditImageValidationError(false);
  };

  const resetDiscountForm = () => {
    setDiscountModalOpen(false);
    setDiscountDeviceId('');
    setDiscountVariantId('');
    setDiscountBrandFilter('ALL');
    setDiscountType('PERCENTAGE');
    setDiscountValue('');
    setDiscountStartDate(getTodayDateString());
    setDiscountStartTime('00:00');
    setDiscountEndDate('');
    setDiscountEndTime('23:59');
    setDiscountError(null);
  };

  const addProductInitialSnapshotRef = useRef<string | null>(null);
  const editProductInitialSnapshotRef = useRef<string | null>(null);
  const discountInitialSnapshotRef = useRef<string | null>(null);
  const currentEditProductSnapshotRef = useRef<string>('');

  const getAddProductSnapshot = () =>
    JSON.stringify({
      newDeviceName,
      newDeviceCost,
      newDevicePrice,
      newDeviceDiscount,
      newDeviceDiscountStartDate,
      newDeviceDiscountEndDate,
      newDeviceCategory,
      newDeviceType,
      newDeviceSpecs,
      newDeviceIsPreOwned,
      newDeviceAsLowAs,
      newDeviceWarranty,
      newDeviceDownpayment,
      newDeviceBranch,
      newDeviceImagesCount: newDeviceImages.length,
      hasDownpaymentImg: Boolean(newDeviceDownpaymentImage),
      addVariants,
    });

  const getEditProductSnapshot = (variantsOverride = editVariants) =>
    JSON.stringify({
      editDeviceName,
      editDeviceCost,
      editDevicePrice,
      editDeviceDiscount,
      editDeviceDiscountStartDate,
      editDeviceDiscountEndDate,
      editDeviceCategory,
      editDeviceType,
      editDeviceSpecs,
      editDeviceIsPreOwned,
      editDeviceAsLowAs,
      editDeviceWarranty,
      editDeviceDownpayment,
      editImages: editImages.map((img) => ({ id: img.id, type: img.type, url: img.url })),
      hasDownpaymentImgFile: Boolean(editDeviceDownpaymentImage),
      editDeviceDownpaymentImagePreview,
      editVariants: variantsOverride,
    });

  const getDiscountSnapshot = () =>
    JSON.stringify({
      discountBrandFilter,
      discountDeviceId,
      discountVariantId,
      discountBranch,
      discountType,
      discountValue,
      discountStartDate,
      discountStartTime,
      discountEndDate,
      discountEndTime,
    });

  currentEditProductSnapshotRef.current = getEditProductSnapshot();

  useEffect(() => {
    if (isAddModalOpen) {
      if (addProductInitialSnapshotRef.current === null) {
        addProductInitialSnapshotRef.current = getAddProductSnapshot();
      }
    } else {
      addProductInitialSnapshotRef.current = null;
    }
  }, [isAddModalOpen]);

  useEffect(() => {
    if (isEditModalOpen) {
      if (editProductInitialSnapshotRef.current === null) {
        editProductInitialSnapshotRef.current = getEditProductSnapshot();
      }
    } else {
      editProductInitialSnapshotRef.current = null;
    }
  }, [isEditModalOpen]);

  useEffect(() => {
    if (discountModalOpen) {
      if (discountInitialSnapshotRef.current === null) {
        discountInitialSnapshotRef.current = getDiscountSnapshot();
      }
    } else {
      discountInitialSnapshotRef.current = null;
    }
  }, [discountModalOpen]);

  const requestCloseModal = (target: 'add_product' | 'edit_product' | 'discount') => {
    if (target === 'add_product') {
      const isDirty =
        addProductInitialSnapshotRef.current !== null &&
        getAddProductSnapshot() !== addProductInitialSnapshotRef.current;
      if (!isDirty) {
        resetAddProductForm();
        return;
      }
    } else if (target === 'edit_product') {
      const isDirty =
        editProductInitialSnapshotRef.current !== null &&
        getEditProductSnapshot() !== editProductInitialSnapshotRef.current;
      if (!isDirty) {
        resetEditProductForm();
        return;
      }
    } else if (target === 'discount') {
      const isDirty =
        discountInitialSnapshotRef.current !== null &&
        getDiscountSnapshot() !== discountInitialSnapshotRef.current;
      if (!isDirty) {
        resetDiscountForm();
        return;
      }
    }
    setDiscardModalState({ isOpen: true, target });
  };

  const handleConfirmDiscard = () => {
    if (discardModalState.target === 'add_product') {
      resetAddProductForm();
    } else if (discardModalState.target === 'edit_product') {
      resetEditProductForm();
    } else if (discardModalState.target === 'discount') {
      resetDiscountForm();
    }
    setDiscardModalState({ isOpen: false, target: null });
  };

  function getTodayDateString() {
    const d = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function formatDateForInput(dateStr?: string | null) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function generateAutoProductId(modelName: string, variantName: string, isPreOwned: boolean = false) {
    const cleanModel = (modelName || 'DEVICE')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    const trimmedVariant = (variantName || 'STD').trim().toUpperCase();
    const storageNumMatch = trimmedVariant.match(/^(\d+)\s*(GB|TB)$/i);
    let cleanVar = '';
    if (storageNumMatch && storageNumMatch[1]) {
      cleanVar = storageNumMatch[1];
    } else {
      cleanVar = trimmedVariant
        .replace(/[^A-Z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
    }

    if (!cleanVar) cleanVar = 'STD';
    const base = `${cleanModel}-${cleanVar}`;
    return isPreOwned && !base.endsWith('-PO') ? `${base}-PO` : base;
  }

  function getCurrentTimeString() {
    const d = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function getDefaultEndDateTime() {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  // Discount Product Handlers
  const handleOpenAddDiscount = async (preselectedProduct?: any) => {
    setDiscountError(null);
    setDiscountType('PERCENTAGE');
    setDiscountValue('');
    setDiscountStartDate(getTodayDateString());
    setDiscountStartTime(getCurrentTimeString());
    setDiscountEndDate(getDefaultEndDateTime());
    setDiscountEndTime('23:59');
    setDiscountVariantId('');

    const initialBranch = isSuperAdmin ? (selectedBranch === 'all' ? 'Tagoloan' : (selectedBranch || 'Tagoloan')) : (userBranch || 'Tagoloan');
    setDiscountBranch(initialBranch);

    try {
      const activeBranchParam = isSuperAdmin ? '' : userBranch;
      const res = await fetch(`/api/devices?limit=250&branch=${encodeURIComponent(activeBranchParam || '')}`);
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data.devices) ? data.devices : (Array.isArray(data) ? data : []);
        setAllEligibleProducts(list);

        if (preselectedProduct) {
          setDiscountDeviceId(preselectedProduct.id);
          setDiscountBrandFilter(preselectedProduct.category?.id || preselectedProduct.categoryId || 'ALL');
          if (preselectedProduct.discount && preselectedProduct.discount > 0) {
            setDiscountValue(String(preselectedProduct.discount));
            if (preselectedProduct.discountStartDate) {
              const start = new Date(preselectedProduct.discountStartDate);
              setDiscountStartDate(formatDateForInput(preselectedProduct.discountStartDate));
              const pad = (n: number) => n.toString().padStart(2, '0');
              setDiscountStartTime(`${pad(start.getHours())}:${pad(start.getMinutes())}`);
            }
            if (preselectedProduct.discountEndDate) {
              const end = new Date(preselectedProduct.discountEndDate);
              setDiscountEndDate(formatDateForInput(preselectedProduct.discountEndDate));
              const pad = (n: number) => n.toString().padStart(2, '0');
              setDiscountEndTime(`${pad(end.getHours())}:${pad(end.getMinutes())}`);
            }
          }
        } else if (list.length > 0) {
          setDiscountDeviceId(list[0].id);
          setDiscountBrandFilter('ALL');
        }
      }
    } catch (e) {
      console.error('Failed to load eligible products for discount:', e);
      if (preselectedProduct) {
        setDiscountDeviceId(preselectedProduct.id);
      } else if (products.length > 0) {
        setDiscountDeviceId(products[0].id);
      }
    }

    setDiscountModalOpen(true);
  };

  const handleSaveDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDiscountError(null);

    if (!discountDeviceId) {
      setDiscountError('Please select a product to apply the discount.');
      return;
    }

    const numVal = parseFloat(discountValue);
    if (isNaN(numVal) || numVal <= 0) {
      setDiscountError('Please enter a valid positive discount value.');
      return;
    }

    if (discountType === 'FIXED' && numVal >= 2000) {
      setDiscountError('For fixed discounts, the discount amount must be LESS THAN ₱2,000.');
      return;
    }

    if (discountType === 'PERCENTAGE' && (numVal <= 0 || numVal >= 100)) {
      setDiscountError('Discount percentage must be between 1% and 99%.');
      return;
    }

    if (!discountStartDate || !discountEndDate) {
      setDiscountError('Please provide both start and end dates.');
      return;
    }

    const startIso = new Date(`${discountStartDate}T${discountStartTime || '00:00'}:00`);
    const endIso = new Date(`${discountEndDate}T${discountEndTime || '23:59'}:00`);

    if (isNaN(startIso.getTime()) || isNaN(endIso.getTime())) {
      setDiscountError('Invalid date or time entered.');
      return;
    }

    if (startIso >= endIso) {
      setDiscountError('Discount start date and time must be earlier than the end date and time.');
      return;
    }

    setIsSavingDiscount(true);
    try {
      const res = await fetch('/api/inventory/discount', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: discountDeviceId,
          variantId: discountVariantId || undefined,
          branch: discountBranch,
          discountType,
          discountValue: numVal,
          discountStartDate: startIso.toISOString(),
          discountEndDate: endIso.toISOString()
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setDiscountError(data.error || 'Failed to save discount.');
        return;
      }

      setDiscountModalOpen(false);
      fetchProducts();
      fetchDiscountsList();
      setSuccessModalContent({
        title: 'Discount Applied Successfully!',
        message: data.message || `Discount has been configured for the selected product and is now live.`
      });
      setSuccessModalOpen(true);
    } catch (err: any) {
      console.error('Error saving discount:', err);
      setDiscountError(err.message || 'An unexpected error occurred while saving the discount.');
    } finally {
      setIsSavingDiscount(false);
    }
  };

  const handleRemoveDiscount = async (deviceId: string) => {
    if (!confirm('Are you sure you want to remove this discount? The product will revert to its original price immediately.')) {
      return;
    }

    try {
      const res = await fetch(`/api/inventory/discount?deviceId=${deviceId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchProducts();
        fetchDiscountsList();
        setSuccessModalContent({
          title: 'Discount Removed',
          message: 'The discount was removed and the original product price has been restored.'
        });
        setSuccessModalOpen(true);
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to remove discount.');
      }
    } catch (err) {
      console.error('Error removing discount:', err);
      alert('Error removing discount.');
    }
  };

  const fetchDiscountsList = async () => {
    setIsDiscountsLoading(true);
    try {
      const branchParam = isSuperAdmin ? (selectedBranch === 'all' ? '' : selectedBranch) : userBranch;
      const res = await fetch(`/api/inventory/discount?branch=${encodeURIComponent(branchParam || '')}&t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        setDiscountsList(Array.isArray(data.discounts) ? data.discounts : []);
      }
    } catch (err) {
      console.error('Failed to load discounts list:', err);
    } finally {
      setIsDiscountsLoading(false);
    }
  };

  // Fetch Products
  const fetchProducts = () => {
    setIsLoading(true);
    const activeBranchParam = isSuperAdmin ? selectedBranch : userBranch;
    const url = `/api/devices?page=${currentPage}&limit=${itemsPerPage}&search=${encodeURIComponent(searchQuery)}&categoryId=${selectedCategory}&type=${selectedDeviceType}&condition=${selectedCondition}&branch=${encodeURIComponent(activeBranchParam)}&stockStatus=${stockStatusFilter}`;

    fetch(url)
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.devices)) {
          setTotalPages(data.totalPages || 1);
          setTotalCount(data.total || 0);
          setProducts(data.devices);
        } else if (Array.isArray(data)) {
          setProducts(data);
          setTotalCount(data.length);
          setTotalPages(1);
        }
      })
      .catch(err => console.error("Error fetching inventory:", err))
      .finally(() => setIsLoading(false));
  };

  const fetchInstallmentApplications = async (targetPage: number = installmentCurrentPage) => {
    setIsInstallmentLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(targetPage));
      params.set('limit', String(installmentItemsPerPage));
      if (installmentSearch.trim()) params.set('search', installmentSearch.trim());
      if (installmentStatusFilter !== 'all') params.set('status', installmentStatusFilter);
      if (installmentProviderFilter !== 'all') params.set('provider', installmentProviderFilter);
      if (isSuperAdmin && installmentBranchFilter !== 'all') {
        params.set('branch', installmentBranchFilter);
      } else if (!isSuperAdmin) {
        params.set('branch', userBranch);
      }

      const res = await fetch(`/api/admin/installment-applications?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setInstallmentApplications(data.applications || []);
        setInstallmentTotalCount(data.totalCount || 0);
        setInstallmentTotalPages(data.totalPages || 1);
        setInstallmentCurrentPage(data.page || targetPage);
        setInstallmentPendingCount(data.pendingCount || 0);
      }
    } catch (err) {
      console.error("Failed to load installment applications:", err);
    } finally {
      setIsInstallmentLoading(false);
    }
  };

  const prevInstallmentPage = () => {
    if (installmentCurrentPage > 1) {
      const p = installmentCurrentPage - 1;
      setInstallmentCurrentPage(p);
      fetchInstallmentApplications(p);
    }
  };

  const nextInstallmentPage = () => {
    if (installmentCurrentPage < installmentTotalPages) {
      const p = installmentCurrentPage + 1;
      setInstallmentCurrentPage(p);
      fetchInstallmentApplications(p);
    }
  };

  const goToInstallmentPage = (p: number) => {
    setInstallmentCurrentPage(p);
    fetchInstallmentApplications(p);
  };

  const getInstallmentPageNumbers = () => {
    const total = Math.max(1, installmentTotalPages);
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    if (installmentCurrentPage <= 3) {
      return [1, 2, 3, 4, '...', total];
    }
    if (installmentCurrentPage >= total - 2) {
      return [1, '...', total - 3, total - 2, total - 1, total];
    }
    return [1, '...', installmentCurrentPage - 1, installmentCurrentPage, installmentCurrentPage + 1, '...', total];
  };

  const startInstallmentItem = installmentTotalCount === 0 ? 0 : (installmentCurrentPage - 1) * installmentItemsPerPage + 1;
  const endInstallmentItem = Math.min(installmentCurrentPage * installmentItemsPerPage, installmentTotalCount);

  const handleApplyInstallmentFilters = () => {
    setInstallmentCurrentPage(1);
    fetchInstallmentApplications(1);
  };

  // Auto-fetch installment counts and auto-open modal if navigated from notification
  useEffect(() => {
    fetchInstallmentApplications();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('openInstallment') === 'true' || params.get('tab') === 'installment') {
        setInstallmentModalOpen(true);
        const newUrl = window.location.pathname;
        window.history.replaceState({}, '', newUrl);
      }
    }
  }, [userBranch, isSuperAdmin]);

  const handleUpdateAppStatus = async (appId: string, newStatus: string) => {
    setUpdatingAppId(appId);
    try {
      const res = await fetch(`/api/admin/installment-applications/${appId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        setInstallmentApplications(prev => prev.map(app => app.id === appId ? { ...app, status: newStatus } : app));
        if (newStatus !== 'Pending') {
          setInstallmentPendingCount(prev => Math.max(0, prev - 1));
        }
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to update application status.');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating application status.');
    } finally {
      setUpdatingAppId(null);
    }
  };

  useEffect(() => {
    fetch('/api/admin/installment-applications')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          setInstallmentPendingCount(data.pendingCount || 0);
        }
      })
      .catch(() => {});
  }, [userBranch]);

  const fetchCategories = () => {
    fetch('/api/categories?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setCategories(data);
      })
      .catch(err => console.error("Error fetching categories:", err));
  };

  const [brandSearchTerm, setBrandSearchTerm] = useState('');

  const handleCatImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const compressed = await imageCompression(file, { maxSizeMB: 0.5, maxWidthOrHeight: 800, useWebWorker: true });
        setNewCatImage(compressed);
        setNewCatImagePreview(URL.createObjectURL(compressed));
      } catch (err) {
        console.error("Compression error:", err);
        setNewCatImage(file);
        setNewCatImagePreview(URL.createObjectURL(file));
      }
    }
  };

  const [editingCategory, setEditingCategory] = useState<{ id: string; name: string; logoUrl?: string | null } | null>(null);
  const [removeEditingCatLogo, setRemoveEditingCatLogo] = useState(false);

  // Lock background page scroll while inventory modals are open
  useEffect(() => {
    const anyModalOpen = categoriesModalOpen || isAddModalOpen || isEditModalOpen;
    if (anyModalOpen) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      document.querySelectorAll('main, .overflow-y-auto').forEach((el) => {
        if (!el.closest('.fixed.inset-0')) {
          (el as HTMLElement).style.overflow = 'hidden';
        }
      });
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      document.querySelectorAll('main, .overflow-y-auto').forEach((el) => {
        if (!el.closest('.fixed.inset-0')) {
          (el as HTMLElement).style.overflow = '';
        }
      });
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      document.querySelectorAll('main, .overflow-y-auto').forEach((el) => {
        if (!el.closest('.fixed.inset-0')) {
          (el as HTMLElement).style.overflow = '';
        }
      });
    };
  }, [categoriesModalOpen, isAddModalOpen, isEditModalOpen]);

  const handleStartEditCategory = (cat: { id: string; name: string; logoUrl?: string | null }) => {
    setEditingCategory(cat);
    setNewCatName(cat.name);
    setNewCatImage(null);
    setNewCatImagePreview(cat.logoUrl || null);
    setRemoveEditingCatLogo(false);
  };

  const handleCancelEditCategory = () => {
    setEditingCategory(null);
    setNewCatName('');
    setNewCatImage(null);
    setNewCatImagePreview(null);
    setRemoveEditingCatLogo(false);
  };

  const handleAddCategory = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newCatName.trim()) {
      alert('Please enter a brand name.');
      return;
    }
    setIsAddingCat(true);
    const formData = new FormData();
    formData.append('categoryName', newCatName.trim());
    if (newCatImage) formData.append('categoryImage', newCatImage);

    if (editingCategory) {
      formData.append('id', editingCategory.id);
      if (removeEditingCatLogo && !newCatImage) {
        formData.append('removeLogo', 'true');
      }
      try {
        const res = await fetch('/api/categories', {
          method: 'PUT',
          body: formData,
        });
        if (res.ok) {
          const updatedCat = await res.json();
          handleCancelEditCategory();
          fetchCategories();
          fetchProducts();
          setSuccessModalContent({ title: 'Brand Updated', message: `Brand "${updatedCat.name}" has been updated.` });
          setSuccessModalOpen(true);
        } else {
          const data = await res.json().catch(() => ({}));
          alert(data.error || 'Failed to update brand');
        }
      } catch (err: any) {
        console.error(err);
        alert('Network error while updating brand');
      } finally {
        setIsAddingCat(false);
      }
      return;
    }

    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const createdCat = await res.json();
        setNewCatName('');
        setNewCatImage(null);
        setNewCatImagePreview(null);
        fetchCategories();
        if (isAddModalOpen) {
          setNewDeviceCategory(createdCat.id);
        }
        setSuccessModalContent({ title: 'Brand Added', message: `Brand "${createdCat.name}" was added successfully.` });
        setSuccessModalOpen(true);
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to add brand');
      }
    } catch (err: any) {
      console.error(err);
      alert('Network error while adding brand');
    } finally {
      setIsAddingCat(false);
    }
  };

  const handleDeleteCategory = (catId: string, catName: string, logoUrl?: string) => {
    setBrandDeleteError(null);
    setBrandToDelete({ id: catId, name: catName, logoUrl });
  };

  const handleConfirmDeleteBrand = async () => {
    if (!brandToDelete) return;
    setIsDeletingCats(true);
    setBrandDeleteError(null);
    try {
      const res = await fetch('/api/categories', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [brandToDelete.id] })
      });
      if (res.ok) {
        const deletedName = brandToDelete.name;
        const deletedId = brandToDelete.id;
        setBrandToDelete(null);
        fetchCategories();
        if (selectedCategory === deletedId) {
          setSelectedCategory('All');
        }
        setSuccessModalContent({ title: 'Brand Deleted', message: `Brand "${deletedName}" has been removed.` });
        setSuccessModalOpen(true);
      } else {
        const data = await res.json();
        setBrandDeleteError(data.error || 'Failed to delete brand. It may be assigned to existing products.');
      }
    } catch (err: any) {
      console.error(err);
      setBrandDeleteError('Network error while deleting brand');
    } finally {
      setIsDeletingCats(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchProducts();
    }, 300);
    return () => clearTimeout(delayDebounceFn);
  }, [currentPage, searchQuery, selectedCategory, selectedDeviceType, selectedCondition, selectedBranch, stockStatusFilter]);

  useEffect(() => {
    fetchCategories();
  }, []);

  // Real-time listener & periodic polling for new product additions
  useEffect(() => {
    const checkLatestNewProducts = async () => {
      try {
        const branchParam = isSuperAdmin ? 'all' : userBranch;
        const res = await fetch(`/api/notifications?limit=5&branch=${encodeURIComponent(branchParam)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data && Array.isArray(data.notifications)) {
          const latestNewProdNotif = data.notifications.find(
            (n: any) => n.type === 'NEW_PRODUCT' && !n.isRead && new Date(n.createdAt).getTime() > lastCheckedNotifTimeRef.current
          );
          if (latestNewProdNotif) {
            lastCheckedNotifTimeRef.current = new Date(latestNewProdNotif.createdAt).getTime();
            setNewProductAlert({
              id: latestNewProdNotif.id,
              title: latestNewProdNotif.title,
              message: latestNewProdNotif.message,
              branch: latestNewProdNotif.branch || userBranch,
            });
          }
        }
      } catch (e) {
        // Silent catch for background checks
      }
    };

    const interval = setInterval(checkLatestNewProducts, 10000);
    const handleNotifUpdate = () => checkLatestNewProducts();
    window.addEventListener('notificationsUpdated', handleNotifUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener('notificationsUpdated', handleNotifUpdate);
    };
  }, [isSuperAdmin, userBranch]);

  // Fetch Stock Movements History
  const fetchHistory = (page = historyPage) => {
    setIsHistoryLoading(true);
    const branchQuery = isSuperAdmin ? historyBranchFilter : userBranch;
    fetch(`/api/inventory/history?branch=${encodeURIComponent(branchQuery)}&type=${historyTypeFilter}&page=${page}&limit=${HISTORY_ITEMS_PER_PAGE}`)
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.movements)) {
          setMovements(data.movements);
          setHistoryTotalCount(data.total || 0);
          setHistoryTotalPages(data.totalPages || 1);
        }
      })
      .catch(err => console.error("Failed to load inventory history:", err))
      .finally(() => setIsHistoryLoading(false));
  };

  // Fetch Physical Units (IMEIs)
  const fetchUnits = () => {
    setIsUnitsLoading(true);
    const branchQuery = isSuperAdmin ? selectedBranch : userBranch;
    fetch(`/api/inventory/units?branch=${encodeURIComponent(branchQuery)}&status=${unitsStatusFilter}&search=${encodeURIComponent(unitsSearch)}`)
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.units)) {
          setDeviceUnits(data.units);
        }
      })
      .catch(err => console.error("Failed to load device units:", err))
      .finally(() => setIsUnitsLoading(false));
  };

  const toggleVariantDropdown = (variantId: string, deviceId: string) => {
    if (expandedVariantIds.includes(variantId)) {
      setExpandedVariantIds(prev => prev.filter(id => id !== variantId));
    } else {
      setExpandedVariantIds(prev => [...prev, variantId]);
      fetchVariantUnits(variantId, deviceId);
    }
  };

  const fetchVariantUnits = async (variantId: string, deviceId: string) => {
    setLoadingVariantUnits(prev => ({ ...prev, [variantId]: true }));
    try {
      const targetBranch = isSuperAdmin ? selectedBranch : userBranch;
      const branchQuery = targetBranch && targetBranch !== 'all' ? `&branch=${encodeURIComponent(targetBranch)}` : (userBranch ? `&branch=${encodeURIComponent(userBranch)}` : '');
      const res = await fetch(`/api/inventory/units?deviceId=${encodeURIComponent(deviceId)}&variationId=${encodeURIComponent(variantId)}${branchQuery}&limit=100&autoCreateSlots=true`);
      const data = await res.json();
      if (res.ok && data.units) {
        setVariantUnitsMap(prev => ({ ...prev, [variantId]: data.units }));
        const inputs: Record<string, string> = {};
        data.units.forEach((u: any) => {
          inputs[u.id] = u.realImei || (/^\d{14,16}$/.test(u.imei) ? u.imei : '');
        });
        setVariantUnitsImeiInput(prev => ({ ...prev, ...inputs }));
      }
    } catch (err) {
      console.error('Failed to load variant units:', err);
    } finally {
      setLoadingVariantUnits(prev => ({ ...prev, [variantId]: false }));
    }
  };

  const handleSaveSingleUnitImei = async (unit: any, variantKey: string) => {
    const currentVal = (variantUnitsImeiInput[unit.id] ?? '').trim();
    if (!currentVal) {
      setUnitErrorMessage(prev => ({ ...prev, [unit.id]: 'Please enter a valid 14-16 digit IMEI.' }));
      return;
    }
    if (!/^\d{14,16}$/.test(currentVal)) {
      setUnitErrorMessage(prev => ({ ...prev, [unit.id]: 'IMEI must be 14-16 numeric digits.' }));
      return;
    }

    setUnitErrorMessage(prev => ({ ...prev, [unit.id]: '' }));
    setSavingUnitStatus(prev => ({ ...prev, [unit.id]: 'saving' }));

    try {
      const res = await fetch('/api/inventory/units', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          unitId: unit.id,
          imei: currentVal,
          uniqueId: unit.uniqueId
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setSavingUnitStatus(prev => ({ ...prev, [unit.id]: 'error' }));
        setUnitErrorMessage(prev => ({ ...prev, [unit.id]: data.error || 'Failed to save IMEI.' }));
        return;
      }

      setSavingUnitStatus(prev => ({ ...prev, [unit.id]: 'saved' }));
      setVariantUnitsMap(prev => {
        const currentList = prev[variantKey] || [];
        return {
          ...prev,
          [variantKey]: currentList.map(u => u.id === unit.id ? data.unit : u)
        };
      });

      setTimeout(() => {
        setSavingUnitStatus(prev => ({ ...prev, [unit.id]: 'idle' }));
      }, 2500);
    } catch (err: any) {
      setSavingUnitStatus(prev => ({ ...prev, [unit.id]: 'error' }));
      setUnitErrorMessage(prev => ({ ...prev, [unit.id]: err.message || 'Error saving IMEI.' }));
    }
  };

  useEffect(() => {
    if (historyModalOpen) fetchHistory(historyPage);
  }, [historyModalOpen, historyBranchFilter, historyTypeFilter, historyPage]);

  useEffect(() => {
    if (unitsModalOpen) fetchUnits();
  }, [unitsModalOpen, unitsStatusFilter, unitsSearch, selectedBranch]);

  // Handle Inter-Branch Transfer
  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferDeviceId || !transferFromBranch || !transferToBranch || !transferQuantity) {
      setTransferError('Please fill in all required transfer fields.');
      return;
    }

    setIsTransferring(true);
    setTransferError(null);

    try {
      const res = await fetch('/api/inventory/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: transferDeviceId,
          variationId: transferVariationId || undefined,
          fromBranch: transferFromBranch,
          toBranch: transferToBranch,
          quantity: parseInt(transferQuantity, 10),
          notes: transferNotes
        })
      });

      if (res.ok) {
        setTransferModalOpen(false);
        setTransferQuantity('1');
        setTransferNotes('');
        setSuccessModalContent({
          title: 'Transfer Completed!',
          message: `Successfully transferred ${transferQuantity} unit(s) from ${transferFromBranch} to ${transferToBranch}.`
        });
        setSuccessModalOpen(true);
        fetchProducts();
      } else {
        const errData = await res.json().catch(() => ({}));
        setTransferError(errData.error || 'Failed to complete stock transfer');
      }
    } catch (err: any) {
      setTransferError(err.message || 'Error occurred during transfer');
    } finally {
      setIsTransferring(false);
    }
  };

  // Handle Quick Stock Adjust / Restock
  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem || !adjustStockVal) return;

    setIsAdjusting(true);
    setAdjustError(null);

    try {
      const res = await fetch('/api/inventory/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: adjustItem.device.id,
          variationId: adjustItem.variant?.id,
          productId: adjustItem.variant?.productId,
          branch: adjustBranch,
          newStock: parseInt(adjustStockVal, 10),
          adjustmentType: adjustType,
          notes: adjustNotes
        })
      });

      if (res.ok) {
        setAdjustModalOpen(false);
        setAdjustStockVal('');
        setAdjustNotes('');
        setSuccessModalContent({
          title: 'Stock Updated!',
          message: `Stock for ${adjustItem.variant?.productId || adjustItem.device.name} in ${adjustBranch} has been successfully updated.`
        });
        setSuccessModalOpen(true);
        fetchProducts();
      } else {
        const errData = await res.json().catch(() => ({}));
        setAdjustError(errData.error || 'Failed to update stock');
      }
    } catch (err: any) {
      setAdjustError(err.message || 'Error occurred during stock update');
    } finally {
      setIsAdjusting(false);
    }
  };

  // Register New Physical IMEI Unit
  const handleRegisterImei = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newImeiInput || !newImeiDeviceId) {
      setImeiError('Please provide a valid device and 15-digit IMEI.');
      return;
    }

    setIsRegisteringImei(true);
    setImeiError(null);

    try {
      const res = await fetch('/api/inventory/units', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imei: newImeiInput.trim(),
          deviceId: newImeiDeviceId,
          variationId: newImeiVariantId || undefined,
          branch: newImeiBranch
        })
      });

      if (res.ok) {
        setNewImeiInput('');
        fetchUnits();
        alert('IMEI unit registered successfully!');
      } else {
        const data = await res.json().catch(() => ({}));
        setImeiError(data.error || 'Failed to register IMEI unit');
      }
    } catch (err: any) {
      setImeiError(err.message || 'Failed to register IMEI unit');
    } finally {
      setIsRegisteringImei(false);
    }
  };

  // Add Product Handlers
  const handleAddProduct = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newDeviceName.trim()) {
      setAddInvalidUnitFields(['add-name']);
      focusFieldByKey('add-name');
      return;
    }
    if (!newDeviceCategory) {
      setAddInvalidUnitFields(['add-category']);
      focusFieldByKey('add-category');
      return;
    }
    if (!newDevicePrice || Number(newDevicePrice) <= 0) {
      setAddInvalidUnitFields(['add-price']);
      focusFieldByKey('add-price');
      return;
    }

    const isAddNonStorageSubmit = isNonStorageDeviceType(newDeviceType);

    // Prevent duplicate option or (RAM + Storage) rows
    if (isAddNonStorageSubmit) {
      const dupOptions = findDuplicateOptionNames(addVariants);
      if (dupOptions.length > 0) {
        setAddUnitValidationError(`Duplicate option found: "${dupOptions[0]}". Please use a different option/color name.`);
        return;
      }
    } else {
      const addDupLabels = findDuplicateRamStorageLabels(addVariants);
      if (addDupLabels.length > 0) {
        setAddUnitValidationError(`Duplicate variant found: "${addDupLabels[0]}". Please choose a different RAM or Storage combination.`);
        return;
      }
    }

    // Strict IMEI & Color validation for non-accessory phones/devices
    const selectedAddCatName = categories.find((c: any) => c.id === newDeviceCategory)?.name || newDeviceCategory;
    if (!isAccessoryProduct(selectedAddCatName, newDeviceType, newDeviceName) && addVariants.length > 0) {
      const dedicatedBranch = (userBranch || 'Tagoloan').trim();
      const validation = validateRequiredPhoneUnits(addVariants, (v) => {
        const tagStock = isSuperAdmin ? parseInt(v.tagoloanStock || '0', 10) : (dedicatedBranch.toLowerCase() === 'tagoloan' ? parseInt(v.tagoloanStock || '0', 10) : 0);
        const vilStock = isSuperAdmin ? parseInt(v.villanuevaStock || '0', 10) : (dedicatedBranch.toLowerCase() === 'villanueva' ? parseInt(v.villanuevaStock || '0', 10) : 0);
        const jasStock = isSuperAdmin ? parseInt(v.jasaanStock || '0', 10) : (dedicatedBranch.toLowerCase() === 'jasaan' ? parseInt(v.jasaanStock || '0', 10) : 0);
        return (tagStock || 0) + (vilStock || 0) + (jasStock || 0);
      });
      if (!validation.valid) {
        setAddUnitValidationError(validation.error || 'Please fill in all required IMEI and Color fields.');
        setAddInvalidUnitFields(validation.invalidFields);
        if (validation.invalidFields[0]) {
          focusFieldByKey(`add-${validation.invalidFields[0]}`);
        }
        return;
      }
    }
    setAddUnitValidationError(null);
    setAddInvalidUnitFields([]);

    if (newDeviceImages.length === 0) {
      setAddImageValidationError(true);
      focusFieldByKey('add-images');
      return;
    }
    setAddImageValidationError(false);

    setIsAdding(true);
    const formData = new FormData();
    formData.append('deviceName', newDeviceName);
    formData.append('deviceCost', newDeviceCost || newDevicePrice || '0');
    formData.append('devicePrice', newDevicePrice);
    formData.append('deviceDiscount', newDeviceDiscount || '0');
    formData.append('discountStartDate', newDeviceDiscountStartDate ? new Date(`${newDeviceDiscountStartDate}T00:00:00`).toISOString() : '');
    formData.append('discountEndDate', newDeviceDiscountEndDate ? new Date(`${newDeviceDiscountEndDate}T23:59:59`).toISOString() : '');
    formData.append('deviceCategory', newDeviceCategory);
    formData.append('deviceType', newDeviceType);
    formData.append('isPreOwned', newDeviceIsPreOwned ? 'true' : 'false');
    formData.append('deviceSpecs', newDeviceSpecs);
    formData.append('deviceAsLowAs', newDeviceAsLowAs);
    formData.append('deviceWarranty', newDeviceWarranty);
    formData.append('deviceDownpayment', newDeviceDownpayment);
    const targetBranch = isSuperAdmin
      ? (newDeviceBranch && newDeviceBranch !== 'all' ? newDeviceBranch : (selectedBranch !== 'all' ? selectedBranch : 'Tagoloan'))
      : (userBranch || 'Tagoloan');
    formData.append('branch', targetBranch);

    // Calculate total stocks
    let totalComputedStock = 0;
    if (addVariants.length > 0) {
      const dedicatedBranch = (userBranch || 'Tagoloan').trim();
      const processedVariants = addVariants.map((v, idx) => {
        const resolvedName = isAddNonStorageSubmit
          ? (v.name?.trim() || 'Standard')
          : formatRamStorageLabel(v.ram, v.storage || v.name);
        const autoProdId = isAddNonStorageSubmit
          ? generateAutoProductId(newDeviceName, resolvedName, newDeviceIsPreOwned)
          : generateAutoProductId(newDeviceName, resolvedName, newDeviceIsPreOwned);
        const tagStock = isSuperAdmin ? parseInt(v.tagoloanStock || '0', 10) : (dedicatedBranch.toLowerCase() === 'tagoloan' ? parseInt(v.tagoloanStock || '0', 10) : 0);
        const vilStock = isSuperAdmin ? parseInt(v.villanuevaStock || '0', 10) : (dedicatedBranch.toLowerCase() === 'villanueva' ? parseInt(v.villanuevaStock || '0', 10) : 0);
        const jasStock = isSuperAdmin ? parseInt(v.jasaanStock || '0', 10) : (dedicatedBranch.toLowerCase() === 'jasaan' ? parseInt(v.jasaanStock || '0', 10) : 0);
        const varTotal = tagStock + vilStock + jasStock;
        totalComputedStock += varTotal;

        if (isAddNonStorageSubmit) {
          return {
            type: 'Option',
            name: resolvedName,
            color: '',
            productId: autoProdId,
            uniqueIds: [],
            unitDetails: [],
            uniqueId: '',
            price: v.price || newDevicePrice || '0',
            cost: v.cost || newDeviceCost || '0',
            stock: varTotal,
            tagoloanStock: tagStock,
            villanuevaStock: vilStock,
            jasaanStock: jasStock
          };
        }

        const startIdx = getVariantStartUnitIndex(addVariants, idx, addSequenceOffset);
        const resolvedUniqueIds: string[] = [];
        const resolvedUnitDetails: Array<{ uniqueId: string; imei: string; color: string }> = [];
        for (let u = 0; u < varTotal; u++) {
          const defaultId = generateUniqueDeviceId(newDeviceName || 'MODEL', targetBranch, startIdx + u);
          const customUid = v.unitDetails?.[u]?.uniqueId || v.uniqueIds?.[u];
          const resolvedUid = (customUid && customUid.trim() && !customUid.startsWith('MODEL-')) ? customUid.trim().toUpperCase() : defaultId;
          const resolvedImei = (v.unitDetails?.[u]?.imei || '').trim();
          const resolvedColor = (v.unitDetails?.[u]?.color ?? v.color ?? '').trim();
          resolvedUniqueIds.push(resolvedUid);
          resolvedUnitDetails.push({ uniqueId: resolvedUid, imei: resolvedImei, color: resolvedColor });
        }

        return {
          type: v.color && v.storage ? 'Unit' : (v.color ? 'Color' : 'Storage'),
          name: resolvedName,
          color: v.color || '',
          productId: autoProdId,
          uniqueIds: resolvedUniqueIds,
          unitDetails: resolvedUnitDetails,
          uniqueId: resolvedUniqueIds[0] || generateUniqueDeviceId(newDeviceName, targetBranch, startIdx),
          price: v.price || newDevicePrice || '0',
          cost: v.cost || newDeviceCost || '0',
          stock: varTotal,
          tagoloanStock: tagStock,
          villanuevaStock: vilStock,
          jasaanStock: jasStock
        };
      });

      formData.append('variations', JSON.stringify(processedVariants));
      formData.append('deviceStocks', totalComputedStock.toString());
    } else {
      formData.append('deviceStocks', newDeviceStocks || '0');
    }

    newDeviceImages.forEach(img => formData.append('deviceImages', img));
    if (newDeviceDownpaymentImage) {
      formData.append('deviceDownpaymentImage', newDeviceDownpaymentImage);
    }

    try {
      const res = await fetch('/api/devices', { method: 'POST', body: formData });
      if (res.ok) {
        fetchProducts();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('notificationsUpdated'));
        }
        setIsAddModalOpen(false);
        setNewDeviceName(''); setNewDeviceCost(''); setNewDevicePrice(''); setNewDeviceDiscount('');
        setNewDeviceDiscountStartDate(getTodayDateString()); setNewDeviceDiscountEndDate('');
        setNewDeviceCategory(''); setNewDeviceType('Smartphone'); setNewDeviceSpecs('');
        setNewDeviceIsPreOwned(false); setNewDeviceAsLowAs(''); setNewDeviceWarranty(''); setNewDeviceDownpayment('');
        setNewDeviceImages([]); setNewDeviceImagePreviews([]);
        setNewDeviceDownpaymentImage(null); setNewDeviceDownpaymentImagePreview(null);
        setAddVariants([
          { type: 'Storage', name: '32 GB', color: '', storage: '32 GB', productId: '', uniqueIds: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
          { type: 'Storage', name: '64 GB', color: '', storage: '64 GB', productId: '', uniqueIds: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
          { type: 'Storage', name: '128 GB', color: '', storage: '128 GB', productId: '', uniqueIds: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
          { type: 'Storage', name: '256 GB', color: '', storage: '256 GB', productId: '', uniqueIds: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' }
        ]);
        setSuccessModalContent({ title: 'Success!', message: `The product and its variants have been successfully added under ${targetBranch} branch.` });
        setSuccessModalOpen(true);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to add product');
      }
    } catch (error) {
      console.error(error);
      alert('An error occurred while adding the product');
    } finally {
      setIsAdding(false);
    }
  };

  // Open Edit Product Modal
  const handleEditClick = (prod: any) => {
    setProductToEdit(prod);
    setEditDeviceName(prod.name);
    setEditDeviceCost(prod.cost?.toString() || '');
    setEditDevicePrice(prod.price?.toString() || '');
    setEditDeviceDiscount(prod.discount !== undefined && prod.discount !== null ? String(prod.discount) : '0');
    setEditDeviceDiscountStartDate(formatDateForInput(prod.discountStartDate) || getTodayDateString());
    setEditDeviceDiscountEndDate(formatDateForInput(prod.discountEndDate));
    setEditDeviceCategory(prod.categoryId || '');
    setEditDeviceType(prod.type || 'Smartphone');
    setEditDeviceIsPreOwned(prod.isPreOwned || false);
    setEditDeviceSpecs(prod.specs || '');
    setEditDeviceAsLowAs(prod.asLowAs || '');
    setEditDeviceWarranty(prod.warranty || '');
    setEditDeviceDownpayment(prod.downpayment || '');

    // Initialize edit images (1 to 5)
    const initialImages: { id: string; type: 'existing' | 'new'; url: string; file?: File }[] = [];
    if (Array.isArray(prod.images) && prod.images.length > 0) {
      prod.images.forEach((imgUrl: string, idx: number) => {
        if (imgUrl) initialImages.push({ id: `existing-${idx}-${Date.now()}`, type: 'existing', url: imgUrl });
      });
    } else if (prod.image) {
      initialImages.push({ id: `existing-0-${Date.now()}`, type: 'existing', url: prod.image });
    }
    setEditImages(initialImages);

    setEditDeviceDownpaymentImagePreview(prod.downpaymentImage);
    setEditDeviceDownpaymentImage(null);

    // Format existing variants for editing
    if (prod.variations && prod.variations.length > 0) {
      setEditVariants(prod.variations.map((v: any) => {
        const { color, storage } = parseUnitDetails(prod.name, v);
        const parsedRs = parseRamStorageLabel(v.name);
        const resolvedStorage = parsedRs.storage || (storage !== '—' ? storage : 'Standard');
        const resolvedLabel = formatRamStorageLabel(parsedRs.ram, resolvedStorage);
        return {
          id: v.id,
          type: v.type || 'Storage',
          name: resolvedLabel,
          ram: parsedRs.ram,
          color: color !== '—' ? color : '',
          storage: resolvedStorage,
          productId: v.productId || generateAutoProductId(prod.name, resolvedLabel, Boolean(prod.isPreOwned)),
          uniqueIds: Array.isArray(v.uniqueIds) ? v.uniqueIds : [],
          price: v.price?.toString() || prod.price?.toString() || '',
          cost: v.cost?.toString() || prod.cost?.toString() || '',
          tagoloanStock: (v.tagoloanStock ?? v.branchStocks?.Tagoloan ?? 0).toString(),
          villanuevaStock: (v.villanuevaStock ?? v.branchStocks?.Villanueva ?? 0).toString(),
          jasaanStock: (v.jasaanStock ?? v.branchStocks?.Jasaan ?? 0).toString()
        };
      }));
    } else {
      setEditVariants([]);
    }

    setIsEditModalOpen(true);

    // Pre-fill saved per-unit Unique ID, IMEI & Color from DeviceUnit records for the active branch
    if (prod?.id) {
      const activeBranch = isSuperAdmin
        ? (selectedBranch !== 'all' ? selectedBranch : 'Tagoloan')
        : (userBranch || 'Tagoloan');
      fetch(`/api/devices/${prod.id}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((detail) => {
          if (!detail) return;
          const allUnits: any[] = Array.isArray(detail.deviceUnits) ? detail.deviceUnits : [];
          const branchUnits = allUnits.filter(
            (u) =>
              String(u.branch || '').toLowerCase() === activeBranch.toLowerCase() &&
              String(u.status || 'Available').toLowerCase() === 'available'
          );
          const colorStockMap: Record<string, Record<string, number>> =
            detail?.branchAvailability?.[activeBranch]?.variantColorStock || {};

          setEditVariants((prev) => {
            const wasClean =
              editProductInitialSnapshotRef.current !== null &&
              editProductInitialSnapshotRef.current === currentEditProductSnapshotRef.current;
            const next = prev.map((v) => {
              const matchedUnits = branchUnits.filter(
                (u) =>
                  (v.id && u.variationId === v.id) ||
                  (!u.variationId && v.productId && u.productId === v.productId)
              );

              const unitDetails = matchedUnits.map((u) => {
                const rawNotes = String(u.notes || '');
                const uidMatch = rawNotes.match(/(?:^|;\s*)UID:\s*([^;]+)/i);
                const colorMatch = rawNotes.match(/(?:^|;\s*)Color:\s*([^;]+)/i);
                const rawImei = String(u.imei || '').trim();
                const isRealImei = /^\d{14,16}$/.test(rawImei);
                return {
                  id: u.id,
                  uniqueId: (uidMatch?.[1]?.trim() || (!isRealImei ? rawImei : '')).toUpperCase(),
                  imei: isRealImei ? rawImei : '',
                  color: colorMatch?.[1]?.trim() || ''
                };
              });

              let nextColor = v.color;
              if (!nextColor || !nextColor.trim()) {
                const cMap = v.id ? colorStockMap[v.id] : null;
                if (cMap) {
                  const colors = Object.keys(cMap)
                    .filter((k) => (cMap[k] || 0) > 0)
                    .map((k) => k.charAt(0).toUpperCase() + k.slice(1));
                  if (colors.length > 0) nextColor = colors.join(', ');
                }
              }

              return { ...v, color: nextColor, unitDetails };
            });
            if (wasClean) {
              editProductInitialSnapshotRef.current = getEditProductSnapshot(next);
            }
            return next;
          });
        })
        .catch(() => {});
    }
  };

  // Submit Edit Product
  const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!productToEdit) return;

    if (!editDeviceName.trim()) {
      setEditInvalidUnitFields(['edit-name']);
      focusFieldByKey('edit-name');
      return;
    }
    if (!editDeviceCategory) {
      setEditInvalidUnitFields(['edit-category']);
      focusFieldByKey('edit-category');
      return;
    }
    if (!editDevicePrice || Number(editDevicePrice) <= 0) {
      setEditInvalidUnitFields(['edit-price']);
      focusFieldByKey('edit-price');
      return;
    }

    // Strict IMEI & Color validation for non-accessory phones/devices
    const selectedEditCatName = categories.find((c: any) => c.id === editDeviceCategory)?.name || editDeviceCategory;
    if (!isAccessoryProduct(selectedEditCatName, editDeviceType, editDeviceName) && editVariants.length > 0) {
      const validation = validateRequiredPhoneUnits(editVariants, (v) => getVariantStockCount(v));
      if (!validation.valid) {
        setEditUnitValidationError(validation.error || 'Please fill in all required IMEI and Color fields.');
        setEditInvalidUnitFields(validation.invalidFields);
        if (validation.invalidFields[0]) {
          focusFieldByKey(`edit-${validation.invalidFields[0]}`);
        }
        return;
      }
    }
    setEditUnitValidationError(null);
    setEditInvalidUnitFields([]);

    if (editImages.length === 0) {
      setEditImageValidationError(true);
      focusFieldByKey('edit-images');
      return;
    }
    setEditImageValidationError(false);

    setIsEditing(true);

    const formData = new FormData();
    formData.append('deviceName', editDeviceName);
    formData.append('deviceCost', editDeviceCost);
    formData.append('devicePrice', editDevicePrice);
    formData.append('deviceDiscount', editDeviceDiscount || '0');
    formData.append('discountStartDate', editDeviceDiscountStartDate ? new Date(`${editDeviceDiscountStartDate}T00:00:00`).toISOString() : '');
    formData.append('discountEndDate', editDeviceDiscountEndDate ? new Date(`${editDeviceDiscountEndDate}T23:59:59`).toISOString() : '');
    formData.append('deviceCategory', editDeviceCategory);
    formData.append('deviceType', editDeviceType);
    formData.append('isPreOwned', editDeviceIsPreOwned ? 'true' : 'false');
    formData.append('deviceSpecs', editDeviceSpecs);
    formData.append('deviceAsLowAs', editDeviceAsLowAs);
    formData.append('deviceWarranty', editDeviceWarranty);
    formData.append('deviceDownpayment', editDeviceDownpayment);

    // Existing preserved images & new images (max 5)
    const existingUrls = editImages.filter(item => item.type === 'existing').map(item => item.url);
    formData.append('existingImages', JSON.stringify(existingUrls));

    const newImageFiles = editImages.filter(item => item.type === 'new' && item.file).map(item => item.file!);
    newImageFiles.forEach(img => formData.append('deviceImages', img));

    let totalStock = 0;
    if (editVariants.length > 0) {
      const targetBranch = isSuperAdmin
        ? (selectedBranch !== 'all' ? selectedBranch : 'Tagoloan')
        : (userBranch || 'Tagoloan');

      const isEditNonStorageSubmit = isNonStorageDeviceType(editDeviceType);
      if (isEditNonStorageSubmit) {
        const dupOptions = findDuplicateOptionNames(editVariants);
        if (dupOptions.length > 0) {
          setEditUnitValidationError(`Duplicate option found: "${dupOptions[0]}". Please use a different option/color name.`);
          return;
        }
      } else {
        const editDupLabels = findDuplicateRamStorageLabels(editVariants);
        if (editDupLabels.length > 0) {
          setEditUnitValidationError(`Duplicate variant found: "${editDupLabels[0]}". Please choose a different RAM or Storage combination.`);
          return;
        }
      }

      const processed = editVariants.map((v, idx) => {
        const resolvedName = isEditNonStorageSubmit
          ? (v.name?.trim() || 'Standard')
          : formatRamStorageLabel(v.ram, v.storage || v.name);
        const autoProdId = generateAutoProductId(editDeviceName, resolvedName, editDeviceIsPreOwned);
        const tagStock = parseInt(v.tagoloanStock || '0', 10) || 0;
        const vilStock = parseInt(v.villanuevaStock || '0', 10) || 0;
        const jasStock = parseInt(v.jasaanStock || '0', 10) || 0;
        const varTotal = tagStock + vilStock + jasStock;
        totalStock += varTotal;

        if (isEditNonStorageSubmit) {
          return {
            id: v.id,
            type: 'Option',
            name: resolvedName,
            color: '',
            productId: autoProdId,
            uniqueIds: [],
            uniqueId: '',
            unitDetails: [],
            price: v.price || editDevicePrice,
            cost: v.cost || editDeviceCost,
            stock: varTotal,
            tagoloanStock: tagStock,
            villanuevaStock: vilStock,
            jasaanStock: jasStock
          };
        }

        const startIdx = getVariantStartUnitIndex(editVariants, idx);
        const branchUnitsCount = getVariantStockCount(v);
        const resolvedUniqueIds: string[] = [];
        const resolvedUnitDetails: Array<{ id?: string; uniqueId: string; imei: string; color: string }> = [];
        for (let u = 0; u < branchUnitsCount; u++) {
          const d = v.unitDetails?.[u] || {};
          const defaultId = generateUniqueDeviceId(editDeviceName || productToEdit.name || 'MODEL', targetBranch, startIdx + u);
          const resolvedUid = (d.uniqueId && d.uniqueId.trim() && !d.uniqueId.startsWith('MODEL-'))
            ? d.uniqueId.trim().toUpperCase()
            : ((v.uniqueIds?.[u] && v.uniqueIds[u]?.trim() && !v.uniqueIds[u]?.startsWith('MODEL-'))
              ? v.uniqueIds[u]!.trim().toUpperCase()
              : defaultId);
          resolvedUniqueIds.push(resolvedUid);
          resolvedUnitDetails.push({
            ...(d.id ? { id: d.id } : {}),
            uniqueId: resolvedUid,
            imei: String(d.imei || '').trim(),
            color: String(d.color ?? v.color ?? '').trim()
          });
        }

        return {
          id: v.id,
          type: (v.type && v.type.toLowerCase() !== 'unit') ? v.type : 'Storage',
          name: resolvedName,
          color: (v.color || '').trim(),
          productId: autoProdId,
          uniqueIds: resolvedUniqueIds,
          uniqueId: resolvedUniqueIds[0] || generateUniqueDeviceId(editDeviceName || productToEdit.name || 'MODEL', targetBranch, startIdx),
          unitDetails: resolvedUnitDetails,
          price: v.price || editDevicePrice,
          cost: v.cost || editDeviceCost,
          stock: varTotal,
          tagoloanStock: tagStock,
          villanuevaStock: vilStock,
          jasaanStock: jasStock
        };
      });

      formData.append('branch', targetBranch);
      formData.append('variations', JSON.stringify(processed));
      formData.append('deviceStocks', totalStock.toString());
    }

    if (editDeviceDownpaymentImage) {
      formData.append('deviceDownpaymentImage', editDeviceDownpaymentImage);
    }

    try {
      const res = await fetch(`/api/devices/${productToEdit.id}`, { method: 'PUT', body: formData });
      if (res.ok) {
        fetchProducts();
        setIsEditModalOpen(false);
        setProductToEdit(null);
        setSuccessModalContent({ title: 'Success!', message: 'The product and its variant details have been successfully updated.' });
        setSuccessModalOpen(true);
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'Failed to edit product');
      }
    } catch (error) {
      console.error(error);
      alert('An error occurred while editing the product');
    } finally {
      setIsEditing(false);
    }
  };

  // Delete Product
  const confirmDelete = async () => {
    if (!productToDelete) return;
    setIsDeleting(true);
    setDeleteError(undefined);
    try {
      const res = await fetch(`/api/devices/${productToDelete}`, { method: 'DELETE' });
      if (res.ok) {
        const resData = await res.json().catch(() => ({}));
        fetchProducts();
        setDeleteModalOpen(false);
        setProductToDelete(null);
        setProductToDeleteName('');
        setSuccessModalContent({
          title: 'Deleted Successfully',
          message: resData.message || 'The device has been removed from inventory.'
        });
        setSuccessModalOpen(true);
      } else {
        const errorData = await res.json().catch(() => ({}));
        setDeleteError(errorData.error || 'Failed to delete product');
      }
    } catch (err) {
      console.error(err);
      setDeleteError('An error occurred while deleting the product');
    } finally {
      setIsDeleting(false);
    }
  };

  // Export PDF & Excel
  const [isPdfMenuOpen, setIsPdfMenuOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const pdfMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (pdfMenuRef.current && !pdfMenuRef.current.contains(event.target as Node)) {
        setIsPdfMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const downloadPDF = async (brandParam?: { id?: string; name: string } | null) => {
    setIsPdfMenuOpen(false);
    setIsExportingPdf(true);
    try {
      const activeBranch = isSuperAdmin ? selectedBranch : userBranch;
      let url = `/api/devices?limit=1000`;
      if (activeBranch && activeBranch !== 'all') {
        url += `&branch=${encodeURIComponent(activeBranch)}`;
      }
      if (selectedCondition !== 'all') {
        url += `&condition=${encodeURIComponent(selectedCondition)}`;
      }

      // If specific brand requested or active
      let targetBrandId = brandParam?.id;
      let targetBrandName = brandParam?.name;

      if (!brandParam && selectedCategory !== 'All' && selectedCategory !== 'All Categories') {
        targetBrandId = selectedCategory;
        targetBrandName = categories.find(c => c.id === selectedCategory)?.name;
      }

      if (targetBrandId) {
        url += `&categoryId=${encodeURIComponent(targetBrandId)}`;
      }
      if (searchQuery.trim()) {
        url += `&search=${encodeURIComponent(searchQuery.trim())}`;
      }

      const res = await fetch(url);
      const data = await res.json();
      const allDevices = Array.isArray(data.devices) ? data.devices : (Array.isArray(data) ? data : []);

      const roleLabel = isSuperAdmin ? 'Super Admin' : (userRole || 'Branch Admin');

      await generateProductInventoryPDF({
        devices: allDevices,
        branch: activeBranch || 'All Branches',
        userRole: roleLabel,
        conditionFilter: selectedCondition,
        searchQuery: searchQuery,
        categoryFilter: targetBrandName || targetBrandId,
        brandName: targetBrandName
      });
    } catch (e) {
      console.error("Failed to generate PDF", e);
      alert("Failed to export Product Inventory PDF");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const downloadExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      const res = await fetch(`/api/devices?limit=1000${selectedBranch !== 'all' ? `&branch=${encodeURIComponent(selectedBranch)}` : ''}`);
      const data = await res.json();
      const allDevices = Array.isArray(data.devices) ? data.devices : (Array.isArray(data) ? data : []);

      const branchKey = (userBranch || 'Tagoloan').trim();
      const rows: Array<Record<string, unknown>> = [];
      let lowOrOutCount = 0;

      allDevices.forEach((d: any) => {
        const condition = d.isPreOwned ? 'Pre-Owned' : 'Brand New';

        if (d.variations && d.variations.length > 0) {
          d.variations.forEach((v: any, vIdx: number) => {
            const prodId = v.productId || generateAutoProductId(d.name, v.name);
            const uniqueId = v.uniqueId || generateUniqueDeviceId(d.name, userBranch, vIdx + 1);
            const storage = v.name || 'Standard';
            const tStock = Number(v.tagoloanStock ?? v.branchStocks?.Tagoloan ?? 0);
            const vStock = Number(v.villanuevaStock ?? v.branchStocks?.Villanueva ?? 0);
            const jStock = Number(v.jasaanStock ?? v.branchStocks?.Jasaan ?? 0);
            const tot = tStock + vStock + jStock;
            const activeStock =
              branchKey.toLowerCase() === 'villanueva'
                ? vStock
                : branchKey.toLowerCase() === 'jasaan'
                  ? jStock
                  : tStock;
            const vPrice = Number(v.price || d.price || 0);
            const vCost = Number(v.cost || d.cost || 0);
            const effectiveStock = isSuperAdmin ? tot : activeStock;
            if (effectiveStock <= 3) lowOrOutCount++;

            rows.push({
              model: d.name || 'Device',
              productId: prodId,
              uniqueId,
              storage,
              condition,
              tagoloanStock: tStock,
              villanuevaStock: vStock,
              jasaanStock: jStock,
              totalStock: tot,
              branchStock: activeStock,
              price: vPrice,
              cost: vCost,
              retailValue: effectiveStock * vPrice,
            });
          });
        } else {
          const prodId = generateAutoProductId(d.name, 'STD');
          const uniqueId = generateUniqueDeviceId(d.name, userBranch, 1);
          const tStock = Number(d.tagoloanStock ?? 0);
          const vStock = Number(d.villanuevaStock ?? 0);
          const jStock = Number(d.jasaanStock ?? 0);
          const tot = Number(d.stock ?? tStock + vStock + jStock);
          const activeStock =
            branchKey.toLowerCase() === 'villanueva'
              ? vStock
              : branchKey.toLowerCase() === 'jasaan'
                ? jStock
                : tStock;
          const price = Number(d.price || 0);
          const cost = Number(d.cost || 0);
          const effectiveStock = isSuperAdmin ? tot : activeStock;
          if (effectiveStock <= 3) lowOrOutCount++;

          rows.push({
            model: d.name || 'Device',
            productId: prodId,
            uniqueId,
            storage: 'Standard',
            condition,
            tagoloanStock: tStock,
            villanuevaStock: vStock,
            jasaanStock: jStock,
            totalStock: tot,
            branchStock: activeStock,
            price,
            cost,
            retailValue: effectiveStock * price,
          });
        }
      });

      const columns: GraphixExcelColumn[] = isSuperAdmin
        ? [
            { key: 'model', header: 'Product Model', width: 26, type: 'bold' },
            { key: 'productId', header: 'Product ID', width: 20, type: 'textId' },
            { key: 'uniqueId', header: 'Unique ID', width: 20, type: 'textId' },
            { key: 'storage', header: 'Internal Storage', width: 18, type: 'text', align: 'center' },
            { key: 'condition', header: 'Condition', width: 14, type: 'badge' },
            { key: 'tagoloanStock', header: 'Tagoloan Stock', width: 15, type: 'stock', sumInFooter: true },
            { key: 'villanuevaStock', header: 'Villanueva Stock', width: 16, type: 'stock', sumInFooter: true },
            { key: 'jasaanStock', header: 'Jasaan Stock', width: 14, type: 'stock', sumInFooter: true },
            { key: 'totalStock', header: 'Total Stock', width: 14, type: 'stock', sumInFooter: true },
            { key: 'price', header: 'Unit Price (PHP)', width: 17, type: 'currency' },
            { key: 'cost', header: 'Unit Cost (PHP)', width: 17, type: 'currency' },
            { key: 'retailValue', header: 'Stock Retail Value (PHP)', width: 22, type: 'currency', sumInFooter: true, highlightTotal: true },
          ]
        : [
            { key: 'model', header: 'Product Model', width: 28, type: 'bold' },
            { key: 'productId', header: 'Product ID', width: 20, type: 'textId' },
            { key: 'uniqueId', header: 'Unique ID', width: 20, type: 'textId' },
            { key: 'storage', header: 'Internal Storage', width: 18, type: 'text', align: 'center' },
            { key: 'condition', header: 'Condition', width: 14, type: 'badge' },
            { key: 'branchStock', header: `${branchKey} Stock`, width: 16, type: 'stock', sumInFooter: true },
            { key: 'price', header: 'Unit Price (PHP)', width: 18, type: 'currency' },
            { key: 'cost', header: 'Unit Cost (PHP)', width: 18, type: 'currency' },
            { key: 'retailValue', header: 'Stock Retail Value (PHP)', width: 22, type: 'currency', sumInFooter: true, highlightTotal: true },
          ];

      const scopeLabel = isSuperAdmin
        ? selectedBranch === 'all'
          ? 'All Branches'
          : `${selectedBranch} Branch`
        : `${branchKey} Branch`;
      const safeScope = scopeLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
      const dateTag = new Date().toISOString().split('T')[0];

      await downloadGraphixExcelReport({
        reportTitle: 'Product Inventory Report',
        sheetName: 'Inventory',
        sectionTitle: 'INVENTORY STOCK & VALUATION LEDGER',
        scopeLabel,
        filterSummary: `Models Loaded: ${allDevices.length}  •  Variants / SKUs: ${rows.length}`,
        fileName: `Graphix_Inventory_Report_${safeScope}_${dateTag}.xlsx`,
        kpis: [
          { label: 'TOTAL VARIANTS / SKUS', value: rows.length, format: 'number', color: 'FF111827' },
          {
            label: 'TOTAL STOCK UNITS',
            value: 0,
            formulaSumColumnKey: isSuperAdmin ? 'totalStock' : 'branchStock',
            format: 'number',
            color: 'FF6B21A8',
          },
          {
            label: 'ESTIMATED RETAIL VALUE',
            value: 0,
            formulaSumColumnKey: 'retailValue',
            format: 'currency',
            color: 'FF047857',
          },
          {
            label: 'LOW / OUT OF STOCK (<=3)',
            value: lowOrOutCount,
            format: 'number',
            color: lowOrOutCount > 0 ? 'FFB45309' : 'FF047857',
          },
        ],
        columns,
        rows,
      });
    } catch (e) {
      console.error(e);
      alert('Failed to export Excel report');
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 font-['Inter']">
      {/* Top Header & Multi-Branch Selector Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 bg-white/95 backdrop-blur-md p-3.5 sm:p-5 rounded-2xl border-2 border-purple-500/20 shadow-sm">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h2 className="text-lg sm:text-2xl font-bold text-[#111] tracking-tight">
              {isSuperAdmin ? 'Multi-Branch Inventory' : `${userBranch} Branch Inventory`}
            </h2>
            {isSuperAdmin ? (
              <span className="bg-purple-100 text-[#5c0099] text-[10px] sm:text-xs font-black px-2.5 py-0.5 sm:py-1 rounded-full uppercase tracking-wider border border-purple-200 inline-flex items-center gap-1.5 shrink-0">
                <ShieldCheck size={13} className="shrink-0" /> Super Admin (All Branches)
              </span>
            ) : (
              <span className="bg-blue-100 text-blue-700 text-[10px] sm:text-xs font-black px-2.5 py-0.5 sm:py-1 rounded-full uppercase tracking-wider border border-blue-200 inline-flex items-center gap-1.5 shrink-0">
                <Building2 size={13} className="shrink-0" /> {userBranch.toUpperCase()} BRANCH ADMIN
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-gray-500">
            {isSuperAdmin 
              ? 'Organized by Product Name/Model with internal storage units and live stock tracking across Tagoloan, Villanueva, and Jasaan.'
              : `Organized by Product Name/Model with internal storage units and live stock tracking for ${userBranch} branch.`
            }
          </p>
        </div>

        {/* Branch Selector (Super Admin) or Locked Badge (Branch Admin) + Actions */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
          {isSuperAdmin ? (
            <div className="flex items-center justify-between sm:justify-start gap-2 bg-purple-50/80 border border-purple-300 rounded-xl px-2.5 sm:px-3 py-1.5 w-full sm:w-auto">
              <div className="flex items-center gap-1.5 shrink-0">
                <Building2 size={16} className="text-[#5c0099]" />
                <span className="text-[11px] sm:text-xs font-bold text-[#5c0099] uppercase tracking-wider whitespace-nowrap">Branch View:</span>
              </div>
              <CustomDropdown
                value={selectedBranch}
                onChange={(val) => setSelectedBranch(val)}
                options={(() => {
                  const base: DropdownOption[] = [
                    { value: 'all', label: '🌐 All Branches (Global)' },
                    { value: 'Tagoloan', label: '📍 Tagoloan Branch' },
                    { value: 'Villanueva', label: '📍 Villanueva Branch' },
                    { value: 'Jasaan', label: '📍 Jasaan Branch' },
                  ];
                  return selectedBranch && !base.some(o => o.value === selectedBranch)
                    ? [{ value: selectedBranch, label: selectedBranch }, ...base]
                    : base;
                })()}
                usePortal
                size="sm"
                className="min-w-0 flex-1 sm:flex-none sm:min-w-[210px]"
                buttonClassName="!bg-white !border !border-purple-300 hover:!border-purple-400 !rounded-lg !px-2.5 !py-1 !h-auto !text-xs sm:!text-sm font-bold [&>div>div>span]:!text-gray-800 shadow-none"
              />
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-gray-100 border border-gray-300 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-bold text-gray-700">
              <Building2 size={16} className="text-blue-600 shrink-0" />
              <span>Assigned Branch: <strong className="text-blue-700">{userBranch}</strong></span>
            </div>
          )}

          {/* Super Admin Quick Actions & Audit History Button */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
            {isSuperAdmin && (
              <button
                onClick={() => {
                  setTransferDeviceId(products[0]?.id || '');
                  setTransferModalOpen(true);
                }}
                className="flex items-center justify-center gap-1 sm:gap-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl font-bold hover:brightness-110 transition-all shadow-sm cursor-pointer text-xs sm:text-sm whitespace-nowrap"
                title="Transfer stock between branches"
              >
                <ArrowRightLeft size={14} className="shrink-0" />
                <span>Transfer Stock</span>
              </button>
            )}

            {/* Audit History Button */}
            <button
              onClick={() => setHistoryModalOpen(true)}
              className="flex items-center justify-center gap-1 sm:gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl font-bold transition-colors text-xs sm:text-sm border border-gray-300 cursor-pointer whitespace-nowrap"
              title="View stock movement history"
            >
              <History size={14} className="text-purple-600 shrink-0" />
              <span>Stock History</span>
            </button>

            {/* Installment Applications Button */}
            <button
              onClick={() => {
                setInstallmentModalOpen(true);
                setInstallmentCurrentPage(1);
                fetchInstallmentApplications(1);
              }}
              className="flex items-center justify-center gap-1.5 bg-purple-50 hover:bg-purple-100 text-[#5c0099] border border-purple-200 px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl font-bold transition-all text-xs sm:text-sm cursor-pointer whitespace-nowrap shadow-xs"
              title={isSuperAdmin ? "Monitor customer installment requirements across all branches" : `View customer installment requirements for ${userBranch} branch`}
            >
              <FileText size={14} className="text-[#5c0099] shrink-0" />
              <span>Installment Inquiries</span>
              {installmentPendingCount > 0 && (
                <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full shadow-xs animate-pulse">
                  {installmentPendingCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Real-Time New Product Alert Banner */}
      {newProductAlert && (
        <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-800 text-white rounded-2xl p-4 shadow-xl border border-purple-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-3 duration-300">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0 border border-white/20">
              <Sparkles className="text-amber-300 animate-pulse" size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-amber-400 text-purple-950 font-black text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider">
                  New Product Alert
                </span>
                {newProductAlert.branch && (
                  <span className="text-xs text-purple-200 font-semibold">
                    {newProductAlert.branch} Branch
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm font-semibold mt-0.5 text-white">
                {newProductAlert.title} &mdash; <span className="text-purple-200 font-normal">{newProductAlert.message}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              onClick={async () => {
                fetchProducts();
                if (newProductAlert?.id) {
                  fetch('/api/notifications/mark-read', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ notificationId: newProductAlert.id })
                  }).catch(() => {});
                }
                setNewProductAlert(null);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-white text-[#5c0099] hover:bg-purple-50 font-bold text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <RefreshCw size={13} className="text-[#5c0099]" />
              <span>Refresh Table</span>
            </button>
            <button
              onClick={() => setNewProductAlert(null)}
              className="p-1.5 text-white/70 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Filter & Action Controls Bar */}
      <div className="flex flex-col gap-3.5 w-full">
        {/* Row 1: Search Input + Stock Status Segmented Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 w-full">
          {/* Search Input */}
          <div className={`flex items-center bg-white border-2 ${styles.borderMain} rounded-full px-3.5 sm:px-4 py-1.5 sm:py-2 w-full sm:min-w-[280px] shadow-sm flex-1`}>
            <Search className={`${styles.textActive} w-4 h-4 sm:w-5 sm:h-5 mr-2 shrink-0`} />
            <input 
              type="text" 
              placeholder="Search Model, Storage, Specs..." 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
              className="border-none outline-none w-full text-xs sm:text-[0.95rem] text-[#111] bg-transparent placeholder-gray-400" 
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="text-gray-400 hover:text-black cursor-pointer">
                <X size={15} />
              </button>
            )}
          </div>

          {/* Stock Status Filter Pills */}
          <div className="flex items-center justify-between sm:justify-start bg-white border border-gray-200 rounded-full p-1 shadow-sm gap-1 shrink-0 overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [-ms-overflow-style:none]">
            <button
              onClick={() => setStockStatusFilter('all')}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-colors shrink-0 cursor-pointer ${stockStatusFilter === 'all' ? 'bg-[#5c0099] text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              All Stock
            </button>
            <button
              onClick={() => setStockStatusFilter('low')}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-colors flex items-center gap-1 shrink-0 cursor-pointer ${stockStatusFilter === 'low' ? 'bg-amber-500 text-white' : 'text-amber-700 hover:bg-amber-50'}`}
            >
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-amber-400"></span> Low Stock (&lt;5)
            </button>
            <button
              onClick={() => setStockStatusFilter('out')}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-colors flex items-center gap-1 shrink-0 cursor-pointer ${stockStatusFilter === 'out' ? 'bg-rose-600 text-white' : 'text-rose-700 hover:bg-rose-50'}`}
            >
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-rose-400"></span> Out of Stock (0)
            </button>
          </div>
        </div>

        {/* Row 2: Dropdown Filters, Exports & Action Buttons */}
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2.5 sm:gap-3 w-full">
          {/* Dropdown Filters + Export Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Brand Dropdown */}
            <CustomDropdown
              value={selectedCategory}
              onChange={(val) => setSelectedCategory(val)}
              options={[
                { value: 'All', label: 'All Brands', icon: Filter },
                ...categories.map(cat => ({ value: cat.id, label: cat.name }))
              ]}
              variant="pill"
              size="sm"
              buttonClassName={`bg-white border-2 ${styles.borderMain} text-xs sm:text-sm font-semibold ${styles.textActive} shadow-sm px-3.5 py-1.5 sm:px-4 sm:py-2 h-auto`}
              footerAction={{
                label: '+ Add / Manage Brands',
                icon: Plus,
                onClick: () => setCategoriesModalOpen(true)
              }}
            />

            {/* Type Dropdown */}
            <CustomDropdown
              value={selectedDeviceType}
              onChange={(val) => setSelectedDeviceType(val)}
              options={DEVICE_TYPE_OPTIONS}
              variant="pill"
              size="sm"
              buttonClassName={`bg-white border-2 ${styles.borderMain} text-xs sm:text-sm font-semibold ${styles.textActive} shadow-sm px-3.5 py-1.5 sm:px-4 sm:py-2 h-auto`}
            />

            {/* Condition Filter Dropdown */}
            <CustomDropdown
              value={selectedCondition}
              onChange={(val) => setSelectedCondition(val as any)}
              options={CONDITION_OPTIONS}
              variant="pill"
              size="sm"
              buttonClassName={`bg-white border-2 ${styles.borderMain} text-xs sm:text-sm font-semibold ${styles.textActive} shadow-sm px-3.5 py-1.5 sm:px-4 sm:py-2 h-auto`}
            />

            {/* Export Buttons */}
            <div className="flex items-center gap-1.5">
              {/* PDF Export Dropdown Button */}
              <div className="relative" ref={pdfMenuRef}>
                <button 
                  type="button"
                  onClick={() => setIsPdfMenuOpen(!isPdfMenuOpen)} 
                  disabled={isExportingPdf}
                  className={`flex items-center gap-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full font-bold text-xs border border-rose-200 transition-all shadow-sm cursor-pointer disabled:opacity-50 ${isPdfMenuOpen ? 'ring-2 ring-rose-400 bg-rose-100' : ''}`}
                  title="Export Product Inventory to PDF by Brand or All Brands"
                >
                  <FileText size={13} className="text-rose-600" />
                  <span>
                    {isExportingPdf ? 'Exporting...' : (selectedCategory !== 'All' ? `PDF (${categories.find(c => c.id === selectedCategory)?.name || 'Brand'})` : 'PDF')}
                  </span>
                  <ChevronDown size={13} className={`transition-transform duration-200 ${isPdfMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isPdfMenuOpen && (
                  <div className="absolute top-[115%] left-0 w-60 sm:w-64 bg-white rounded-2xl shadow-2xl border border-rose-100 overflow-hidden z-[110] py-1.5 animate-in fade-in zoom-in-95">
                    <div className="px-3.5 py-2 border-b border-gray-100 flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-gray-500">
                        Export PDF by Brand
                      </span>
                      <span className="text-[10px] bg-rose-50 text-rose-700 font-bold px-1.5 py-0.5 rounded border border-rose-200">
                        A4 PDF
                      </span>
                    </div>

                    {/* All Brands Option */}
                    <button
                      type="button"
                      onClick={() => downloadPDF(null)}
                      className="w-full px-3.5 py-2.5 text-left text-xs font-bold hover:bg-rose-50 flex items-center justify-between transition-colors text-gray-800 hover:text-rose-700 cursor-pointer border-none bg-transparent"
                    >
                      <div className="flex items-center gap-2">
                        <Package size={14} className="text-gray-400" />
                        <span>All Brands (Full Inventory)</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-normal">All</span>
                    </button>

                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 bg-gray-50 border-y border-gray-100">
                      Select Specific Brand
                    </div>

                    <div className="max-h-56 overflow-y-auto py-1">
                      {categories.length === 0 ? (
                        <div className="px-3.5 py-2 text-xs text-gray-400 italic">No brands registered</div>
                      ) : (
                        categories.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => downloadPDF({ id: cat.id, name: cat.name })}
                            className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-purple-50 flex items-center justify-between transition-colors text-gray-700 hover:text-[#5c0099] cursor-pointer border-none bg-transparent"
                          >
                            <span className="truncate pr-2 font-bold">{cat.name}</span>
                            <span className="text-[10px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-100 shrink-0">
                              Export
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={downloadExcel}
                disabled={isExportingExcel}
                className="flex items-center gap-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full font-bold text-xs border border-emerald-200 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet size={13} /> {isExportingExcel ? 'Exporting...' : 'Excel'}
              </button>
            </div>
          </div>

          {/* Action Buttons Bar (+ Add Brand, + Add Product, + Discount) */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Add Brand Button */}
            <button 
              onClick={() => setCategoriesModalOpen(true)} 
              className="flex items-center gap-1.5 bg-purple-100 hover:bg-purple-200 text-[#5c0099] px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full font-bold text-xs shadow-xs transition-all cursor-pointer border border-purple-200"
              title="Add & Manage Brands"
            >
              <Plus size={15} />
              <span>Add Brand</span>
            </button>

            {/* Add Product Button */}
            <button 
              onClick={() => setIsAddModalOpen(true)} 
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-[#5c0099] hover:bg-[#470077] text-white px-4 py-1.5 sm:px-5 sm:py-2 rounded-full font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer active:scale-95"
            >
              <Plus size={16} />
              <span>Add Product</span>
            </button>

            {/* Add Discount Product Button */}
            <button 
              onClick={() => handleOpenAddDiscount()} 
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white px-4 py-1.5 sm:px-5 sm:py-2 rounded-full font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer border border-purple-400/40 active:scale-95"
              title="Apply discount to an existing product and variant"
            >
              <Percent size={15} className="text-amber-300" />
              <span>+ Add Discount</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Model-Based Inventory Table with Expandable Storage Variants */}
      <div className={`bg-white border-2 ${styles.borderMain} rounded-2xl shadow-sm flex flex-col`}>
        {/* Desktop Table View */}
        <div className="hidden md:block w-full overflow-x-auto rounded-2xl">
          <table className="w-full border-collapse text-left min-w-[750px]">
            <thead>
              <tr className="bg-purple-50/70 text-gray-700 text-xs uppercase tracking-wider font-bold border-b border-purple-200/50">
                <th className="py-4 px-6">Product Model</th>
                <th className="py-4 px-4 text-center">Units Count</th>
                {isSuperAdmin ? (
                  <>
                    <th className="py-4 px-4 text-center">Tagoloan Stock</th>
                    <th className="py-4 px-4 text-center">Villanueva Stock</th>
                    <th className="py-4 px-4 text-center">Jasaan Stock</th>
                  </>
                ) : (
                  <th className="py-4 px-4 text-center">{userBranch} Stock</th>
                )}
                <th className="py-4 px-4 text-center">Active Branch Stock</th>
                <th className="py-4 px-4 text-center whitespace-nowrap min-w-[120px]">Base Price</th>
                <th className="py-4 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={isSuperAdmin ? 8 : 6} className="py-16 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <FadeArc className="w-10 h-10 text-[#8b00cc]" />
                      <span className="text-gray-500 font-semibold animate-pulse">Loading {isSuperAdmin ? 'multi-branch' : userBranch} inventory...</span>
                    </div>
                  </td>
                </tr>
              ) : products.length > 0 ? (
                products.map((prod) => {
                  const isExpanded = expandedModelId === prod.id;
                  const variants: VariantData[] = prod.variations || [];
                  const isSingleOutOfStock = prod.stock === 0;

                  const assignedStock = userBranch.toLowerCase() === 'villanueva'
                    ? (prod.villanuevaStock || 0)
                    : userBranch.toLowerCase() === 'jasaan'
                    ? (prod.jasaanStock || 0)
                    : (prod.tagoloanStock || 0);

                  return (
                    <React.Fragment key={prod.id}>
                      {/* Parent Model Row */}
                      {(() => {
                        const now = new Date();
                        const isNewlyAdded = Boolean(prod.createdAt && (now.getTime() - new Date(prod.createdAt).getTime() < 24 * 60 * 60 * 1000));
                        const isDiscountActive = Boolean(
                          prod.discount && prod.discount > 0 &&
                          (!prod.discountStartDate || new Date(prod.discountStartDate) <= now) &&
                          (!prod.discountEndDate || new Date(prod.discountEndDate) >= now)
                        );
                        const isDiscountScheduled = Boolean(
                          prod.discount && prod.discount > 0 &&
                          prod.discountStartDate && new Date(prod.discountStartDate) > now
                        );
                        const isDiscountExpired = Boolean(
                          prod.discount && prod.discount > 0 &&
                          prod.discountEndDate && new Date(prod.discountEndDate) < now
                        );

                        return (
                          <tr 
                            onClick={() => setExpandedModelId(isExpanded ? null : prod.id)}
                            className={`hover:bg-purple-50/40 transition-colors cursor-pointer ${isExpanded ? 'bg-purple-50/60 font-semibold' : ''}`}
                          >
                            <td className="py-4 px-6">
                              <div className="flex items-center gap-3.5">
                                <button className="text-purple-700 bg-purple-100 hover:bg-purple-200 p-1.5 rounded-lg transition-transform">
                                  {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                </button>
                                {prod.image ? (
                                  <img 
                                    src={prod.image} 
                                    alt={prod.name} 
                                    className="w-10 h-10 object-cover rounded-lg border border-gray-200 shrink-0" 
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-lg border border-gray-200 bg-purple-50/50 text-purple-600 flex items-center justify-center shrink-0">
                                    <Package size={18} />
                                  </div>
                                )}
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-gray-900 text-[0.95rem] hover:text-[#5c0099] transition-colors">
                                      {prod.name}
                                    </span>
                                    {isNewlyAdded && (
                                      <span className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-xs uppercase tracking-wider inline-flex items-center gap-1">
                                        <Sparkles size={10} className="text-amber-300" /> NEW
                                      </span>
                                    )}
                                    {prod.isPreOwned && (
                                      <span className="bg-amber-100 text-amber-900 text-[10px] font-black px-2 py-0.5 rounded-full border border-amber-300 uppercase tracking-wider">
                                        PRE-OWNED
                                      </span>
                                    )}
                                    {isDiscountActive && (
                                      <span className="bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-xs uppercase tracking-wider flex items-center gap-0.5">
                                        <Percent size={10} /> DISCOUNT ({Math.round(prod.discount)}% OFF)
                                      </span>
                                    )}
                                    {isDiscountScheduled && (
                                      <span className="bg-blue-100 text-blue-800 text-[10px] font-black px-2 py-0.5 rounded-full border border-blue-300 uppercase tracking-wider">
                                        SCHEDULED DISCOUNT
                                      </span>
                                    )}
                                    {isDiscountExpired && (
                                      <span className="bg-gray-100 text-gray-600 text-[10px] font-bold px-2 py-0.5 rounded-full border border-gray-300 uppercase tracking-wider">
                                        EXPIRED DISCOUNT
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-gray-500">
                                      {prod.category?.name || prod.type || 'Smartphone'}
                                    </span>
                                    <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${prod.isPreOwned ? 'text-amber-700 bg-amber-50 border border-amber-200' : 'text-emerald-700 bg-emerald-50 border border-emerald-200'}`}>
                                      {prod.isPreOwned ? 'Pre-Owned' : 'New'}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-4 text-center">
                              <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-700 text-xs font-bold px-2.5 py-1 rounded-full border border-gray-200">
                                <Layers size={13} className="text-purple-600" />
                                {variants.length > 0 ? `${variants.length} Units` : 'Standard'}
                              </span>
                            </td>
                            {isSuperAdmin ? (
                              <>
                                <td className="py-4 px-4 text-center">
                                  <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${prod.tagoloanStock > 0 ? (prod.tagoloanStock < 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800') : 'bg-rose-100 text-rose-700'}`}>
                                    {prod.tagoloanStock > 0 ? `${prod.tagoloanStock} pcs` : 'Out of Stock'}
                                  </span>
                                </td>
                                <td className="py-4 px-4 text-center">
                                  <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${prod.villanuevaStock > 0 ? (prod.villanuevaStock < 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800') : 'bg-rose-100 text-rose-700'}`}>
                                    {prod.villanuevaStock > 0 ? `${prod.villanuevaStock} pcs` : 'Out of Stock'}
                                  </span>
                                </td>
                                <td className="py-4 px-4 text-center">
                                  <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${prod.jasaanStock > 0 ? (prod.jasaanStock < 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800') : 'bg-rose-100 text-rose-700'}`}>
                                    {prod.jasaanStock > 0 ? `${prod.jasaanStock} pcs` : 'Out of Stock'}
                                  </span>
                                </td>
                                <td className="py-4 px-4 text-center font-bold">
                                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-black ${prod.stock > 0 ? (prod.stock < 5 ? 'bg-amber-500 text-white' : 'bg-purple-700 text-white') : 'bg-rose-600 text-white'}`}>
                                    {prod.stock > 0 ? `${prod.stock} pcs` : 'Out of Stock'}
                                  </span>
                                </td>
                              </>
                            ) : (
                              <>
                                {/* Assigned Branch Stock */}
                                <td className="py-4 px-4 text-center">
                                  <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${assignedStock > 0 ? (assignedStock < 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800') : 'bg-rose-100 text-rose-700'}`}>
                                    {assignedStock > 0 ? `${assignedStock} pcs` : 'Out of Stock'}
                                  </span>
                                </td>
                                {/* Active Branch Stock */}
                                <td className="py-4 px-4 text-center font-bold">
                                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-black ${assignedStock > 0 ? (assignedStock < 5 ? 'bg-amber-500 text-white' : 'bg-purple-700 text-white') : 'bg-rose-600 text-white'}`}>
                                    {assignedStock > 0 ? `${assignedStock} pcs` : 'Out of Stock'}
                                  </span>
                                </td>
                              </>
                            )}
                            <td className="py-4 px-4 text-center font-bold text-gray-900">
                              {isDiscountActive ? (
                                <div className="flex flex-col items-center">
                                  <span className="text-[11px] text-gray-400 line-through">₱ {Number(prod.price || 0).toLocaleString()}</span>
                                  <span className="text-[#bd00ff] font-black text-sm">
                                    ₱ {Math.round(prod.price * (1 - prod.discount / 100)).toLocaleString()}
                                  </span>
                                  {prod.discountEndDate && (
                                    <span className="text-[10px] text-rose-600 font-bold flex items-center gap-0.5">
                                      <Clock size={10} /> Ends {new Date(prod.discountEndDate).toLocaleDateString()}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span>₱ {Number(prod.price || 0).toLocaleString()}</span>
                              )}
                            </td>
                            <td className="py-4 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                              <div className="relative inline-block text-left">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (activeActionMenuId === prod.id) {
                                      setActiveActionMenuId(null);
                                      setActionMenuPosition(null);
                                    } else {
                                      const rect = e.currentTarget.getBoundingClientRect();
                                      setActionMenuPosition({
                                        top: rect.bottom + 6,
                                        left: Math.max(10, rect.right - 192),
                                      });
                                      setActiveActionMenuId(prod.id);
                                    }
                                  }}
                                  className={`p-2 rounded-xl transition-all cursor-pointer border ${
                                    activeActionMenuId === prod.id
                                      ? 'bg-[#bd00ff] text-white border-[#bd00ff] shadow-sm'
                                      : 'text-gray-500 hover:text-purple-900 hover:bg-purple-50 border-transparent hover:border-purple-200'
                                  }`}
                                  title="Product Actions"
                                >
                                  <MoreVertical size={18} />
                                </button>

                                {activeActionMenuId === prod.id && actionMenuPosition && (
                                  <>
                                    <div 
                                      className="fixed inset-0 z-40" 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveActionMenuId(null);
                                        setActionMenuPosition(null);
                                      }} 
                                    />
                                    <div 
                                      className="fixed w-48 bg-white rounded-2xl shadow-2xl border border-purple-200/80 py-1.5 z-50 animate-in fade-in zoom-in-95 text-left"
                                      style={{ top: `${actionMenuPosition.top}px`, left: `${actionMenuPosition.left}px` }}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuId(null);
                                          setActionMenuPosition(null);
                                          handleEditClick(prod);
                                        }}
                                        className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-gray-700 hover:bg-purple-50 hover:text-[#5c0099] flex items-center gap-2.5 transition-colors cursor-pointer border-none bg-transparent"
                                      >
                                        <Pencil size={15} className="text-purple-600" />
                                        <span>Edit Product</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuId(null);
                                          setActionMenuPosition(null);
                                          handleOpenAddDiscount(prod);
                                        }}
                                        className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-gray-700 hover:bg-purple-50 hover:text-[#5c0099] flex items-center gap-2.5 transition-colors cursor-pointer border-none bg-transparent"
                                      >
                                        <Percent size={15} className="text-rose-600" />
                                        <span>{prod.discount && prod.discount > 0 ? 'Manage Discount' : 'Add/Edit Discount'}</span>
                                      </button>

                                      <div className="my-1 border-t border-gray-100" />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuId(null);
                                          setActionMenuPosition(null);
                                          setDeleteError(undefined);
                                          setProductToDelete(prod.id);
                                          setProductToDeleteName(prod.name || '');
                                          setDeleteModalOpen(true);
                                        }}
                                        className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 flex items-center gap-2.5 transition-colors cursor-pointer border-none bg-transparent"
                                      >
                                        <Trash2 size={15} className="text-rose-600" />
                                        <span>Delete Product</span>
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })()}

                      {/* Expandable Storage Variants Sub-Table */}
                      {isExpanded && (
                        <tr className="bg-purple-50/30 border-b-2 border-purple-200/40">
                          <td colSpan={isSuperAdmin ? 8 : 6} className="p-4 sm:p-6">
                            <div className="bg-white rounded-xl border border-purple-200 p-4 shadow-sm flex flex-col gap-3">
                              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                                <div className="flex items-center gap-2">
                                  <Package size={18} className="text-[#5c0099]" />
                                  <h4 className="font-bold text-gray-900 text-sm uppercase tracking-wide flex items-center gap-2 flex-wrap">
                                    <span>{prod.name} – Storage Variants & {isSuperAdmin ? 'Branch Inventory' : `${userBranch} Branch Inventory`}</span>
                                    {prod.isPreOwned && (
                                      <span className="bg-amber-100 text-amber-900 text-[10px] font-black px-2 py-0.5 rounded-full border border-amber-300 uppercase tracking-wider">
                                        PRE-OWNED
                                      </span>
                                    )}
                                  </h4>
                                </div>
                                <span className="text-xs text-gray-500">
                                  {isSuperAdmin ? 'Click variant row to adjust branch stock or transfer' : 'Quickly adjust stock or manage variant'}
                                </span>
                              </div>

                              {variants.length > 0 ? (
                                <div className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                  <table className="w-full text-xs text-left">
                                    <thead>
                                      <tr className="bg-gray-50/90 text-gray-600 font-bold border-b border-gray-200">
                                        <th className="py-2.5 px-3">Unit</th>
                                        <th className="py-2.5 px-2.5">Product ID</th>
                                        <th className="py-2.5 px-2.5">Internal Storage</th>
                                        {isSuperAdmin ? (
                                          <>
                                            <th className="py-2.5 px-2 text-center">Tagoloan</th>
                                            <th className="py-2.5 px-2 text-center">Villanueva</th>
                                            <th className="py-2.5 px-2 text-center">Jasaan</th>
                                            <th className="py-2.5 px-2 text-center">Total</th>
                                          </>
                                        ) : (
                                          <>
                                            <th className="py-2.5 px-2.5 text-center">{userBranch} Stock</th>
                                            <th className="py-2.5 px-2.5 text-center">Active Branch Stock</th>
                                          </>
                                        )}
                                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Price</th>
                                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 font-medium">
                                      {variants.map((v, vIdx) => {
                                        const vBranchStock = userBranch.toLowerCase() === 'villanueva'
                                          ? (v.villanuevaStock ?? (v.branchStocks?.Villanueva || 0))
                                          : userBranch.toLowerCase() === 'jasaan'
                                          ? (v.jasaanStock ?? (v.branchStocks?.Jasaan || 0))
                                          : (v.tagoloanStock ?? (v.branchStocks?.Tagoloan || 0));
                                        const displayProdId = v.productId || generateAutoProductId(prod.name, v.name);
                                        const varKey = v.id || `${prod.id}-${v.name}`;
                                        const isVarExpanded = expandedVariantIds.includes(varKey);
                                        const units = variantUnitsMap[varKey] || [];
                                        const isLoadingUnits = loadingVariantUnits[varKey] || false;

                                        return (
                                          <React.Fragment key={varKey}>
                                            <tr className="hover:bg-purple-50/50 transition-colors">
                                              <td className="py-2.5 px-3 font-bold text-gray-900">
                                                <button
                                                  type="button"
                                                  onClick={() => toggleVariantDropdown(varKey, prod.id)}
                                                  className="inline-flex items-center gap-2 text-left group hover:text-[#5c0099] transition-colors cursor-pointer select-none"
                                                  title={isVarExpanded ? "Collapse IMEI units" : "Click to view Unique IDs & IMEIs"}
                                                >
                                                  <span className={`p-1 rounded-md shrink-0 transition-colors ${isVarExpanded ? 'bg-purple-100 text-[#5c0099]' : 'bg-gray-100 text-gray-500 group-hover:bg-purple-50 group-hover:text-[#5c0099]'}`}>
                                                    {isVarExpanded ? <ChevronDown size={14} className="stroke-[2.5]" /> : <ChevronRight size={14} className="stroke-[2.5]" />}
                                                  </span>
                                                  <span className="font-bold text-gray-900 whitespace-nowrap">{v.name}</span>
                                                  <span className="shrink-0 whitespace-nowrap text-[10px] font-bold bg-purple-50 text-[#5c0099] border border-purple-200 px-2 py-0.5 rounded-md flex items-center gap-1 group-hover:bg-purple-100 group-hover:border-purple-300 transition-colors shadow-2xs">
                                                    <Smartphone size={10} className="text-purple-600 shrink-0" />
                                                    <span>IMEI / Units</span>
                                                  </span>
                                                </button>
                                              </td>
                                            <td className="py-2.5 px-2.5 font-mono font-bold text-[#5c0099] whitespace-nowrap">
                                              <span className="bg-purple-50 px-2 py-0.5 rounded border border-purple-200 text-[11px] whitespace-nowrap">
                                                {displayProdId}
                                              </span>
                                            </td>
                                            <td className="py-2.5 px-2.5 whitespace-nowrap">
                                              <span className="font-semibold text-gray-800">
                                                {v.name || 'Standard'}
                                              </span>
                                            </td>
                                            {isSuperAdmin ? (
                                              <>
                                                <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                                  <span className={`px-2 py-0.5 rounded font-bold ${v.tagoloanStock && v.tagoloanStock > 0 ? 'text-emerald-700 bg-emerald-50' : 'text-rose-600 bg-rose-50'}`}>
                                                    {v.tagoloanStock && v.tagoloanStock > 0 ? `${v.tagoloanStock} pcs` : 'Out of Stock'}
                                                  </span>
                                                </td>
                                                <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                                  <span className={`px-2 py-0.5 rounded font-bold ${v.villanuevaStock && v.villanuevaStock > 0 ? 'text-emerald-700 bg-emerald-50' : 'text-rose-600 bg-rose-50'}`}>
                                                    {v.villanuevaStock && v.villanuevaStock > 0 ? `${v.villanuevaStock} pcs` : 'Out of Stock'}
                                                  </span>
                                                </td>
                                                <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                                  <span className={`px-2 py-0.5 rounded font-bold ${v.jasaanStock && v.jasaanStock > 0 ? 'text-emerald-700 bg-emerald-50' : 'text-rose-600 bg-rose-50'}`}>
                                                    {v.jasaanStock && v.jasaanStock > 0 ? `${v.jasaanStock} pcs` : 'Out of Stock'}
                                                  </span>
                                                </td>
                                                <td className="py-2.5 px-2 text-center font-bold text-gray-800 whitespace-nowrap">
                                                  {v.totalStock || ((v.tagoloanStock || 0) + (v.villanuevaStock || 0) + (v.jasaanStock || 0))} pcs
                                                </td>
                                              </>
                                            ) : (
                                              <>
                                                <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                                                  <span className={`px-2 py-0.5 rounded font-bold ${vBranchStock > 0 ? 'text-emerald-700 bg-emerald-50' : 'text-rose-600 bg-rose-50'}`}>
                                                    {vBranchStock > 0 ? `${vBranchStock} pcs` : 'Out of Stock'}
                                                  </span>
                                                </td>
                                                <td className="py-2.5 px-2.5 text-center font-bold text-gray-800 whitespace-nowrap">
                                                  <span className={`px-2.5 py-0.5 rounded-full font-bold ${vBranchStock > 0 ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-700'}`}>
                                                    {vBranchStock > 0 ? `${vBranchStock} pcs` : 'Out of Stock'}
                                                  </span>
                                                </td>
                                              </>
                                            )}
                                            <td className="py-2.5 px-3 text-right font-extrabold text-[#5c0099] whitespace-nowrap">
                                              ₱{Number(v.price || prod.price).toLocaleString()}
                                            </td>
                                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                              <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                  onClick={() => {
                                                    setAdjustItem({ device: prod, variant: v });
                                                    setAdjustBranch(isSuperAdmin ? 'Tagoloan' : userBranch);
                                                    setAdjustStockVal(String(isSuperAdmin ? (v.tagoloanStock || 0) : vBranchStock));
                                                    setAdjustModalOpen(true);
                                                  }}
                                                  className="bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold px-2.5 py-1 rounded text-xs transition-colors cursor-pointer"
                                                  title="Quick Adjust Stock"
                                                >
                                                  Adjust Stock
                                                </button>
                                                {isSuperAdmin && (
                                                  <button
                                                    onClick={() => {
                                                      setTransferDeviceId(prod.id);
                                                      setTransferVariationId(v.id || '');
                                                      setTransferModalOpen(true);
                                                    }}
                                                    className="bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-bold px-2.5 py-1 rounded text-xs transition-colors cursor-pointer flex items-center gap-1"
                                                    title="Transfer variant stock"
                                                  >
                                                    <ArrowRightLeft size={12} /> Transfer
                                                  </button>
                                                )}
                                              </div>
                                            </td>
                                          </tr>

                                          {/* Collapsible Nested Units & IMEI Management Drawer */}
                                          {isVarExpanded && (
                                            <tr className="bg-purple-50/40 border-b-2 border-purple-200/50">
                                              <td colSpan={isSuperAdmin ? 9 : 7} className="p-3 sm:p-4">
                                                <div className="bg-white rounded-xl border border-purple-200 shadow-2xs p-4 flex flex-col gap-3">
                                                  {/* Drawer Header */}
                                                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
                                                    <div className="flex items-center gap-2">
                                                      <div className="w-7 h-7 rounded-lg bg-purple-100 text-[#5c0099] flex items-center justify-center shrink-0">
                                                        <Smartphone size={16} />
                                                      </div>
                                                      <div>
                                                        <h5 className="font-bold text-gray-900 text-xs sm:text-sm flex items-center gap-2">
                                                          <span>{prod.name} ({v.name}) – Physical Phone Units</span>
                                                          <span className="text-[10px] bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full font-bold">
                                                            {units.length} registered
                                                          </span>
                                                        </h5>
                                                        <p className="text-[11px] text-gray-500">
                                                          View registered Unique IDs and hardware IMEIs for {isSuperAdmin ? 'all branches' : `${userBranch} Branch`}.
                                                        </p>
                                                      </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                      <button
                                                        type="button"
                                                        onClick={() => fetchVariantUnits(varKey, prod.id)}
                                                        disabled={isLoadingUnits}
                                                        className="text-xs text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                                                        title="Refresh units"
                                                      >
                                                        <RefreshCw size={12} className={isLoadingUnits ? 'animate-spin' : ''} />
                                                        Refresh
                                                      </button>
                                                    </div>
                                                  </div>

                                                  {/* Units Table */}
                                                  {isLoadingUnits ? (
                                                    <div className="py-8 text-center text-xs font-semibold text-gray-500 flex items-center justify-center gap-2">
                                                      <FadeArc size={14} className="text-[#8b00cc]" />
                                                      Loading phone units & IMEIs...
                                                    </div>
                                                  ) : units.length > 0 ? (
                                                    <div className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                                      <table className="w-full text-xs text-left">
                                                        <thead>
                                                          <tr className="bg-gray-50/90 text-gray-600 font-bold border-b border-gray-200">
                                                            <th className="py-2 px-2.5 w-10 text-center whitespace-nowrap">#</th>
                                                            <th className="py-2 px-2.5 whitespace-nowrap">Unique ID</th>
                                                            <th className="py-2 px-2 text-center whitespace-nowrap">Status</th>
                                                            <th className="py-2 px-2.5 whitespace-nowrap">Branch</th>
                                                            <th className="py-2 px-2.5 whitespace-nowrap">Hardware IMEI (14-16 Digits)</th>
                                                          </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-gray-100">
                                                          {units.map((u: any, uIdx: number) => {
                                                            const displayImei = (variantUnitsImeiInput[u.id] ?? (u.hasRealImei ? u.imei : '')).trim();
                                                            const isSavedReal = u.hasRealImei || /^\d{14,16}$/.test(displayImei);

                                                            return (
                                                              <tr key={u.id || uIdx} className="hover:bg-purple-50/20 transition-colors">
                                                                <td className="py-2.5 px-3 text-center font-bold text-gray-400 whitespace-nowrap">
                                                                  #{uIdx + 1}
                                                                </td>
                                                                <td className="py-2.5 px-3 whitespace-nowrap">
                                                                  <span className="font-mono font-bold text-xs bg-purple-50 text-[#5c0099] border border-purple-200 px-2.5 py-1 rounded-md tracking-wider">
                                                                    {u.uniqueId || `UNIT-${uIdx + 1}`}
                                                                  </span>
                                                                </td>
                                                                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                                                    u.status === 'Available'
                                                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                                                      : 'bg-gray-100 text-gray-700 border border-gray-300'
                                                                  }`}>
                                                                    {u.status || 'Available'}
                                                                  </span>
                                                                </td>
                                                                <td className="py-2.5 px-3 font-semibold text-gray-700 whitespace-nowrap">
                                                                  {u.branch}
                                                                </td>
                                                                <td className="py-2.5 px-3 whitespace-nowrap">
                                                                  {isSavedReal && displayImei ? (
                                                                    <div className="inline-flex items-center gap-2 font-mono text-xs px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/30 text-gray-900 select-all">
                                                                      <span>{displayImei}</span>
                                                                      <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />
                                                                    </div>
                                                                  ) : (
                                                                    <span className="text-xs text-gray-400 italic">Not assigned</span>
                                                                  )}
                                                                </td>
                                                              </tr>
                                                            );
                                                          })}
                                                        </tbody>
                                                      </table>
                                                    </div>
                                                  ) : (
                                                    <div className="py-6 text-center text-xs text-gray-500 italic bg-gray-50/50 rounded-lg border border-dashed border-gray-200">
                                                      No physical units registered for this variant yet. Units are generated automatically when stock is adjusted or added.
                                                    </div>
                                                  )}
                                                </div>
                                              </td>
                                            </tr>
                                          )}
                                        </React.Fragment>
                                      );
                                    })}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <p className="text-gray-500 text-xs italic py-2">No individual variants created. This item uses standard single inventory.</p>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={isSuperAdmin ? 8 : 6} className="py-12 text-center text-gray-500 font-semibold">
                    No products found matching the criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Inventory Cards View (No Horizontal Scroll) */}
        <div className="md:hidden flex flex-col divide-y divide-purple-100/60">
          {isLoading ? (
            <div className="py-16 text-center">
              <div className="flex flex-col items-center justify-center gap-3">
                <FadeArc className="w-10 h-10 text-[#8b00cc]" />
                <span className="text-gray-500 font-semibold animate-pulse text-xs">
                  Loading {isSuperAdmin ? 'multi-branch' : userBranch} inventory...
                </span>
              </div>
            </div>
          ) : products.length > 0 ? (
            products.map((prod) => {
              const isExpanded = expandedModelId === prod.id;
              const variants: VariantData[] = prod.variations || [];
              const assignedStock = userBranch.toLowerCase() === 'villanueva'
                ? (prod.villanuevaStock || 0)
                : userBranch.toLowerCase() === 'jasaan'
                ? (prod.jasaanStock || 0)
                : (prod.tagoloanStock || 0);

              const now = new Date();
              const isNewlyAdded = Boolean(prod.createdAt && (now.getTime() - new Date(prod.createdAt).getTime() < 24 * 60 * 60 * 1000));
              const isDiscountActive = Boolean(
                prod.discount && prod.discount > 0 &&
                (!prod.discountStartDate || new Date(prod.discountStartDate) <= now) &&
                (!prod.discountEndDate || new Date(prod.discountEndDate) >= now)
              );
              const isDiscountScheduled = Boolean(
                prod.discount && prod.discount > 0 &&
                prod.discountStartDate && new Date(prod.discountStartDate) > now
              );
              const isDiscountExpired = Boolean(
                prod.discount && prod.discount > 0 &&
                prod.discountEndDate && new Date(prod.discountEndDate) < now
              );

              const isActionMenuOpen = activeActionMenuId === `mob-${prod.id}`;

              return (
                <div key={`mob-card-${prod.id}`} className="p-4 flex flex-col gap-3 bg-white hover:bg-purple-50/20 transition-colors">
                  {/* Top Row: Thumbnail + Title + Badges + Action Menu */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {prod.image ? (
                        <img 
                          src={prod.image} 
                          alt={prod.name} 
                          className="w-12 h-12 object-cover rounded-xl border border-purple-100 shadow-xs shrink-0" 
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl border border-purple-100 bg-purple-50/50 text-purple-600 flex items-center justify-center shadow-xs shrink-0">
                          <Package size={20} />
                        </div>
                      )}
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-gray-900 text-sm leading-snug truncate">
                            {prod.name}
                          </span>
                          {isNewlyAdded && (
                            <span className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full uppercase tracking-wider inline-flex items-center gap-0.5">
                              <Sparkles size={9} className="text-amber-300" /> NEW
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          <span className="text-xs text-gray-500 font-medium">
                            {prod.category?.name || prod.type || 'Smartphone'}
                          </span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${prod.isPreOwned ? 'text-amber-700 bg-amber-50 border border-amber-200' : 'text-emerald-700 bg-emerald-50 border border-emerald-200'}`}>
                            {prod.isPreOwned ? 'Pre-Owned' : 'New'}
                          </span>
                          {isDiscountActive && (
                            <span className="bg-rose-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full uppercase tracking-wider flex items-center gap-0.5">
                              <Percent size={9} /> {Math.round(prod.discount)}% OFF
                            </span>
                          )}
                          {isDiscountScheduled && (
                            <span className="bg-blue-100 text-blue-800 text-[9px] font-black px-1.5 py-0.2 rounded-full border border-blue-200 uppercase">
                              Scheduled
                            </span>
                          )}
                          {isDiscountExpired && (
                            <span className="bg-gray-100 text-gray-600 text-[9px] font-bold px-1.5 py-0.2 rounded-full border border-gray-200 uppercase">
                              Expired
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Menu (⋮ More) */}
                    <div className="relative shrink-0" onClick={e => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setActiveActionMenuId(isActionMenuOpen ? null : `mob-${prod.id}`)}
                        className={`p-1.5 rounded-lg transition-all cursor-pointer border ${
                          isActionMenuOpen
                            ? 'bg-[#bd00ff] text-white border-[#bd00ff] shadow-sm'
                            : 'text-gray-500 hover:text-purple-900 hover:bg-purple-50 border-gray-100'
                        }`}
                        title="Product Actions"
                      >
                        <MoreVertical size={16} />
                      </button>

                      {isActionMenuOpen && (
                        <>
                          <div 
                            className="fixed inset-0 z-40" 
                            onClick={(e) => { e.stopPropagation(); setActiveActionMenuId(null); }} 
                          />
                          <div className="absolute right-0 top-full mt-1.5 w-48 bg-white rounded-2xl shadow-xl border border-purple-200/80 py-1.5 z-50 animate-in fade-in zoom-in-95 text-left">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveActionMenuId(null);
                                handleEditClick(prod);
                              }}
                              className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-gray-700 hover:bg-purple-50 hover:text-[#5c0099] flex items-center gap-2.5 transition-colors cursor-pointer border-none bg-transparent"
                            >
                              <Pencil size={15} className="text-purple-600" />
                              <span>Edit Product</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setActiveActionMenuId(null);
                                handleOpenAddDiscount(prod);
                              }}
                              className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-gray-700 hover:bg-purple-50 hover:text-[#5c0099] flex items-center gap-2.5 transition-colors cursor-pointer border-none bg-transparent"
                            >
                              <Percent size={15} className="text-rose-600" />
                              <span>{prod.discount && prod.discount > 0 ? 'Manage Discount' : 'Add/Edit Discount'}</span>
                            </button>

                            <div className="my-1 border-t border-gray-100" />
                            <button
                              type="button"
                              onClick={() => {
                                setActiveActionMenuId(null);
                                setDeleteError(undefined);
                                setProductToDelete(prod.id);
                                setProductToDeleteName(prod.name || '');
                                setDeleteModalOpen(true);
                              }}
                              className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 flex items-center gap-2.5 transition-colors cursor-pointer border-none bg-transparent"
                            >
                              <Trash2 size={15} className="text-rose-600" />
                              <span>Delete Product</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Middle Row: Stock Badges + Price */}
                  <div className="flex items-center justify-between gap-2 p-2.5 bg-purple-50/40 rounded-xl border border-purple-100/70">
                    {/* Stocks */}
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isSuperAdmin ? (
                          <>
                            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Branch Stocks:</span>
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${prod.tagoloanStock > 0 ? (prod.tagoloanStock < 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800') : 'bg-rose-100 text-rose-700'}`}>
                              Tag: {prod.tagoloanStock || 0}
                            </span>
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${prod.villanuevaStock > 0 ? (prod.villanuevaStock < 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800') : 'bg-rose-100 text-rose-700'}`}>
                              Vil: {prod.villanuevaStock || 0}
                            </span>
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${prod.jasaanStock > 0 ? (prod.jasaanStock < 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800') : 'bg-rose-100 text-rose-700'}`}>
                              Jas: {prod.jasaanStock || 0}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">{userBranch} Stock:</span>
                            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${assignedStock > 0 ? (assignedStock < 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800') : 'bg-rose-100 text-rose-700'}`}>
                              {assignedStock > 0 ? `${assignedStock} pcs` : 'Out of Stock'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Price */}
                    <div className="text-right shrink-0">
                      {isDiscountActive ? (
                        <div className="flex flex-col items-end">
                          <span className="text-[10px] text-gray-400 line-through">₱ {Number(prod.price || 0).toLocaleString()}</span>
                          <span className="text-[#bd00ff] font-black text-sm">
                            ₱ {Math.round(prod.price * (1 - prod.discount / 100)).toLocaleString()}
                          </span>
                        </div>
                      ) : (
                        <span className="font-bold text-gray-900 text-sm">
                          ₱ {Number(prod.price || 0).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bottom Row: Units Count Toggle Pill Button */}
                  {variants.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setExpandedModelId(isExpanded ? null : prod.id)}
                      className="w-full py-2 px-3 rounded-xl bg-purple-50/80 hover:bg-purple-100/80 border border-purple-200/80 text-[#5c0099] font-bold text-xs flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <Layers size={14} className="text-purple-600" />
                        <span>{variants.length} Storage Variants & Units</span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px]">
                        <span>{isExpanded ? 'Hide' : 'View'} Units</span>
                        {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </div>
                    </button>
                  ) : (
                    <div className="flex items-center justify-between text-xs text-gray-500 px-1">
                      <span className="flex items-center gap-1 text-[11px] text-gray-400 font-medium">
                        <Layers size={13} /> Standard single unit
                      </span>
                    </div>
                  )}

                  {/* Expanded Storage Variants Drawer */}
                  {isExpanded && variants.length > 0 && (
                    <div className="flex flex-col gap-2 pt-2 border-t border-purple-100">
                      <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 px-1">
                        <span>STORAGE VARIANTS</span>
                        <span>STOCK & ACTIONS</span>
                      </div>

                      {variants.map((v, vIdx) => {
                        const vBranchStock = userBranch.toLowerCase() === 'villanueva'
                          ? (v.villanuevaStock ?? (v.branchStocks?.Villanueva || 0))
                          : userBranch.toLowerCase() === 'jasaan'
                          ? (v.jasaanStock ?? (v.branchStocks?.Jasaan || 0))
                          : (v.tagoloanStock ?? (v.branchStocks?.Tagoloan || 0));
                        const displayProdId = v.productId || generateAutoProductId(prod.name, v.name);
                        const varKey = v.id || `${prod.id}-${v.name}`;
                        const isVarExpanded = expandedVariantIds.includes(varKey);
                        const units = variantUnitsMap[varKey] || [];
                        const isLoadingUnits = loadingVariantUnits[varKey] || false;

                        return (
                          <div key={v.id || vIdx} className="p-3 bg-purple-50/30 rounded-xl border border-purple-200/60 flex flex-col gap-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-col min-w-0 pr-2">
                                <span className="font-bold text-gray-900 text-xs truncate">{prod.name} – {v.name}</span>
                                <span className="font-mono text-[10px] text-[#5c0099] font-bold">{displayProdId}</span>
                              </div>
                              <span className="font-extrabold text-[#5c0099] text-xs shrink-0 whitespace-nowrap">
                                ₱{Number(v.price || prod.price).toLocaleString()}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-purple-100/50">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {isSuperAdmin ? (
                                  <>
                                    <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${v.tagoloanStock && v.tagoloanStock > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                                      Tag: {v.tagoloanStock || 0}
                                    </span>
                                    <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${v.villanuevaStock && v.villanuevaStock > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                                      Vil: {v.villanuevaStock || 0}
                                    </span>
                                    <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${v.jasaanStock && v.jasaanStock > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                                      Jas: {v.jasaanStock || 0}
                                    </span>
                                  </>
                                ) : (
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${vBranchStock > 0 ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-700'}`}>
                                    {vBranchStock > 0 ? `${vBranchStock} pcs in ${userBranch}` : 'Out of Stock'}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdjustItem({ device: prod, variant: v });
                                    setAdjustBranch(isSuperAdmin ? 'Tagoloan' : userBranch);
                                    setAdjustStockVal(String(isSuperAdmin ? (v.tagoloanStock || 0) : vBranchStock));
                                    setAdjustModalOpen(true);
                                  }}
                                  className="bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold px-2 py-1 rounded-lg text-[10px] transition-colors cursor-pointer"
                                >
                                  Adjust
                                </button>
                                {isSuperAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTransferDeviceId(prod.id);
                                      setTransferVariationId(v.id || '');
                                      setTransferModalOpen(true);
                                    }}
                                    className="bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-bold px-2 py-1 rounded-lg text-[10px] transition-colors cursor-pointer flex items-center gap-0.5"
                                  >
                                    <ArrowRightLeft size={10} /> Transfer
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Mobile Toggle IMEI Units Button */}
                            <button
                              type="button"
                              onClick={() => toggleVariantDropdown(varKey, prod.id)}
                              className="w-full mt-1 py-1.5 px-2.5 rounded-lg bg-white hover:bg-purple-50 border border-purple-200 text-[#5c0099] font-bold text-[10px] flex items-center justify-between transition-colors cursor-pointer select-none shrink-0"
                            >
                              <div className="flex items-center gap-1.5 shrink-0">
                                <Smartphone size={12} className="text-purple-600 shrink-0" />
                                <span className="whitespace-nowrap">Unique IDs & IMEIs</span>
                                <span className="bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded-full text-[9px] font-bold shrink-0 whitespace-nowrap">
                                  {units.length} units
                                </span>
                              </div>
                              {isVarExpanded ? <ChevronUp size={13} className="shrink-0" /> : <ChevronDown size={13} className="shrink-0" />}
                            </button>

                            {/* Mobile Units Drawer */}
                            {isVarExpanded && (
                              <div className="mt-1 p-2 bg-white rounded-lg border border-purple-200 flex flex-col gap-2">
                                <div className="flex items-center justify-between pb-1.5 border-b border-gray-100">
                                  <span className="text-[10px] font-bold text-gray-700">Phone Units ({units.length})</span>
                                  <button
                                    type="button"
                                    onClick={() => fetchVariantUnits(varKey, prod.id)}
                                    disabled={isLoadingUnits}
                                    className="text-[10px] text-purple-700 font-semibold flex items-center gap-1"
                                  >
                                    <RefreshCw size={10} className={isLoadingUnits ? 'animate-spin' : ''} /> Refresh
                                  </button>
                                </div>

                                {isLoadingUnits ? (
                                  <div className="py-4 text-center text-[11px] text-gray-500 font-semibold flex items-center justify-center gap-1.5">
                                    <FadeArc size={12} className="text-[#8b00cc]" /> Loading units...
                                  </div>
                                ) : units.length > 0 ? (
                                  <div className="flex flex-col gap-2">
                                    {units.map((u: any, uIdx: number) => {
                                      const displayImei = (variantUnitsImeiInput[u.id] ?? (u.hasRealImei ? u.imei : '')).trim();
                                      const isSavedReal = u.hasRealImei || /^\d{14,16}$/.test(displayImei);

                                      return (
                                        <div key={u.id || uIdx} className="p-2 rounded-lg bg-purple-50/30 border border-purple-100 flex flex-col gap-1.5">
                                          <div className="flex items-center justify-between">
                                            <span className="font-mono font-bold text-[11px] text-[#5c0099]">
                                              #{uIdx + 1} {u.uniqueId || `UNIT-${uIdx + 1}`}
                                            </span>
                                            <span className={`text-[9px] font-black uppercase px-2 py-0.2 rounded-full ${u.status === 'Available' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-700'}`}>
                                              {u.status || 'Available'}
                                            </span>
                                          </div>
                                          <div className="flex items-center justify-between gap-2 text-[11px]">
                                            <span className="font-semibold text-gray-500">IMEI:</span>
                                            {isSavedReal && displayImei ? (
                                              <span className="inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 rounded border border-emerald-200 bg-emerald-50/40 text-gray-900 select-all">
                                                <span>{displayImei}</span>
                                                <CheckCircle2 size={11} className="text-emerald-600 shrink-0" />
                                              </span>
                                            ) : (
                                              <span className="text-[11px] text-gray-400 italic">Not assigned</span>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-gray-400 italic text-center py-2">No units registered</span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center text-gray-500 font-semibold text-xs">
              No products found matching the criteria.
            </div>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-white/95 border-t border-gray-100 text-xs">
          <span className="w-full sm:w-auto text-gray-500 font-medium text-center sm:text-left">
            Showing <span className="font-bold text-gray-900">{startItem}</span> to <span className="font-bold text-gray-900">{endItem}</span> of <span className="font-bold text-gray-900">{totalCount}</span> products
          </span>
          <AppPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={(p) => setCurrentPage(p)}
          />
        </div>
      </div>

      {/* ========================================================== */}
      {/* 1. STOCK TRANSFER MODAL (Super Admin)                      */}
      {/* ========================================================== */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-purple-100 animate-in zoom-in-95">
            <div className="p-5 bg-gradient-to-r from-purple-700 to-indigo-700 text-white flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <ArrowRightLeft size={20} />
                <h3 className="font-bold text-lg">Transfer Stock Between Branches</h3>
              </div>
              <button onClick={() => setTransferModalOpen(false)} className="text-white/80 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleTransferSubmit} className="p-6 flex flex-col gap-4 text-left">
              {transferError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-semibold flex items-center gap-2">
                  <AlertCircle size={16} /> {transferError}
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Select Product Model</label>
                <CustomDropdown
                  value={transferDeviceId}
                  onChange={(val) => {
                    setTransferDeviceId(val);
                    setTransferVariationId('');
                  }}
                  options={(() => {
                    const base: DropdownOption[] = [
                      { value: '', label: 'Select a product...' },
                      ...products.map(p => ({ value: p.id, label: p.name })),
                    ];
                    return transferDeviceId && !base.some(o => o.value === transferDeviceId)
                      ? [...base, { value: transferDeviceId, label: transferDeviceId }]
                      : base;
                  })()}
                  placeholder="Select a product..."
                  usePortal
                  className="!w-full"
                  buttonClassName="!w-full !h-auto !bg-white !border !border-gray-300 hover:!border-purple-400 !rounded-xl !px-3 !py-2.5 !text-sm font-medium shadow-none"
                />
              </div>

              {/* Variant Selector */}
              {(() => {
                const selectedDev = products.find(p => p.id === transferDeviceId);
                const vars: VariantData[] = selectedDev?.variations || [];
                if (vars.length === 0) return null;
                const variantOptions: DropdownOption[] = [
                  { value: '', label: 'All Variants / Standard' },
                  ...vars.map(v => ({
                    value: v.id || '',
                    label: `${v.name} (${v.productId}) — Tag: ${v.tagoloanStock || 0}, Vil: ${v.villanuevaStock || 0}, Jas: ${v.jasaanStock || 0}`,
                  })),
                ];
                if (transferVariationId && !variantOptions.some(o => o.value === transferVariationId)) {
                  variantOptions.push({ value: transferVariationId, label: transferVariationId });
                }
                return (
                  <div>
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Select Unit / Storage</label>
                    <CustomDropdown
                      value={transferVariationId}
                      onChange={(val) => setTransferVariationId(val)}
                      options={variantOptions}
                      placeholder="All Variants / Standard"
                      usePortal
                      className="!w-full"
                      buttonClassName="!w-full !h-auto !bg-white !border !border-gray-300 hover:!border-purple-400 !rounded-xl !px-3 !py-2.5 !text-sm font-medium shadow-none"
                    />
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">From Branch</label>
                  <CustomDropdown
                    value={transferFromBranch}
                    onChange={(val) => setTransferFromBranch(val)}
                    options={(() => {
                      const base: DropdownOption[] = [
                        { value: 'Tagoloan', label: 'Tagoloan' },
                        { value: 'Villanueva', label: 'Villanueva' },
                        { value: 'Jasaan', label: 'Jasaan' },
                      ];
                      return transferFromBranch && !base.some(o => o.value === transferFromBranch)
                        ? [{ value: transferFromBranch, label: transferFromBranch }, ...base]
                        : base;
                    })()}
                    usePortal
                    className="!w-full"
                    buttonClassName="!w-full !h-auto !bg-white !border !border-gray-300 hover:!border-purple-400 !rounded-xl !px-3 !py-2.5 !text-sm font-medium shadow-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">To Branch</label>
                  <CustomDropdown
                    value={transferToBranch}
                    onChange={(val) => setTransferToBranch(val)}
                    options={(() => {
                      const base: DropdownOption[] = [
                        { value: 'Villanueva', label: 'Villanueva' },
                        { value: 'Tagoloan', label: 'Tagoloan' },
                        { value: 'Jasaan', label: 'Jasaan' },
                      ];
                      return transferToBranch && !base.some(o => o.value === transferToBranch)
                        ? [{ value: transferToBranch, label: transferToBranch }, ...base]
                        : base;
                    })()}
                    usePortal
                    className="!w-full"
                    buttonClassName="!w-full !h-auto !bg-white !border !border-gray-300 hover:!border-purple-400 !rounded-xl !px-3 !py-2.5 !text-sm font-medium shadow-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Transfer Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={transferQuantity}
                  onChange={(e) => setTransferQuantity(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Reason / Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Stock balancing, customer reserve..."
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl p-2.5 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isTransferring}
                  className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-[#5c0099] hover:bg-[#450073] transition-colors disabled:opacity-50"
                >
                  {isTransferring ? 'Transferring...' : 'Execute Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 2. QUICK STOCK ADJUST / RESTOCK MODAL                      */}
      {/* ========================================================== */}
      {adjustModalOpen && adjustItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-purple-100 animate-in zoom-in-95">
            <div className="p-5 bg-gradient-to-r from-purple-800 to-indigo-800 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Pencil size={18} />
                <h3 className="font-bold text-base">Adjust Stock: {adjustItem.variant?.productId || adjustItem.device.name}</h3>
              </div>
              <button onClick={() => setAdjustModalOpen(false)} className="text-white/80 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="p-6 flex flex-col gap-4 text-left">
              {adjustError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-semibold flex items-center gap-2">
                  <AlertCircle size={16} /> {adjustError}
                </div>
              )}

              <div className="bg-purple-50 p-3 rounded-xl border border-purple-200 text-xs flex flex-col gap-1">
                <span className="font-bold text-purple-900">{adjustItem.device.name} – {adjustItem.variant?.name || 'Standard'}</span>
                <span className="text-purple-700 font-medium">Internal Storage: <span className="font-bold">{adjustItem.variant?.name || 'Standard'}</span></span>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Target Branch</label>
                <CustomDropdown
                  value={adjustBranch}
                  disabled={!isSuperAdmin}
                  onChange={(val) => setAdjustBranch(val)}
                  options={(() => {
                    const base: DropdownOption[] = [
                      { value: 'Tagoloan', label: 'Tagoloan Branch' },
                      { value: 'Villanueva', label: 'Villanueva Branch' },
                      { value: 'Jasaan', label: 'Jasaan Branch' },
                    ];
                    return adjustBranch && !base.some(o => o.value === adjustBranch)
                      ? [{ value: adjustBranch, label: adjustBranch }, ...base]
                      : base;
                  })()}
                  usePortal
                  className="!w-full"
                  buttonClassName={`!w-full !h-auto !border !border-gray-300 hover:!border-purple-400 !rounded-xl !px-3 !py-2.5 !text-sm font-bold shadow-none ${!isSuperAdmin ? '!bg-gray-100' : '!bg-white'}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Action Type</label>
                  <CustomDropdown
                    value={adjustType}
                    onChange={(val) => setAdjustType(val as any)}
                    options={[
                      { value: 'SET', label: 'Set Exact Stock' },
                      { value: 'ADD', label: 'Add to Stock (+)' },
                    ]}
                    usePortal
                    className="!w-full"
                    buttonClassName="!w-full !h-auto !bg-white !border !border-gray-300 hover:!border-purple-400 !rounded-xl !px-3 !py-2.5 !text-sm font-medium shadow-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={adjustStockVal}
                    onChange={(e) => setAdjustStockVal(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Adjustment Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Restocked shipment, inventory count..."
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl p-2.5 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setAdjustModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAdjusting}
                  className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-[#5c0099] hover:bg-[#450073] transition-colors disabled:opacity-50"
                >
                  {isAdjusting ? 'Saving...' : 'Save Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 3. STOCK MOVEMENTS & AUDIT HISTORY MODAL                  */}
      {/* ========================================================== */}
      {historyModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => setHistoryModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Unified Brand Header */}
            <div className="px-5 py-4 sm:px-6 sm:py-5 bg-gradient-to-r from-[#5c0099] via-[#7b1fa2] to-[#9b1fe8] text-white flex justify-between items-center gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center shrink-0 shadow-xs">
                  <History size={20} className="text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-black text-base sm:text-lg leading-tight tracking-tight m-0">
                      Inventory History &amp; Stock Movements
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/20 border border-white/25 text-[10px] font-extrabold uppercase tracking-wider text-white">
                      {historyTotalCount} {historyTotalCount === 1 ? 'Log' : 'Logs'}
                    </span>
                  </div>
                  <p className="text-xs text-purple-100/90 mt-0.5 m-0 truncate">
                    Complete audit log of transfers, restocks, sales, and manual adjustments.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModalOpen(false)}
                className="text-white/80 hover:text-white p-2 rounded-xl hover:bg-white/15 transition-colors cursor-pointer border-none bg-transparent shrink-0"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            {/* Filter & Quick Chips Toolbar */}
            <div className="px-4 py-3 sm:px-6 bg-gray-50/90 border-b border-gray-200/80 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { value: 'ALL', label: 'All' },
                  { value: 'NEW_PRODUCT', label: 'New Product' },
                  { value: 'RESTOCK', label: 'Restock' },
                  { value: 'TRANSFER', label: 'Transfer' },
                  { value: 'SALE', label: 'Sale' },
                  { value: 'ADJUSTMENT', label: 'Adjustment' },
                ].map((chip) => {
                  const active = historyTypeFilter === chip.value;
                  return (
                    <button
                      key={chip.value}
                      type="button"
                      onClick={() => {
                        setHistoryTypeFilter(chip.value);
                        setHistoryPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer border ${
                        active
                          ? 'bg-[#5c0099] text-white border-[#5c0099] shadow-xs'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-purple-300 hover:text-[#5c0099]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-2 shrink-0">
                {isSuperAdmin && (
                  <CustomDropdown
                    value={historyBranchFilter}
                    onChange={(val) => {
                      setHistoryBranchFilter(val);
                      setHistoryPage(1);
                    }}
                    options={[
                      { value: 'all', label: 'All Branches' },
                      { value: 'Tagoloan', label: 'Tagoloan' },
                      { value: 'Villanueva', label: 'Villanueva' },
                      { value: 'Jasaan', label: 'Jasaan' },
                    ]}
                    usePortal
                    size="sm"
                    align="right"
                    className="!w-auto min-w-[140px]"
                    buttonClassName="!border !border-purple-200 hover:!border-purple-300 !rounded-xl !px-3 !py-1.5 !h-auto !text-xs font-bold !bg-purple-50/70 [&>div>div>span]:!text-[#5c0099] shadow-none"
                  />
                )}
                <button
                  type="button"
                  onClick={() => fetchHistory(historyPage)}
                  disabled={isHistoryLoading}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-purple-50 text-[#5c0099] font-bold text-xs border border-purple-200 shadow-2xs transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                  title="Refresh stock movement log"
                >
                  <RefreshCw
                    size={13}
                    className={`text-[#5c0099] transition-transform ${isHistoryLoading ? 'animate-spin' : ''}`}
                  />
                  <span>Refresh Log</span>
                </button>
              </div>
            </div>

            {/* Movements Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#faf9fc]">
              {isHistoryLoading ? (
                <div className="py-16 text-center text-gray-500 font-semibold flex flex-col items-center justify-center gap-2.5">
                  <FadeArc className="w-10 h-10 text-[#8b00cc]" />
                  <span className="text-xs font-bold tracking-wider uppercase text-gray-400">Loading movements log...</span>
                </div>
              ) : movements.length > 0 ? (
                <>
                  {/* MOBILE VIEW: Responsive Cards */}
                  <div className="block md:hidden space-y-3">
                    {movements.map((m) => {
                      const delta = (m.newStock ?? 0) - (m.previousStock ?? 0);
                      return (
                        <div
                          key={m.id}
                          className="bg-white border border-purple-100 rounded-2xl p-4 shadow-2xs space-y-2.5 hover:border-purple-300 transition-all"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider whitespace-nowrap border ${
                              m.type === 'NEW_PRODUCT' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                              m.type === 'TRANSFER' ? 'bg-sky-50 text-sky-700 border-sky-200' :
                              m.type === 'SALE' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                              m.type === 'RESTOCK' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                              'bg-amber-50 text-amber-800 border-amber-200'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${
                                m.type === 'NEW_PRODUCT' ? 'bg-indigo-500' :
                                m.type === 'TRANSFER' ? 'bg-sky-500' :
                                m.type === 'SALE' ? 'bg-emerald-500' :
                                m.type === 'RESTOCK' ? 'bg-purple-500' :
                                'bg-amber-500'
                              }`} />
                              {m.type === 'NEW_PRODUCT' ? 'New Product' : m.type}
                            </span>
                            <span className="text-[11px] text-gray-400 font-semibold whitespace-nowrap">
                              {new Date(m.createdAt).toLocaleDateString()} • {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>

                          <div className="flex flex-col gap-1">
                            <span className="font-extrabold text-gray-900 text-sm leading-snug">{m.productName}</span>
                            {m.productId && (
                              <span className="font-mono text-[10px] bg-purple-50 text-[#5c0099] border border-purple-200/70 px-2 py-0.5 rounded-md w-fit font-bold">
                                {m.productId}
                              </span>
                            )}
                          </div>

                          <div className="bg-purple-50/40 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs border border-purple-100/70">
                            <span className="inline-flex items-center gap-1 font-bold text-gray-800">
                              <MapPin size={12} className="text-[#5c0099] shrink-0" />
                              {m.type === 'TRANSFER' ? (
                                <span className="flex items-center gap-1">
                                  {m.fromBranch} <ArrowRight size={11} className="text-[#5c0099]" /> <strong className="text-[#5c0099]">{m.toBranch}</strong>
                                </span>
                              ) : m.branch}
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold bg-white px-2 py-0.5 rounded-lg border border-gray-200">
                              <span className="text-gray-400">{m.previousStock ?? '—'}</span>
                              <ArrowRight size={10} className="text-gray-400" />
                              <span className={delta > 0 ? 'text-emerald-700' : delta < 0 ? 'text-rose-600' : 'text-gray-800'}>
                                {m.newStock ?? '—'}
                              </span>
                            </span>
                          </div>

                          <div className="pt-2 border-t border-gray-100 flex flex-col gap-0.5 text-[11px]">
                            {m.notes && <p className="text-gray-700 font-medium m-0 break-words">{m.notes}</p>}
                            <span className="text-[10px] text-gray-400 font-semibold">
                              By <strong className="text-gray-600">{m.performedBy || 'System'}</strong> • {m.userRole || 'User'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* DESKTOP VIEW: Spacious Structured Table */}
                  <div className="hidden md:block overflow-x-auto rounded-2xl border border-purple-100/90 bg-white shadow-2xs">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-purple-50/70 text-purple-950 font-extrabold text-[10.5px] uppercase tracking-wider border-b border-purple-100">
                          <th className="py-3.5 px-4 whitespace-nowrap">Date &amp; Time</th>
                          <th className="py-3.5 px-3 whitespace-nowrap">Action</th>
                          <th className="py-3.5 px-4 whitespace-nowrap">Product &amp; ID</th>
                          <th className="py-3.5 px-3 whitespace-nowrap">Branch</th>
                          <th className="py-3.5 px-3 text-center whitespace-nowrap">Qty</th>
                          <th className="py-3.5 px-3 text-center whitespace-nowrap">Stock Change</th>
                          <th className="py-3.5 px-4 whitespace-nowrap">Notes &amp; Performed By</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {movements.map((m) => {
                          const delta = (m.newStock ?? 0) - (m.previousStock ?? 0);
                          return (
                            <tr key={m.id} className="hover:bg-purple-50/25 transition-colors">
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <div className="flex flex-col">
                                  <span className="font-bold text-gray-800">
                                    {new Date(m.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                  </span>
                                  <span className="text-[10.5px] text-gray-400 font-medium">
                                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider whitespace-nowrap border ${
                                  m.type === 'NEW_PRODUCT' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                                  m.type === 'TRANSFER' ? 'bg-sky-50 text-sky-700 border-sky-200' :
                                  m.type === 'SALE' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                  m.type === 'RESTOCK' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                                  'bg-amber-50 text-amber-800 border-amber-200'
                                }`}>
                                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    m.type === 'NEW_PRODUCT' ? 'bg-indigo-500' :
                                    m.type === 'TRANSFER' ? 'bg-sky-500' :
                                    m.type === 'SALE' ? 'bg-emerald-500' :
                                    m.type === 'RESTOCK' ? 'bg-purple-500' :
                                    'bg-amber-500'
                                  }`} />
                                  {m.type === 'NEW_PRODUCT' ? 'New Product' : m.type}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 min-w-[180px]">
                                <div className="flex flex-col gap-1">
                                  <span className="font-extrabold text-gray-900 leading-snug">{m.productName}</span>
                                  {m.productId && (
                                    <span className="font-mono text-[10px] font-bold bg-purple-50 text-[#5c0099] border border-purple-200/70 px-2 py-0.5 rounded-md w-fit">
                                      {m.productId}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                {m.type === 'TRANSFER' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200/80 text-gray-800 font-bold text-[11px]">
                                    <span>{m.fromBranch}</span>
                                    <ArrowRight size={11} className="text-sky-600 shrink-0" />
                                    <span className="text-[#5c0099]">{m.toBranch}</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50/70 border border-purple-200/70 text-purple-900 font-bold text-[11px]">
                                    <MapPin size={11} className="text-[#5c0099] shrink-0" />
                                    <span>{m.branch}</span>
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                <span className={`inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-lg font-mono font-black text-xs border ${
                                  delta > 0
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : delta < 0
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-gray-50 text-gray-600 border-gray-200'
                                }`}>
                                  {delta > 0 ? `+${m.quantity}` : delta < 0 ? `-${m.quantity}` : m.quantity}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-200/80">
                                  <span className="text-gray-400">{m.previousStock}</span>
                                  <ArrowRight size={11} className="text-gray-400 shrink-0" />
                                  <span className={delta > 0 ? 'text-emerald-700 font-black' : delta < 0 ? 'text-rose-600 font-black' : 'text-gray-900 font-black'}>
                                    {m.newStock}
                                  </span>
                                </span>
                              </td>
                              <td className="py-3.5 px-4 min-w-[200px]">
                                <div className="flex flex-col gap-1">
                                  <span className="text-gray-800 font-semibold leading-snug">{m.notes || '—'}</span>
                                  <span className="inline-flex items-center gap-1 text-[10px] text-gray-500 font-semibold">
                                    <User size={10} className="text-purple-500 shrink-0" />
                                    <span>{m.performedBy || 'System'}</span>
                                    <span className="px-1.5 py-0.2 rounded bg-gray-100 text-gray-500 font-bold text-[9px] uppercase">
                                      {m.userRole || 'User'}
                                    </span>
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="py-16 text-center flex flex-col items-center justify-center gap-2.5 bg-white rounded-2xl border border-dashed border-purple-200">
                  <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-400 flex items-center justify-center">
                    <History size={24} />
                  </div>
                  <p className="text-sm font-bold text-gray-800 m-0">No stock movements recorded yet</p>
                  <p className="text-xs text-gray-500 m-0">Stock adjustments, transfers, and sales will appear here automatically.</p>
                </div>
              )}
            </div>

            {/* Pagination Footer */}
            <div className="px-5 py-3.5 bg-white border-t border-gray-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <span className="text-xs font-semibold text-gray-500">
                Showing <strong className="text-gray-900">{movements.length === 0 ? 0 : (historyPage - 1) * HISTORY_ITEMS_PER_PAGE + 1}</strong> to <strong className="text-gray-900">{Math.min(historyPage * HISTORY_ITEMS_PER_PAGE, historyTotalCount)}</strong> of <strong className="text-gray-900">{historyTotalCount}</strong> movements
              </span>

              {!isHistoryLoading && (
                <AppPagination
                  currentPage={historyPage}
                  totalPages={historyTotalPages}
                  onPageChange={(p) => setHistoryPage(p)}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 4. PHYSICAL UNITS / IMEI TRACKING MODAL                    */}
      {/* ========================================================== */}
      {unitsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-purple-800 to-indigo-800 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <Smartphone size={22} />
                <div>
                  <h3 className="font-bold text-lg">Device Units & Physical IMEI Records</h3>
                  <p className="text-xs text-purple-200">Track unique 15-digit IMEIs across Available vs Sold physical units.</p>
                </div>
              </div>
              <button onClick={() => setUnitsModalOpen(false)} className="text-white/80 hover:text-white">
                <X size={22} />
              </button>
            </div>

            {/* Top Registration / Search Bar */}
            <div className="p-4 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 flex-1 max-w-sm">
                <Search size={16} className="text-gray-400" />
                <input
                  type="text"
                  placeholder="Search IMEI or Storage..."
                  value={unitsSearch}
                  onChange={(e) => setUnitsSearch(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-xl px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <CustomDropdown
                  value={unitsStatusFilter}
                  onChange={(val) => setUnitsStatusFilter(val)}
                  options={[
                    { value: 'ALL', label: 'All Statuses' },
                    { value: 'Available', label: 'Available Only' },
                    { value: 'Sold', label: 'Sold Only' },
                  ]}
                  usePortal
                  size="sm"
                  align="right"
                  className="!w-auto min-w-[145px]"
                  buttonClassName="!border !border-gray-300 hover:!border-purple-400 !rounded-xl !px-3 !py-1.5 !h-auto !text-xs font-bold !bg-white [&>div>div>span]:!text-gray-700 shadow-none"
                />
              </div>
            </div>

            {/* Quick Register Unit Form */}
            <form onSubmit={handleRegisterImei} className="p-4 bg-purple-50/50 border-b border-purple-100 flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-purple-900 uppercase tracking-wide shrink-0">+ Register New IMEI:</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={16}
                placeholder="14-16 digit IMEI (e.g. 861234567890123)"
                value={newImeiInput}
                onChange={(e) => setNewImeiInput(e.target.value.replace(/\D/g, '').slice(0, 16))}
                className="border border-purple-300 rounded-xl px-3 py-1.5 text-xs font-mono font-bold flex-1 min-w-[200px] outline-none focus:ring-2 focus:ring-purple-500"
                required
              />
              <CustomDropdown
                value={newImeiDeviceId}
                onChange={(val) => setNewImeiDeviceId(val)}
                options={(() => {
                  const base: DropdownOption[] = [
                    { value: '', label: 'Select Device Model...' },
                    ...products.map(p => ({ value: p.id, label: p.name })),
                  ];
                  return newImeiDeviceId && !base.some(o => o.value === newImeiDeviceId)
                    ? [...base, { value: newImeiDeviceId, label: newImeiDeviceId }]
                    : base;
                })()}
                placeholder="Select Device Model..."
                usePortal
                size="sm"
                className="!w-auto min-w-[190px] max-w-[260px]"
                buttonClassName="!border !border-purple-300 hover:!border-purple-400 !rounded-xl !px-3 !py-1.5 !h-auto !text-xs font-medium !bg-white shadow-none"
              />
              {isSuperAdmin && (
                <CustomDropdown
                  value={newImeiBranch}
                  onChange={(val) => setNewImeiBranch(val)}
                  options={(() => {
                    const base: DropdownOption[] = [
                      { value: 'Tagoloan', label: 'Tagoloan' },
                      { value: 'Villanueva', label: 'Villanueva' },
                      { value: 'Jasaan', label: 'Jasaan' },
                    ];
                    return newImeiBranch && !base.some(o => o.value === newImeiBranch)
                      ? [{ value: newImeiBranch, label: newImeiBranch }, ...base]
                      : base;
                  })()}
                  usePortal
                  size="sm"
                  className="!w-auto min-w-[130px]"
                  buttonClassName="!border !border-purple-300 hover:!border-purple-400 !rounded-xl !px-3 !py-1.5 !h-auto !text-xs font-medium !bg-white shadow-none"
                />
              )}
              <button
                type="submit"
                disabled={isRegisteringImei}
                className="bg-[#5c0099] hover:bg-[#470077] text-white text-xs font-bold px-4 py-1.5 rounded-xl transition-colors disabled:opacity-50"
              >
                {isRegisteringImei ? 'Registering...' : 'Add Unit'}
              </button>
            </form>

            {imeiError && (
              <div className="p-2.5 bg-rose-50 border-b border-rose-200 text-xs text-rose-700 font-semibold flex items-center gap-2">
                <AlertCircle size={14} /> {imeiError}
              </div>
            )}

            {/* Units Table */}
            <div className="flex-1 overflow-y-auto p-4">
              {isUnitsLoading ? (
                <div className="py-12 text-center text-gray-500 font-semibold animate-pulse">
                  Loading physical units...
                </div>
              ) : deviceUnits.length > 0 ? (
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-gray-50 text-gray-700 font-bold uppercase tracking-wider border-b border-gray-200">
                      <th className="py-3 px-3">IMEI / Serial Number</th>
                      <th className="py-3 px-3">Product Model</th>
                      <th className="py-3 px-3">Condition</th>
                      <th className="py-3 px-3">Internal Storage</th>
                      <th className="py-3 px-3">Branch</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 px-3">Registered Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {deviceUnits.map((u) => (
                      <tr key={u.id} className="hover:bg-gray-50/70">
                        <td className="py-3 px-3">
                          <code className="font-mono font-bold text-gray-900 bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
                            {u.imei}
                          </code>
                        </td>
                        <td className="py-3 px-3 font-bold text-gray-900">
                          {u.device?.name || 'Device'}
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${u.device?.isPreOwned ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'}`}>
                            {u.device?.isPreOwned ? 'Pre-Owned' : 'New'}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-semibold text-gray-800">
                            {u.variation?.name || u.productId || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-bold text-gray-800">
                          {u.branch}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${u.status === 'Available' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-700'}`}>
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-gray-500">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="py-12 text-center text-gray-500 font-semibold">
                  No IMEI units found in this branch view.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 5. ADD PRODUCT MODAL (With Multi-Branch Variants)          */}
      {/* ========================================================== */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-purple-800 to-indigo-800 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <Plus size={22} />
                <h3 className="font-bold text-lg">Add New Product & Storage Variants</h3>
              </div>
              <button type="button" onClick={() => requestCloseModal('add_product')} className="text-white/80 hover:text-white cursor-pointer">
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleAddProduct} noValidate className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-left">
              {/* Basic Details */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-5">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Product Name / Model *</label>
                  <input
                    type="text"
                    data-field-key="add-name"
                    placeholder="e.g. iPhone 13 Pro Max"
                    value={newDeviceName}
                    onChange={(e) => {
                      setNewDeviceName(e.target.value);
                      if (addInvalidUnitFields.includes('add-name')) {
                        setAddInvalidUnitFields(prev => prev.filter(k => k !== 'add-name'));
                      }
                    }}
                    className={`w-full h-11 bg-white text-gray-900 border rounded-xl px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500 placeholder:text-gray-400 ${
                      addInvalidUnitFields.includes('add-name') ? 'border-rose-400 bg-rose-50/70' : 'border-gray-300'
                    }`}
                    required
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1 whitespace-nowrap">Product Condition *</label>
                  <CustomDropdown
                    value={newDeviceIsPreOwned ? 'pre-owned' : 'new'}
                    onChange={(val) => setNewDeviceIsPreOwned(val === 'pre-owned')}
                    options={MODAL_CONDITION_OPTIONS}
                    className="w-full"
                    buttonClassName="!h-11 !rounded-xl !border !border-purple-300 !bg-white hover:!border-[#5c0099] !px-3 !text-sm"
                    menuClassName="w-full !max-w-none"
                  />
                </div>
                <div className="md:col-span-4">
                  <div className="flex justify-between items-center gap-2 mb-1">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block whitespace-nowrap">Brand / Category *</label>
                    <button
                      type="button"
                      onClick={() => setCategoriesModalOpen(true)}
                      className="text-[11px] font-bold text-[#5c0099] hover:underline flex items-center gap-0.5 bg-transparent border-none cursor-pointer p-0 whitespace-nowrap shrink-0"
                    >
                      <Plus size={12} /> Add Brand
                    </button>
                  </div>
                  <div data-field-key="add-category" className="rounded-xl">
                    <CustomDropdown
                      value={newDeviceCategory}
                      onChange={(val) => {
                        setNewDeviceCategory(val);
                        if (addInvalidUnitFields.includes('add-category')) {
                          setAddInvalidUnitFields(prev => prev.filter(k => k !== 'add-category'));
                        }
                      }}
                      options={categories.map((c: any) => ({ value: c.id, label: c.name }))}
                      placeholder="Select Brand..."
                      align="right"
                      className="w-full"
                      buttonClassName={`!h-11 !rounded-xl !border !px-3 !text-sm ${
                        addInvalidUnitFields.includes('add-category')
                          ? '!border-rose-400 !bg-rose-50/70'
                          : '!border-gray-300 !bg-white hover:!border-purple-400'
                      }`}
                      menuClassName="w-full !max-w-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Origin / Branch *</label>
                  {isSuperAdmin ? (
                    <CustomDropdown
                      value={newDeviceBranch}
                      onChange={setNewDeviceBranch}
                      options={MODAL_ORIGIN_BRANCH_OPTIONS}
                      className="w-full"
                      buttonClassName="!h-11 !rounded-xl !border !border-purple-300 !bg-white hover:!border-[#5c0099] !px-3 !text-sm"
                      menuClassName="w-full !max-w-none"
                    />
                  ) : (
                    <div className="w-full h-11 px-3 bg-gray-100 border border-gray-200 rounded-xl text-sm font-bold text-gray-700 flex items-center">
                      {userBranch || 'Tagoloan'} Branch
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Price Unit (₱) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-field-key="add-price"
                    placeholder="5,999"
                    value={formatPriceWithCommas(newDevicePrice)}
                    onChange={(e) => {
                      const clean = sanitizePriceInput(e.target.value);
                      setNewDevicePrice(clean);
                      setNewDeviceCost(clean);
                      if (addInvalidUnitFields.includes('add-price')) {
                        setAddInvalidUnitFields(prev => prev.filter(k => k !== 'add-price'));
                      }
                    }}
                    className={`w-full h-11 bg-white border rounded-xl px-3 text-sm font-bold text-[#5c0099] outline-none focus:ring-2 focus:ring-purple-500 placeholder:text-gray-400 ${
                      addInvalidUnitFields.includes('add-price') ? 'border-rose-400 bg-rose-50/70' : 'border-purple-300'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Device Type</label>
                  <CustomDropdown
                    value={newDeviceType}
                    onChange={(nextType) => {
                      const prevNonStorage = isNonStorageDeviceType(newDeviceType);
                      const nextNonStorage = isNonStorageDeviceType(nextType);
                      setNewDeviceType(nextType);
                      setAddUnitValidationError(null);
                      setAddInvalidUnitFields([]);
                      if (nextNonStorage !== prevNonStorage) {
                        const allZeroStock = addVariants.every(
                          (v) =>
                            (parseInt(v.tagoloanStock || '0', 10) || 0) === 0 &&
                            (parseInt(v.villanuevaStock || '0', 10) || 0) === 0 &&
                            (parseInt(v.jasaanStock || '0', 10) || 0) === 0
                        );
                        if (allZeroStock) {
                          if (nextNonStorage) {
                            setAddVariants([
                              { type: 'Option', name: 'Standard', ram: '', color: '', storage: 'Standard', productId: '', uniqueIds: [], unitDetails: [], price: newDevicePrice || '', cost: newDeviceCost || '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' }
                            ]);
                          } else {
                            setAddVariants([
                              { type: 'Storage', name: '32 GB', ram: '', color: '', storage: '32 GB', productId: '', uniqueIds: [], unitDetails: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
                              { type: 'Storage', name: '64 GB', ram: '', color: '', storage: '64 GB', productId: '', uniqueIds: [], unitDetails: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
                              { type: 'Storage', name: '128 GB', ram: '', color: '', storage: '128 GB', productId: '', uniqueIds: [], unitDetails: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' },
                              { type: 'Storage', name: '256 GB', ram: '', color: '', storage: '256 GB', productId: '', uniqueIds: [], unitDetails: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' }
                            ]);
                          }
                        }
                      }
                    }}
                    options={MODAL_ADD_DEVICE_TYPE_OPTIONS}
                    align="right"
                    className="w-full"
                    buttonClassName="!h-11 !rounded-xl !border !border-gray-300 !bg-white hover:!border-purple-400 !px-3 !text-sm"
                    menuClassName="w-full !max-w-none"
                  />
                </div>
              </div>

              {/* Variants / Stock & Pricing Table (Device-Type Aware) */}
              {(() => {
                const isAddNonStorage = isNonStorageDeviceType(newDeviceType);
                return (
              <div className="bg-purple-50/50 p-4 rounded-2xl border border-purple-200 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers size={18} className="text-[#5c0099]" />
                    <h4 className="font-bold text-sm text-gray-900 uppercase tracking-wider">
                      {isAddNonStorage ? 'Stock & Pricing' : 'Units, Color & Initial Branch Stock'}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (isAddNonStorage) {
                        setAddVariants(prev => [
                          ...prev,
                          { type: 'Option', name: '', ram: '', color: '', storage: 'Standard', productId: '', uniqueIds: [], unitDetails: [], price: newDevicePrice || '', cost: newDeviceCost || '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' }
                        ]);
                      } else {
                        setAddVariants(prev => {
                          const next = getNextUnusedRamStorage(prev);
                          return [
                            ...prev,
                            { type: 'Storage', name: next.name, ram: next.ram, color: '', storage: next.storage, productId: '', uniqueIds: [], unitDetails: [], price: '', cost: '', tagoloanStock: '0', villanuevaStock: '0', jasaanStock: '0' }
                          ];
                        });
                      }
                    }}
                    className="text-xs font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} /> {isAddNonStorage ? 'Add Option' : 'Add Unit'}
                  </button>
                </div>

                {/* MOBILE VIEW (Option A): Stacked Cards - NO SIDE SCROLLING */}
                <div className="flex flex-col gap-3 md:hidden">
                  {addVariants.map((v, idx) => {
                    const unitsCount = getVariantStockCount(v);
                    const startIdx = getVariantStartUnitIndex(addVariants, idx, addSequenceOffset);
                    return (
                    <div 
                      key={idx} 
                      className="bg-white rounded-xl p-3.5 border border-purple-200 shadow-xs flex flex-col gap-2.5 text-left"
                    >
                      {/* Card Header: Unit Tag + Remove */}
                      <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="bg-purple-100 text-[#5c0099] text-xs font-black px-2.5 py-1 rounded-lg">
                            {isAddNonStorage ? (v.name?.trim() || 'Standard') : formatRamStorageLabel(v.ram, v.storage || v.name)}
                          </span>
                          {!isAddNonStorage && v.color && (
                            <span className="bg-gray-100 text-gray-700 text-[11px] font-semibold px-2 py-0.5 rounded-md">
                              {v.color}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setAddVariants(prev => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove"
                        >
                          <X size={16} />
                        </button>
                      </div>

                      {/* Row 1: Color / Option (Non-Storage) OR RAM & Storage (Phones/Tablets/Laptops) */}
                      {isAddNonStorage ? (
                        <div>
                          <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block mb-0.5">Color / Option (Optional)</label>
                          <input
                            type="text"
                            value={v.name}
                            onChange={(e) => {
                              const updated = [...addVariants];
                              updated[idx]!.name = e.target.value;
                              updated[idx]!.type = 'Option';
                              updated[idx]!.storage = e.target.value || 'Standard';
                              setAddVariants(updated);
                              setAddUnitValidationError(null);
                            }}
                            placeholder="Standard (e.g. Black, Blue)"
                            className="w-full bg-white text-gray-900 placeholder-gray-400 border border-gray-300 rounded-lg px-2.5 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-purple-500"
                          />
                        </div>
                      ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block mb-0.5">RAM (Optional)</label>
                          <CustomDropdown
                            value={v.ram || ''}
                            onChange={(val) => {
                              const updated = [...addVariants];
                              const nextRam = val;
                              const nextStorage = updated[idx]!.storage || updated[idx]!.name || '128 GB';
                              updated[idx]!.ram = nextRam;
                              updated[idx]!.name = formatRamStorageLabel(nextRam, nextStorage);
                              updated[idx]!.productId = '';
                              setAddVariants(updated);
                              setAddUnitValidationError(null);
                            }}
                            options={RAM_PRESET_OPTIONS}
                            placeholder="None"
                            size="sm"
                            usePortal
                            className="w-full"
                            buttonClassName="rounded-lg border border-gray-300 bg-white hover:border-purple-400"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block mb-0.5">Storage</label>
                          <CustomDropdown
                            value={v.storage || v.name || '128 GB'}
                            onChange={(val) => {
                              const updated = [...addVariants];
                              const nextRam = updated[idx]!.ram || '';
                              updated[idx]!.storage = val;
                              updated[idx]!.name = formatRamStorageLabel(nextRam, val);
                              updated[idx]!.productId = '';
                              setAddVariants(updated);
                              setAddUnitValidationError(null);
                            }}
                            options={ensureOptionExists(STORAGE_PRESET_OPTIONS, v.storage || v.name)}
                            placeholder="Storage"
                            size="sm"
                            usePortal
                            className="w-full"
                            buttonClassName="rounded-lg border border-gray-300 bg-white hover:border-purple-400"
                          />
                        </div>
                      </div>
                      )}

                      {/* Row 2: Stock */}
                      <div>
                        <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block mb-1">Stock</label>
                        {isSuperAdmin ? (
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <span className="text-[10px] text-gray-500 block mb-0.5">Tagoloan</span>
                              <input
                                type="number"
                                min="0"
                                value={v.tagoloanStock}
                                onChange={(e) => {
                                  const updated = [...addVariants];
                                  updated[idx]!.tagoloanStock = e.target.value;
                                  setAddVariants(updated);
                                }}
                                className="w-full bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold text-center outline-none focus:ring-2 focus:ring-purple-500"
                              />
                            </div>
                            <div>
                              <span className="text-[10px] text-gray-500 block mb-0.5">Villanueva</span>
                              <input
                                type="number"
                                min="0"
                                value={v.villanuevaStock}
                                onChange={(e) => {
                                  const updated = [...addVariants];
                                  updated[idx]!.villanuevaStock = e.target.value;
                                  setAddVariants(updated);
                                }}
                                className="w-full bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold text-center outline-none focus:ring-2 focus:ring-purple-500"
                              />
                            </div>
                            <div>
                              <span className="text-[10px] text-gray-500 block mb-0.5">Jasaan</span>
                              <input
                                type="number"
                                min="0"
                                value={v.jasaanStock}
                                onChange={(e) => {
                                  const updated = [...addVariants];
                                  updated[idx]!.jasaanStock = e.target.value;
                                  setAddVariants(updated);
                                }}
                                className="w-full bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold text-center outline-none focus:ring-2 focus:ring-purple-500"
                              />
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span className="text-[10px] text-gray-500 block mb-0.5">{userBranch || 'Tagoloan'} Stock</span>
                            <input
                              type="number"
                              min="0"
                              value={
                                (userBranch || '').toLowerCase() === 'villanueva' ? v.villanuevaStock :
                                (userBranch || '').toLowerCase() === 'jasaan' ? v.jasaanStock :
                                v.tagoloanStock
                              }
                              onChange={(e) => {
                                const updated = [...addVariants];
                                const val = e.target.value;
                                const branch = (userBranch || 'Tagoloan').toLowerCase();
                                if (branch === 'villanueva') {
                                  updated[idx]!.villanuevaStock = val;
                                  updated[idx]!.tagoloanStock = '0';
                                  updated[idx]!.jasaanStock = '0';
                                } else if (branch === 'jasaan') {
                                  updated[idx]!.jasaanStock = val;
                                  updated[idx]!.tagoloanStock = '0';
                                  updated[idx]!.villanuevaStock = '0';
                                } else {
                                  updated[idx]!.tagoloanStock = val;
                                  updated[idx]!.villanuevaStock = '0';
                                  updated[idx]!.jasaanStock = '0';
                                }
                                setAddVariants(updated);
                              }}
                              className="w-full bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold text-center outline-none focus:ring-2 focus:ring-purple-500"
                            />
                          </div>
                        )}
                      </div>

                      {/* Row 3: Price */}
                      <div>
                        <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block mb-0.5">Price (₱)</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder={formatPriceWithCommas(newDevicePrice) || "5,999"}
                          value={formatPriceWithCommas(v.price)}
                          onChange={(e) => {
                            const updated = [...addVariants];
                            updated[idx]!.price = sanitizePriceInput(e.target.value);
                            setAddVariants(updated);
                          }}
                          className="w-full bg-white text-[#5c0099] border border-purple-300 rounded-lg p-2 text-xs font-bold outline-none focus:ring-2 focus:ring-purple-500"
                        />
                      </div>

                      {/* Mobile Per-Unit Unique ID, IMEI & Color */}
                      {!isAddNonStorage && unitsCount > 0 && (
                        <div className="pt-2 border-t border-purple-100 flex flex-col gap-2">
                          <span className="text-[10px] font-bold text-purple-900 uppercase tracking-wider flex items-center gap-1">
                            <Smartphone className="w-3 h-3 text-purple-600" />
                            Unit Details — Unique ID, IMEI &amp; Color ({unitsCount})
                          </span>
                          {Array.from({ length: unitsCount }).map((_, uIdx) => {
                            const defaultId = generateUniqueDeviceId(newDeviceName || 'MODEL', userBranch, startIdx + uIdx);
                            const detail = v.unitDetails?.[uIdx] || {};
                            const currentId = (detail.uniqueId && !detail.uniqueId.startsWith('MODEL-'))
                              ? detail.uniqueId
                              : ((v.uniqueIds?.[uIdx] && !v.uniqueIds[uIdx]?.startsWith('MODEL-')) ? v.uniqueIds[uIdx] : defaultId);
                            return (
                              <div key={uIdx} className="bg-purple-50/50 border border-purple-200 rounded-lg p-2 flex flex-col gap-1.5">
                                <span className="text-[10px] font-bold text-purple-700">Unit #{startIdx + uIdx}</span>
                                <input
                                  type="text"
                                  value={currentId}
                                  onChange={(e) => {
                                    const updated = [...addVariants];
                                    const uIds = [...(updated[idx]!.uniqueIds || [])];
                                    const details = [...(updated[idx]!.unitDetails || [])];
                                    const val = e.target.value.toUpperCase();
                                    uIds[uIdx] = val;
                                    details[uIdx] = { ...(details[uIdx] || {}), uniqueId: val };
                                    updated[idx]!.uniqueIds = uIds;
                                    updated[idx]!.unitDetails = details;
                                    setAddVariants(updated);
                                  }}
                                  className="w-full bg-white border border-purple-200 rounded-md px-2 py-1 text-xs font-mono font-bold text-purple-900 uppercase outline-none"
                                  placeholder={defaultId}
                                />
                                <div className="grid grid-cols-2 gap-1.5">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={16}
                                    data-field-key={`add-imei-${idx}-${uIdx}`}
                                    value={detail.imei || ''}
                                    onChange={(e) => {
                                      const cleanImei = e.target.value.replace(/\D/g, '').slice(0, 16);
                                      const updated = [...addVariants];
                                      const details = [...(updated[idx]!.unitDetails || [])];
                                      details[uIdx] = { ...(details[uIdx] || {}), imei: cleanImei };
                                      updated[idx]!.unitDetails = details;
                                      setAddVariants(updated);
                                      if (addInvalidUnitFields.includes(`imei-${idx}-${uIdx}`)) {
                                        setAddInvalidUnitFields(prev => prev.filter(k => k !== `imei-${idx}-${uIdx}`));
                                      }
                                    }}
                                    className={`w-full bg-white border rounded-md px-2 py-1 text-xs font-mono text-gray-900 outline-none focus:border-purple-500 ${
                                      addInvalidUnitFields.includes(`imei-${idx}-${uIdx}`) ? 'border-rose-400 bg-rose-50/90' : 'border-gray-300'
                                    }`}
                                    placeholder="Required: 14-16 digit IMEI"
                                  />
                                  <input
                                    type="text"
                                    data-field-key={`add-color-${idx}-${uIdx}`}
                                    value={detail.color ?? v.color ?? ''}
                                    onChange={(e) => {
                                      const updated = [...addVariants];
                                      const details = [...(updated[idx]!.unitDetails || [])];
                                      details[uIdx] = { ...(details[uIdx] || {}), color: e.target.value };
                                      updated[idx]!.unitDetails = details;
                                      setAddVariants(updated);
                                      if (addInvalidUnitFields.includes(`color-${idx}-${uIdx}`)) {
                                        setAddInvalidUnitFields(prev => prev.filter(k => k !== `color-${idx}-${uIdx}`));
                                      }
                                    }}
                                    className={`w-full bg-white border rounded-md px-2 py-1 text-xs font-medium text-gray-900 outline-none focus:border-purple-500 ${
                                      addInvalidUnitFields.includes(`color-${idx}-${uIdx}`) ? 'border-rose-400 bg-rose-50/90' : 'border-gray-300'
                                    }`}
                                    placeholder="Color (e.g. Black)"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );})}
                </div>

                {/* DESKTOP VIEW: Full Table (Unit > Stock > Price) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-xs text-left bg-white rounded-xl border border-purple-100 overflow-hidden">
                    <thead>
                      <tr className="bg-purple-100/70 text-purple-900 font-bold border-b border-purple-200">
                        {isAddNonStorage ? (
                          <th className="py-2.5 px-3">Color / Option (Optional)</th>
                        ) : (
                          <>
                            <th className="py-2.5 px-3">RAM (Optional)</th>
                            <th className="py-2.5 px-3">Storage</th>
                          </>
                        )}
                        {isSuperAdmin ? (
                          <>
                            <th className="py-2.5 px-3 text-center">Tagoloan Stock</th>
                            <th className="py-2.5 px-3 text-center">Villanueva Stock</th>
                            <th className="py-2.5 px-3 text-center">Jasaan Stock</th>
                          </>
                        ) : (
                          <th className="py-2.5 px-3 text-center">{(userBranch || 'Tagoloan')} Stock</th>
                        )}
                        <th className="py-2.5 px-3 text-right">Price (₱)</th>
                        <th className="py-2.5 px-2 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {addVariants.map((v, idx) => {
                        const unitsCount = getVariantStockCount(v);
                        const startIdx = getVariantStartUnitIndex(addVariants, idx, addSequenceOffset);

                        return (
                          <Fragment key={idx}>
                            <tr>
                              {isAddNonStorage ? (
                                <td className="py-2 px-3">
                                  <input
                                    type="text"
                                    value={v.name}
                                    onChange={(e) => {
                                      const updated = [...addVariants];
                                      updated[idx]!.name = e.target.value;
                                      updated[idx]!.type = 'Option';
                                      updated[idx]!.storage = e.target.value || 'Standard';
                                      setAddVariants(updated);
                                      setAddUnitValidationError(null);
                                    }}
                                    placeholder="Standard (e.g. Black, Blue)"
                                    className="w-full min-w-[180px] bg-white text-gray-900 placeholder-gray-400 border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-purple-500"
                                  />
                                </td>
                              ) : (
                              <>
                              <td className="py-2 px-2.5 w-28">
                                <CustomDropdown
                                  value={v.ram || ''}
                                  onChange={(val) => {
                                    const updated = [...addVariants];
                                    const nextRam = val;
                                    const nextStorage = updated[idx]!.storage || updated[idx]!.name || '128 GB';
                                    updated[idx]!.ram = nextRam;
                                    updated[idx]!.name = formatRamStorageLabel(nextRam, nextStorage);
                                    updated[idx]!.productId = '';
                                    setAddVariants(updated);
                                    setAddUnitValidationError(null);
                                  }}
                                  options={RAM_PRESET_OPTIONS}
                                  placeholder="None"
                                  size="sm"
                                  usePortal
                                  className="w-28"
                                  buttonClassName="rounded-lg border border-gray-300 bg-white hover:border-purple-400"
                                />
                              </td>
                              <td className="py-2 px-2.5 w-28">
                                <CustomDropdown
                                  value={v.storage || v.name || '128 GB'}
                                  onChange={(val) => {
                                    const updated = [...addVariants];
                                    const nextRam = updated[idx]!.ram || '';
                                    updated[idx]!.storage = val;
                                    updated[idx]!.name = formatRamStorageLabel(nextRam, val);
                                    updated[idx]!.productId = '';
                                    setAddVariants(updated);
                                    setAddUnitValidationError(null);
                                  }}
                                  options={ensureOptionExists(STORAGE_PRESET_OPTIONS, v.storage || v.name)}
                                  placeholder="Storage"
                                  size="sm"
                                  usePortal
                                  className="w-28"
                                  buttonClassName="rounded-lg border border-gray-300 bg-white hover:border-purple-400"
                                />
                              </td>
                              </>
                              )}
                              {isSuperAdmin ? (
                                <>
                                  <td className="py-2 px-3 text-center">
                                    <input
                                      type="number"
                                      min="0"
                                      value={v.tagoloanStock}
                                      onChange={(e) => {
                                        const updated = [...addVariants];
                                        updated[idx]!.tagoloanStock = e.target.value;
                                        setAddVariants(updated);
                                      }}
                                      className="bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold w-16 text-center outline-none focus:ring-2 focus:ring-purple-500"
                                    />
                                  </td>
                                  <td className="py-2 px-3 text-center">
                                    <input
                                      type="number"
                                      min="0"
                                      value={v.villanuevaStock}
                                      onChange={(e) => {
                                        const updated = [...addVariants];
                                        updated[idx]!.villanuevaStock = e.target.value;
                                        setAddVariants(updated);
                                      }}
                                      className="bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold w-16 text-center outline-none focus:ring-2 focus:ring-purple-500"
                                    />
                                  </td>
                                  <td className="py-2 px-3 text-center">
                                    <input
                                      type="number"
                                      min="0"
                                      value={v.jasaanStock}
                                      onChange={(e) => {
                                        const updated = [...addVariants];
                                        updated[idx]!.jasaanStock = e.target.value;
                                        setAddVariants(updated);
                                      }}
                                      className="bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold w-16 text-center outline-none focus:ring-2 focus:ring-purple-500"
                                    />
                                  </td>
                                </>
                              ) : (
                                <td className="py-2 px-3 text-center">
                                  <input
                                    type="number"
                                    min="0"
                                    value={
                                      (userBranch || '').toLowerCase() === 'villanueva' ? v.villanuevaStock :
                                      (userBranch || '').toLowerCase() === 'jasaan' ? v.jasaanStock :
                                      v.tagoloanStock
                                    }
                                    onChange={(e) => {
                                      const updated = [...addVariants];
                                      const val = e.target.value;
                                      const branch = (userBranch || 'Tagoloan').toLowerCase();
                                      if (branch === 'villanueva') {
                                        updated[idx]!.villanuevaStock = val;
                                        updated[idx]!.tagoloanStock = '0';
                                        updated[idx]!.jasaanStock = '0';
                                      } else if (branch === 'jasaan') {
                                        updated[idx]!.jasaanStock = val;
                                        updated[idx]!.tagoloanStock = '0';
                                        updated[idx]!.villanuevaStock = '0';
                                      } else {
                                        updated[idx]!.tagoloanStock = val;
                                        updated[idx]!.villanuevaStock = '0';
                                        updated[idx]!.jasaanStock = '0';
                                      }
                                      setAddVariants(updated);
                                    }}
                                    className="bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold w-20 text-center outline-none focus:ring-2 focus:ring-purple-500"
                                  />
                                </td>
                              )}
                              <td className="py-2 px-3 text-right">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  placeholder={formatPriceWithCommas(newDevicePrice) || "5,999"}
                                  value={formatPriceWithCommas(v.price)}
                                  onChange={(e) => {
                                    const updated = [...addVariants];
                                    updated[idx]!.price = sanitizePriceInput(e.target.value);
                                    setAddVariants(updated);
                                  }}
                                  className="bg-white border border-gray-300 rounded-lg p-1.5 text-xs font-bold text-[#5c0099] w-28 text-right outline-none focus:ring-2 focus:ring-purple-500"
                                />
                              </td>
                              <td className="py-2 px-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => setAddVariants(prev => prev.filter((_, i) => i !== idx))}
                                  className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                                >
                                  <X size={14} />
                                </button>
                              </td>
                            </tr>

                            {/* Individual Device Units expansion row (Unique ID + IMEI + Color) */}
                            {!isAddNonStorage && unitsCount > 0 && (
                              <tr key={`${idx}-units`} className="bg-purple-50/40 border-b border-purple-200/80">
                                <td colSpan={isSuperAdmin ? 7 : 5} className="py-2.5 px-4">
                                  <div className="flex flex-col gap-2">
                                    <div className="flex items-center justify-between flex-wrap gap-2">
                                      <div className="flex items-center gap-2">
                                        <span className="text-[11px] font-bold text-purple-900 flex items-center gap-1.5">
                                          <Smartphone className="w-3.5 h-3.5 text-purple-600" />
                                          Individual Device Units — Unique ID, IMEI &amp; Color ({unitsCount} {unitsCount === 1 ? 'unit' : 'units'})
                                        </span>
                                      </div>
                                      <span className="text-[10px] font-mono text-purple-700 bg-purple-100/90 px-2 py-0.5 rounded-full font-bold">
                                        {generateUniqueDeviceId(newDeviceName || 'MODEL', userBranch, startIdx)} → {generateUniqueDeviceId(newDeviceName || 'MODEL', userBranch, startIdx + unitsCount - 1)}
                                      </span>
                                    </div>
                                    <div className="flex flex-col gap-1.5 pt-0.5">
                                      {Array.from({ length: unitsCount }).map((_, uIdx) => {
                                        const defaultId = generateUniqueDeviceId(newDeviceName || 'MODEL', userBranch, startIdx + uIdx);
                                        const detail = v.unitDetails?.[uIdx] || {};
                                        const currentId = (detail.uniqueId && !detail.uniqueId.startsWith('MODEL-'))
                                          ? detail.uniqueId
                                          : ((v.uniqueIds?.[uIdx] && !v.uniqueIds[uIdx]?.startsWith('MODEL-')) ? v.uniqueIds[uIdx] : defaultId);
                                        return (
                                          <div key={uIdx} className="grid grid-cols-12 items-center gap-2 bg-white border border-purple-200/90 rounded-lg px-2.5 py-1.5 shadow-2xs">
                                            <span className="col-span-1 text-[10px] font-extrabold text-gray-400">#{startIdx + uIdx}</span>
                                            <div className="col-span-4 flex flex-col">
                                              <span className="text-[9px] font-bold text-gray-400 uppercase">Unique ID</span>
                                              <input
                                                type="text"
                                                value={currentId}
                                                onChange={(e) => {
                                                  const updated = [...addVariants];
                                                  const uIds = [...(updated[idx]!.uniqueIds || [])];
                                                  const details = [...(updated[idx]!.unitDetails || [])];
                                                  const val = e.target.value.toUpperCase();
                                                  uIds[uIdx] = val;
                                                  details[uIdx] = { ...(details[uIdx] || {}), uniqueId: val };
                                                  updated[idx]!.uniqueIds = uIds;
                                                  updated[idx]!.unitDetails = details;
                                                  setAddVariants(updated);
                                                }}
                                                className="text-xs font-mono font-bold text-purple-900 outline-none uppercase bg-transparent"
                                                placeholder={defaultId}
                                              />
                                            </div>
                                            <div className={`col-span-4 flex flex-col border-l pl-2 rounded-lg transition-colors ${
                                              addInvalidUnitFields.includes(`imei-${idx}-${uIdx}`)
                                                ? 'border-rose-400 bg-rose-50/90 ring-1 ring-rose-400 px-2 py-0.5'
                                                : 'border-gray-100'
                                            }`}>
                                              <span className={`text-[9px] font-bold uppercase ${
                                                addInvalidUnitFields.includes(`imei-${idx}-${uIdx}`) ? 'text-rose-600' : 'text-gray-400'
                                              }`}>IMEI <span className="text-rose-500">*</span></span>
                                              <input
                                                type="text"
                                                inputMode="numeric"
                                                maxLength={16}
                                                data-field-key={`add-imei-${idx}-${uIdx}`}
                                                value={detail.imei || ''}
                                                onChange={(e) => {
                                                  const cleanImei = e.target.value.replace(/\D/g, '').slice(0, 16);
                                                  const updated = [...addVariants];
                                                  const details = [...(updated[idx]!.unitDetails || [])];
                                                  details[uIdx] = { ...(details[uIdx] || {}), imei: cleanImei };
                                                  updated[idx]!.unitDetails = details;
                                                  setAddVariants(updated);
                                                  if (addInvalidUnitFields.includes(`imei-${idx}-${uIdx}`)) {
                                                    setAddInvalidUnitFields(prev => prev.filter(k => k !== `imei-${idx}-${uIdx}`));
                                                  }
                                                }}
                                                className="text-xs font-mono font-semibold text-gray-900 outline-none bg-transparent placeholder-gray-400"
                                                placeholder="Required: 14-16 digit IMEI"
                                              />
                                            </div>
                                            <div className={`col-span-3 flex flex-col border-l pl-2 rounded-lg transition-colors ${
                                              addInvalidUnitFields.includes(`color-${idx}-${uIdx}`)
                                                ? 'border-rose-400 bg-rose-50/90 ring-1 ring-rose-400 px-2 py-0.5'
                                                : 'border-gray-100'
                                            }`}>
                                              <span className={`text-[9px] font-bold uppercase ${
                                                addInvalidUnitFields.includes(`color-${idx}-${uIdx}`) ? 'text-rose-600' : 'text-gray-400'
                                              }`}>Color <span className="text-rose-500">*</span></span>
                                              <input
                                                type="text"
                                                data-field-key={`add-color-${idx}-${uIdx}`}
                                                value={detail.color ?? v.color ?? ''}
                                                onChange={(e) => {
                                                  const updated = [...addVariants];
                                                  const details = [...(updated[idx]!.unitDetails || [])];
                                                  details[uIdx] = { ...(details[uIdx] || {}), color: e.target.value };
                                                  updated[idx]!.unitDetails = details;
                                                  setAddVariants(updated);
                                                  if (addInvalidUnitFields.includes(`color-${idx}-${uIdx}`)) {
                                                    setAddInvalidUnitFields(prev => prev.filter(k => k !== `color-${idx}-${uIdx}`));
                                                  }
                                                }}
                                                className="text-xs font-medium text-gray-900 outline-none bg-transparent placeholder-gray-400"
                                                placeholder={v.color || 'Required: e.g. Black'}
                                              />
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
                );
              })()}

              {/* Product Images (1 to 5 Images) */}
              <div
                data-field-key="add-images"
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (newDeviceImages.length < 5) setIsDraggingAddImages(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.dataTransfer) {
                    e.dataTransfer.dropEffect = newDeviceImages.length < 5 ? 'copy' : 'none';
                  }
                  if (newDeviceImages.length < 5 && !isDraggingAddImages) setIsDraggingAddImages(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setIsDraggingAddImages(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingAddImages(false);
                  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    handleAddProductImages(e.dataTransfer.files);
                  }
                }}
                className={`p-4 rounded-2xl border flex flex-col gap-3 transition-colors ${
                  isDraggingAddImages
                    ? 'bg-purple-100/80 border-[#5c0099] ring-2 ring-purple-300'
                    : addImageValidationError
                      ? 'bg-rose-50/50 border-rose-400 ring-1 ring-rose-300'
                      : 'bg-purple-50/50 border-purple-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ImageIcon size={18} className={addImageValidationError ? 'text-rose-600' : 'text-[#5c0099]'} />
                    <h4 className="font-bold text-sm text-gray-900 uppercase tracking-wider">
                      Product Images * <span className={`text-xs font-normal normal-case ${addImageValidationError ? 'text-rose-600 font-bold' : 'text-gray-500'}`}>
                        ({newDeviceImages.length}/5 uploaded, 1 required{addImageValidationError ? ' — Please upload at least 1 image' : ''})
                      </span>
                    </h4>
                  </div>
                  {newDeviceImages.length < 5 && (
                    <label className="cursor-pointer text-xs font-bold text-[#5c0099] hover:text-[#450073] flex items-center gap-1.5 bg-white border border-purple-300 hover:border-[#5c0099] px-3 py-1.5 rounded-xl shadow-xs transition-all">
                      <Plus size={14} /> Add Images
                      <input
                        type="file"
                        accept="image/png, image/jpeg, image/jpg, image/webp"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) handleAddProductImages(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>

                {newDeviceImages.length === 0 ? (
                  <label className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors group ${
                    isDraggingAddImages
                      ? 'border-[#5c0099] bg-purple-50'
                      : 'border-purple-300 hover:border-[#5c0099] bg-white'
                  }`}>
                    <div className="w-12 h-12 rounded-full bg-purple-50 group-hover:bg-purple-100 text-[#5c0099] flex items-center justify-center transition-colors">
                      <Upload size={22} />
                    </div>
                    <div className="text-center">
                      <span className="text-sm font-bold text-[#5c0099] group-hover:underline">
                        {isDraggingAddImages ? 'Drop images here to upload' : 'Click or drag images to upload'}
                      </span>
                      <p className="text-xs text-gray-500 mt-0.5">Upload 1 to 5 product images (JPG, PNG, WEBP, max 10MB each). Image 1 will be the primary cover.</p>
                    </div>
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/jpg, image/webp"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files) handleAddProductImages(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                      {newDeviceImagePreviews.map((previewUrl, idx) => (
                        <div 
                          key={idx}
                          className={`group relative bg-white rounded-2xl border overflow-hidden flex flex-col shadow-xs transition-all ${
                            idx === 0
                              ? 'border-[#5c0099] ring-2 ring-purple-100'
                              : 'border-gray-200 hover:border-purple-300'
                          }`}
                        >
                          {/* Header Badge */}
                          <div className={`h-9 px-2.5 flex items-center justify-between border-b shrink-0 ${
                            idx === 0
                              ? 'bg-purple-50/80 border-purple-100'
                              : 'bg-gray-50/80 border-gray-100'
                          }`}>
                            {idx === 0 ? (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 bg-[#5c0099] text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
                                <Sparkles size={10} /> Cover
                              </span>
                            ) : (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 bg-gray-200/80 text-gray-700 text-[10px] font-bold px-2 py-0.5 rounded-md">
                                Image {idx + 1}
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => handleRemoveAddProductImage(idx)}
                              className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 p-1 rounded-md transition-colors cursor-pointer shrink-0"
                              title="Remove Image"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>

                          {/* Thumbnail Image */}
                          <div className="aspect-square w-full p-3 bg-white flex items-center justify-center overflow-hidden">
                            <img 
                              src={previewUrl} 
                              alt={`Product Preview ${idx + 1}`} 
                              className="w-full h-full object-contain" 
                            />
                          </div>

                          {/* Reorder Buttons Footer */}
                          <div className="h-8 px-2 flex items-center justify-between bg-gray-50/60 border-t border-gray-100 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveAddProductImage(idx, idx - 1)}
                              className="p-1 text-gray-500 hover:text-[#5c0099] hover:bg-purple-50 rounded disabled:opacity-20 disabled:hover:bg-transparent disabled:hover:text-gray-500 cursor-pointer"
                              title="Move Left (Earlier in Gallery)"
                            >
                              <ChevronLeft size={14} />
                            </button>
                            <span className="text-[10px] font-bold text-gray-400">#{idx + 1}</span>
                            <button
                              type="button"
                              disabled={idx === newDeviceImages.length - 1}
                              onClick={() => handleMoveAddProductImage(idx, idx + 1)}
                              className="p-1 text-gray-500 hover:text-[#5c0099] hover:bg-purple-50 rounded disabled:opacity-20 disabled:hover:bg-transparent disabled:hover:text-gray-500 cursor-pointer"
                              title="Move Right (Later in Gallery)"
                            >
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        </div>
                      ))}

                      {newDeviceImages.length < 5 && (
                        <label className="min-h-[180px] h-full rounded-2xl border-2 border-dashed border-purple-200 hover:border-[#5c0099] bg-purple-50/20 hover:bg-purple-50/60 flex flex-col items-center justify-center gap-1.5 p-4 text-center cursor-pointer transition-all group">
                          <div className="w-9 h-9 rounded-full bg-purple-100/80 group-hover:bg-purple-200/80 flex items-center justify-center text-[#5c0099] transition-colors">
                            <Upload size={16} />
                          </div>
                          <span className="text-xs font-bold text-[#5c0099]">Add Photo</span>
                          <span className="text-[10px] text-gray-500 leading-tight">Click or drag &amp; drop ({5 - newDeviceImages.length} left)</span>
                          <input
                            type="file"
                            accept="image/png, image/jpeg, image/jpg, image/webp"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files) handleAddProductImages(e.target.files);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>

                    <p className="text-[11px] text-gray-500">
                      <strong className="text-gray-700 font-semibold">Display Order:</strong> <span className="font-medium text-[#5c0099]">Cover (#1)</span> is the primary storefront photo. Use &larr; &rarr; to reorder.
                    </p>
                  </div>
                )}
              </div>

              {/* Specs */}
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Specifications</label>
                <textarea
                  rows={4}
                  placeholder="Processor, Screen, RAM, Battery details..."
                  value={newDeviceSpecs}
                  onChange={(e) => setNewDeviceSpecs(e.target.value)}
                  className="w-full bg-white text-gray-900 border border-gray-300 rounded-xl p-3 text-sm min-h-[96px] outline-none focus:ring-2 focus:ring-purple-500 placeholder:text-gray-400"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => requestCloseModal('add_product')}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAdding}
                  className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-[#5c0099] hover:bg-[#470077] transition-all disabled:opacity-50 cursor-pointer shadow-md"
                >
                  {isAdding ? 'Adding Product...' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 6. EDIT PRODUCT MODAL                                      */}
      {/* ========================================================== */}
      {isEditModalOpen && productToEdit && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-purple-800 to-indigo-800 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <Pencil size={20} />
                <h3 className="font-bold text-lg">Edit Product & Variants: {productToEdit.name}</h3>
              </div>
              <button type="button" onClick={() => requestCloseModal('edit_product')} className="text-white/80 hover:text-white cursor-pointer">
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} noValidate className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-5 text-left">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-5">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Product Name / Model *</label>
                  <input
                    type="text"
                    data-field-key="edit-name"
                    value={editDeviceName}
                    onChange={(e) => {
                      setEditDeviceName(e.target.value);
                      if (editInvalidUnitFields.includes('edit-name')) {
                        setEditInvalidUnitFields(prev => prev.filter(k => k !== 'edit-name'));
                      }
                    }}
                    className={`w-full h-11 bg-white text-gray-900 border rounded-xl px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500 placeholder:text-gray-400 ${
                      editInvalidUnitFields.includes('edit-name') ? 'border-rose-400 bg-rose-50/70' : 'border-gray-300'
                    }`}
                    required
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1 whitespace-nowrap">Product Condition *</label>
                  <CustomDropdown
                    value={editDeviceIsPreOwned ? 'pre-owned' : 'new'}
                    onChange={(val) => setEditDeviceIsPreOwned(val === 'pre-owned')}
                    options={MODAL_CONDITION_OPTIONS}
                    className="w-full"
                    buttonClassName="!h-11 !rounded-xl !border !border-purple-300 !bg-white hover:!border-[#5c0099] !px-3 !text-sm"
                    menuClassName="w-full !max-w-none"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1 whitespace-nowrap">Brand / Category *</label>
                  <div data-field-key="edit-category" className="rounded-xl">
                    <CustomDropdown
                      value={editDeviceCategory}
                      onChange={(val) => {
                        setEditDeviceCategory(val);
                        if (editInvalidUnitFields.includes('edit-category')) {
                          setEditInvalidUnitFields(prev => prev.filter(k => k !== 'edit-category'));
                        }
                      }}
                      options={categories.map((c: any) => ({ value: c.id, label: c.name }))}
                      placeholder="Select Brand..."
                      align="right"
                      className="w-full"
                      buttonClassName={`!h-11 !rounded-xl !border !px-3 !text-sm ${
                        editInvalidUnitFields.includes('edit-category')
                          ? '!border-rose-400 !bg-rose-50/70'
                          : '!border-gray-300 !bg-white hover:!border-purple-400'
                      }`}
                      menuClassName="w-full !max-w-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Branch</label>
                  <div className="w-full h-11 px-3 bg-gray-100 border border-gray-200 rounded-xl text-sm font-bold text-gray-700 flex items-center">
                    {isSuperAdmin
                      ? (selectedBranch !== 'all' ? `${selectedBranch} Branch` : 'All Branches')
                      : `${userBranch} Branch`}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Base Cost (₱) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="5,999"
                    value={formatPriceWithCommas(editDeviceCost)}
                    onChange={(e) => setEditDeviceCost(sanitizePriceInput(e.target.value))}
                    className="w-full h-11 bg-white text-gray-900 border border-gray-300 rounded-xl px-3 text-sm font-semibold outline-none focus:ring-2 focus:ring-purple-500 placeholder:text-gray-400"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Base Price (₱) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-field-key="edit-price"
                    placeholder="5,999"
                    value={formatPriceWithCommas(editDevicePrice)}
                    onChange={(e) => {
                      setEditDevicePrice(sanitizePriceInput(e.target.value));
                      if (editInvalidUnitFields.includes('edit-price')) {
                        setEditInvalidUnitFields(prev => prev.filter(k => k !== 'edit-price'));
                      }
                    }}
                    className={`w-full h-11 bg-white border rounded-xl px-3 text-sm font-bold text-[#5c0099] outline-none focus:ring-2 focus:ring-purple-500 placeholder:text-gray-400 ${
                      editInvalidUnitFields.includes('edit-price') ? 'border-rose-400 bg-rose-50/70' : 'border-gray-300'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Device Type</label>
                  <CustomDropdown
                    value={editDeviceType}
                    onChange={setEditDeviceType}
                    options={MODAL_EDIT_DEVICE_TYPE_OPTIONS}
                    align="right"
                    className="w-full"
                    buttonClassName="!h-11 !rounded-xl !border !border-gray-300 !bg-white hover:!border-purple-400 !px-3 !text-sm"
                    menuClassName="w-full !max-w-none"
                  />
                </div>
              </div>

              {/* Variants / Stock & Pricing Section (Device-Type Aware) */}
              {(() => {
                const isEditNonStorage = isNonStorageDeviceType(editDeviceType);
                return (
              <div className="bg-purple-50/50 p-4 rounded-2xl border border-purple-200 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers size={18} className="text-[#5c0099]" />
                    <h4 className="font-bold text-sm text-gray-900 uppercase tracking-wider">
                      {isEditNonStorage ? 'Stock & Pricing' : 'Units, Color & Internal Storage'}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (isEditNonStorage) {
                        setEditVariants(prev => [
                          ...prev,
                          {
                            type: 'Option',
                            name: '',
                            ram: '',
                            color: '',
                            storage: 'Standard',
                            productId: '',
                            uniqueIds: [],
                            unitDetails: [],
                            price: editDevicePrice || '',
                            cost: editDeviceCost || '',
                            tagoloanStock: '0',
                            villanuevaStock: '0',
                            jasaanStock: '0'
                          }
                        ]);
                      } else {
                        setEditVariants(prev => {
                          const next = getNextUnusedRamStorage(prev);
                          return [
                            ...prev,
                            {
                              type: 'Storage',
                              name: next.name,
                              ram: next.ram,
                              color: '',
                              storage: next.storage,
                              productId: '',
                              uniqueIds: [],
                              unitDetails: [],
                              price: editDevicePrice || '',
                              cost: editDeviceCost || '',
                              tagoloanStock: '0',
                              villanuevaStock: '0',
                              jasaanStock: '0'
                            }
                          ];
                        });
                      }
                    }}
                    className="text-xs font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} /> {isEditNonStorage ? 'Add Option' : 'Add Unit'}
                  </button>
                </div>

                {editVariants.length > 0 ? (
                  <>
                    {/* MOBILE VIEW: Stacked Cards - NO SIDE SCROLLING */}
                    <div className="flex flex-col gap-3 md:hidden">
                      {editVariants.map((v, idx) => {
                        const unitsCount = getVariantStockCount(v);
                        const startIdx = getVariantStartUnitIndex(editVariants, idx);
                        const targetBranch = isSuperAdmin ? (selectedBranch !== 'all' ? selectedBranch : 'Tagoloan') : (userBranch || 'Tagoloan');
                        return (
                          <div
                            key={v.id || idx}
                            className="bg-white rounded-xl p-3.5 border border-purple-200 shadow-xs flex flex-col gap-2.5 text-left"
                          >
                            {/* Card Header: Unit Tag + Remove */}
                            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="bg-purple-100 text-[#5c0099] text-xs font-black px-2.5 py-1 rounded-lg">
                                  {isEditNonStorage ? (v.name?.trim() || 'Standard') : formatRamStorageLabel(v.ram, v.storage || v.name)}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setEditVariants(prev => prev.filter((_, i) => i !== idx))}
                                className="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Remove"
                              >
                                <X size={15} />
                              </button>
                            </div>

                            {/* Color / Option (Non-Storage) OR RAM & Storage */}
                            {isEditNonStorage ? (
                              <div>
                                <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block mb-0.5">Color / Option (Optional)</label>
                                <input
                                  type="text"
                                  value={v.name}
                                  onChange={(e) => {
                                    const updated = [...editVariants];
                                    updated[idx]!.name = e.target.value;
                                    updated[idx]!.type = 'Option';
                                    updated[idx]!.storage = e.target.value || 'Standard';
                                    setEditVariants(updated);
                                    setEditUnitValidationError(null);
                                  }}
                                  placeholder="Standard (e.g. Black, Blue)"
                                  className="w-full bg-white text-gray-900 placeholder-gray-400 border border-gray-300 rounded-lg px-2.5 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-purple-500"
                                />
                              </div>
                            ) : (
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block mb-0.5">RAM (Optional)</label>
                                <CustomDropdown
                                  value={v.ram || ''}
                                  onChange={(val) => {
                                    const updated = [...editVariants];
                                    const nextRam = val;
                                    const nextStorage = updated[idx]!.storage || updated[idx]!.name || '128 GB';
                                    updated[idx]!.ram = nextRam;
                                    updated[idx]!.name = formatRamStorageLabel(nextRam, nextStorage);
                                    updated[idx]!.productId = '';
                                    setEditVariants(updated);
                                    setEditUnitValidationError(null);
                                  }}
                                  options={RAM_PRESET_OPTIONS}
                                  placeholder="None"
                                  size="sm"
                                  usePortal
                                  className="w-full"
                                  buttonClassName="rounded-lg border border-gray-300 bg-white hover:border-purple-400"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block mb-0.5">Storage</label>
                                <CustomDropdown
                                  value={v.storage || v.name || '128 GB'}
                                  onChange={(val) => {
                                    const updated = [...editVariants];
                                    const nextRam = updated[idx]!.ram || '';
                                    updated[idx]!.storage = val;
                                    updated[idx]!.name = formatRamStorageLabel(nextRam, val);
                                    updated[idx]!.productId = '';
                                    setEditVariants(updated);
                                    setEditUnitValidationError(null);
                                  }}
                                  options={ensureOptionExists(STORAGE_PRESET_OPTIONS, v.storage || v.name)}
                                  placeholder="Storage"
                                  size="sm"
                                  usePortal
                                  className="w-full"
                                  buttonClassName="rounded-lg border border-gray-300 bg-white hover:border-purple-400"
                                />
                              </div>
                            </div>
                            )}

                            {/* Price & Branch Stocks */}
                            <div className="grid grid-cols-2 gap-2 items-end">
                              <div>
                                <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block mb-0.5">
                                  {isSuperAdmin ? 'Branch Stocks' : `${userBranch} Stock`}
                                </label>
                                {isSuperAdmin ? (
                                  <div className="grid grid-cols-3 gap-1">
                                    <div>
                                      <span className="text-[9px] text-gray-400 block">Tag</span>
                                      <input
                                        type="number"
                                        min="0"
                                        value={v.tagoloanStock || ''}
                                        onChange={(e) => {
                                          const updated = [...editVariants];
                                          updated[idx]!.tagoloanStock = e.target.value;
                                          setEditVariants(updated);
                                        }}
                                        className="w-full bg-white text-gray-900 border border-gray-300 rounded p-1 text-xs font-bold text-center outline-none focus:ring-2 focus:ring-purple-500"
                                        placeholder="0"
                                      />
                                    </div>
                                    <div>
                                      <span className="text-[9px] text-gray-400 block">Vil</span>
                                      <input
                                        type="number"
                                        min="0"
                                        value={v.villanuevaStock || ''}
                                        onChange={(e) => {
                                          const updated = [...editVariants];
                                          updated[idx]!.villanuevaStock = e.target.value;
                                          setEditVariants(updated);
                                        }}
                                        className="w-full bg-white text-gray-900 border border-gray-300 rounded p-1 text-xs font-bold text-center outline-none focus:ring-2 focus:ring-purple-500"
                                        placeholder="0"
                                      />
                                    </div>
                                    <div>
                                      <span className="text-[9px] text-gray-400 block">Jas</span>
                                      <input
                                        type="number"
                                        min="0"
                                        value={v.jasaanStock || ''}
                                        onChange={(e) => {
                                          const updated = [...editVariants];
                                          updated[idx]!.jasaanStock = e.target.value;
                                          setEditVariants(updated);
                                        }}
                                        className="w-full bg-white text-gray-900 border border-gray-300 rounded p-1 text-xs font-bold text-center outline-none focus:ring-2 focus:ring-purple-500"
                                        placeholder="0"
                                      />
                                    </div>
                                  </div>
                                ) : (
                                  <input
                                    type="number"
                                    min="0"
                                    value={
                                      userBranch === 'Villanueva'
                                        ? (v.villanuevaStock || '0')
                                        : userBranch === 'Jasaan'
                                          ? (v.jasaanStock || '0')
                                          : (v.tagoloanStock || '0')
                                    }
                                    onChange={(e) => {
                                      const updated = [...editVariants];
                                      if (userBranch === 'Villanueva') updated[idx]!.villanuevaStock = e.target.value;
                                      else if (userBranch === 'Jasaan') updated[idx]!.jasaanStock = e.target.value;
                                      else updated[idx]!.tagoloanStock = e.target.value;
                                      setEditVariants(updated);
                                    }}
                                    className="w-full bg-white text-gray-900 border border-gray-300 rounded-lg p-2 text-xs font-bold text-center outline-none focus:ring-2 focus:ring-purple-500"
                                    placeholder="0"
                                  />
                                )}
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block mb-0.5">Price (₱)</label>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  placeholder={formatPriceWithCommas(editDevicePrice) || "5,999"}
                                  value={formatPriceWithCommas(v.price)}
                                  onChange={(e) => {
                                    const updated = [...editVariants];
                                    updated[idx]!.price = sanitizePriceInput(e.target.value);
                                    setEditVariants(updated);
                                  }}
                                  className="w-full bg-white text-[#5c0099] border border-gray-300 rounded-lg p-2 text-xs font-bold text-right outline-none focus:ring-2 focus:ring-purple-500"
                                />
                              </div>
                            </div>

                            {/* Individual Device Units (Unique ID, IMEI & Color) - Mobile */}
                            {!isEditNonStorage && unitsCount > 0 && (
                              <div className="bg-purple-50/70 rounded-lg p-2.5 border border-purple-200/80 mt-1 flex flex-col gap-1.5">
                                <div className="text-[11px] font-bold text-purple-900 flex items-center gap-1.5">
                                  <Smartphone className="w-3.5 h-3.5 text-purple-600" />
                                  <span>Individual Device Units — Unique ID, IMEI &amp; Color ({unitsCount} {unitsCount === 1 ? 'unit' : 'units'})</span>
                                </div>
                                {Array.from({ length: unitsCount }).map((_, uIdx) => {
                                  const autoId = generateUniqueDeviceId(editDeviceName || productToEdit.name || 'MODEL', targetBranch, startIdx + uIdx);
                                  const detail = v.unitDetails?.[uIdx] || {};
                                  const currentId = (detail.uniqueId && !detail.uniqueId.startsWith('MODEL-'))
                                    ? detail.uniqueId
                                    : ((v.uniqueIds?.[uIdx] && !v.uniqueIds[uIdx]?.startsWith('MODEL-')) ? v.uniqueIds[uIdx]! : autoId);
                                  return (
                                    <div key={detail.id || uIdx} className="bg-white border border-purple-200/90 rounded-lg p-2 flex flex-col gap-1.5 shadow-2xs">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-extrabold text-gray-400">#{uIdx + 1}</span>
                                        <input
                                          type="text"
                                          readOnly={Boolean(detail.id)}
                                          value={currentId}
                                          onChange={(e) => {
                                            if (detail.id) return;
                                            const updated = [...editVariants];
                                            const details = [...(updated[idx]!.unitDetails || [])];
                                            details[uIdx] = { ...(details[uIdx] || {}), uniqueId: e.target.value.toUpperCase() };
                                            updated[idx]!.unitDetails = details;
                                            setEditVariants(updated);
                                          }}
                                          className="flex-1 text-xs font-mono font-bold text-purple-900 outline-none uppercase bg-transparent"
                                          placeholder={autoId}
                                        />
                                      </div>
                                      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-gray-100">
                                        <input
                                          type="text"
                                          inputMode="numeric"
                                          maxLength={16}
                                          data-field-key={`edit-imei-${idx}-${uIdx}`}
                                          value={detail.imei || ''}
                                          onChange={(e) => {
                                            const cleanImei = e.target.value.replace(/\D/g, '').slice(0, 16);
                                            const updated = [...editVariants];
                                            const details = [...(updated[idx]!.unitDetails || [])];
                                            details[uIdx] = { ...(details[uIdx] || {}), imei: cleanImei };
                                            updated[idx]!.unitDetails = details;
                                            setEditVariants(updated);
                                            if (editInvalidUnitFields.includes(`imei-${idx}-${uIdx}`)) {
                                              setEditInvalidUnitFields(prev => prev.filter(k => k !== `imei-${idx}-${uIdx}`));
                                            }
                                          }}
                                          className={`text-xs font-mono font-semibold text-gray-900 outline-none placeholder-gray-400 rounded ${
                                            editInvalidUnitFields.includes(`imei-${idx}-${uIdx}`) ? 'bg-rose-50/90 px-1.5 ring-1 ring-rose-400' : 'bg-transparent'
                                          }`}
                                          placeholder="Required: 14-16 digit IMEI"
                                        />
                                        <input
                                          type="text"
                                          data-field-key={`edit-color-${idx}-${uIdx}`}
                                          value={detail.color ?? v.color ?? ''}
                                          onChange={(e) => {
                                            const updated = [...editVariants];
                                            const details = [...(updated[idx]!.unitDetails || [])];
                                            details[uIdx] = { ...(details[uIdx] || {}), color: e.target.value };
                                            updated[idx]!.unitDetails = details;
                                            setEditVariants(updated);
                                            if (editInvalidUnitFields.includes(`color-${idx}-${uIdx}`)) {
                                              setEditInvalidUnitFields(prev => prev.filter(k => k !== `color-${idx}-${uIdx}`));
                                            }
                                          }}
                                          className={`text-xs font-medium text-gray-900 outline-none placeholder-gray-400 border-l pl-2 rounded ${
                                            editInvalidUnitFields.includes(`color-${idx}-${uIdx}`) ? 'bg-rose-50/90 border-rose-400 ring-1 ring-rose-400' : 'bg-transparent border-gray-100'
                                          }`}
                                          placeholder={v.color || 'Color'}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* DESKTOP VIEW: Clean Table (matching Add Product modal) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-xs text-left bg-white rounded-xl border border-purple-100 overflow-hidden">
                        <thead>
                          <tr className="bg-purple-100/70 text-purple-900 font-bold border-b border-purple-200">
                            {isEditNonStorage ? (
                              <th className="py-2.5 px-3">Color / Option (Optional)</th>
                            ) : (
                              <>
                                <th className="py-2.5 px-3">RAM (Optional)</th>
                                <th className="py-2.5 px-3">Storage</th>
                              </>
                            )}
                            {isSuperAdmin ? (
                              <>
                                <th className="py-2.5 px-3 text-center">Tagoloan</th>
                                <th className="py-2.5 px-3 text-center">Villanueva</th>
                                <th className="py-2.5 px-3 text-center">Jasaan</th>
                              </>
                            ) : (
                              <th className="py-2.5 px-3 text-center">{userBranch} Stock</th>
                            )}
                            <th className="py-2.5 px-3 text-right">Price (₱)</th>
                            <th className="py-2.5 px-2 text-center"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {editVariants.map((v, idx) => {
                            const unitsCount = getVariantStockCount(v);
                            const startIdx = getVariantStartUnitIndex(editVariants, idx);
                            const targetBranch = isSuperAdmin ? (selectedBranch !== 'all' ? selectedBranch : 'Tagoloan') : (userBranch || 'Tagoloan');

                            return (
                              <React.Fragment key={v.id || idx}>
                                <tr>
                                  {isEditNonStorage ? (
                                    <td className="py-2 px-3">
                                      <input
                                        type="text"
                                        value={v.name}
                                        onChange={(e) => {
                                          const updated = [...editVariants];
                                          updated[idx]!.name = e.target.value;
                                          updated[idx]!.type = 'Option';
                                          updated[idx]!.storage = e.target.value || 'Standard';
                                          setEditVariants(updated);
                                          setEditUnitValidationError(null);
                                        }}
                                        placeholder="Standard (e.g. Black, Blue)"
                                        className="w-full min-w-[180px] bg-white text-gray-900 placeholder-gray-400 border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-purple-500"
                                      />
                                    </td>
                                  ) : (
                                  <>
                                  <td className="py-2 px-2.5 w-28">
                                    <CustomDropdown
                                      value={v.ram || ''}
                                      onChange={(val) => {
                                        const updated = [...editVariants];
                                        const nextRam = val;
                                        const nextStorage = updated[idx]!.storage || updated[idx]!.name || '128 GB';
                                        updated[idx]!.ram = nextRam;
                                        updated[idx]!.name = formatRamStorageLabel(nextRam, nextStorage);
                                        updated[idx]!.productId = '';
                                        setEditVariants(updated);
                                        setEditUnitValidationError(null);
                                      }}
                                      options={RAM_PRESET_OPTIONS}
                                      placeholder="None"
                                      size="sm"
                                      usePortal
                                      className="w-28"
                                      buttonClassName="rounded-lg border border-gray-300 bg-white hover:border-purple-400"
                                    />
                                  </td>
                                  <td className="py-2 px-2.5 w-28">
                                    <CustomDropdown
                                      value={v.storage || v.name || '128 GB'}
                                      onChange={(val) => {
                                        const updated = [...editVariants];
                                        const nextRam = updated[idx]!.ram || '';
                                        updated[idx]!.storage = val;
                                        updated[idx]!.name = formatRamStorageLabel(nextRam, val);
                                        updated[idx]!.productId = '';
                                        setEditVariants(updated);
                                        setEditUnitValidationError(null);
                                      }}
                                      options={ensureOptionExists(STORAGE_PRESET_OPTIONS, v.storage || v.name)}
                                      placeholder="Storage"
                                      size="sm"
                                      usePortal
                                      className="w-28"
                                      buttonClassName="rounded-lg border border-gray-300 bg-white hover:border-purple-400"
                                    />
                                  </td>
                                  </>
                                  )}
                                  {isSuperAdmin ? (
                                    <>
                                      <td className="py-2 px-3 text-center">
                                        <input
                                          type="number"
                                          min="0"
                                          value={v.tagoloanStock ?? '0'}
                                          onChange={(e) => {
                                            const updated = [...editVariants];
                                            updated[idx]!.tagoloanStock = e.target.value;
                                            setEditVariants(updated);
                                          }}
                                          className="w-16 bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold text-center outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs"
                                          placeholder="0"
                                        />
                                      </td>
                                      <td className="py-2 px-3 text-center">
                                        <input
                                          type="number"
                                          min="0"
                                          value={v.villanuevaStock ?? '0'}
                                          onChange={(e) => {
                                            const updated = [...editVariants];
                                            updated[idx]!.villanuevaStock = e.target.value;
                                            setEditVariants(updated);
                                          }}
                                          className="w-16 bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold text-center outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs"
                                          placeholder="0"
                                        />
                                      </td>
                                      <td className="py-2 px-3 text-center">
                                        <input
                                          type="number"
                                          min="0"
                                          value={v.jasaanStock ?? '0'}
                                          onChange={(e) => {
                                            const updated = [...editVariants];
                                            updated[idx]!.jasaanStock = e.target.value;
                                            setEditVariants(updated);
                                          }}
                                          className="w-16 bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold text-center outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs"
                                          placeholder="0"
                                        />
                                      </td>
                                    </>
                                  ) : (
                                    <td className="py-2 px-3 text-center">
                                      <input
                                        type="number"
                                        min="0"
                                        value={
                                          userBranch === 'Villanueva'
                                            ? (v.villanuevaStock ?? '0')
                                            : userBranch === 'Jasaan'
                                              ? (v.jasaanStock ?? '0')
                                              : (v.tagoloanStock ?? '0')
                                        }
                                        onChange={(e) => {
                                          const updated = [...editVariants];
                                          if (userBranch === 'Villanueva') updated[idx]!.villanuevaStock = e.target.value;
                                          else if (userBranch === 'Jasaan') updated[idx]!.jasaanStock = e.target.value;
                                          else updated[idx]!.tagoloanStock = e.target.value;
                                          setEditVariants(updated);
                                        }}
                                        className="w-20 bg-white text-gray-900 border border-gray-300 rounded-lg p-1.5 text-xs font-bold text-center outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs"
                                        placeholder="0"
                                      />
                                    </td>
                                  )}
                                  <td className="py-2 px-3 text-right">
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      placeholder={formatPriceWithCommas(editDevicePrice) || "5,999"}
                                      value={formatPriceWithCommas(v.price)}
                                      onChange={(e) => {
                                        const updated = [...editVariants];
                                        updated[idx]!.price = sanitizePriceInput(e.target.value);
                                        setEditVariants(updated);
                                      }}
                                      className="bg-white border border-gray-300 rounded-lg p-1.5 text-xs font-bold text-[#5c0099] w-28 text-right outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs"
                                    />
                                  </td>
                                  <td className="py-2 px-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() => setEditVariants(prev => prev.filter((_, i) => i !== idx))}
                                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                                      title="Remove Unit"
                                    >
                                      <X size={14} />
                                    </button>
                                  </td>
                                </tr>

                                {/* Individual Device Units expansion row (Unique ID + IMEI + Color) */}
                                {!isEditNonStorage && unitsCount > 0 && (
                                  <tr className="bg-purple-50/40 border-b border-purple-200/80">
                                    <td colSpan={isSuperAdmin ? 7 : 5} className="py-2.5 px-4">
                                      <div className="flex flex-col gap-2">
                                        <div className="flex items-center justify-between flex-wrap gap-2">
                                          <span className="text-[11px] font-bold text-purple-900 flex items-center gap-1.5">
                                            <Smartphone className="w-3.5 h-3.5 text-purple-600" />
                                            Individual Device Units — Unique ID, IMEI &amp; Color ({unitsCount} {unitsCount === 1 ? 'unit' : 'units'})
                                          </span>
                                        </div>
                                        <div className="flex flex-col gap-1.5 pt-0.5">
                                          {Array.from({ length: unitsCount }).map((_, uIdx) => {
                                            const autoId = generateUniqueDeviceId(editDeviceName || productToEdit.name || 'MODEL', targetBranch, startIdx + uIdx);
                                            const detail = v.unitDetails?.[uIdx] || {};
                                            const currentId = (detail.uniqueId && !detail.uniqueId.startsWith('MODEL-'))
                                              ? detail.uniqueId
                                              : ((v.uniqueIds?.[uIdx] && !v.uniqueIds[uIdx]?.startsWith('MODEL-')) ? v.uniqueIds[uIdx]! : autoId);

                                            return (
                                              <div key={detail.id || uIdx} className="grid grid-cols-12 items-center gap-2 bg-white border border-purple-200/90 rounded-lg px-2.5 py-1.5 shadow-2xs">
                                                <span className="col-span-1 text-[10px] font-extrabold text-gray-400">#{uIdx + 1}</span>
                                                <div className="col-span-4 flex flex-col">
                                                  <span className="text-[9px] font-bold text-gray-400 uppercase">Unique ID</span>
                                                  <input
                                                    type="text"
                                                    readOnly={Boolean(detail.id)}
                                                    value={currentId}
                                                    onChange={(e) => {
                                                      if (detail.id) return;
                                                      const updated = [...editVariants];
                                                      const details = [...(updated[idx]!.unitDetails || [])];
                                                      const ids = [...(updated[idx]!.uniqueIds || [])];
                                                      const val = e.target.value.toUpperCase();
                                                      ids[uIdx] = val;
                                                      details[uIdx] = { ...(details[uIdx] || {}), uniqueId: val };
                                                      updated[idx]!.uniqueIds = ids;
                                                      updated[idx]!.unitDetails = details;
                                                      setEditVariants(updated);
                                                    }}
                                                    className={`text-xs font-mono font-bold text-purple-900 outline-none uppercase bg-transparent ${detail.id ? 'cursor-default' : ''}`}
                                                    placeholder={autoId}
                                                  />
                                                </div>
                                                <div className={`col-span-4 flex flex-col border-l pl-2 rounded-lg transition-colors ${
                                                  editInvalidUnitFields.includes(`imei-${idx}-${uIdx}`)
                                                    ? 'border-rose-400 bg-rose-50/90 ring-1 ring-rose-400 px-2 py-0.5'
                                                    : 'border-gray-100'
                                                }`}>
                                                  <span className={`text-[9px] font-bold uppercase ${
                                                    editInvalidUnitFields.includes(`imei-${idx}-${uIdx}`) ? 'text-rose-600' : 'text-gray-400'
                                                  }`}>IMEI <span className="text-rose-500">*</span></span>
                                                  <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    maxLength={16}
                                                    data-field-key={`edit-imei-${idx}-${uIdx}`}
                                                    value={detail.imei || ''}
                                                    onChange={(e) => {
                                                      const cleanImei = e.target.value.replace(/\D/g, '').slice(0, 16);
                                                      const updated = [...editVariants];
                                                      const details = [...(updated[idx]!.unitDetails || [])];
                                                      details[uIdx] = { ...(details[uIdx] || {}), imei: cleanImei };
                                                      updated[idx]!.unitDetails = details;
                                                      setEditVariants(updated);
                                                      if (editInvalidUnitFields.includes(`imei-${idx}-${uIdx}`)) {
                                                        setEditInvalidUnitFields(prev => prev.filter(k => k !== `imei-${idx}-${uIdx}`));
                                                      }
                                                    }}
                                                    className="text-xs font-mono font-semibold text-gray-900 outline-none bg-transparent placeholder-gray-400"
                                                    placeholder="Required: 14-16 digit IMEI"
                                                  />
                                                </div>
                                                <div className={`col-span-3 flex flex-col border-l pl-2 rounded-lg transition-colors ${
                                                  editInvalidUnitFields.includes(`color-${idx}-${uIdx}`)
                                                    ? 'border-rose-400 bg-rose-50/90 ring-1 ring-rose-400 px-2 py-0.5'
                                                    : 'border-gray-100'
                                                }`}>
                                                  <span className={`text-[9px] font-bold uppercase ${
                                                    editInvalidUnitFields.includes(`color-${idx}-${uIdx}`) ? 'text-rose-600' : 'text-gray-400'
                                                  }`}>Color <span className="text-rose-500">*</span></span>
                                                  <input
                                                    type="text"
                                                    data-field-key={`edit-color-${idx}-${uIdx}`}
                                                    value={detail.color ?? v.color ?? ''}
                                                    onChange={(e) => {
                                                      const updated = [...editVariants];
                                                      const details = [...(updated[idx]!.unitDetails || [])];
                                                      details[uIdx] = { ...(details[uIdx] || {}), color: e.target.value };
                                                      updated[idx]!.unitDetails = details;
                                                      setEditVariants(updated);
                                                      if (editInvalidUnitFields.includes(`color-${idx}-${uIdx}`)) {
                                                        setEditInvalidUnitFields(prev => prev.filter(k => k !== `color-${idx}-${uIdx}`));
                                                      }
                                                    }}
                                                    className="text-xs font-medium text-gray-900 outline-none bg-transparent placeholder-gray-400"
                                                    placeholder={v.color || 'Required: e.g. Black'}
                                                  />
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-4 bg-white rounded-xl border border-dashed border-gray-200">
                    <p className="text-xs text-gray-500 italic">No specific units configured. Standard single model inventory used.</p>
                  </div>
                )}
              </div>
                );
              })()}

              {/* Product Images (1 to 5 Images) */}
              <div
                data-field-key="edit-images"
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (editImages.length < 5) setIsDraggingEditImages(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.dataTransfer) {
                    e.dataTransfer.dropEffect = editImages.length < 5 ? 'copy' : 'none';
                  }
                  if (editImages.length < 5 && !isDraggingEditImages) setIsDraggingEditImages(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setIsDraggingEditImages(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingEditImages(false);
                  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    handleAddEditImages(e.dataTransfer.files);
                  }
                }}
                className={`p-4 rounded-2xl border flex flex-col gap-3 transition-colors ${
                  isDraggingEditImages
                    ? 'bg-purple-100/80 border-[#5c0099] ring-2 ring-purple-300'
                    : editImageValidationError
                      ? 'bg-rose-50/50 border-rose-400 ring-1 ring-rose-300'
                      : 'bg-purple-50/50 border-purple-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ImageIcon size={18} className={editImageValidationError ? 'text-rose-600' : 'text-[#5c0099]'} />
                    <h4 className="font-bold text-sm text-gray-900 uppercase tracking-wider">
                      Product Images * <span className={`text-xs font-normal normal-case ${editImageValidationError ? 'text-rose-600 font-bold' : 'text-gray-500'}`}>
                        ({editImages.length}/5 uploaded, 1 required{editImageValidationError ? ' — Please upload at least 1 image' : ''})
                      </span>
                    </h4>
                  </div>
                  {editImages.length < 5 && (
                    <label className="cursor-pointer text-xs font-bold text-[#5c0099] hover:text-[#450073] flex items-center gap-1.5 bg-white border border-purple-300 hover:border-[#5c0099] px-3 py-1.5 rounded-xl shadow-xs transition-all">
                      <Plus size={14} /> Add Images
                      <input
                        type="file"
                        accept="image/png, image/jpeg, image/jpg, image/webp"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) handleAddEditImages(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>

                {editImages.length === 0 ? (
                  <label className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors group ${
                    isDraggingEditImages
                      ? 'border-[#5c0099] bg-purple-50'
                      : 'border-purple-300 hover:border-[#5c0099] bg-white'
                  }`}>
                    <div className="w-12 h-12 rounded-full bg-purple-50 group-hover:bg-purple-100 text-[#5c0099] flex items-center justify-center transition-colors">
                      <Upload size={22} />
                    </div>
                    <div className="text-center">
                      <span className="text-sm font-bold text-[#5c0099] group-hover:underline">
                        {isDraggingEditImages ? 'Drop images here to upload' : 'Click or drag images to upload'}
                      </span>
                      <p className="text-xs text-gray-500 mt-0.5">Upload 1 to 5 product images (JPG, PNG, WEBP, max 10MB each). Image 1 will be the main cover.</p>
                    </div>
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/jpg, image/webp"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files) handleAddEditImages(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                      {editImages.map((img, idx) => (
                        <div 
                          key={img.id || idx}
                          className={`group relative bg-white rounded-2xl border overflow-hidden flex flex-col shadow-xs transition-all ${
                            idx === 0
                              ? 'border-[#5c0099] ring-2 ring-purple-100'
                              : 'border-gray-200 hover:border-purple-300'
                          }`}
                        >
                          {/* Header Badge */}
                          <div className={`h-9 px-2.5 flex items-center justify-between border-b shrink-0 ${
                            idx === 0
                              ? 'bg-purple-50/80 border-purple-100'
                              : 'bg-gray-50/80 border-gray-100'
                          }`}>
                            {idx === 0 ? (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 bg-[#5c0099] text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
                                <Sparkles size={10} /> Cover
                              </span>
                            ) : (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 bg-gray-200/80 text-gray-700 text-[10px] font-bold px-2 py-0.5 rounded-md">
                                Image {idx + 1}
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => handleRemoveEditImage(idx)}
                              className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 p-1 rounded-md transition-colors cursor-pointer shrink-0"
                              title="Remove Image"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>

                          {/* Thumbnail Image */}
                          <div className="aspect-square w-full p-3 bg-white flex items-center justify-center overflow-hidden">
                            <img 
                              src={img.url} 
                              alt={`Product Preview ${idx + 1}`} 
                              className="w-full h-full object-contain" 
                            />
                          </div>

                          {/* Reorder Buttons Footer */}
                          <div className="h-8 px-2 flex items-center justify-between bg-gray-50/60 border-t border-gray-100 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveEditImage(idx, idx - 1)}
                              className="p-1 text-gray-500 hover:text-[#5c0099] hover:bg-purple-50 rounded disabled:opacity-20 disabled:hover:bg-transparent disabled:hover:text-gray-500 cursor-pointer"
                              title="Move Left (Earlier in Gallery)"
                            >
                              <ChevronLeft size={14} />
                            </button>
                            <span className="text-[10px] font-bold text-gray-400">#{idx + 1}</span>
                            <button
                              type="button"
                              disabled={idx === editImages.length - 1}
                              onClick={() => handleMoveEditImage(idx, idx + 1)}
                              className="p-1 text-gray-500 hover:text-[#5c0099] hover:bg-purple-50 rounded disabled:opacity-20 disabled:hover:bg-transparent disabled:hover:text-gray-500 cursor-pointer"
                              title="Move Right (Later in Gallery)"
                            >
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        </div>
                      ))}

                      {editImages.length < 5 && (
                        <label className="min-h-[180px] h-full rounded-2xl border-2 border-dashed border-purple-200 hover:border-[#5c0099] bg-purple-50/20 hover:bg-purple-50/60 flex flex-col items-center justify-center gap-1.5 p-4 text-center cursor-pointer transition-all group">
                          <div className="w-9 h-9 rounded-full bg-purple-100/80 group-hover:bg-purple-200/80 flex items-center justify-center text-[#5c0099] transition-colors">
                            <Upload size={16} />
                          </div>
                          <span className="text-xs font-bold text-[#5c0099]">Add Photo</span>
                          <span className="text-[10px] text-gray-500 leading-tight">Click or drag &amp; drop ({5 - editImages.length} left)</span>
                          <input
                            type="file"
                            accept="image/png, image/jpeg, image/jpg, image/webp"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files) handleAddEditImages(e.target.files);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>

                    <p className="text-[11px] text-gray-500">
                      <strong className="text-gray-700 font-semibold">Display Order:</strong> <span className="font-medium text-[#5c0099]">Cover (#1)</span> is the primary storefront photo. Use &larr; &rarr; to reorder.
                    </p>
                  </div>
                )}
              </div>

              {/* Specs in Edit Modal */}
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Specifications</label>
                <textarea
                  rows={4}
                  placeholder="Processor, Screen, RAM, Battery details..."
                  value={editDeviceSpecs}
                  onChange={(e) => setEditDeviceSpecs(e.target.value)}
                  className="w-full bg-white text-gray-900 border border-gray-300 rounded-xl p-3 text-sm min-h-[96px] outline-none focus:ring-2 focus:ring-purple-500 placeholder:text-gray-400"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => requestCloseModal('edit_product')}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditing}
                  className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-[#5c0099] hover:bg-[#470077] transition-all disabled:opacity-50 cursor-pointer shadow-md"
                >
                  {isEditing ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {successModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 text-center shadow-2xl animate-in zoom-in-95 flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 size={28} />
            </div>
            <h3 className="font-bold text-lg text-gray-900">{successModalContent.title}</h3>
            <p className="text-xs text-gray-600">{successModalContent.message}</p>
            <button
              onClick={() => setSuccessModalOpen(false)}
              className="mt-2 w-full py-2.5 rounded-xl bg-[#5c0099] hover:bg-[#450073] text-white font-bold text-sm shadow-md transition-colors"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => {
            if (!isDeleting) {
              setDeleteModalOpen(false);
              setProductToDelete(null);
              setProductToDeleteName('');
              setDeleteError(undefined);
            }
          }}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-sm p-6 text-center shadow-2xl border border-rose-100 animate-in zoom-in-95 flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
              <Trash2 size={26} />
            </div>
            <h3 className="font-bold text-lg text-gray-900">Delete Product</h3>
            <p className="text-sm font-semibold text-gray-700">
              Are you sure you want to delete this?
            </p>
            {productToDeleteName && (
              <span className="px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-xs font-bold text-[#5c0099] max-w-full truncate">
                {productToDeleteName}
              </span>
            )}
            <p className="text-xs text-gray-500">
              {isSuperAdmin
                ? 'This will permanently remove the product and all its variants across all branches.'
                : `This will remove the product from ${userBranch || 'your'} branch inventory.`}
            </p>
            {deleteError && <span className="text-xs text-rose-600 font-bold">{deleteError}</span>}
            <div className="flex gap-3 w-full mt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteModalOpen(false);
                  setProductToDelete(null);
                  setProductToDeleteName('');
                  setDeleteError(undefined);
                }}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-sm cursor-pointer border-none transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm cursor-pointer border-none transition-colors disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ========================================================== */}
      {/* BRAND MANAGEMENT MODAL                                    */}
      {/* ========================================================== */}
      {categoriesModalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in overscroll-contain"
          onClick={() => {
            setCategoriesModalOpen(false);
            handleCancelEditCategory();
          }}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-[#5c0099] to-[#3a0066] text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center text-white border border-white/20 shadow-inner">
                  <Layers size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-lg m-0">Brand Management</h3>
                  <p className="text-xs text-white/80 m-0 mt-0.5">Add new device brands to your catalog or edit existing brands</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => {
                  setCategoriesModalOpen(false);
                  handleCancelEditCategory();
                }} 
                className="text-white/80 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-xl transition-all border-none cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden max-sm:overflow-y-auto overscroll-contain p-5 gap-4">
              
              {/* Form: Add or Edit Brand */}
              <div className={`shrink-0 p-4 rounded-2xl border flex flex-col gap-3 transition-colors ${editingCategory ? 'bg-indigo-50/70 border-indigo-300' : 'bg-purple-50/60 border-purple-200'}`}>
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-extrabold text-purple-900 m-0 uppercase tracking-wider flex items-center gap-2">
                    {editingCategory ? <Pencil size={15} className="text-[#5c0099]" /> : <Plus size={16} className="text-[#5c0099]" />}
                    {editingCategory ? `Edit Brand: ${editingCategory.name}` : 'Add New Brand'}
                  </h4>
                  {editingCategory ? (
                    <button
                      type="button"
                      onClick={handleCancelEditCategory}
                      className="text-xs font-bold text-gray-600 hover:text-gray-900 underline bg-transparent border-none p-0 cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  ) : (
                    <span className="text-[11px] text-purple-700 font-semibold">Instantly available in product forms</span>
                  )}
                </div>

                <form onSubmit={handleAddCategory} className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">
                        Brand Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Apple, Samsung, Honor, Vivo..."
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        className="w-full border border-gray-300 rounded-xl p-2.5 text-sm font-bold text-black outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">
                        Brand Logo / Icon <span className="text-gray-400 font-normal">(Optional)</span>
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          setRemoveEditingCatLogo(false);
                          handleCatImageChange(e);
                        }}
                        className="w-full text-xs text-gray-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-purple-100 file:text-purple-700 hover:file:bg-purple-200 cursor-pointer bg-white border border-gray-300 rounded-xl p-1"
                      />
                    </div>
                  </div>

                  {newCatImagePreview && (
                    <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-purple-200 w-fit">
                      <img src={newCatImagePreview} alt="Logo preview" className="w-10 h-10 object-contain rounded-lg bg-gray-50 p-1 border border-gray-100" />
                      <div className="text-xs">
                        <span className="font-bold text-gray-800 block">{editingCategory ? 'Brand Logo' : 'Logo Selected'}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setNewCatImage(null);
                            setNewCatImagePreview(null);
                            if (editingCategory) setRemoveEditingCatLogo(true);
                          }}
                          className="text-[11px] text-red-600 hover:underline font-semibold bg-transparent border-none p-0 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    {editingCategory && (
                      <button
                        type="button"
                        onClick={handleCancelEditCategory}
                        className="px-4 py-2.5 bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs rounded-xl border border-gray-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={isAddingCat || !newCatName.trim()}
                      className="px-6 py-2.5 bg-[#5c0099] hover:bg-[#470077] text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-2 border-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {editingCategory ? <Pencil size={14} /> : <Plus size={16} />}
                      {isAddingCat ? (editingCategory ? 'Saving Changes...' : 'Adding Brand...') : (editingCategory ? 'Save Brand Changes' : 'Save & Register Brand')}
                    </button>
                  </div>
                </form>
              </div>

              {/* Existing Brands Catalog */}
              <div className="flex-1 min-h-0 flex flex-col gap-3">
                <div className="shrink-0 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-gray-100 pb-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-extrabold text-gray-900 m-0 uppercase tracking-wider">
                      Existing Brands Catalog
                    </h4>
                    <span className="bg-purple-100 text-purple-800 text-xs font-bold px-2 py-0.5 rounded-full">
                      {categories.length}
                    </span>
                  </div>

                  <div className="relative w-full sm:w-56">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                    <input
                      type="text"
                      placeholder="Search registered brands..."
                      value={brandSearchTerm}
                      onChange={(e) => setBrandSearchTerm(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-purple-500"
                    />
                  </div>
                </div>

                {categories.length === 0 ? (
                  <div className="text-center py-8 text-gray-400 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                    <Layers size={32} className="mx-auto mb-2 opacity-50" />
                    <p className="text-xs font-bold text-gray-600 m-0">No brands created yet</p>
                    <p className="text-[11px] text-gray-400 m-0 mt-0.5">Use the form above to add your first device brand.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start flex-1 min-h-0 sm:overflow-y-auto overscroll-contain pr-1">
                    {categories
                      .filter(c => !brandSearchTerm.trim() || c.name.toLowerCase().includes(brandSearchTerm.toLowerCase()))
                      .map((cat) => {
                        const isBeingEdited = editingCategory?.id === cat.id;
                        return (
                          <div
                            key={cat.id}
                            className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                              isBeingEdited
                                ? 'bg-purple-50 border-purple-400 ring-1 ring-purple-300'
                                : 'bg-gray-50 hover:bg-purple-50/50 border-gray-200 hover:border-purple-200'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {cat.logoUrl ? (
                                <img src={cat.logoUrl} alt={cat.name} className="w-8 h-8 object-contain rounded-lg bg-white p-1 border border-gray-200 shrink-0" />
                              ) : (
                                <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 font-black text-xs flex items-center justify-center border border-purple-200 shrink-0 uppercase">
                                  {cat.name.slice(0, 2)}
                                </div>
                              )}
                              <div className="truncate">
                                <span className="font-bold text-xs text-gray-900 block truncate">{cat.name}</span>
                                <span className="text-[10px] text-gray-400 font-mono">ID: {cat.id.slice(-6)}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleStartEditCategory(cat)}
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-purple-50 hover:bg-[#5c0099] text-[#5c0099] hover:text-white border border-purple-200 hover:border-[#5c0099] font-bold text-xs transition-all cursor-pointer"
                                title={`Edit brand ${cat.name}`}
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat.id, cat.name, cat.logoUrl)}
                                disabled={isDeletingCats}
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 font-bold text-xs transition-all cursor-pointer disabled:opacity-50"
                                title={`Delete brand ${cat.name}`}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCategoriesModalOpen(false);
                  handleCancelEditCategory();
                }}
                className="px-5 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 cursor-pointer transition-colors shadow-2xs"
              >
                Done
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* BRAND DELETE CONFIRMATION MODAL                            */}
      {/* ========================================================== */}
      {brandToDelete && (
        <div 
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => {
            if (!isDeletingCats) {
              setBrandToDelete(null);
              setBrandDeleteError(null);
            }
          }}
        >
          <div 
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-rose-100 text-center animate-in zoom-in-95 duration-200 flex flex-col items-center gap-4"
            onClick={e => e.stopPropagation()}
          >
            {/* Warning Icon Badge */}
            <div className="w-16 h-16 rounded-full bg-rose-50 border-2 border-rose-200 text-rose-600 flex items-center justify-center shadow-inner">
              <Trash2 size={32} className="text-rose-500 animate-pulse" />
            </div>

            {/* Title & Description */}
            <div className="flex flex-col gap-1.5 w-full">
              <h3 className="text-xl sm:text-2xl font-black text-gray-900 m-0">Delete Brand</h3>
              <p className="text-sm font-semibold text-gray-700 leading-relaxed m-0">
                Are you sure you want to delete this?
              </p>
              <p className="text-xs text-gray-500 m-0">
                This will permanently remove the brand from your catalog.
              </p>
            </div>

            {/* Brand Chip Preview */}
            <div className="flex items-center gap-3 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl w-full justify-center">
              {brandToDelete.logoUrl ? (
                <img 
                  src={brandToDelete.logoUrl} 
                  alt={brandToDelete.name} 
                  className="w-8 h-8 object-contain rounded-xl bg-white p-1 border border-gray-200 shrink-0" 
                />
              ) : (
                <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 font-black text-xs flex items-center justify-center border border-purple-200 shrink-0 uppercase">
                  {brandToDelete.name.slice(0, 2)}
                </div>
              )}
              <div className="text-left truncate max-w-[180px]">
                <span className="font-extrabold text-sm text-gray-900 block truncate">{brandToDelete.name}</span>
                <span className="text-[10px] text-gray-400 font-mono">ID: {brandToDelete.id.slice(-6)}</span>
              </div>
            </div>

            {/* Error Message if deletion failed */}
            {brandDeleteError && (
              <div className="w-full p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold text-center animate-in fade-in">
                {brandDeleteError}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 w-full pt-1">
              <button
                type="button"
                onClick={() => {
                  setBrandToDelete(null);
                  setBrandDeleteError(null);
                }}
                disabled={isDeletingCats}
                className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-extrabold rounded-xl transition-all border border-gray-200 cursor-pointer text-xs sm:text-sm disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBrand}
                disabled={isDeletingCats}
                className="flex-1 py-3 px-4 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl transition-all shadow-md shadow-rose-200 border-none cursor-pointer text-xs sm:text-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {isDeletingCats ? (
                  <>
                    <FadeArc size={16} className="text-white" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  'Delete'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* ADD / EDIT DISCOUNT PRODUCT MODAL                           */}
      {/* ========================================================== */}
      <AddDiscountModal
        isOpen={discountModalOpen}
        onClose={() => requestCloseModal('discount')}
        onSubmit={handleSaveDiscount}
        products={allEligibleProducts.length > 0 ? allEligibleProducts : products}
        categories={categories}
        discountBrandFilter={discountBrandFilter}
        setDiscountBrandFilter={setDiscountBrandFilter}
        discountDeviceId={discountDeviceId}
        setDiscountDeviceId={setDiscountDeviceId}
        discountVariantId={discountVariantId}
        setDiscountVariantId={setDiscountVariantId}
        discountType={discountType}
        setDiscountType={setDiscountType}
        discountValue={discountValue}
        setDiscountValue={setDiscountValue}
        discountStartDate={discountStartDate}
        setDiscountStartDate={setDiscountStartDate}
        discountStartTime={discountStartTime}
        setDiscountStartTime={setDiscountStartTime}
        discountEndDate={discountEndDate}
        setDiscountEndDate={setDiscountEndDate}
        discountEndTime={discountEndTime}
        setDiscountEndTime={setDiscountEndTime}
        discountError={discountError}
        isSavingDiscount={isSavingDiscount}
        isSuperAdmin={isSuperAdmin}
        userBranch={userBranch}
        branches={branches}
        discountBranch={discountBranch}
        setDiscountBranch={setDiscountBranch}
      />

      {/* ========================================================== */}
      {/* ACTIVE & EXPIRED DISCOUNTS MANAGER MODAL                   */}
      {/* ========================================================== */}
      {discountsListModalOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden">
            
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-[#5c0099] to-[#3a0066] text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center text-amber-300 border border-white/20 shadow-inner">
                  <Percent size={20} />
                </div>
                <div>
                  <h3 className="font-black text-lg m-0 flex items-center gap-2">
                    <span>Discounts Management</span>
                    <span className="bg-amber-400 text-black text-[10px] font-black px-2 py-0.5 rounded-full">
                      {discountsList.length} Total
                    </span>
                  </h3>
                  <p className="text-xs text-white/80 m-0 mt-0.5">
                    {isSuperAdmin ? 'View and manage all active, scheduled, and expired product discounts across all branches' : `Managing discounts for ${userBranch} Branch`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setDiscountsListModalOpen(false);
                    handleOpenAddDiscount();
                  }}
                  className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-sm cursor-pointer border-none"
                >
                  <Plus size={14} /> + New Discount
                </button>
                <button 
                  onClick={() => setDiscountsListModalOpen(false)} 
                  className="text-white/80 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-xl transition-all border-none cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="px-6 pt-4 pb-2 border-b border-gray-100 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl">
                {(['ALL', 'ACTIVE', 'SCHEDULED', 'EXPIRED'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setDiscountFilterStatus(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border-none ${
                      discountFilterStatus === tab
                        ? 'bg-[#5c0099] text-white shadow-xs'
                        : 'text-gray-600 hover:bg-white/60'
                    }`}
                  >
                    {tab === 'ALL' ? 'All Discounts' : tab === 'ACTIVE' ? '🔥 Active' : tab === 'SCHEDULED' ? '⏱ Scheduled' : 'Expired'}
                  </button>
                ))}
              </div>

              <button
                onClick={fetchDiscountsList}
                className="text-xs font-bold text-purple-700 hover:underline bg-transparent border-none cursor-pointer"
              >
                🔄 Refresh Discounts
              </button>
            </div>

            {/* Discounts List */}
            <div className="flex-1 overflow-y-auto p-6">
              {isDiscountsLoading ? (
                <div className="py-16 text-center flex flex-col items-center gap-3">
                  <FadeArc className="w-8 h-8 text-[#8b00cc]" />
                  <span className="text-xs text-gray-500 font-bold">Loading discount records...</span>
                </div>
              ) : discountsList.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 rounded-2xl border border-dashed border-gray-200 flex flex-col items-center gap-3">
                  <Percent size={36} className="text-gray-300" />
                  <div>
                    <h4 className="font-bold text-gray-700 text-sm m-0">No Discounted Products Found</h4>
                    <p className="text-xs text-gray-400 m-0 mt-1">Click "+ Add Discount Product" in the toolbar to create limited-time promotional deals.</p>
                  </div>
                  <button
                    onClick={() => {
                      setDiscountsListModalOpen(false);
                      handleOpenAddDiscount();
                    }}
                    className="mt-2 px-4 py-2 bg-[#5c0099] text-white text-xs font-bold rounded-xl hover:bg-[#470077] cursor-pointer border-none"
                  >
                    + Add First Discount
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {discountsList
                    .filter(d => {
                      if (discountFilterStatus === 'ACTIVE') return d.isActive;
                      if (discountFilterStatus === 'SCHEDULED') return d.isScheduled;
                      if (discountFilterStatus === 'EXPIRED') return d.isExpired;
                      return true;
                    })
                    .map((d) => (
                      <div 
                        key={d.id}
                        className="bg-white rounded-2xl p-4 border border-purple-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3 relative overflow-hidden"
                      >
                        <div className="flex items-start gap-3">
                          {d.image ? (
                            <img 
                              src={d.image} 
                              alt={d.deviceName} 
                              className="w-14 h-14 object-cover rounded-xl border border-gray-200 shrink-0 bg-gray-50"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-xl border border-gray-200 bg-purple-50/50 text-purple-600 flex items-center justify-center shrink-0">
                              <Package size={22} />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="font-black text-sm text-gray-900 truncate m-0">{d.deviceName}</h4>
                              {d.isPreOwned && (
                                <span className="bg-amber-100 text-amber-900 text-[9px] font-black px-1.5 py-0.2 rounded-full border border-amber-300 uppercase">
                                  PRE-OWNED
                                </span>
                              )}
                              <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                d.isActive 
                                  ? 'bg-rose-600 text-white animate-pulse' 
                                  : d.isScheduled 
                                    ? 'bg-blue-100 text-blue-800 border border-blue-300' 
                                    : 'bg-gray-100 text-gray-600 border border-gray-300'
                              }`}>
                                {d.status}
                              </span>
                            </div>

                            <span className="text-[11px] text-gray-500 font-medium block mt-0.5">
                              {d.brand} &bull; {d.branch || 'All Branches'}
                            </span>

                            <div className="flex items-baseline gap-2 mt-1.5">
                              <span className="text-xs text-gray-400 line-through">
                                ₱ {Number(d.originalPrice || 0).toLocaleString()}
                              </span>
                              <span className="text-base font-black text-[#bd00ff]">
                                ₱ {Number(d.discountedPrice || 0).toLocaleString()}
                              </span>
                              <span className="text-[11px] font-black text-rose-600 bg-rose-50 px-1.5 py-0.2 rounded">
                                {Math.round(d.discountPercent)}% OFF (&minus;₱{Number(d.discountAmount || 0).toLocaleString()})
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Live Countdown Row */}
                        <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100 flex items-center justify-between text-xs">
                          <span className="text-gray-500 font-semibold text-[11px]">
                            {d.isScheduled ? 'Starts in:' : d.isExpired ? 'Status:' : 'Live Countdown:'}
                          </span>
                          {d.endDate && (
                            <CountdownTimer 
                              targetDate={d.endDate} 
                              format="short" 
                              badgeStyle={true}
                              className="text-xs" 
                            />
                          )}
                        </div>

                        {/* Dates info & Action Buttons */}
                        <div className="flex items-center justify-between pt-1 border-t border-gray-100 text-[10px] text-gray-400">
                          <span>
                            {d.startDate ? new Date(d.startDate).toLocaleDateString() : 'Start'} &rarr; {d.endDate ? new Date(d.endDate).toLocaleDateString() : 'End'}
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                setDiscountsListModalOpen(false);
                                const poolItems = allEligibleProducts.length > 0 ? allEligibleProducts : products;
                                const found = poolItems.find(p => p.id === d.deviceId);
                                handleOpenAddDiscount(found || { id: d.deviceId, name: d.deviceName, price: d.originalPrice, discount: d.discountPercent, isPreOwned: d.isPreOwned });
                              }}
                              className="text-purple-700 hover:underline font-bold bg-transparent border-none cursor-pointer text-xs"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleRemoveDiscount(d.deviceId)}
                              className="text-rose-600 hover:text-rose-800 font-bold bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-200 cursor-pointer transition-colors text-xs"
                              title="Remove discount and restore price"
                            >
                              Remove / Restore
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setDiscountsListModalOpen(false)}
                className="px-5 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 cursor-pointer transition-colors shadow-2xs"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}
      {/* ========================================================== */}
      {/* 9. TERMINATION & UNSAVED CHANGES WARNING MODAL             */}
      {/* ========================================================== */}
      {discardModalState.isOpen && (
        <div 
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setDiscardModalState({ isOpen: false, target: null })}
        >
          <div 
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 sm:p-7 flex flex-col items-center text-center gap-5 border border-rose-100 animate-in zoom-in-95 duration-200"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-full bg-rose-50 border-2 border-rose-200 text-rose-600 flex items-center justify-center shadow-inner">
              <AlertTriangle size={34} className="text-rose-500 animate-pulse" />
            </div>

            <div className="flex flex-col gap-1.5">
              <h3 className="text-xl sm:text-2xl font-black text-gray-900 m-0">Discard Unsaved Changes?</h3>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed m-0">
                Are you sure you want to cancel? If you confirm, all the input fields and details you filled up in this form will be completely cleared and discarded.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full pt-1">
              <button
                type="button"
                onClick={() => setDiscardModalState({ isOpen: false, target: null })}
                className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-extrabold rounded-xl transition-all border border-gray-200 cursor-pointer text-xs sm:text-sm"
              >
                No, Keep Editing
              </button>
              <button
                type="button"
                onClick={handleConfirmDiscard}
                className="flex-1 py-3 px-4 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl transition-all shadow-md border-none cursor-pointer text-xs sm:text-sm"
              >
                Yes, Discard All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 10. INSTALLMENT APPLICATIONS MODAL (SKYRO & HOME CREDIT)   */}
      {/* ========================================================== */}
      {installmentModalOpen && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center p-2.5 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setInstallmentModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col border border-purple-100 animate-in zoom-in-95 duration-200 overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            {/* Unified Brand Header */}
            <div className="px-5 py-4 sm:px-6 sm:py-5 bg-gradient-to-r from-[#5c0099] via-[#7b1fa2] to-[#9b1fe8] text-white flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <FileText size={21} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base sm:text-xl font-black text-white m-0 tracking-tight">
                      Installment Applications
                    </h3>
                    <span className="bg-white/20 text-white border border-white/25 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      Skyro &amp; Home Credit
                    </span>
                    <span className="bg-black/20 text-purple-100 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                      {installmentTotalCount} Total
                    </span>
                  </div>
                  <p className="text-xs text-purple-100/90 m-0 mt-0.5 font-medium truncate">
                    {isSuperAdmin
                      ? 'Global installment requirements monitoring across all branches.'
                      : `Customer installment requirements submitted for ${userBranch} Branch.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fetchInstallmentApplications(installmentCurrentPage)}
                  className="p-2 text-white/85 hover:text-white hover:bg-white/15 rounded-xl transition-colors cursor-pointer border-none bg-transparent"
                  title="Refresh list"
                >
                  <RefreshCw size={18} className={isInstallmentLoading ? "animate-spin" : ""} />
                </button>
                <button
                  type="button"
                  onClick={() => setInstallmentModalOpen(false)}
                  className="p-2 text-white/85 hover:text-white hover:bg-white/15 rounded-xl transition-colors cursor-pointer border-none bg-transparent"
                  title="Close modal"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="px-4 py-3.5 sm:px-6 border-b border-gray-200/80 bg-gray-50/90 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                {/* Search */}
                <div className="flex items-center bg-white border border-gray-200 focus-within:border-[#5c0099] focus-within:ring-2 focus-within:ring-purple-200/50 rounded-xl px-3 py-1.5 shadow-2xs flex-1 sm:max-w-xs transition-all">
                  <Search size={14} className="text-gray-400 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={installmentSearch}
                    onChange={(e) => setInstallmentSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleApplyInstallmentFilters()}
                    placeholder="Search applicant, phone, device..."
                    className="border-none outline-none w-full text-xs font-semibold text-gray-800 bg-transparent placeholder-gray-400"
                  />
                  {installmentSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setInstallmentSearch('');
                        setInstallmentCurrentPage(1);
                        fetchInstallmentApplications(1);
                      }}
                      className="text-gray-400 hover:text-black cursor-pointer bg-transparent border-none"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                {/* Provider Filter */}
                <CustomDropdown
                  value={installmentProviderFilter}
                  onChange={(val) => setInstallmentProviderFilter(val)}
                  options={[
                    { value: 'all', label: 'All Providers' },
                    { value: 'Skyro', label: 'Skyro' },
                    { value: 'Home Credit', label: 'Home Credit' },
                  ]}
                  usePortal
                  size="sm"
                  className="!w-auto min-w-[135px]"
                  buttonClassName="!bg-white !border !border-gray-200 hover:!border-purple-300 !rounded-xl !px-3 !py-1.5 !h-auto !text-xs font-bold [&>div>div>span]:!text-gray-700 shadow-none"
                />

                {/* Status Filter */}
                <CustomDropdown
                  value={installmentStatusFilter}
                  onChange={(val) => setInstallmentStatusFilter(val)}
                  options={[
                    { value: 'all', label: 'All Statuses' },
                    { value: 'Pending', label: 'Pending' },
                    { value: 'Contacted', label: 'Contacted' },
                    { value: 'Approved', label: 'Approved' },
                    { value: 'Declined', label: 'Declined' },
                  ]}
                  usePortal
                  size="sm"
                  className="!w-auto min-w-[135px]"
                  buttonClassName="!bg-white !border !border-gray-200 hover:!border-purple-300 !rounded-xl !px-3 !py-1.5 !h-auto !text-xs font-bold [&>div>div>span]:!text-gray-700 shadow-none"
                />

                {/* Branch Switcher (SUPER ADMIN ONLY) */}
                {isSuperAdmin ? (
                  <CustomDropdown
                    value={installmentBranchFilter}
                    onChange={(val) => setInstallmentBranchFilter(val)}
                    options={[
                      { value: 'all', label: 'All Branches' },
                      { value: 'Tagoloan', label: 'Tagoloan Branch' },
                      { value: 'Villanueva', label: 'Villanueva Branch' },
                      { value: 'Jasaan', label: 'Jasaan Branch' },
                    ]}
                    usePortal
                    size="sm"
                    className="!w-auto min-w-[155px]"
                    buttonClassName="!bg-purple-50 !border !border-purple-200 hover:!border-purple-300 !rounded-xl !px-3 !py-1.5 !h-auto !text-xs font-bold [&>div>div>span]:!text-[#5c0099] shadow-none"
                  />
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200/80 text-xs font-bold text-[#5c0099] whitespace-nowrap">
                    <MapPin size={12} className="shrink-0" />
                    <span>{userBranch} Branch</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleApplyInstallmentFilters}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#5c0099] hover:bg-[#4a007a] text-white font-bold text-xs shadow-xs cursor-pointer border-none transition-colors shrink-0"
              >
                <Filter size={13} />
                <span>Apply Filters</span>
              </button>
            </div>

            {/* Applications Content */}
            <div className="flex-1 p-4 sm:p-5 overflow-y-auto bg-[#faf9fc] flex flex-col gap-3">
              {isInstallmentLoading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-gray-400">
                  <FadeArc className="w-10 h-10 text-[#8b00cc]" />
                  <span className="text-xs font-bold tracking-wider uppercase">Loading applications...</span>
                </div>
              ) : installmentApplications.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-center text-gray-400 bg-white rounded-2xl border border-dashed border-purple-200">
                  <div className="w-14 h-14 rounded-2xl bg-purple-50 text-purple-300 flex items-center justify-center">
                    <FileText size={28} />
                  </div>
                  <h4 className="text-base font-bold text-gray-800 m-0">No Installment Applications Found</h4>
                  <p className="text-xs text-gray-500 m-0 max-w-sm">
                    {isSuperAdmin
                      ? 'No customer installment applications have been submitted for this filter.'
                      : `No customer installment applications have been submitted for ${userBranch} branch yet.`}
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Table View */}
                  <div className="hidden md:block overflow-x-auto rounded-2xl border border-purple-100/90 bg-white shadow-2xs">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-purple-50/70 text-purple-950 font-extrabold text-[10.5px] border-b border-purple-100 uppercase tracking-wider">
                          <th className="py-3.5 px-4 whitespace-nowrap">Applicant</th>
                          <th className="py-3.5 px-3 whitespace-nowrap">Contact Phone</th>
                          <th className="py-3.5 px-4 whitespace-nowrap">Applied Device</th>
                          <th className="py-3.5 px-3 text-center whitespace-nowrap">Provider</th>
                          <th className="py-3.5 px-3 text-center whitespace-nowrap">Branch</th>
                          <th className="py-3.5 px-3 text-center whitespace-nowrap">Valid ID</th>
                          <th className="py-3.5 px-3 text-center whitespace-nowrap">Status</th>
                          <th className="py-3.5 px-4 whitespace-nowrap">Submitted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 font-medium text-gray-800">
                        {installmentApplications.map((app) => {
                          const initials = (app.customerName || 'C')
                            .split(' ')
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((part: string) => part[0]?.toUpperCase())
                            .join('');
                          return (
                            <tr key={app.id} className="hover:bg-purple-50/25 transition-colors">
                              {/* Applicant */}
                              <td
                                className="py-3.5 px-4 cursor-pointer group whitespace-nowrap"
                                onClick={() => setSelectedApplicantDetails(app)}
                                title="Click to view full customer submission details"
                              >
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-full bg-purple-100 text-[#5c0099] font-black text-[11px] flex items-center justify-center shrink-0 border border-purple-200/80">
                                    {initials}
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="font-extrabold text-gray-950 group-hover:text-[#5c0099] transition-colors flex items-center gap-1">
                                      <span>{app.customerName}</span>
                                      <ExternalLink size={11} className="opacity-0 group-hover:opacity-100 text-[#5c0099] transition-opacity shrink-0" />
                                    </span>
                                    <span className="text-[11px] font-semibold text-gray-400">
                                      Age {app.customerAge}
                                    </span>
                                  </div>
                                </div>
                              </td>

                              {/* Contact Phone */}
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <a
                                  href={`tel:${app.customerPhone}`}
                                  className="inline-flex items-center gap-1.5 font-mono text-[11.5px] font-bold text-purple-900 bg-purple-50/60 hover:bg-purple-100/80 border border-purple-100 px-2.5 py-1 rounded-lg transition-colors"
                                  title="Click to call"
                                >
                                  <Phone size={11} className="text-[#5c0099] shrink-0" />
                                  <span>{app.customerPhone}</span>
                                </a>
                              </td>

                              {/* Applied Device */}
                              <td className="py-3.5 px-4 min-w-[160px]">
                                <span className="font-extrabold text-gray-900 leading-snug block" title={app.deviceName}>
                                  {app.deviceName}
                                </span>
                              </td>

                              {/* Provider */}
                              <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-block border ${
                                  app.provider === 'Skyro'
                                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}>
                                  {app.provider}
                                </span>
                              </td>

                              {/* Branch */}
                              <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-50 text-purple-900 border border-purple-200/80">
                                  <MapPin size={11} className="text-[#5c0099] shrink-0" />
                                  <span>{app.branch}</span>
                                </span>
                              </td>

                              {/* Valid ID Image Preview (Front & Back) */}
                              <td className="py-3.5 px-3 text-center">
                                <div className="flex flex-col items-center gap-1">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openValidIdViewer(app.validIdUrl, `${app.customerName}'s Valid ID (Front)`)}
                                      className="group relative w-11 h-11 rounded-xl overflow-hidden border border-purple-200 bg-gray-50 inline-flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-purple-400/50 transition-all"
                                      title="View Front of Valid ID"
                                    >
                                      <img src={app.validIdUrl} alt="Front ID" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                      <span className="absolute bottom-0 inset-x-0 bg-black/65 text-[8px] font-black text-white py-0.5 leading-none">FRONT</span>
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                        <Eye size={14} />
                                      </div>
                                    </button>

                                    {app.validIdBackUrl && (
                                      <button
                                        type="button"
                                        onClick={() => openValidIdViewer(app.validIdBackUrl, `${app.customerName}'s Valid ID (Back)`)}
                                        className="group relative w-11 h-11 rounded-xl overflow-hidden border border-purple-200 bg-gray-50 inline-flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-purple-400/50 transition-all"
                                        title="View Back of Valid ID"
                                      >
                                        <img src={app.validIdBackUrl} alt="Back ID" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                        <span className="absolute bottom-0 inset-x-0 bg-black/65 text-[8px] font-black text-white py-0.5 leading-none">BACK</span>
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                          <Eye size={14} />
                                        </div>
                                      </button>
                                    )}
                                  </div>
                                  {app.notes && (
                                    <span className="text-[10px] font-semibold text-gray-500 max-w-[160px] truncate" title={app.notes}>
                                      {app.notes}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Status Selector */}
                              <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                <CustomDropdown
                                  value={app.status}
                                  disabled={updatingAppId === app.id}
                                  onChange={(val) => handleUpdateAppStatus(app.id, val)}
                                  options={(() => {
                                    const base: DropdownOption[] = [
                                      { value: 'Pending', label: 'Pending', dotColor: 'bg-amber-500' },
                                      { value: 'Contacted', label: 'Contacted', dotColor: 'bg-blue-500' },
                                      { value: 'Approved', label: 'Approved', dotColor: 'bg-emerald-500' },
                                      { value: 'Declined', label: 'Declined', dotColor: 'bg-rose-500' },
                                    ];
                                    return app.status && !base.some(o => o.value === app.status)
                                      ? [{ value: app.status, label: app.status }, ...base]
                                      : base;
                                  })()}
                                  variant="pill"
                                  size="sm"
                                  align="right"
                                  usePortal
                                  className="!w-auto inline-block min-w-[122px]"
                                  buttonClassName={`!text-[11px] !font-black !px-3 !py-1.5 !h-auto !border shadow-none ${
                                    app.status === 'Pending'
                                      ? '!bg-amber-50 hover:!bg-amber-100 !border-amber-200 [&>div>div>span]:!text-amber-800 [&>svg]:!text-amber-600'
                                      : app.status === 'Contacted'
                                        ? '!bg-blue-50 hover:!bg-blue-100 !border-blue-200 [&>div>div>span]:!text-blue-800 [&>svg]:!text-blue-600'
                                        : app.status === 'Approved'
                                          ? '!bg-emerald-50 hover:!bg-emerald-100 !border-emerald-200 [&>div>div>span]:!text-emerald-800 [&>svg]:!text-emerald-600'
                                          : '!bg-rose-50 hover:!bg-rose-100 !border-rose-200 [&>div>div>span]:!text-rose-800 [&>svg]:!text-rose-600'
                                  }`}
                                />
                              </td>

                              {/* Date */}
                              <td className="py-3.5 px-4 text-gray-500 text-[11px] font-semibold whitespace-nowrap">
                                {new Date(app.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card View */}
                  <div className="block md:hidden flex flex-col gap-3">
                    {installmentApplications.map((app) => (
                      <div key={app.id} className="p-4 rounded-2xl bg-white border border-purple-100 shadow-2xs flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className="cursor-pointer group flex-1"
                            onClick={() => setSelectedApplicantDetails(app)}
                            title="Click to view full customer submission details"
                          >
                            <span className="font-black text-sm text-gray-950 group-hover:text-[#5c0099] flex items-center gap-1.5">
                              <span>{app.customerName}</span>
                              <ExternalLink size={12} className="text-[#5c0099] shrink-0" />
                            </span>
                            <span className="text-xs text-gray-400 font-semibold inline-flex items-center gap-1 mt-0.5">
                              <span>Age {app.customerAge}</span>
                              <span>•</span>
                              <MapPin size={11} className="text-[#5c0099]" />
                              <span>{app.branch}</span>
                            </span>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 border ${
                            app.provider === 'Skyro' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}>
                            {app.provider}
                          </span>
                        </div>

                        <div className="p-3 rounded-xl bg-purple-50/40 border border-purple-100 text-xs flex flex-col gap-1.5">
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-gray-500 font-semibold text-[11px]">Device:</span>
                            <span className="font-extrabold text-gray-900 text-right">{app.deviceName}</span>
                          </div>
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-gray-500 font-semibold text-[11px]">Phone:</span>
                            <a href={`tel:${app.customerPhone}`} className="font-mono font-bold text-[#5c0099] underline">
                              {app.customerPhone}
                            </a>
                          </div>
                          {app.notes && (
                            <div className="flex justify-between items-start gap-2">
                              <span className="text-gray-500 font-semibold text-[11px] shrink-0">Details:</span>
                              <span className="font-semibold text-gray-700 text-right text-[11px]">{app.notes}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-100">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedApplicantDetails(app)}
                              className="flex items-center gap-1 text-xs font-bold text-[#5c0099] hover:underline cursor-pointer bg-transparent border-none p-0"
                            >
                              <FileText size={13} />
                              <span>Form</span>
                            </button>
                            <span className="text-gray-300">•</span>
                            <button
                              type="button"
                              onClick={() => openValidIdViewer(app.validIdUrl, `${app.customerName}'s Valid ID (Front)`)}
                              className="flex items-center gap-1 text-xs font-bold text-gray-600 hover:text-[#5c0099] hover:underline cursor-pointer bg-transparent border-none p-0"
                            >
                              <Eye size={13} />
                              <span>Front</span>
                            </button>
                            {app.validIdBackUrl && (
                              <>
                                <span className="text-gray-300">•</span>
                                <button
                                  type="button"
                                  onClick={() => openValidIdViewer(app.validIdBackUrl, `${app.customerName}'s Valid ID (Back)`)}
                                  className="flex items-center gap-1 text-xs font-bold text-[#5c0099] hover:underline cursor-pointer bg-transparent border-none p-0"
                                >
                                  <Eye size={13} />
                                  <span>Back</span>
                                </button>
                              </>
                            )}
                          </div>

                          <CustomDropdown
                            value={app.status}
                            disabled={updatingAppId === app.id}
                            onChange={(val) => handleUpdateAppStatus(app.id, val)}
                            options={(() => {
                              const base: DropdownOption[] = [
                                { value: 'Pending', label: 'Pending', dotColor: 'bg-amber-500' },
                                { value: 'Contacted', label: 'Contacted', dotColor: 'bg-blue-500' },
                                { value: 'Approved', label: 'Approved', dotColor: 'bg-emerald-500' },
                                { value: 'Declined', label: 'Declined', dotColor: 'bg-rose-500' },
                              ];
                              return app.status && !base.some(o => o.value === app.status)
                                ? [{ value: app.status, label: app.status }, ...base]
                                : base;
                            })()}
                            variant="pill"
                            size="sm"
                            align="right"
                            usePortal
                            className="!w-auto min-w-[122px]"
                            buttonClassName={`!text-xs !font-black !px-2.5 !py-1 !h-auto !border shadow-none ${
                              app.status === 'Pending'
                                ? '!bg-amber-50 hover:!bg-amber-100 !border-amber-200 [&>div>div>span]:!text-amber-800 [&>svg]:!text-amber-600'
                                : app.status === 'Contacted'
                                  ? '!bg-blue-50 hover:!bg-blue-100 !border-blue-200 [&>div>div>span]:!text-blue-800 [&>svg]:!text-blue-600'
                                  : app.status === 'Approved'
                                    ? '!bg-emerald-50 hover:!bg-emerald-100 !border-emerald-200 [&>div>div>span]:!text-emerald-800 [&>svg]:!text-emerald-600'
                                    : '!bg-rose-50 hover:!bg-rose-100 !border-rose-200 [&>div>div>span]:!text-rose-800 [&>svg]:!text-rose-600'
                            }`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer with Pagination */}
            <div className="p-3.5 sm:p-4 border-t border-gray-100 bg-gray-50/80 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs font-medium text-gray-500 order-2 sm:order-1 text-center sm:text-left">
                {installmentTotalCount > 0 ? (
                  <>
                    Showing <strong className="text-gray-900">{startInstallmentItem}</strong> to <strong className="text-gray-900">{endInstallmentItem}</strong> of <strong className="text-gray-900">{installmentTotalCount}</strong> applications (6 / page)
                  </>
                ) : (
                  <>Total: <strong className="text-gray-900">0</strong> applications</>
                )}
              </span>

              {/* Pagination Controls */}
              <AppPagination
                currentPage={installmentCurrentPage}
                totalPages={installmentTotalPages}
                onPageChange={(p) => goToInstallmentPage(p)}
                className="order-1 sm:order-2"
              />

              <button
                type="button"
                onClick={() => setInstallmentModalOpen(false)}
                className="px-5 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 cursor-pointer transition-colors shadow-2xs order-3"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Resolution Valid ID Viewer Modal */}
      <DocumentImageLightbox
        isOpen={!!viewingValidIdUrl}
        imageUrl={viewingValidIdUrl}
        title={viewingValidIdTitle}
        downloadFilename={`${(viewingValidIdTitle || 'Valid_ID').replace(/[^a-zA-Z0-9]+/g, '_')}.jpg`}
        onClose={() => setViewingValidIdUrl(null)}
        backLabel="Close Viewer"
      />

      {/* Custom Read-Only Applicant Submission Details Modal */}
      <InstallmentApplicantDetailsModal
        isOpen={!!selectedApplicantDetails}
        applicant={selectedApplicantDetails}
        onClose={() => setSelectedApplicantDetails(null)}
        onStatusChange={(appId, newStatus) => {
          handleUpdateAppStatus(appId, newStatus);
          setSelectedApplicantDetails((prev: any) => prev ? { ...prev, status: newStatus } : null);
        }}
        isUpdatingStatus={updatingAppId === selectedApplicantDetails?.id}
      />
    </div>
  );
}
