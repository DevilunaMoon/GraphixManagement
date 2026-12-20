"use client";

import React, { useState, useEffect, useRef, Fragment } from 'react';
import { 
  Search, Filter, ChevronDown, ChevronUp, Trash2, ChevronLeft, ChevronRight, 
  X, Plus, Pencil, Upload, AlertCircle, AlertTriangle, Trash, CheckCircle2, FileText, FileSpreadsheet,
  History, Smartphone, Building2, Package, Layers, MoreVertical,
  RefreshCw, ArrowRight,
  Image as ImageIcon, Sparkles, Percent, Clock, Tag, Flame, ShoppingCart, ReceiptText,
  Box, Laptop, Tablet, Tv, Speaker, Headphones
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useBranch } from '../../context/BranchContext';
import imageCompression from 'browser-image-compression';
import CountdownTimer from '../../components/Common/CountdownTimer';
import { generateProductInventoryPDF } from '../../lib/inventory-pdf';
import { downloadGraphixExcelReport } from '../../lib/graphix-excel';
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
import CustomDropdown, { DropdownOption } from '../../components/ui/CustomDropdown';
import { AppPagination } from '../../components/ui/pagination';
import { FadeArc } from '../../components/ui/FadeArc';
import AddDiscountModal from '../../components/Common/AddDiscountModal';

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

export default function CashierDevices() {
  const router = useRouter();
  const { styles } = useTheme();
  const { userBranch: contextBranch, userRole } = useBranch();
  const userBranch = contextBranch || 'Tagoloan';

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
  const itemsPerPage = 8;

  // Products Data
  const [products, setProducts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedModelId, setExpandedModelId] = useState<string | null>(null);

  // Categories / Brands
  const [categories, setCategories] = useState<{ id: string, name: string, logoUrl?: string }[]>([]);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatImage, setNewCatImage] = useState<File | null>(null);
  const [newCatImagePreview, setNewCatImagePreview] = useState<string | null>(null);
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [isDeleteCatMode, setIsDeleteCatMode] = useState(false);
  const [selectedCatsToDelete, setSelectedCatsToDelete] = useState<string[]>([]);
  const [isDeletingCats, setIsDeletingCats] = useState(false);

  // Modals & Feedback
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [successModalContent, setSuccessModalContent] = useState({ title: '', message: '' });
  const [errorModalOpen, setErrorModalOpen] = useState(false);
  const [errorModalContent, setErrorModalContent] = useState({ title: '', message: '' });

  // POS Sale Modal State
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [posDevice, setPosDevice] = useState<any | null>(null);
  const [posVariant, setPosVariant] = useState<VariantData | null>(null);
  const [posPaymentType, setPosPaymentType] = useState<'Full' | 'Downpayment'>('Full');
  const [posQuantity, setPosQuantity] = useState(1);
  const [posDownpaymentAmt, setPosDownpaymentAmt] = useState<number>(0);
  const [posCustomerPhone, setPosCustomerPhone] = useState('');
  const [posCustomerNotes, setPosCustomerNotes] = useState('');
  const [posSubmitting, setPosSubmitting] = useState(false);

  // Quick Stock Adjustment Modal State
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustItem, setAdjustItem] = useState<{ device: any, variant?: VariantData } | null>(null);
  const [adjustStockVal, setAdjustStockVal] = useState('');
  const [adjustType, setAdjustType] = useState<'SET' | 'ADD'>('SET');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // History / Movements Modal State
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [movements, setMovements] = useState<any[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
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
  const [isRegisteringImei, setIsRegisteringImei] = useState(false);
  const [imeiError, setImeiError] = useState<string | null>(null);

  // Nested Variant Units & IMEI Drawer State
  const [expandedVariantIds, setExpandedVariantIds] = useState<string[]>([]);
  const [variantUnitsMap, setVariantUnitsMap] = useState<Record<string, any[]>>({});
  const [loadingVariantUnits, setLoadingVariantUnits] = useState<Record<string, boolean>>({});
  const [variantUnitsImeiInput, setVariantUnitsImeiInput] = useState<Record<string, string>>({});
  const [savingUnitStatus, setSavingUnitStatus] = useState<Record<string, 'idle' | 'saving' | 'saved' | 'error'>>({});
  const [unitErrorMessage, setUnitErrorMessage] = useState<Record<string, string>>({});

  // Discount Product Feature States
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [discountDeviceId, setDiscountDeviceId] = useState('');
  const [discountVariantId, setDiscountVariantId] = useState('');
  const [discountBrandFilter, setDiscountBrandFilter] = useState('ALL');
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
  const [isExportingExcel, setIsExportingExcel] = useState(false);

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
    const b = (userBranch || 'Tagoloan').toLowerCase();
    if (b === 'villanueva') return Math.max(0, parseInt(v.villanuevaStock || '0', 10) || 0);
    if (b === 'jasaan') return Math.max(0, parseInt(v.jasaanStock || '0', 10) || 0);
    return Math.max(0, parseInt(v.tagoloanStock || '0', 10) || 0);
  }

  const [addSequenceOffset, setAddSequenceOffset] = useState<number>(0);

  function getVariantStartUnitIndex(variants: typeof addVariants, vIndex: number, baseOffset: number = 0): number {
    let count = baseOffset + 1;
    for (let i = 0; i < vIndex; i++) {
      const v = variants[i];
      if (!v) continue;
      count += getVariantStockCount(v);
    }
    return count;
  }

  // Dynamically resolve next available unit sequence for Cashier Add Product
  useEffect(() => {
    if (!isAddModalOpen) return;
    const targetBranch = userBranch || 'Tagoloan';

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
  }, [isAddModalOpen, newDeviceName, userBranch]);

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
  const [editImages, setEditImages] = useState<{ id: string; type: 'existing' | 'new'; url: string; file?: File }[]>([]);
  const [editDeviceDownpaymentImage, setEditDeviceDownpaymentImage] = useState<File | null>(null);
  const [editDeviceDownpaymentImagePreview, setEditDeviceDownpaymentImagePreview] = useState<string | null>(null);
  const [editVariants, setEditVariants] = useState<any[]>([]);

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

  // Fetch Inventory
  const fetchProducts = () => {
    setIsLoading(true);
    const url = `/api/devices?page=${currentPage}&limit=${itemsPerPage}&search=${encodeURIComponent(searchQuery)}&categoryId=${selectedCategory}&type=${selectedDeviceType}&condition=${selectedCondition}&branch=${encodeURIComponent(userBranch)}&stockStatus=${stockStatusFilter}`;

    fetch(url)
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.devices)) {
          setTotalPages(data.totalPages || 1);
          setProducts(data.devices);
        } else if (Array.isArray(data)) {
          setProducts(data);
        }
      })
      .catch(err => console.error("Error fetching cashier inventory:", err))
      .finally(() => setIsLoading(false));
  };

  const fetchCategories = () => {
    fetch('/api/categories?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setCategories(data);
      })
      .catch(err => console.error("Error fetching categories:", err));
  };

  // Fetch Stock History
  const fetchHistory = (page = historyPage) => {
    setIsHistoryLoading(true);
    fetch(`/api/inventory/history?branch=${encodeURIComponent(userBranch)}&type=${historyTypeFilter}&page=${page}&limit=${HISTORY_ITEMS_PER_PAGE}`)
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
    fetch(`/api/inventory/units?branch=${encodeURIComponent(userBranch)}&status=${unitsStatusFilter}&search=${encodeURIComponent(unitsSearch)}`)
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
      const branchQuery = userBranch ? `&branch=${encodeURIComponent(userBranch)}` : '';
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

  // Fetch Discounts
  const fetchDiscountsList = async () => {
    setIsDiscountsLoading(true);
    try {
      const res = await fetch(`/api/inventory/discount?branch=${encodeURIComponent(userBranch)}&t=${Date.now()}`);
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

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, 300);
    return () => clearTimeout(timer);
  }, [currentPage, searchQuery, selectedCategory, selectedDeviceType, selectedCondition, userBranch, stockStatusFilter]);

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (historyModalOpen) fetchHistory(historyPage);
  }, [historyModalOpen, historyTypeFilter, userBranch, historyPage]);

  useEffect(() => {
    if (unitsModalOpen) fetchUnits();
  }, [unitsModalOpen, unitsStatusFilter, unitsSearch, userBranch]);

  // POS Sale Handlers
  const openPosModal = (device: any, variant?: VariantData) => {
    setPosDevice(device);
    setPosVariant(variant || null);
    setPosPaymentType('Full');
    setPosQuantity(1);
    const basePrice = variant ? Number(variant.price || device.price) : Number(device.price || 0);
    const effectivePrice = device.discount && device.discount > 0 ? Math.round(basePrice * (1 - device.discount / 100)) : basePrice;
    const initialDp = device.downpayment ? parseFloat(device.downpayment) : Math.round(effectivePrice * 0.3);
    setPosDownpaymentAmt(initialDp || 0);
    setPosCustomerPhone('');
    setPosCustomerNotes('');
    setPosModalOpen(true);
  };

  const handlePosSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!posDevice) return;
    setPosSubmitting(true);
    try {
      const itemBasePrice = posVariant ? Number(posVariant.price || posDevice.price) : Number(posDevice.price || 0);
      const effectiveUnitPrice = posDevice.discount && posDevice.discount > 0 ? Math.round(itemBasePrice * (1 - posDevice.discount / 100)) : itemBasePrice;
      const totalPrice = effectiveUnitPrice * posQuantity;
      const dpAmount = posPaymentType === 'Downpayment' ? posDownpaymentAmt : totalPrice;
      const remBal = posPaymentType === 'Downpayment' ? Math.max(0, totalPrice - posDownpaymentAmt) : 0;
      const isSettled = posPaymentType === 'Full' || remBal === 0;

      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: posDevice.id,
          variationId: posVariant?.id || undefined,
          amount: dpAmount,
          quantity: posQuantity,
          paymentType: posPaymentType,
          source: 'POS',
          branch: userBranch,
          downpaymentAmount: posPaymentType === 'Downpayment' ? dpAmount : 0,
          remainingBalance: remBal,
          isSettled: isSettled,
          phoneNumber: posCustomerPhone,
          notes: posCustomerNotes
        })
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to complete POS sale');
      }

      setPosModalOpen(false);
      setSuccessModalContent({
        title: 'POS Checkout Complete!',
        message: posPaymentType === 'Downpayment'
          ? `In-Store Downpayment of ₱${dpAmount.toLocaleString()} recorded for "${posDevice.name}${posVariant ? ` (${posVariant.name})` : ''}". Remaining balance: ₱${remBal.toLocaleString()}.`
          : `Full payment sale of ₱${totalPrice.toLocaleString()} completed for "${posDevice.name}${posVariant ? ` (${posVariant.name})` : ''}".`
      });
      setSuccessModalOpen(true);
      fetchProducts();
    } catch (err: any) {
      setErrorModalContent({ title: 'POS Checkout Error', message: err.message || 'Transaction failed' });
      setErrorModalOpen(true);
    } finally {
      setPosSubmitting(false);
    }
  };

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

    try {
      const res = await fetch(`/api/devices?limit=250&branch=${encodeURIComponent(userBranch)}`);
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
              setDiscountStartDate(formatDateForInput(preselectedProduct.discountStartDate));
            }
            if (preselectedProduct.discountEndDate) {
              setDiscountEndDate(formatDateForInput(preselectedProduct.discountEndDate));
            }
          }
        } else if (list.length > 0) {
          setDiscountDeviceId(list[0].id);
          setDiscountBrandFilter('ALL');
        }
      }
    } catch (e) {
      console.error('Failed to load eligible products for discount:', e);
      if (preselectedProduct) setDiscountDeviceId(preselectedProduct.id);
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
          branch: userBranch,
          discountType,
          discountValue: numVal,
          discountStartDate: startIso.toISOString(),
          discountEndDate: endIso.toISOString()
        })
      });

      if (res.ok) {
        setDiscountModalOpen(false);
        setSuccessModalContent({
          title: 'Discount Applied!',
          message: `Product discount successfully configured and applied for ${userBranch} branch.`
        });
        setSuccessModalOpen(true);
        fetchProducts();
      } else {
        const data = await res.json().catch(() => ({}));
        setDiscountError(data.error || 'Failed to save discount settings.');
      }
    } catch (err: any) {
      setDiscountError(err.message || 'Error occurred while saving discount.');
    } finally {
      setIsSavingDiscount(false);
    }
  };

  const handleRemoveDiscount = async (discountId: string, deviceName: string) => {
    if (!confirm(`Are you sure you want to remove the active discount on "${deviceName}"?`)) return;
    try {
      const res = await fetch(`/api/inventory/discount?id=${encodeURIComponent(discountId)}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchDiscountsList();
        fetchProducts();
        alert('Discount removed successfully.');
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to remove discount.');
      }
    } catch (e) {
      console.error(e);
      alert('Error removing discount.');
    }
  };

  // Quick Stock Adjust / Restock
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
          branch: userBranch,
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
          message: `Stock for ${adjustItem.variant?.productId || adjustItem.device.name} in ${userBranch} has been successfully updated.`
        });
        setSuccessModalOpen(true);
        fetchProducts();
        if (adjustItem.variant?.id) {
          fetchVariantUnits(adjustItem.variant.id, adjustItem.device.id);
        }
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
          branch: userBranch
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

  // Category / Brand Handlers
  const handleCatImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const compressed = await imageCompression(file, { maxSizeMB: 0.5, maxWidthOrHeight: 800, useWebWorker: true });
        setNewCatImage(compressed);
        setNewCatImagePreview(URL.createObjectURL(compressed));
      } catch (err) {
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
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to add brand');
      }
    } catch (err: any) {
      console.error(err);
      alert('Network error while adding brand');
    } finally {
      setIsAddingCat(false);
    }
  };

  const [brandToDelete, setBrandToDelete] = useState<{ id: string; name: string; logoUrl?: string | null } | null>(null);
  const [brandDeleteError, setBrandDeleteError] = useState<string | null>(null);

  const handleDeleteCategory = (catId: string, catName: string, logoUrl?: string | null) => {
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
        if (editingCategory?.id === deletedId) {
          handleCancelEditCategory();
        }
        fetchCategories();
        fetchProducts();
        if (selectedCategory === deletedId) setSelectedCategory('All');
        setSuccessModalContent({ title: 'Brand Deleted', message: `Brand "${deletedName}" has been removed.` });
        setSuccessModalOpen(true);
      } else {
        const data = await res.json().catch(() => ({}));
        setBrandDeleteError(data.error || 'Failed to delete brand. Please try again.');
      }
    } catch (err: any) {
      console.error(err);
      setBrandDeleteError('Network error while deleting brand.');
    } finally {
      setIsDeletingCats(false);
    }
  };

  // Add Product Handlers
  const handleAddProductImages = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const validFiles = fileArray.filter(f => {
      const isImg = f.type.startsWith('image/');
      const isValidSize = f.size <= 10 * 1024 * 1024;
      if (!isImg) alert(`${f.name} is not a valid image format (JPG, PNG, WEBP).`);
      else if (!isValidSize) alert(`${f.name} exceeds the 10MB limit.`);
      return isImg && isValidSize;
    });

    if (validFiles.length === 0) return;
    const remainingSlots = 5 - newDeviceImages.length;
    if (remainingSlots <= 0) {
      alert('You have already added the maximum limit of 5 product images.');
      return;
    }
    const filesToAdd = validFiles.slice(0, remainingSlots);
    const newPreviews = filesToAdd.map(f => URL.createObjectURL(f));
    setNewDeviceImages(prev => [...prev, ...filesToAdd]);
    setNewDeviceImagePreviews(prev => [...prev, ...newPreviews]);
    setAddImageValidationError(false);
  };

  const handleAddEditImages = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const validFiles = fileArray.filter(f => {
      const isImg = f.type.startsWith('image/');
      const isValidSize = f.size <= 10 * 1024 * 1024;
      if (!isImg) alert(`${f.name} is not a valid image format (JPG, PNG, WEBP).`);
      else if (!isValidSize) alert(`${f.name} exceeds the 10MB limit.`);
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

  const handleRemoveAddProductImage = (idx: number) => {
    const previewToRevoke = newDeviceImagePreviews[idx];
    if (previewToRevoke && previewToRevoke.startsWith('blob:')) {
      URL.revokeObjectURL(previewToRevoke);
    }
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

    const normalizedBranch = (userBranch || 'Tagoloan').trim().toLowerCase();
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

    const isEditNonStorageSubmit = isNonStorageDeviceType(editDeviceType);

    // Prevent duplicate option or (RAM + Storage) rows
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

    // Strict IMEI & Color validation for non-accessory phones/devices
    const selectedAddCatName = categories.find((c: any) => c.id === newDeviceCategory)?.name || newDeviceCategory;
    if (!isAccessoryProduct(selectedAddCatName, newDeviceType, newDeviceName) && addVariants.length > 0) {
      const validation = validateRequiredPhoneUnits(addVariants, (v) =>
        normalizedBranch === 'villanueva'
          ? parseInt(v.villanuevaStock || '0', 10) || 0
          : normalizedBranch === 'jasaan'
            ? parseInt(v.jasaanStock || '0', 10) || 0
            : parseInt(v.tagoloanStock || '0', 10) || 0
      );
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
    formData.append('branch', userBranch);

    let totalComputedStock = 0;
    if (addVariants.length > 0) {
      const processedVariants = addVariants.map((v, idx) => {
        const resolvedName = isAddNonStorageSubmit
          ? (v.name?.trim() || 'Standard')
          : formatRamStorageLabel(v.ram, v.storage || v.name);
        const autoProdId = isAddNonStorageSubmit
          ? generateAutoProductId(newDeviceName, resolvedName, newDeviceIsPreOwned)
          : generateAutoProductId(newDeviceName, resolvedName, newDeviceIsPreOwned);
        const tagStock = normalizedBranch === 'tagoloan' ? (parseInt(v.tagoloanStock || '0', 10) || 0) : 0;
        const vilStock = normalizedBranch === 'villanueva' ? (parseInt(v.villanuevaStock || '0', 10) || 0) : 0;
        const jasStock = normalizedBranch === 'jasaan' ? (parseInt(v.jasaanStock || '0', 10) || 0) : 0;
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
          const defaultId = generateUniqueDeviceId(newDeviceName || 'MODEL', userBranch, startIdx + u);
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
          uniqueId: resolvedUniqueIds[0] || generateUniqueDeviceId(newDeviceName, userBranch, startIdx),
          price: v.price || newDevicePrice,
          cost: v.cost || newDeviceCost || newDevicePrice,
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
        setSuccessModalContent({ title: 'Success!', message: `The product has been successfully added to ${userBranch} inventory.` });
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

  // Edit Product Handlers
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

    // Pre-fill saved per-unit Unique ID, IMEI & Color from DeviceUnit records for this branch
    if (prod?.id) {
      const activeBranch = userBranch || 'Tagoloan';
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

  const handleEditProductSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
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

    const isEditNonStorageSubmit = isNonStorageDeviceType(editDeviceType);

    // Prevent duplicate option or (RAM + Storage) rows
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

    const existingImageUrls = editImages.filter(img => img.type === 'existing').map(img => img.url);
    formData.append('existingImages', JSON.stringify(existingImageUrls));

    editImages.filter(img => img.type === 'new' && img.file).forEach(img => {
      formData.append('deviceImages', img.file!);
    });

    if (editDeviceDownpaymentImage) {
      formData.append('deviceDownpaymentImage', editDeviceDownpaymentImage);
    }

    let totalComputedStock = 0;
    if (editVariants.length > 0) {
      const activeBranch = userBranch || 'Tagoloan';
      const processedVariants = editVariants.map((v, idx) => {
        const resolvedName = isEditNonStorageSubmit
          ? (v.name?.trim() || 'Standard')
          : formatRamStorageLabel(v.ram, v.storage || v.name);
        const autoProdId = generateAutoProductId(editDeviceName, resolvedName, editDeviceIsPreOwned);
        const tagStock = parseInt(v.tagoloanStock || '0', 10) || 0;
        const vilStock = parseInt(v.villanuevaStock || '0', 10) || 0;
        const jasStock = parseInt(v.jasaanStock || '0', 10) || 0;
        const varTotal = tagStock + vilStock + jasStock;
        totalComputedStock += varTotal;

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

        const branchUnitsCount = getVariantStockCount(v);
        const startIdx = getVariantStartUnitIndex(editVariants, idx, 0);
        const resolvedUnitDetails: Array<{ id?: string; uniqueId: string; imei: string; color: string }> = [];
        for (let uIdx = 0; uIdx < branchUnitsCount; uIdx++) {
          const d = v.unitDetails?.[uIdx] || {};
          const fallbackUid = generateUniqueDeviceId(editDeviceName || productToEdit.name || 'MODEL', activeBranch, startIdx + uIdx);
          const resolvedUid = (d.uniqueId && d.uniqueId.trim() && !d.uniqueId.startsWith('MODEL-'))
            ? d.uniqueId.trim().toUpperCase()
            : fallbackUid;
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
          unitDetails: resolvedUnitDetails,
          price: v.price || editDevicePrice,
          cost: v.cost || editDeviceCost,
          stock: varTotal,
          tagoloanStock: tagStock,
          villanuevaStock: vilStock,
          jasaanStock: jasStock
        };
      });

      formData.append('branch', activeBranch);
      formData.append('variations', JSON.stringify(processedVariants));
      formData.append('deviceStocks', totalComputedStock.toString());
    }

    try {
      const res = await fetch(`/api/devices/${productToEdit.id}`, { method: 'PUT', body: formData });
      if (res.ok) {
        fetchProducts();
        setIsEditModalOpen(false);
        setSuccessModalContent({ title: 'Product Updated', message: `Product "${editDeviceName}" has been successfully updated.` });
        setSuccessModalOpen(true);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to update product');
      }
    } catch (err) {
      console.error(err);
      alert('An error occurred while updating the product');
    } finally {
      setIsEditing(false);
    }
  };

  // Delete Product
  const handleDeleteProduct = async () => {
    if (!productToDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/devices/${productToDelete}`, { method: 'DELETE' });
      if (res.ok) {
        setDeleteModalOpen(false);
        setProductToDelete(null);
        fetchProducts();
        setSuccessModalContent({ title: 'Product Deleted', message: 'The product and its associated variants have been removed.' });
        setSuccessModalOpen(true);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to delete product');
      }
    } catch (e) {
      console.error(e);
      alert('Error deleting product');
    } finally {
      setIsDeleting(false);
    }
  };

  // PDF Export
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
      let url = `/api/devices?branch=${encodeURIComponent(userBranch)}&limit=1000`;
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

      await generateProductInventoryPDF({
        devices: allDevices,
        branch: userBranch,
        userRole: userRole || 'Cashier',
        conditionFilter: selectedCondition,
        searchQuery: searchQuery,
        categoryFilter: targetBrandName || targetBrandId,
        brandName: targetBrandName
      });
    } catch (e) {
      console.error("Failed to export Product Inventory PDF", e);
      alert("Failed to export Product Inventory PDF");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Branded Excel (.xlsx) Export
  const downloadExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      const res = await fetch(`/api/devices?branch=${encodeURIComponent(userBranch)}&limit=1000`);
      const data = await res.json();
      const allDevices = Array.isArray(data.devices) ? data.devices : (Array.isArray(data) ? data : []);

      const branchLabel = userBranch || 'Tagoloan';
      const rows: Array<Record<string, unknown>> = [];
      let lowOrOutCount = 0;

      allDevices.forEach((d: any) => {
        const condition = d.isPreOwned ? 'Pre-Owned' : 'Brand New';
        const discount = Number(d.discount || 0);

        if (d.variations && d.variations.length > 0) {
          d.variations.forEach((v: any, vIdx: number) => {
            const prodId = v.productId || generateAutoProductId(d.name, v.name);
            const uniqueId = v.uniqueId || generateUniqueDeviceId(d.name, branchLabel, vIdx + 1);
            const { color, storage } = parseUnitDetails(d.name, v);
            const vStock = Number(v.stock ?? 0);
            const vPrice = Number(v.price || d.price || 0);
            const vCost = Number(v.cost || d.cost || 0);
            if (vStock <= 3) lowOrOutCount++;

            rows.push({
              model: d.name || 'Device',
              productId: prodId,
              uniqueId,
              color: color || '—',
              storage: storage || 'Standard',
              condition,
              stock: vStock,
              price: vPrice,
              discount,
              cost: vCost,
              retailValue: vStock * vPrice,
            });
          });
        } else {
          const prodId = generateAutoProductId(d.name, 'STD');
          const uniqueId = generateUniqueDeviceId(d.name, branchLabel, 1);
          const stock = Number(d.stock || 0);
          const price = Number(d.price || 0);
          const cost = Number(d.cost || 0);
          if (stock <= 3) lowOrOutCount++;

          rows.push({
            model: d.name || 'Device',
            productId: prodId,
            uniqueId,
            color: '—',
            storage: 'Standard',
            condition,
            stock,
            price,
            discount,
            cost,
            retailValue: stock * price,
          });
        }
      });

      const safeBranch = branchLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
      const dateTag = new Date().toISOString().split('T')[0];

      await downloadGraphixExcelReport({
        reportTitle: 'Branch Inventory Report',
        sheetName: 'Inventory',
        sectionTitle: `${branchLabel.toUpperCase()} INVENTORY STOCK & VALUATION`,
        scopeLabel: `${branchLabel} Branch`,
        filterSummary: `Models Loaded: ${allDevices.length}  •  Variants / SKUs: ${rows.length}`,
        fileName: `Graphix_${safeBranch}_Inventory_Report_${dateTag}.xlsx`,
        kpis: [
          { label: 'TOTAL VARIANTS / SKUS', value: rows.length, format: 'number', color: 'FF111827' },
          { label: 'TOTAL STOCK UNITS', value: 0, formulaSumColumnKey: 'stock', format: 'number', color: 'FF6B21A8' },
          { label: 'ESTIMATED RETAIL VALUE', value: 0, formulaSumColumnKey: 'retailValue', format: 'currency', color: 'FF047857' },
          {
            label: 'LOW / OUT OF STOCK (<=3)',
            value: lowOrOutCount,
            format: 'number',
            color: lowOrOutCount > 0 ? 'FFB45309' : 'FF047857',
          },
        ],
        columns: [
          { key: 'model', header: 'Product Model', width: 26, type: 'bold' },
          { key: 'productId', header: 'Product ID', width: 20, type: 'textId' },
          { key: 'uniqueId', header: 'Unique ID', width: 20, type: 'textId' },
          { key: 'color', header: 'Color', width: 15, type: 'text', align: 'center' },
          { key: 'storage', header: 'Internal Storage', width: 17, type: 'text', align: 'center' },
          { key: 'condition', header: 'Condition', width: 14, type: 'badge' },
          { key: 'stock', header: `${branchLabel} Stock`, width: 15, type: 'stock', sumInFooter: true },
          { key: 'price', header: 'Unit Price (PHP)', width: 17, type: 'currency' },
          { key: 'discount', header: 'Discount (%)', width: 13, type: 'percent' },
          { key: 'cost', header: 'Unit Cost (PHP)', width: 17, type: 'currency' },
          { key: 'retailValue', header: 'Stock Retail Value (PHP)', width: 22, type: 'currency', sumInFooter: true, highlightTotal: true },
        ],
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
      {/* Top Header & Assigned Branch Bar */}
      <div className="flex flex-wrap justify-between items-center gap-4 bg-white/95 backdrop-blur-md p-4 sm:p-5 rounded-2xl border-2 border-purple-500/20 shadow-sm">
        <div className="flex flex-col">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            <h2 className="text-xl sm:text-[1.6rem] font-bold text-[#111] tracking-tight">Multi-Branch Inventory</h2>
            <span className="bg-blue-100 text-blue-700 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider border border-blue-200 flex items-center gap-1.5">
              <Building2 size={14} /> {userBranch.toUpperCase()} BRANCH CASHIER
            </span>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Organized by Product Name/Model with internal storage units and live stock tracking for {userBranch} branch.
          </p>
        </div>

        {/* Action Buttons Bar */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-2 bg-gray-100 border border-gray-300 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-gray-700">
            <Building2 size={16} className="text-blue-600 shrink-0" />
            <span>Assigned Branch: <strong className="text-blue-700">{userBranch}</strong></span>
          </div>

          {/* Stock Movement History Button */}
          <button
            onClick={() => setHistoryModalOpen(true)}
            className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 px-3.5 py-2 rounded-xl font-bold transition-colors text-xs sm:text-sm border border-gray-300 cursor-pointer"
            title="View stock movement history for assigned branch"
          >
            <History size={15} className="text-purple-600" />
            <span>Stock History</span>
          </button>
        </div>
      </div>

      {/* Filter & Action Controls Bar */}
      <div className="flex flex-col gap-3 w-full">
        {/* Row 1: Search & Stock Status */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 w-full">
          {/* Search */}
          <div className={`flex items-center bg-white border-2 ${styles.borderMain} rounded-full px-4 py-2 w-full sm:min-w-[280px] shadow-sm flex-1`}>
            <Search className={`${styles.textActive} w-4 h-4 mr-2 shrink-0`} />
            <input 
              type="text" 
              placeholder="Search Model, Storage, Specs..." 
              value={searchQuery} 
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }} 
              className="border-none outline-none w-full text-xs sm:text-sm text-[#111] bg-transparent placeholder-gray-400 font-medium" 
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="text-gray-400 hover:text-black cursor-pointer">
                <X size={15} />
              </button>
            )}
          </div>

          {/* Stock Status Filter Pills */}
          <div className="flex items-center bg-white border border-gray-200 rounded-full p-1 shadow-sm gap-1 shrink-0 overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [-ms-overflow-style:none]">
            <button
              onClick={() => { setStockStatusFilter('all'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer shrink-0 ${stockStatusFilter === 'all' ? 'bg-[#5c0099] text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              All Stock
            </button>
            <button
              onClick={() => { setStockStatusFilter('low'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shrink-0 ${stockStatusFilter === 'low' ? 'bg-amber-500 text-white' : 'text-amber-700 hover:bg-amber-50'}`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-400"></span> Low Stock (&lt;5)
            </button>
            <button
              onClick={() => { setStockStatusFilter('out'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shrink-0 ${stockStatusFilter === 'out' ? 'bg-rose-600 text-white' : 'text-rose-700 hover:bg-rose-50'}`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-400"></span> Out of Stock (0)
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
              onChange={(val) => { setSelectedCategory(val); setCurrentPage(1); }}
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
              onChange={(val) => { setSelectedDeviceType(val); setCurrentPage(1); }}
              options={DEVICE_TYPE_OPTIONS}
              variant="pill"
              size="sm"
              buttonClassName={`bg-white border-2 ${styles.borderMain} text-xs sm:text-sm font-semibold ${styles.textActive} shadow-sm px-3.5 py-1.5 sm:px-4 sm:py-2 h-auto`}
            />

            {/* Condition Filter Dropdown */}
            <CustomDropdown
              value={selectedCondition}
              onChange={(val) => { setSelectedCondition(val as any); setCurrentPage(1); }}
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
                  className={`flex items-center gap-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 px-3 py-1.5 rounded-full font-bold text-xs border border-rose-200 transition-all shadow-sm cursor-pointer disabled:opacity-50 ${isPdfMenuOpen ? 'ring-2 ring-rose-400 bg-rose-100' : ''}`}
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
                className="flex items-center gap-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-3 py-1.5 rounded-full font-bold text-xs border border-emerald-200 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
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
              className="flex items-center gap-1 bg-purple-100 hover:bg-purple-200 text-[#5c0099] px-3.5 py-1.5 rounded-full font-bold text-xs shadow-xs transition-all cursor-pointer border border-purple-200 shrink-0"
              title="Add & Manage Brands"
            >
              <Plus size={14} />
              <span>Add Brand</span>
            </button>

            {/* Add Product Button */}
            <button 
              onClick={() => setIsAddModalOpen(true)} 
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-[#5c0099] hover:bg-[#470077] text-white px-3.5 sm:px-4 py-1.5 rounded-full font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer whitespace-nowrap active:scale-95"
            >
              <Plus size={16} />
              <span>Add Product</span>
            </button>

            {/* Add Discount Product Button */}
            <button 
              onClick={() => handleOpenAddDiscount()} 
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white px-3.5 sm:px-4 py-1.5 rounded-full font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer border border-purple-400/40 whitespace-nowrap active:scale-95"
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
        {/* Desktop View Table (hidden on mobile) */}
        <div className="hidden md:block w-full overflow-x-auto rounded-2xl">
          <table className="w-full border-collapse text-left min-w-[750px]">
            <thead>
              <tr className="bg-purple-50/70 text-gray-700 text-xs uppercase tracking-wider font-bold border-b border-purple-200/50">
                <th className="py-4 px-6">Product Model</th>
                <th className="py-4 px-4 text-center">Units Count</th>
                <th className="py-4 px-4 text-center">{userBranch} Stock</th>
                <th className="py-4 px-4 text-center">Active Branch Stock</th>
                <th className="py-4 px-4 text-center">Base Price</th>
                <th className="py-4 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <FadeArc className="w-10 h-10 text-[#5c0099]" />
                      <span className="text-gray-500 font-semibold animate-pulse">Loading cashier inventory...</span>
                    </div>
                  </td>
                </tr>
              ) : products.length > 0 ? (
                products.map((prod) => {
                  const isExpanded = expandedModelId === prod.id;
                  const variants: VariantData[] = prod.variations || [];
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

                  const assignedStock = userBranch.toLowerCase() === 'villanueva'
                    ? (prod.villanuevaStock || 0)
                    : userBranch.toLowerCase() === 'jasaan'
                    ? (prod.jasaanStock || 0)
                    : (prod.tagoloanStock || 0);

                  return (
                    <React.Fragment key={prod.id}>
                      {/* Parent Model Row */}
                      <tr 
                        onClick={() => setExpandedModelId(isExpanded ? null : prod.id)}
                        className={`hover:bg-purple-50/40 transition-colors cursor-pointer ${isExpanded ? 'bg-purple-50/60 font-semibold' : ''}`}
                      >
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <button className="text-purple-700 hover:text-purple-900 transition-transform">
                              {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                            </button>
                            <div className="w-12 h-12 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center shrink-0">
                              {prod.image || (prod.images && prod.images[0]) ? (
                                <img src={prod.image || prod.images[0]} alt={prod.name} className="w-full h-full object-cover" />
                              ) : (
                                <ImageIcon size={20} className="text-gray-400" />
                              )}
                            </div>
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-gray-900 text-sm md:text-base">{prod.name}</span>
                                {isNewlyAdded && (
                                  <span className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-xs uppercase tracking-wider inline-flex items-center gap-1">
                                    <Sparkles size={10} className="text-amber-300" /> NEW
                                  </span>
                                )}
                                {isDiscountActive && (
                                  <span className="bg-rose-100 text-rose-700 text-[10px] font-black px-2 py-0.5 rounded-full border border-rose-300 flex items-center gap-1 uppercase tracking-wider">
                                    <Percent size={11} /> DISCOUNT ({prod.discount}% OFF)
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
                              <div className="flex items-center gap-2 mt-0.5">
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
                                      setProductToDelete(prod.id);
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

                      {/* Expandable Storage Variants Sub-Table */}
                      {isExpanded && (
                        <tr className="bg-purple-50/30 border-b-2 border-purple-200/40">
                          <td colSpan={6} className="p-4 sm:p-6">
                            <div className="bg-white rounded-xl border border-purple-200 p-4 shadow-sm flex flex-col gap-3">
                              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                                <div className="flex items-center gap-2">
                                  <Layers size={18} className="text-[#5c0099]" />
                                  <h4 className="font-bold text-gray-900 text-sm uppercase tracking-wide flex items-center gap-2 flex-wrap">
                                    <span>{prod.name} – Storage Variants & {userBranch} Branch Inventory</span>
                                    {prod.isPreOwned && (
                                      <span className="bg-amber-100 text-amber-900 text-[10px] font-black px-2 py-0.5 rounded-full border border-amber-300 uppercase tracking-wider">
                                        PRE-OWNED
                                      </span>
                                    )}
                                  </h4>
                                </div>
                                <span className="text-xs text-gray-500">Quickly adjust stock or manage variant</span>
                              </div>

                              {variants.length > 0 ? (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-xs text-left">
                                    <thead>
                                      <tr className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
                                        <th className="py-2.5 px-3">Unit</th>
                                        <th className="py-2.5 px-3">Product ID</th>
                                        <th className="py-2.5 px-3">Internal Storage</th>
                                        <th className="py-2.5 px-3 text-center">{userBranch} Stock</th>
                                        <th className="py-2.5 px-3 text-center">Active Branch Stock</th>
                                        <th className="py-2.5 px-3 text-right">Price</th>
                                        <th className="py-2.5 px-3 text-right">Actions</th>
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
                                              <td className="py-2.5 px-3 text-right font-extrabold text-[#5c0099] whitespace-nowrap">
                                                ₱{Number(v.price || prod.price).toLocaleString()}
                                              </td>
                                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                  <button
                                                    onClick={() => {
                                                      setAdjustItem({ device: prod, variant: v });
                                                      setAdjustStockVal(String(vBranchStock));
                                                      setAdjustModalOpen(true);
                                                    }}
                                                    className="bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold px-2.5 py-1 rounded text-xs transition-colors cursor-pointer"
                                                    title="Quick Adjust Stock"
                                                  >
                                                    Adjust Stock
                                                  </button>
                                                </div>
                                              </td>
                                            </tr>

                                            {/* Collapsible Nested Units & IMEI Management Drawer */}
                                            {isVarExpanded && (
                                              <tr className="bg-purple-50/40 border-b-2 border-purple-200/50">
                                                <td colSpan={7} className="p-3 sm:p-4">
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
                                                            View registered Unique IDs and hardware IMEIs for {userBranch} Branch.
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
                                                        <FadeArc size={14} className="text-[#5c0099]" />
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
                                                      <div className="py-6 text-center text-xs text-gray-500 bg-gray-50/50 rounded-lg border border-dashed border-gray-200">
                                                        No individual unit records tracked yet for this variant.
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
                                <p className="text-gray-500 text-xs italic py-2">No individual units created. This item uses standard single inventory.</p>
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
                  <td colSpan={6} className="py-16 text-center">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="text-gray-400 w-12 h-12" />
                      <span className="text-gray-600 font-bold text-base">No inventory products found</span>
                      <span className="text-gray-400 text-xs">Try adjusting your search or filters.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile View: Zero-Scrolling Adaptive Inventory Cards */}
        <div className="block md:hidden">
          {isLoading ? (
            <div className="py-16 text-center flex flex-col items-center justify-center gap-3">
              <FadeArc className="w-10 h-10 text-[#5c0099]" />
              <span className="text-gray-500 font-semibold animate-pulse text-sm">Loading cashier inventory...</span>
            </div>
          ) : products.length > 0 ? (
            <div className="divide-y divide-purple-100/80">
              {products.map((prod) => {
                const isExpanded = expandedModelId === prod.id;
                const variants: VariantData[] = prod.variations || [];
                const now = new Date();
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

                const assignedStock = userBranch.toLowerCase() === 'villanueva'
                  ? (prod.villanuevaStock || 0)
                  : userBranch.toLowerCase() === 'jasaan'
                  ? (prod.jasaanStock || 0)
                  : (prod.tagoloanStock || 0);

                const mobileMenuKey = `mob-${prod.id}`;

                return (
                  <div key={mobileMenuKey} className="p-3.5 sm:p-4 hover:bg-purple-50/20 transition-colors">
                    {/* Top row: Image + Info + 3-Dot Actions */}
                    <div className="flex items-start gap-3">
                      {/* Product Image */}
                      <div className="w-12 h-12 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center shrink-0 mt-0.5">
                        {prod.image || (prod.images && prod.images[0]) ? (
                          <img src={prod.image || prod.images[0]} alt={prod.name} className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon size={20} className="text-gray-400" />
                        )}
                      </div>

                      {/* Info & Badges */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-bold text-gray-900 text-sm leading-tight line-clamp-2">
                            {prod.name}
                          </h4>

                          {/* 3-Dot Action Button */}
                          <div className="relative shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveActionMenuId(activeActionMenuId === mobileMenuKey ? null : mobileMenuKey);
                              }}
                              className={`p-1.5 rounded-lg transition-all cursor-pointer border ${
                                activeActionMenuId === mobileMenuKey
                                  ? 'bg-[#bd00ff] text-white border-[#bd00ff] shadow-sm'
                                  : 'text-gray-500 hover:text-purple-900 hover:bg-purple-50 border-gray-200'
                              }`}
                              title="Product Actions"
                            >
                              <MoreVertical size={16} />
                            </button>

                            {activeActionMenuId === mobileMenuKey && (
                              <>
                                <div 
                                  className="fixed inset-0 z-40" 
                                  onClick={(e) => { e.stopPropagation(); setActiveActionMenuId(null); }} 
                                />
                                <div className="absolute right-0 top-full mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-purple-200 py-1.5 z-50 animate-in fade-in zoom-in-95 text-left">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      handleEditClick(prod);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs font-bold text-gray-700 hover:bg-purple-50 hover:text-[#5c0099] flex items-center gap-2 transition-colors cursor-pointer border-none bg-transparent"
                                  >
                                    <Pencil size={14} className="text-purple-600" />
                                    <span>Edit Product</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      handleOpenAddDiscount(prod);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs font-bold text-gray-700 hover:bg-purple-50 hover:text-[#5c0099] flex items-center gap-2 transition-colors cursor-pointer border-none bg-transparent"
                                  >
                                    <Percent size={14} className="text-rose-600" />
                                    <span>{prod.discount && prod.discount > 0 ? 'Manage Discount' : 'Add/Edit Discount'}</span>
                                  </button>

                                  <div className="my-1 border-t border-gray-100" />

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      setProductToDelete(prod.id);
                                      setDeleteModalOpen(true);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 flex items-center gap-2 transition-colors cursor-pointer border-none bg-transparent"
                                  >
                                    <Trash2 size={14} />
                                    <span>Delete Product</span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Badges row */}
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="text-[11px] text-gray-500 font-medium">
                            {prod.category?.name || prod.type || 'Product'}
                          </span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${prod.isPreOwned ? 'text-amber-700 bg-amber-50 border border-amber-200' : 'text-emerald-700 bg-emerald-50 border border-emerald-200'}`}>
                            {prod.isPreOwned ? 'Pre-Owned' : 'New'}
                          </span>
                          {isDiscountActive && (
                            <span className="bg-rose-100 text-rose-700 text-[10px] font-black px-1.5 py-0.5 rounded-full border border-rose-300 flex items-center gap-0.5 uppercase tracking-wider">
                              <Percent size={10} /> {prod.discount}% OFF
                            </span>
                          )}
                          {isDiscountScheduled && (
                            <span className="bg-blue-100 text-blue-800 text-[9px] font-black px-1.5 py-0.5 rounded-full border border-blue-300 uppercase">
                              Scheduled Discount
                            </span>
                          )}
                          {isDiscountExpired && (
                            <span className="bg-gray-100 text-gray-600 text-[9px] font-bold px-1.5 py-0.5 rounded-full border border-gray-300 uppercase">
                              Expired Discount
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Stock & Price Row */}
                    <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-gray-500 font-medium">{userBranch}:</span>
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${assignedStock > 0 ? (assignedStock < 5 ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-emerald-100 text-emerald-800 border border-emerald-200') : 'bg-rose-100 text-rose-700 border border-rose-200'}`}>
                          {assignedStock > 0 ? `${assignedStock} pcs in stock` : 'Out of Stock'}
                        </span>
                      </div>

                      {/* Price */}
                      <div className="text-right">
                        {isDiscountActive ? (
                          <div className="flex flex-col items-end">
                            <span className="text-[10px] text-gray-400 line-through">₱ {Number(prod.price || 0).toLocaleString()}</span>
                            <span className="text-[#bd00ff] font-black text-sm">
                              ₱ {Math.round(prod.price * (1 - prod.discount / 100)).toLocaleString()}
                            </span>
                          </div>
                        ) : (
                          <span className="font-bold text-gray-900 text-sm">₱ {Number(prod.price || 0).toLocaleString()}</span>
                        )}
                      </div>
                    </div>

                    {/* Units Toggle Button */}
                    {variants.length > 0 ? (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() => setExpandedModelId(isExpanded ? null : prod.id)}
                          className="w-full flex items-center justify-between bg-purple-50 hover:bg-purple-100/80 text-[#5c0099] px-3 py-2 rounded-xl text-xs font-bold transition-all border border-purple-200/70 cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5">
                            <Layers size={14} className="text-purple-600" />
                            <span>{variants.length} Unit Variants</span>
                          </span>
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-purple-700">
                            {isExpanded ? 'Hide Details' : 'View Units'}
                            {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                          </span>
                        </button>

                        {/* Expandable Variants Cards List */}
                        {isExpanded && (
                          <div className="mt-2 space-y-2 bg-purple-50/40 rounded-xl p-2.5 border border-purple-200/60 animate-in fade-in">
                            <div className="text-[11px] font-bold text-gray-700 flex items-center justify-between">
                              <span className="uppercase tracking-wide text-purple-900">{userBranch} Branch Units</span>
                              <span className="text-[10px] text-gray-500 font-normal">Tap to adjust stock</span>
                            </div>

                            {variants.map((v, vIdx) => {
                              const vBranchStock = userBranch.toLowerCase() === 'villanueva'
                                ? (v.villanuevaStock ?? (v.branchStocks?.Villanueva || 0))
                                : userBranch.toLowerCase() === 'jasaan'
                                ? (v.jasaanStock ?? (v.branchStocks?.Jasaan || 0))
                                : (v.tagoloanStock ?? (v.branchStocks?.Tagoloan || 0));

                              const { unitLabel, color, storage } = parseUnitDetails(prod.name, v);
                              const displayProdId = v.productId || generateAutoProductId(prod.name, v.name);

                              return (
                                <div key={v.id || vIdx} className="bg-white rounded-lg p-2.5 border border-purple-100 shadow-xs flex flex-col gap-2">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="font-bold text-gray-900 text-xs leading-snug">{unitLabel}</div>
                                      <span className="inline-block text-[10px] font-mono text-[#5c0099] bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200 mt-0.5">
                                        {displayProdId}
                                      </span>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="font-bold text-xs text-[#5c0099]">
                                        ₱ {Number(v.price || prod.price).toLocaleString()}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-gray-100">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {color !== '—' && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-800 border border-gray-200">
                                          <span 
                                            className="w-2 h-2 rounded-full border border-black/20 shrink-0" 
                                            style={{ 
                                              backgroundColor: color.toLowerCase() === 'black' ? '#111' 
                                                : color.toLowerCase() === 'white' ? '#fff' 
                                                : color.toLowerCase() === 'red' ? '#ef4444' 
                                                : color.toLowerCase() === 'blue' ? '#3b82f6' 
                                                : color.toLowerCase() === 'green' ? '#10b981' 
                                                : color.toLowerCase() === 'gold' ? '#eab308' 
                                                : color.toLowerCase() === 'silver' ? '#94a3b8' 
                                                : color.toLowerCase() === 'purple' ? '#a855f7' 
                                                : '#8b5cf6' 
                                            }} 
                                          />
                                          {color}
                                        </span>
                                      )}
                                      {storage !== '—' && (
                                        <span className="bg-purple-100 text-purple-800 font-bold px-1.5 py-0.5 rounded text-[10px] border border-purple-200">
                                          {storage}
                                        </span>
                                      )}
                                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${vBranchStock > 0 ? 'text-emerald-700 bg-emerald-50 border border-emerald-200' : 'text-rose-600 bg-rose-50 border border-rose-200'}`}>
                                        {vBranchStock > 0 ? `${vBranchStock} pcs` : '0 pcs'}
                                      </span>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAdjustItem({ device: prod, variant: v });
                                        setAdjustStockVal(String(vBranchStock));
                                        setAdjustModalOpen(true);
                                      }}
                                      className="bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold px-2.5 py-1 rounded text-[11px] transition-colors cursor-pointer shrink-0 border border-purple-200"
                                      title="Quick Adjust Stock"
                                    >
                                      Adjust Stock
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-2 text-[11px] text-gray-400 italic">
                        Standard inventory (no individual unit variants)
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center flex flex-col items-center justify-center gap-2 px-4">
              <AlertCircle className="text-gray-400 w-10 h-10" />
              <span className="text-gray-700 font-bold text-sm">No inventory products found</span>
              <span className="text-gray-400 text-xs">Try adjusting your search or filters.</span>
            </div>
          )}
        </div>

        {/* Pagination Bar */}
        <div className="flex flex-wrap items-center justify-between p-3.5 sm:p-4 bg-gray-50/80 border-t border-gray-100 gap-2">
          <span className="text-xs font-semibold text-gray-500">
            Page {currentPage} of {totalPages}
          </span>
          <AppPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={(p) => setCurrentPage(p)}
          />
        </div>
      </div>

      {/* ========================================================== */}
      {/* 1. POS IN-STORE SALE MODAL                                */}
      {/* ========================================================== */}
      {posModalOpen && posDevice && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <ShoppingCart size={22} />
                <h3 className="font-bold text-lg">POS In-Store Sale</h3>
              </div>
              <button onClick={() => setPosModalOpen(false)} className="text-white/80 hover:text-white cursor-pointer">
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handlePosSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4 text-left">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-3">
                <div className="w-12 h-12 bg-white rounded-lg border border-emerald-200 flex items-center justify-center overflow-hidden shrink-0">
                  {posDevice.image || (posDevice.images && posDevice.images[0]) ? (
                    <img src={posDevice.image || posDevice.images[0]} alt={posDevice.name} className="w-full h-full object-cover" />
                  ) : (
                    <Smartphone size={20} className="text-emerald-600" />
                  )}
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-gray-900 text-sm">{posDevice.name}</h4>
                  {posVariant && <span className="text-xs text-emerald-800 font-semibold">{posVariant.name} ({posVariant.productId})</span>}
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-gray-500 font-medium">Branch: <strong className="text-emerald-700">{userBranch}</strong></span>
                  </div>
                </div>
              </div>

              {/* Payment Type */}
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1.5">Payment Option *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPosPaymentType('Full')}
                    className={`py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer border ${posPaymentType === 'Full' ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'}`}
                  >
                    Full Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosPaymentType('Downpayment')}
                    className={`py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer border ${posPaymentType === 'Downpayment' ? 'bg-cyan-600 text-white border-cyan-600 shadow-sm' : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'}`}
                  >
                    Downpayment
                  </button>
                </div>
              </div>

              {/* Quantity */}
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Quantity *</label>
                <input
                  type="number"
                  min="1"
                  max={posVariant ? ((posVariant as any)[`${userBranch.toLowerCase()}Stock`] || 99) : (posDevice.stock || 99)}
                  value={posQuantity}
                  onChange={(e) => setPosQuantity(Math.max(1, parseInt(e.target.value || '1', 10)))}
                  className="w-full border border-gray-300 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              {/* Downpayment Amount if selected */}
              {posPaymentType === 'Downpayment' && (
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Downpayment Amount (₱) *</label>
                  <input
                    type="number"
                    min="1"
                    value={posDownpaymentAmt}
                    onChange={(e) => setPosDownpaymentAmt(parseFloat(e.target.value) || 0)}
                    className="w-full border border-cyan-300 rounded-xl p-2.5 text-sm font-bold text-cyan-800 outline-none focus:ring-2 focus:ring-cyan-500"
                    required
                  />
                </div>
              )}

              {/* Customer Contact */}
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Customer Phone Number</label>
                <input
                  type="text"
                  placeholder="09123456789"
                  value={posCustomerPhone}
                  onChange={(e) => setPosCustomerPhone(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl p-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Transaction Summary Box */}
              {(() => {
                const itemPrice = posVariant ? Number(posVariant.price || posDevice.price) : Number(posDevice.price || 0);
                const effectivePrice = posDevice.discount && posDevice.discount > 0 ? Math.round(itemPrice * (1 - posDevice.discount / 100)) : itemPrice;
                const total = effectivePrice * posQuantity;
                const balance = posPaymentType === 'Downpayment' ? Math.max(0, total - posDownpaymentAmt) : 0;

                return (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-3.5 flex flex-col gap-1.5 text-xs">
                    <div className="flex justify-between text-gray-600">
                      <span>Unit Price:</span>
                      <span className="font-semibold">₱{effectivePrice.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-gray-600">
                      <span>Total Price:</span>
                      <span className="font-bold text-gray-900">₱{total.toLocaleString()}</span>
                    </div>
                    {posPaymentType === 'Downpayment' && (
                      <>
                        <div className="flex justify-between text-cyan-700 font-bold">
                          <span>Amount Due Now:</span>
                          <span>₱{posDownpaymentAmt.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-rose-600 font-bold">
                          <span>Remaining Balance:</span>
                          <span>₱{balance.toLocaleString()}</span>
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setPosModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={posSubmitting}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {posSubmitting ? 'Processing...' : 'Confirm POS Sale'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 2. ADD DISCOUNT PRODUCT MODAL                             */}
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
        isSuperAdmin={false}
        userBranch={userBranch}
      />

      {/* ========================================================== */}
      {/* 3. ACTIVE DISCOUNTS MANAGER MODAL                         */}
      {/* ========================================================== */}
      {discountsListModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-purple-800 via-indigo-800 to-purple-900 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <Percent size={22} className="text-amber-300" />
                <div>
                  <h3 className="font-bold text-lg leading-tight">Branch Discounts</h3>
                  <p className="text-xs text-purple-200">Active, Scheduled, and Expired promotions for {userBranch}</p>
                </div>
              </div>
              <button onClick={() => setDiscountsListModalOpen(false)} className="text-white/80 hover:text-white cursor-pointer">
                <X size={22} />
              </button>
            </div>

            <div className="p-4 border-b border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-full p-1 shadow-sm">
                <button
                  onClick={() => setDiscountFilterStatus('ALL')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${discountFilterStatus === 'ALL' ? 'bg-[#5c0099] text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  All ({discountsList.length})
                </button>
                <button
                  onClick={() => setDiscountFilterStatus('ACTIVE')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${discountFilterStatus === 'ACTIVE' ? 'bg-emerald-600 text-white' : 'text-emerald-700 hover:bg-emerald-50'}`}
                >
                  Active
                </button>
                <button
                  onClick={() => setDiscountFilterStatus('SCHEDULED')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${discountFilterStatus === 'SCHEDULED' ? 'bg-blue-600 text-white' : 'text-blue-700 hover:bg-blue-50'}`}
                >
                  Scheduled
                </button>
                <button
                  onClick={() => setDiscountFilterStatus('EXPIRED')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${discountFilterStatus === 'EXPIRED' ? 'bg-gray-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  Expired
                </button>
              </div>

              <button
                onClick={() => {
                  setDiscountsListModalOpen(false);
                  handleOpenAddDiscount();
                }}
                className="flex items-center gap-1.5 bg-[#5c0099] hover:bg-[#470077] text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-sm"
              >
                <Plus size={15} /> Add Discount
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {isDiscountsLoading ? (
                <div className="py-16 text-center text-gray-500 font-semibold">Loading discounts...</div>
              ) : discountsList.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {discountsList
                    .filter(d => {
                      if (discountFilterStatus === 'ALL') return true;
                      return d.status === discountFilterStatus;
                    })
                    .map((item) => (
                      <div key={item.id} className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm flex flex-col justify-between gap-3 hover:border-purple-300 transition-colors">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center overflow-hidden shrink-0">
                              {item.device?.image ? (
                                <img src={item.device.image} alt={item.device?.name} className="w-full h-full object-cover" />
                              ) : (
                                <Smartphone size={20} className="text-purple-600" />
                              )}
                            </div>
                            <div>
                              <h4 className="font-bold text-gray-900 text-sm">{item.device?.name || 'Device'}</h4>
                              {item.variant && (
                                <span className="text-xs text-gray-500 font-medium">Variant: {item.variant.name} ({item.variant.productId})</span>
                              )}
                              <div className="flex items-center gap-2 mt-1">
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${item.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : item.status === 'SCHEDULED' ? 'bg-blue-100 text-blue-800 border border-blue-300' : 'bg-gray-100 text-gray-600 border border-gray-300'}`}>
                                  {item.status}
                                </span>
                                <span className="bg-rose-100 text-rose-700 text-xs font-black px-2 py-0.5 rounded-md">
                                  {item.discountType === 'PERCENTAGE' ? `${item.discountValue}% OFF` : `₱${item.discountValue} OFF`}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => handleRemoveDiscount(item.id, item.device?.name || 'Device')}
                            className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Remove Discount"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        <div className="border-t border-gray-100 pt-2 flex flex-col gap-1 text-xs text-gray-600">
                          <div className="flex justify-between">
                            <span>Base Price:</span>
                            <span className="line-through text-gray-400">₱{Number(item.device?.price || 0).toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between font-bold text-gray-900">
                            <span>Discounted Price:</span>
                            <span className="text-[#5c0099]">
                              ₱{Math.round(item.device?.price * (1 - (item.discountValue || 0) / 100)).toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between text-[11px] text-gray-500 mt-1">
                            <span>Duration:</span>
                            <span>{new Date(item.startDate).toLocaleDateString()} – {new Date(item.endDate).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="py-16 text-center text-gray-500 font-semibold">
                  No discounts found for {userBranch} branch.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 4. STOCK MOVEMENT HISTORY MODAL                           */}
      {/* ========================================================== */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-purple-800 to-indigo-800 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <History size={22} className="shrink-0 text-purple-200" />
                <div>
                  <h3 className="font-bold text-base sm:text-lg leading-tight">Stock Movement History ({userBranch} Branch)</h3>
                  <p className="text-xs text-purple-200 mt-0.5">Audit log of sales, restocks, and branch transfers.</p>
                </div>
              </div>
              <button 
                onClick={() => setHistoryModalOpen(false)} 
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-3 sm:p-4 border-b border-gray-200 bg-gray-50/90 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-600">Type:</span>
                <CustomDropdown
                  value={historyTypeFilter}
                  onChange={(val) => {
                    setHistoryTypeFilter(val);
                    setHistoryPage(1);
                  }}
                  options={[
                    { value: 'ALL', label: 'All Movements' },
                    { value: 'RESTOCK', label: 'Restocks' },
                    { value: 'TRANSFER', label: 'Transfers' },
                    { value: 'SALE', label: 'Sales (POS/Online)' },
                    { value: 'ADJUSTMENT', label: 'Adjustments' },
                  ]}
                  size="sm"
                  className="flex-1 sm:flex-none sm:min-w-[165px]"
                  buttonClassName="!bg-white !border !border-gray-200 hover:!border-purple-300 !rounded-xl !px-3 !py-1.5 !h-auto !text-xs shadow-sm [&_span.truncate]:!font-semibold [&_span.truncate]:!text-gray-800"
                  menuClassName="!max-w-none"
                  usePortal
                />
              </div>
              <button
                onClick={() => fetchHistory(historyPage)}
                disabled={isHistoryLoading}
                className="inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold text-xs border border-purple-200 shadow-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer self-end sm:self-auto"
                title="Refresh stock movement log"
              >
                <RefreshCw 
                  size={14} 
                  className={`text-purple-600 transition-transform ${isHistoryLoading ? 'animate-spin' : 'hover:rotate-180 duration-500'}`} 
                />
                <span>Refresh Log</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              {isHistoryLoading ? (
                <div className="py-16 text-center text-gray-500 font-semibold flex flex-col items-center justify-center gap-2">
                  <FadeArc size={24} className="text-purple-600" />
                  <span>Loading stock history...</span>
                </div>
              ) : movements.length > 0 ? (
                <>
                  {/* MOBILE VIEW: Responsive Cards (No Side-Scrolling) */}
                  <div className="block md:hidden space-y-3">
                    {movements.map((m) => (
                      <div 
                        key={m.id} 
                        className="bg-white border border-gray-200/90 rounded-xl p-3.5 shadow-sm space-y-2.5 hover:border-purple-300 transition-all"
                      >
                        {/* Header: Action Badge, Qty & Date */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide ${
                              m.type === 'TRANSFER' ? 'bg-indigo-100 text-indigo-800' : 
                              m.type === 'SALE' ? 'bg-emerald-100 text-emerald-800' : 
                              m.type === 'RESTOCK' ? 'bg-purple-100 text-purple-800' : 
                              'bg-amber-100 text-amber-800'
                            }`}>
                              {m.type}
                            </span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-800">
                              Qty: {m.quantity}
                            </span>
                          </div>
                          <span className="text-[11px] text-gray-500 font-medium whitespace-nowrap">
                            {new Date(m.createdAt).toLocaleDateString()} {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        {/* Product Info */}
                        <div className="flex flex-col">
                          <span className="font-bold text-gray-900 text-xs sm:text-sm leading-snug">{m.productName || 'Device'}</span>
                          {m.productId && (
                            <span className="font-mono text-[10px] text-purple-700 font-medium mt-0.5 break-all">
                              {m.productId}
                            </span>
                          )}
                        </div>

                        {/* Movement Details / Stock Flow */}
                        <div className="bg-purple-50/40 rounded-lg p-2.5 flex flex-col gap-1.5 text-xs border border-purple-100/60">
                          {m.type === 'TRANSFER' && (m.fromBranch || m.toBranch) && (
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-gray-500 font-medium">Transfer:</span>
                              <span className="font-bold text-gray-800 flex items-center gap-1">
                                {m.fromBranch || userBranch} <ArrowRight size={11} className="text-purple-600 inline" /> <strong className="text-purple-700">{m.toBranch || 'Other Branch'}</strong>
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-gray-500 font-medium">Stock Change:</span>
                            <span className="text-gray-600 font-semibold flex items-center gap-1.5">
                              <span>{m.previousStock ?? '—'}</span>
                              <ArrowRight size={11} className="text-gray-400 inline" />
                              <strong className="text-gray-900 font-black">{m.newStock ?? '—'}</strong>
                            </span>
                          </div>
                        </div>

                        {/* Notes and Performed By */}
                        <div className="pt-1.5 border-t border-gray-100 flex flex-col gap-0.5 text-[11px]">
                          {m.notes && (
                            <p className="text-gray-700 italic break-words">
                              "{m.notes}"
                            </p>
                          )}
                          {m.performedBy && (
                            <span className="text-[10px] text-gray-400 font-medium">
                              By: <strong className="text-gray-600 font-semibold">{m.performedBy}</strong> ({m.userRole || 'User'})
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* DESKTOP VIEW: High-Density Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="bg-purple-50/70 text-gray-700 font-bold border-b border-purple-100 uppercase">
                          <th className="py-3 px-3">Date</th>
                          <th className="py-3 px-3">Type</th>
                          <th className="py-3 px-3">Product Name / ID</th>
                          <th className="py-3 px-3 text-center">Qty</th>
                          <th className="py-3 px-3 text-center">Stock Change</th>
                          <th className="py-3 px-3">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {movements.map((m) => (
                          <tr key={m.id} className="hover:bg-gray-50/70">
                            <td className="py-3 px-3 text-gray-500 whitespace-nowrap">
                              {new Date(m.createdAt).toLocaleString()}
                            </td>
                            <td className="py-3 px-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${m.type === 'TRANSFER' ? 'bg-indigo-100 text-indigo-800' : m.type === 'SALE' ? 'bg-emerald-100 text-emerald-800' : m.type === 'RESTOCK' ? 'bg-purple-100 text-purple-800' : 'bg-amber-100 text-amber-800'}`}>
                                {m.type}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex flex-col">
                                <span className="font-bold text-gray-900">{m.productName || 'Device'}</span>
                                {m.productId && <span className="font-mono text-[11px] text-purple-700">{m.productId}</span>}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center font-bold text-gray-900">
                              {m.quantity}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className="text-gray-500 font-medium">
                                {m.previousStock} &rarr; <strong className="text-gray-900">{m.newStock}</strong>
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex flex-col">
                                <span className="text-gray-700 font-medium">{m.notes || '—'}</span>
                                {m.performedBy && <span className="text-[10px] text-gray-400">By: {m.performedBy} ({m.userRole || 'User'})</span>}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="py-16 text-center text-gray-500 font-semibold">No stock movements recorded.</div>
              )}
            </div>

            {/* Pagination Controls */}
            {!isHistoryLoading && historyTotalPages > 1 && (
              <div className="p-4 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                <span className="text-xs font-semibold text-gray-500">
                  Showing {movements.length === 0 ? 0 : (historyPage - 1) * HISTORY_ITEMS_PER_PAGE + 1} to {Math.min(historyPage * HISTORY_ITEMS_PER_PAGE, historyTotalCount)} of {historyTotalCount} movements
                </span>
                <AppPagination
                  currentPage={historyPage}
                  totalPages={historyTotalPages}
                  onPageChange={(p) => setHistoryPage(p)}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 5. PHYSICAL UNITS / IMEI MODAL                            */}
      {/* ========================================================== */}
      {unitsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-purple-800 to-indigo-800 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <Smartphone size={22} />
                <h3 className="font-bold text-lg">Unit IMEIs & Physical Records ({userBranch})</h3>
              </div>
              <button onClick={() => setUnitsModalOpen(false)} className="text-white/80 hover:text-white cursor-pointer">
                <X size={22} />
              </button>
            </div>

            {/* Register IMEI Form */}
            <form onSubmit={handleRegisterImei} className="p-4 bg-purple-50/70 border-b border-purple-200 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[200px]">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  placeholder="Enter 14-16 Digit IMEI Number..."
                  value={newImeiInput}
                  onChange={(e) => setNewImeiInput(e.target.value.replace(/\D/g, '').slice(0, 16))}
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                  required
                />
              </div>

              <CustomDropdown
                value={newImeiDeviceId}
                onChange={(val) => setNewImeiDeviceId(val)}
                placeholder="Select Product..."
                options={[
                  { value: '', label: 'Select Product...' },
                  ...products.map(p => ({ value: p.id, label: p.name })),
                  ...(newImeiDeviceId && !products.some(p => p.id === newImeiDeviceId)
                    ? [{ value: newImeiDeviceId, label: newImeiDeviceId }]
                    : []),
                ]}
                size="sm"
                className="min-w-[190px] w-full sm:w-auto"
                buttonClassName="!border !border-gray-300 !rounded-xl !px-3 !py-2 !h-auto !text-xs !bg-white hover:!border-purple-500 shadow-none"
                menuClassName="!max-w-none"
                usePortal
              />

              <button
                type="submit"
                disabled={isRegisteringImei}
                className="bg-[#5c0099] hover:bg-[#470077] text-white px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
              >
                {isRegisteringImei ? 'Registering...' : '+ Register IMEI'}
              </button>
            </form>

            <div className="flex-1 overflow-y-auto p-5">
              {isUnitsLoading ? (
                <div className="py-16 text-center text-gray-500 font-semibold">Loading IMEI records...</div>
              ) : deviceUnits.length > 0 ? (
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-gray-100 text-gray-700 font-bold border-b border-gray-200 uppercase">
                      <th className="py-3 px-3">IMEI</th>
                      <th className="py-3 px-3">Product Name</th>
                      <th className="py-3 px-3">Condition</th>
                      <th className="py-3 px-3">Internal Storage</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Date Added</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-medium">
                    {deviceUnits.map((u) => (
                      <tr key={u.id} className="hover:bg-gray-50">
                        <td className="py-3 px-3 font-mono font-bold text-purple-700">{u.imei}</td>
                        <td className="py-3 px-3 font-bold text-gray-900">{u.device?.name || 'Device'}</td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${u.device?.isPreOwned ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                            {u.device?.isPreOwned ? 'Pre-Owned' : 'New'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-gray-800">{u.variation?.name || u.productId || '—'}</td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${u.status === 'Available' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-gray-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="py-16 text-center text-gray-500 font-semibold">No IMEI records found for {userBranch} branch.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 6. QUICK STOCK ADJUSTMENT MODAL                           */}
      {/* ========================================================== */}
      {adjustModalOpen && adjustItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-purple-800 to-indigo-800 text-white flex justify-between items-center">
              <h3 className="font-bold text-lg">Adjust Branch Stock</h3>
              <button onClick={() => setAdjustModalOpen(false)} className="text-white/80 hover:text-white cursor-pointer">
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="p-6 flex flex-col gap-4 text-left">
              <div className="bg-purple-50 p-3 rounded-xl border border-purple-200 text-xs text-purple-900 font-medium">
                Adjusting stock for <strong>{adjustItem.device.name}</strong> {adjustItem.variant ? `(${adjustItem.variant.name})` : ''} at <strong>{userBranch} Branch</strong>.
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Adjustment Action *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustType('SET')}
                    className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${adjustType === 'SET' ? 'bg-[#5c0099] text-white border-[#5c0099]' : 'bg-gray-50 text-gray-700 border-gray-300'}`}
                  >
                    Set Exact Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustType('ADD')}
                    className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${adjustType === 'ADD' ? 'bg-[#5c0099] text-white border-[#5c0099]' : 'bg-gray-50 text-gray-700 border-gray-300'}`}
                  >
                    Add / Restock
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">
                  {adjustType === 'SET' ? 'New Total Quantity' : 'Quantity to Add'} *
                </label>
                <input
                  type="number"
                  min="0"
                  value={adjustStockVal}
                  onChange={(e) => setAdjustStockVal(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Notes / Reason (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Stock shipment received"
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl p-2.5 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setAdjustModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAdjusting}
                  className="px-5 py-2 bg-[#5c0099] hover:bg-[#470077] text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {isAdjusting ? 'Saving...' : 'Save Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 7. ADD PRODUCT MODAL                                      */}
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
                    className={`w-full h-11 border bg-white text-gray-900 placeholder-gray-400 rounded-xl px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs ${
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
                  <div className="w-full h-11 px-3 bg-gray-100 border border-gray-200 rounded-xl text-sm font-bold text-gray-700 flex items-center">
                    {userBranch || 'Tagoloan'} Branch
                  </div>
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

                {/* MOBILE VIEW: Stacked Cards - NO SIDE SCROLLING */}
                <div className="flex flex-col gap-3 md:hidden">
                  {addVariants.map((v, idx) => {
                    const unitsCount = getVariantStockCount(v);
                    const startIdx = getVariantStartUnitIndex(addVariants, idx, addSequenceOffset);
                    const activeBranchLower = (userBranch || 'Tagoloan').toLowerCase();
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

                      {/* Row 1: Color / Option (Non-Storage) OR RAM & Storage */}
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
                        <div>
                          <span className="text-[10px] text-gray-500 block mb-0.5">{userBranch || 'Tagoloan'} Stock</span>
                          <input
                            type="number"
                            min="0"
                            value={
                              activeBranchLower === 'villanueva' ? v.villanuevaStock :
                              activeBranchLower === 'jasaan' ? v.jasaanStock :
                              v.tagoloanStock
                            }
                            onChange={(e) => {
                              const updated = [...addVariants];
                              const val = e.target.value;
                              if (activeBranchLower === 'villanueva') {
                                updated[idx]!.villanuevaStock = val;
                                updated[idx]!.tagoloanStock = '0';
                                updated[idx]!.jasaanStock = '0';
                              } else if (activeBranchLower === 'jasaan') {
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
                                    placeholder={v.color || 'Required: e.g. Black'}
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
                        <th className="py-2.5 px-3 text-center">{userBranch || 'Tagoloan'} Stock</th>
                        <th className="py-2.5 px-3 text-right">Price (₱)</th>
                        <th className="py-2.5 px-2 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {addVariants.map((v, idx) => {
                        const unitsCount = getVariantStockCount(v);
                        const startIdx = getVariantStartUnitIndex(addVariants, idx, addSequenceOffset);
                        const activeBranchLower = (userBranch || 'Tagoloan').toLowerCase();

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
                              <td className="py-2 px-3 text-center">
                                <input
                                  type="number"
                                  min="0"
                                  value={
                                    activeBranchLower === 'villanueva' ? v.villanuevaStock :
                                    activeBranchLower === 'jasaan' ? v.jasaanStock :
                                    v.tagoloanStock
                                  }
                                  onChange={(e) => {
                                    const updated = [...addVariants];
                                    const val = e.target.value;
                                    if (activeBranchLower === 'villanueva') {
                                      updated[idx]!.villanuevaStock = val;
                                      updated[idx]!.tagoloanStock = '0';
                                      updated[idx]!.jasaanStock = '0';
                                    } else if (activeBranchLower === 'jasaan') {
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
                                  className="border border-gray-300 bg-white text-gray-900 rounded-lg p-1.5 text-xs font-bold w-20 text-center outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
                                />
                              </td>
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
                                  className="border border-gray-300 bg-white text-[#5c0099] placeholder-gray-400 rounded-lg p-1.5 text-xs font-bold w-28 text-right outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs"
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
                                <td colSpan={5} className="py-2.5 px-4">
                                  <div className="flex flex-col gap-2">
                                    <div className="flex items-center justify-between flex-wrap gap-2">
                                      <span className="text-[11px] font-bold text-purple-900 flex items-center gap-1.5">
                                        <Smartphone className="w-3.5 h-3.5 text-purple-600" />
                                        Individual Device Units — Unique ID, IMEI &amp; Color ({unitsCount} {unitsCount === 1 ? 'unit' : 'units'})
                                      </span>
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
      {/* 8. EDIT PRODUCT MODAL                                     */}
      {/* ========================================================== */}
      {isEditModalOpen && productToEdit && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-purple-800 to-indigo-800 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <Pencil size={22} />
                <h3 className="font-bold text-lg">Edit Product: {productToEdit.name}</h3>
              </div>
              <button type="button" onClick={() => requestCloseModal('edit_product')} className="text-white/80 hover:text-white cursor-pointer">
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleEditProductSubmit} noValidate className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-left">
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
                    className={`w-full h-11 border bg-white text-gray-900 placeholder-gray-400 rounded-xl px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs ${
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
                    {userBranch} Branch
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
                    className="w-full h-11 border border-gray-300 bg-white text-gray-900 placeholder-gray-400 rounded-xl px-3 text-sm font-semibold outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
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
                    className={`w-full h-11 border bg-white text-[#5c0099] placeholder-gray-400 rounded-xl px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs ${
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
                  <div className="overflow-x-auto">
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
                          <th className="py-2.5 px-3 text-center">{userBranch} Stock</th>
                          <th className="py-2.5 px-3 text-right">Price (₱)</th>
                          <th className="py-2.5 px-2 text-center"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {editVariants.map((v, idx) => {
                          const unitsCount = getVariantStockCount(v);
                          const startIdx = getVariantStartUnitIndex(editVariants, idx, 0);

                          return (
                            <Fragment key={v.id || idx}>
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
                                <td className="py-2 px-3 text-center">
                                  <input
                                    type="number"
                                    min="0"
                                    value={userBranch === 'Tagoloan' ? v.tagoloanStock : (userBranch === 'Villanueva' ? v.villanuevaStock : v.jasaanStock)}
                                    onChange={(e) => {
                                      const updated = [...editVariants];
                                      if (userBranch === 'Tagoloan') updated[idx]!.tagoloanStock = e.target.value;
                                      else if (userBranch === 'Villanueva') updated[idx]!.villanuevaStock = e.target.value;
                                      else updated[idx]!.jasaanStock = e.target.value;
                                      setEditVariants(updated);
                                    }}
                                    className="border border-gray-300 bg-white text-gray-900 rounded-lg p-1.5 text-xs font-bold w-20 text-center outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs"
                                  />
                                </td>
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
                                    className="border border-gray-300 bg-white text-[#5c0099] placeholder-gray-400 rounded-lg p-1.5 text-xs font-bold w-28 text-right outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs"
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
                                <tr key={`${v.id || idx}-units`} className="bg-purple-50/40 border-b border-purple-200/80">
                                  <td colSpan={5} className="py-2.5 px-4">
                                    <div className="flex flex-col gap-2">
                                      <div className="flex items-center justify-between flex-wrap gap-2">
                                        <span className="text-[11px] font-bold text-purple-900 flex items-center gap-1.5">
                                          <Smartphone className="w-3.5 h-3.5 text-purple-600" />
                                          Individual Device Units — Unique ID, IMEI &amp; Color ({unitsCount} {unitsCount === 1 ? 'unit' : 'units'})
                                        </span>
                                      </div>
                                      <div className="flex flex-col gap-1.5 pt-0.5">
                                        {Array.from({ length: unitsCount }).map((_, uIdx) => {
                                          const defaultId = generateUniqueDeviceId(editDeviceName || productToEdit.name || 'MODEL', userBranch || 'Tagoloan', startIdx + uIdx);
                                          const detail = v.unitDetails?.[uIdx] || {};
                                          const currentId = (detail.uniqueId && !detail.uniqueId.startsWith('MODEL-'))
                                            ? detail.uniqueId
                                            : defaultId;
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
                                                    details[uIdx] = { ...(details[uIdx] || {}), uniqueId: e.target.value.toUpperCase() };
                                                    updated[idx]!.unitDetails = details;
                                                    setEditVariants(updated);
                                                  }}
                                                  className={`text-xs font-mono font-bold text-purple-900 outline-none uppercase bg-transparent ${detail.id ? 'cursor-default' : ''}`}
                                                  placeholder={defaultId}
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
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-4 bg-white rounded-xl border border-dashed border-gray-200">
                    <p className="text-xs text-gray-500 italic">No specific units configured. Standard single model inventory used.</p>
                  </div>
                )}
              </div>
                );
              })()}

              {/* Photos Edit */}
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
                className={`flex flex-col gap-2 rounded-2xl p-3 border transition-colors ${
                  isDraggingEditImages
                    ? 'bg-purple-100/80 border-[#5c0099] ring-2 ring-purple-300'
                    : editImageValidationError
                      ? 'bg-rose-50/50 border-rose-400 ring-1 ring-rose-300'
                      : 'border-transparent'
                }`}
              >
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">
                  Product Photos (1 to 5 Images) *{' '}
                  {editImageValidationError && (
                    <span className="text-rose-600 font-bold normal-case">— Please upload at least 1 image</span>
                  )}
                </label>
                <div className="flex flex-col gap-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                    {editImages.map((item, idx) => (
                      <div
                        key={item.id}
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
                            onClick={() => setEditImages(prev => prev.filter((_, i) => i !== idx))}
                            className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 p-1 rounded-md transition-colors cursor-pointer shrink-0"
                            title="Remove Image"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>

                        {/* Thumbnail Image */}
                        <div className="aspect-square w-full p-3 bg-white flex items-center justify-center overflow-hidden">
                          <img src={item.url} alt={`Product Preview ${idx + 1}`} className="w-full h-full object-contain" />
                        </div>

                        {/* Reorder Buttons Footer */}
                        <div className="h-8 px-2 flex items-center justify-between bg-gray-50/60 border-t border-gray-100 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => setEditImages(prev => {
                              if (idx <= 0) return prev;
                              const next = [...prev];
                              const temp = next[idx - 1]!;
                              next[idx - 1] = next[idx]!;
                              next[idx] = temp;
                              return next;
                            })}
                            className="p-1 text-gray-500 hover:text-[#5c0099] hover:bg-purple-50 rounded disabled:opacity-20 disabled:hover:bg-transparent disabled:hover:text-gray-500 cursor-pointer"
                            title="Move Left (Earlier in Gallery)"
                          >
                            <ChevronLeft size={14} />
                          </button>
                          <span className="text-[10px] font-bold text-gray-400">#{idx + 1}</span>
                          <button
                            type="button"
                            disabled={idx === editImages.length - 1}
                            onClick={() => setEditImages(prev => {
                              if (idx >= prev.length - 1) return prev;
                              const next = [...prev];
                              const temp = next[idx + 1]!;
                              next[idx + 1] = next[idx]!;
                              next[idx] = temp;
                              return next;
                            })}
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
                          multiple
                          accept="image/png, image/jpeg, image/jpg, image/webp"
                          onChange={(e) => {
                            if (e.target.files) handleAddEditImages(e.target.files);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  {editImages.length > 0 && (
                    <p className="text-[11px] text-gray-500">
                      <strong className="text-gray-700 font-semibold">Display Order:</strong> <span className="font-medium text-[#5c0099]">Cover (#1)</span> is the primary storefront photo. Use &larr; &rarr; to reorder.
                    </p>
                  )}
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block mb-1">Specs / Description</label>
                <textarea
                  rows={3}
                  placeholder="Technical specifications, included items, warranty notes..."
                  value={editDeviceSpecs}
                  onChange={(e) => setEditDeviceSpecs(e.target.value)}
                  className="w-full border border-gray-300 bg-white text-gray-900 placeholder-gray-400 rounded-xl p-2.5 text-xs outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => requestCloseModal('edit_product')}
                  className="px-5 py-2.5 border border-gray-300 rounded-xl text-sm font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditing}
                  className="px-6 py-2.5 bg-[#5c0099] hover:bg-[#470077] text-white rounded-xl text-sm font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  {isEditing ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 9. MANAGE BRANDS MODAL                                    */}
      {/* ========================================================== */}
      {categoriesModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in overscroll-contain"
          onClick={() => {
            setCategoriesModalOpen(false);
            handleCancelEditCategory();
          }}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl border border-purple-100 animate-in zoom-in-95 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 bg-gradient-to-r from-purple-800 to-indigo-800 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <Tag size={22} />
                <h3 className="font-bold text-lg">Manage Brands / Categories</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCategoriesModalOpen(false);
                  handleCancelEditCategory();
                }}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X size={22} />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4 flex-1 min-h-0 overflow-hidden max-sm:overflow-y-auto overscroll-contain">
              {/* Add or Edit Brand Form */}
              <form
                onSubmit={handleAddCategory}
                className={`shrink-0 p-4 rounded-xl border flex flex-col gap-3 transition-colors ${
                  editingCategory ? 'bg-indigo-50/80 border-indigo-300' : 'bg-purple-50/70 border-purple-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-purple-900 uppercase tracking-wider">
                    {editingCategory ? `Edit Brand: ${editingCategory.name}` : 'Add New Brand'}
                  </span>
                  {editingCategory && (
                    <button
                      type="button"
                      onClick={handleCancelEditCategory}
                      className="text-[11px] font-bold text-gray-500 hover:text-gray-800 underline bg-transparent border-none cursor-pointer p-0"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    <label
                      className="w-12 h-12 rounded-xl border-2 border-dashed border-purple-300 flex items-center justify-center cursor-pointer hover:bg-purple-100 text-purple-600 overflow-hidden bg-white"
                      title="Upload or change brand logo"
                    >
                      {newCatImagePreview ? (
                        <img src={newCatImagePreview} alt="Logo preview" className="w-full h-full object-contain p-1" />
                      ) : (
                        <Upload size={18} />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          setRemoveEditingCatLogo(false);
                          handleCatImageChange(e);
                        }}
                        className="hidden"
                      />
                    </label>
                    {newCatImagePreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewCatImage(null);
                          setNewCatImagePreview(null);
                          if (editingCategory) setRemoveEditingCatLogo(true);
                        }}
                        className="absolute -top-1.5 -right-1.5 w-4.5 h-4.5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-xs cursor-pointer border-none"
                        title="Remove logo"
                      >
                        <X size={10} />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Brand name (e.g. Apple, Samsung, Vivo)..."
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    className="flex-1 border border-gray-300 rounded-xl px-3 py-2 text-sm font-bold text-gray-900 outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                  />
                  <button
                    type="submit"
                    disabled={isAddingCat || !newCatName.trim()}
                    className="bg-[#5c0099] hover:bg-[#470077] text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {isAddingCat ? (editingCategory ? 'Saving...' : 'Adding...') : (editingCategory ? 'Save Changes' : '+ Add')}
                  </button>
                </div>
              </form>

              {/* Brands List */}
              <div className="flex-1 min-h-0 flex flex-col gap-2">
                <span className="shrink-0 text-xs font-bold text-gray-600 uppercase tracking-wider">Existing Brands ({categories.length})</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start flex-1 min-h-0 sm:overflow-y-auto overscroll-contain pr-1">
                  {categories.map((cat) => {
                    const isBeingEdited = editingCategory?.id === cat.id;
                    return (
                      <div
                        key={cat.id}
                        className={`flex items-center justify-between p-2.5 border rounded-xl transition-colors ${
                          isBeingEdited
                            ? 'bg-purple-50 border-purple-400 ring-1 ring-purple-300'
                            : 'bg-gray-50 border-gray-200 hover:border-purple-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 overflow-hidden min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center shrink-0 overflow-hidden">
                            {cat.logoUrl ? (
                              <img src={cat.logoUrl} alt={cat.name} className="w-full h-full object-contain" />
                            ) : (
                              <span className="text-[10px] font-black text-gray-400">{cat.name.slice(0, 2).toUpperCase()}</span>
                            )}
                          </div>
                          <span className="text-xs font-bold text-gray-800 truncate">{cat.name}</span>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEditCategory(cat)}
                            className="text-purple-600 hover:text-purple-800 p-1 hover:bg-purple-100 rounded-lg transition-colors cursor-pointer"
                            title="Edit Brand"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.id, cat.name, cat.logoUrl)}
                            className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Brand"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Delete Brand Confirmation Modal */}
      {brandToDelete && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in overscroll-contain"
          onClick={() => {
            if (!isDeletingCats) {
              setBrandToDelete(null);
              setBrandDeleteError(null);
            }
          }}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-sm p-6 text-center shadow-2xl border border-rose-100 animate-in zoom-in-95 flex flex-col items-center gap-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-13 h-13 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shadow-2xs">
              <Trash2 size={24} />
            </div>

            <div className="flex flex-col gap-1">
              <h3 className="font-black text-lg text-gray-900 m-0">Delete Brand?</h3>
              <p className="text-xs text-gray-500 font-medium m-0 leading-relaxed">
                Are you sure you want to delete this brand? Any products linked to it will be unlinked safely.
              </p>
            </div>

            {/* Brand Preview Pill */}
            <div className="w-full flex items-center justify-center gap-2.5 bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5">
              <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center shrink-0 overflow-hidden">
                {brandToDelete.logoUrl ? (
                  <img src={brandToDelete.logoUrl} alt={brandToDelete.name} className="w-full h-full object-contain p-0.5" />
                ) : (
                  <span className="text-[10px] font-black text-purple-700">{brandToDelete.name.slice(0, 2).toUpperCase()}</span>
                )}
              </div>
              <span className="text-sm font-bold text-gray-900 truncate">{brandToDelete.name}</span>
            </div>

            {brandDeleteError && (
              <div className="w-full p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold text-left">
                {brandDeleteError}
              </div>
            )}

            <div className="flex items-center gap-2.5 w-full pt-1">
              <button
                type="button"
                disabled={isDeletingCats}
                onClick={() => {
                  setBrandToDelete(null);
                  setBrandDeleteError(null);
                }}
                className="flex-1 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-bold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingCats}
                onClick={handleConfirmDeleteBrand}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5 border-none"
              >
                <Trash2 size={14} />
                <span>{isDeletingCats ? 'Deleting...' : 'Delete Brand'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 10. DELETE CONFIRMATION MODAL                             */}
      {/* ========================================================== */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 flex flex-col items-center text-center shadow-2xl border border-rose-100 animate-in zoom-in-95">
            <div className="w-14 h-14 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mb-4">
              <AlertCircle size={28} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Product?</h3>
            <p className="text-xs text-gray-500 mb-6 leading-relaxed">
              Are you sure you want to delete this product? All corresponding storage variants and stock tracking records will be permanently removed.
            </p>
            <div className="flex items-center justify-center gap-3 w-full">
              <button
                onClick={() => setDeleteModalOpen(false)}
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteProduct}
                disabled={isDeleting}
                className="flex-1 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 11. SUCCESS MODAL                                         */}
      {/* ========================================================== */}
      {successModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 flex flex-col items-center text-center shadow-2xl border border-emerald-100 animate-in zoom-in-95">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 size={30} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">{successModalContent.title}</h3>
            <p className="text-xs text-gray-600 mb-6 leading-relaxed">
              {successModalContent.message}
            </p>
            <button
              onClick={() => setSuccessModalOpen(false)}
              className="w-full px-6 py-2.5 bg-[#5c0099] hover:bg-[#470077] text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* 12. ERROR MODAL                                           */}
      {/* ========================================================== */}
      {errorModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 flex flex-col items-center text-center shadow-2xl border border-rose-100 animate-in zoom-in-95">
            <div className="w-14 h-14 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mb-4">
              <AlertCircle size={30} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">{errorModalContent.title}</h3>
            <p className="text-xs text-gray-600 mb-6 leading-relaxed">
              {errorModalContent.message}
            </p>
            <button
              onClick={() => setErrorModalOpen(false)}
              className="w-full px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
      {/* ========================================================== */}
      {/* TERMINATION & UNSAVED CHANGES WARNING MODAL                */}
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
    </div>
  );
}
