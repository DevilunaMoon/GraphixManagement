"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  MapPin,
  Package, Search, RefreshCw, AlertTriangle, CheckCircle2, 
  Wrench, Plus, Filter, X, 
  Layers, DollarSign, Smartphone, Sparkles, Box, ShieldCheck, Tag,
  Pencil, Trash2, MoreVertical, FileText, FileSpreadsheet, ChevronDown
} from 'lucide-react';
import { AppPagination } from '../../components/ui/pagination';
import { FadeArc } from '../../components/ui/FadeArc';
import CustomDropdown, { DropdownOption } from '../../components/ui/CustomDropdown';
import { generateSparePartsInventoryPDF } from '../../lib/spare-parts-pdf';
import { downloadGraphixExcelReport } from '../../lib/graphix-excel';
import { formatPriceWithCommas, sanitizePriceInput } from '../../lib/price-format';
import { useBranch } from '../../context/BranchContext';

interface SparePartItem {
  id: string;
  name: string;
  compatibleDevice?: string;
  category?: string;
  branch?: string;
  stock?: number;
  cost?: number;
  price?: number;
  image?: string;
  sku?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  // Backward compatibility fields if needed
  type?: string;
  specs?: string;
  tagoloanStock?: number;
  villanuevaStock?: number;
  jasaanStock?: number;
}

const PART_CATEGORIES = [
  'All Categories',
  'Screen & Display',
  'Battery & Power',
  'Charging Port & Flex',
  'Camera & Lens',
  'Back Glass & Housing',
  'Speaker & Audio',
  'Adhesives & Consumables',
  'Tools & Equipment',
  'Other Materials'
];

const PART_CATEGORY_OPTIONS: DropdownOption[] = PART_CATEGORIES
  .filter((c) => c !== 'All Categories')
  .map((c) => ({ value: c, label: c }));

interface TechnicianInventoryProps {
  portalMode?: 'technician' | 'admin';
}

export default function TechnicianInventory({ portalMode = 'technician' }: TechnicianInventoryProps) {
  const { selectedBranch, isSuperAdmin, userBranch, userRole, branches } = useBranch();
  const isAdminPortal = portalMode === 'admin';

  const [items, setItems] = useState<SparePartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [technician, setTechnician] = useState<any>(null);
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('All Categories');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Add Spare Part Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addPartName, setAddPartName] = useState('');
  const [addCompatibleModel, setAddCompatibleModel] = useState('');
  const [addCategory, setAddCategory] = useState<string>(PART_CATEGORIES[1] || 'Screen & Display');
  const [addStock, setAddStock] = useState('10');
  const [addPrice, setAddPrice] = useState('');
  const [addTargetBranch, setAddTargetBranch] = useState<string>('Tagoloan');
  const [addImageFile, setAddImageFile] = useState<File | null>(null);
  const [addImagePreview, setAddImagePreview] = useState<string | null>(null);
  const [addModalError, setAddModalError] = useState<string | null>(null);
  const [addModalSuccess, setAddModalSuccess] = useState<string | null>(null);

  // Edit Spare Part Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<SparePartItem | null>(null);
  const [editPartName, setEditPartName] = useState('');
  const [editCompatibleModel, setEditCompatibleModel] = useState('');
  const [editCategory, setEditCategory] = useState<string>(PART_CATEGORIES[1] || 'Screen & Display');
  const [editStock, setEditStock] = useState('0');
  const [editPrice, setEditPrice] = useState('');
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState<string | null>(null);
  const [editModalError, setEditModalError] = useState<string | null>(null);
  const [editModalSuccess, setEditModalSuccess] = useState<string | null>(null);
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);

  // Delete State
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  // 3-dots Action Menu
  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);
  const [actionMenuPosition, setActionMenuPosition] = useState<{ top: number; left: number } | null>(null);

  // PDF & Excel Export State
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isPdfMenuOpen, setIsPdfMenuOpen] = useState(false);
  const pdfMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (pdfMenuRef.current && !pdfMenuRef.current.contains(event.target as Node)) {
        setIsPdfMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const effectiveBranch = isAdminPortal
    ? (isSuperAdmin ? (selectedBranch || 'all') : (userBranch || 'Tagoloan'))
    : (technician?.branch || 'Tagoloan');
  const isAllBranchesView = isAdminPortal && isSuperAdmin && effectiveBranch.toLowerCase() === 'all';
  const branchLabel = isAllBranchesView
    ? 'All Branches'
    : effectiveBranch.toLowerCase().includes('branch')
      ? effectiveBranch
      : `${effectiveBranch} Branch`;
  const activeBranch = effectiveBranch;

  const availableBranchOptions: DropdownOption[] = useMemo(() => {
    const names = branches.length > 0 ? branches.map((b) => b.name) : ['Tagoloan', 'Villanueva', 'Jasaan'];
    return names.map((name) => ({
      value: name,
      label: name.toLowerCase().includes('branch') ? name : `${name} Branch`,
    }));
  }, [branches]);

  useEffect(() => {
    if (!isAllBranchesView) {
      setAddTargetBranch(effectiveBranch);
    } else if (
      availableBranchOptions.length > 0 &&
      !availableBranchOptions.some((opt) => opt.value.toLowerCase() === addTargetBranch.toLowerCase())
    ) {
      setAddTargetBranch(availableBranchOptions[0]!.value);
    }
  }, [isAllBranchesView, effectiveBranch, availableBranchOptions, addTargetBranch]);

  const fetchInventory = async () => {
    if (isAdminPortal && !userRole) return;
    setLoading(true);
    try {
      let queryBranch = effectiveBranch;
      if (!isAdminPortal) {
        const profRes = await fetch('/api/profile');
        if (profRes.ok) {
          const prof = await profRes.json();
          setTechnician(prof);
          if (prof?.branch) queryBranch = prof.branch;
        }
      }

      const res = await fetch(`/api/technician/spare-parts?branch=${encodeURIComponent(queryBranch)}&t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setItems(list);
      }
    } catch (err) {
      console.error('Failed to load spare parts inventory:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
    fetchInventory();
  }, [isAdminPortal, effectiveBranch, userRole]);

  // Search & Filtered items
  const filteredParts = useMemo(() => {
    return items.filter((item) => {
      const q = search.trim().toLowerCase();
      const name = (item.name || '').toLowerCase();
      const comp = (item.compatibleDevice || item.specs || '').toLowerCase();
      const cat = typeof item.category === 'string' ? item.category.toLowerCase() : '';
      const sku = (item.sku || '').toLowerCase();

      // Search match
      const matchesSearch = !q || name.includes(q) || comp.includes(q) || cat.includes(q) || sku.includes(q);

      // Category match
      let matchesCategory = true;
      if (selectedCategory !== 'All Categories') {
        matchesCategory = cat.includes(selectedCategory.toLowerCase()) || selectedCategory.toLowerCase().includes(cat);
      }

      // Stock status filter
      const stock = item.stock ?? 0;
      let matchesStock = true;
      if (stockFilter === 'low') {
        matchesStock = stock > 0 && stock < 5;
      } else if (stockFilter === 'out') {
        matchesStock = stock === 0;
      }

      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [items, search, selectedCategory, stockFilter]);

  // Pagination calculations
  const totalCount = filteredParts.length;
  const totalPages = Math.ceil(totalCount / itemsPerPage) || 1;
  const paginatedParts = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredParts.slice(start, start + itemsPerPage);
  }, [filteredParts, currentPage, itemsPerPage]);

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
  };

  // Stock counts
  const stockCounts = useMemo(() => {
    let low = 0;
    let out = 0;
    items.forEach((item) => {
      const s = item.stock ?? 0;
      if (s === 0) out++;
      else if (s < 5) low++;
    });
    return { all: items.length, low, out };
  }, [items]);

  const handleCloseAndResetModal = () => {
    setIsAddModalOpen(false);
    setAddPartName('');
    setAddCompatibleModel('');
    setAddCategory(PART_CATEGORIES[1] || 'Screen & Display');
    setAddStock('10');
    setAddPrice('');
    setAddTargetBranch(isAllBranchesView ? (availableBranchOptions[0]?.value || 'Tagoloan') : effectiveBranch);
    setAddImageFile(null);
    setAddImagePreview(null);
    setAddModalError(null);
    setAddModalSuccess(null);
  };

  // Open Edit Modal
  const handleOpenEditModal = (item: SparePartItem) => {
    setEditingPart(item);
    setEditPartName(item.name || '');
    setEditCompatibleModel(item.compatibleDevice || item.specs?.replace(/Compatible:\s*/i, '').split('|')[0]?.trim() || '');
    setEditCategory(item.category || PART_CATEGORIES[1] || 'Screen & Display');
    setEditStock(String(item.stock ?? 0));
    setEditPrice(item.price !== undefined && item.price !== null ? String(item.price) : '');
    setEditImageFile(null);
    setEditImagePreview(item.image || null);
    setEditModalError(null);
    setEditModalSuccess(null);
    setIsEditModalOpen(true);
  };

  // Handle Edit Part Submit
  const handleEditPartSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPart) return;
    if (!editPartName.trim()) {
      setEditModalError('Part / Material name is required');
      return;
    }

    setIsEditSubmitting(true);
    setEditModalError(null);
    setEditModalSuccess(null);

    const formData = new FormData();
    formData.append('name', editPartName.trim());
    formData.append('compatibleDevice', editCompatibleModel.trim() || 'Universal');
    formData.append('category', editCategory || 'Other Materials');
    formData.append('stock', editStock || '0');
    formData.append('price', editPrice || '0');
    const submitBranch = isAllBranchesView ? (editingPart.branch || addTargetBranch) : effectiveBranch;
    formData.append('branch', submitBranch);

    if (editImageFile) {
      formData.append('image', editImageFile);
    }

    try {
      const res = await fetch(`/api/technician/spare-parts/${editingPart.id}`, {
        method: 'PUT',
        body: formData
      });

      if (res.ok) {
        setEditModalSuccess('Spare part updated successfully!');
        setTimeout(() => {
          setIsEditModalOpen(false);
          setEditingPart(null);
          setEditModalSuccess(null);
          fetchInventory();
        }, 1000);
      } else {
        const errData = await res.json().catch(() => ({}));
        setEditModalError(errData.error || 'Failed to update spare part.');
      }
    } catch (err: any) {
      console.error(err);
      setEditModalError(err.message || 'Error updating spare part.');
    } finally {
      setIsEditSubmitting(false);
    }
  };

  // Handle Delete Part
  const handleDeletePart = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to remove "${name}" from spare parts inventory?`)) {
      return;
    }
    setIsDeleting(id);
    try {
      const res = await fetch(`/api/technician/spare-parts/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchInventory();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to delete spare part');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting spare part');
    } finally {
      setIsDeleting(null);
    }
  };

  // Handle Add Part
  const handleAddPartSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addPartName.trim()) {
      setAddModalError('Part / Material name is required');
      return;
    }

    setIsSubmitting(true);
    setAddModalError(null);
    setAddModalSuccess(null);

    const formData = new FormData();
    formData.append('name', addPartName.trim());
    formData.append('compatibleDevice', addCompatibleModel.trim() || 'Universal');
    formData.append('category', addCategory || 'Other Materials');
    formData.append('stock', addStock || '0');
    formData.append('price', addPrice || '0');
    const submitBranch = isAllBranchesView ? addTargetBranch : effectiveBranch;
    formData.append('branch', submitBranch);

    if (addImageFile) {
      formData.append('image', addImageFile);
    }

    try {
      const res = await fetch('/api/technician/spare-parts', {
        method: 'POST',
        body: formData
      });

      if (res.ok) {
        setAddModalSuccess('Spare part added successfully to branch inventory!');
        setTimeout(() => {
          handleCloseAndResetModal();
          fetchInventory();
        }, 1200);
      } else {
        const errData = await res.json().catch(() => ({}));
        setAddModalError(errData.error || 'Failed to add spare part.');
      }
    } catch (err: any) {
      console.error(err);
      setAddModalError(err.message || 'Error adding spare part.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportPdf = async (categoryParam?: string | null) => {
    if (isExportingPdf) return;
    setIsPdfMenuOpen(false);
    setIsExportingPdf(true);
    try {
      const targetCategory =
        categoryParam !== undefined
          ? categoryParam
          : selectedCategory !== 'All Categories'
            ? selectedCategory
            : null;

      const exportList = items.filter((item) => {
        const q = search.trim().toLowerCase();
        const name = (item.name || '').toLowerCase();
        const comp = (item.compatibleDevice || item.specs || '').toLowerCase();
        const cat = typeof item.category === 'string' ? item.category.toLowerCase() : '';
        const sku = (item.sku || '').toLowerCase();

        const matchesSearch = !q || name.includes(q) || comp.includes(q) || cat.includes(q) || sku.includes(q);
        const matchesCat =
          !targetCategory ||
          cat.includes(targetCategory.toLowerCase()) ||
          targetCategory.toLowerCase().includes(cat);

        const stock = item.stock ?? 0;
        let matchesStock = true;
        if (stockFilter === 'low') matchesStock = stock > 0 && stock < 5;
        else if (stockFilter === 'out') matchesStock = stock === 0;

        return matchesSearch && matchesCat && matchesStock;
      });

      await generateSparePartsInventoryPDF({
        parts: exportList,
        branch: isAllBranchesView ? 'All Branches' : effectiveBranch,
        userRole: isAdminPortal ? (isSuperAdmin ? 'Super Admin' : 'Branch Admin') : 'Technician',
        categoryFilter: targetCategory || undefined,
        stockFilter,
        searchQuery: search,
      });
    } catch (err) {
      console.error('Failed to export Spare Parts PDF:', err);
      alert('Failed to export Spare Parts PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      const sourceList = filteredParts.length > 0 ? filteredParts : items;
      const rows = sourceList.map((item) => {
        const stock = Number(item.stock ?? 0);
        const price = Number(item.price ?? 0);
        const status = stock === 0 ? 'Out of Stock' : stock < 5 ? 'Low Stock' : 'In Stock';
        return {
          name: item.name || 'Spare Part',
          sku: item.sku || '—',
          compatibleDevice: item.compatibleDevice || item.specs || 'Universal',
          category: item.category || 'General',
          stock,
          price,
          retailValue: stock * price,
          status,
        };
      });

      const lowOrOutCount = rows.filter((r) => Number(r.stock) < 5).length;
      const filterParts: string[] = [];
      if (selectedCategory !== 'All Categories') filterParts.push(`Category: ${selectedCategory}`);
      if (stockFilter === 'low') filterParts.push('Low Stock (<5)');
      else if (stockFilter === 'out') filterParts.push('Out of Stock');
      if (search.trim()) filterParts.push(`Search: "${search.trim()}"`);
      const filterSummary =
        filterParts.length > 0 ? filterParts.join('  •  ') : 'All Spare Parts & Materials';

      const cleanBranch = isAllBranchesView
        ? 'All Branches'
        : (activeBranch.replace(/\s*Branch$/i, '').trim() || 'Tagoloan');
      const safeBranch = isAllBranchesView
        ? 'All_Branches'
        : cleanBranch.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
      const scopeLabel = isAllBranchesView ? 'All Branches' : `${cleanBranch} Branch`;
      const dateTag = new Date().toISOString().split('T')[0];

      await downloadGraphixExcelReport({
        reportTitle: 'Spare Parts & Materials Inventory',
        sheetName: 'Spare Parts',
        sectionTitle: `${cleanBranch.toUpperCase()} SPARE PARTS & MATERIALS LEDGER`,
        scopeLabel,
        filterSummary,
        fileName: `Graphix_${safeBranch}_Spare_Parts_Report_${dateTag}.xlsx`,
        kpis: [
          { label: 'TOTAL SPARE PARTS', value: rows.length, format: 'number', color: 'FF111827' },
          { label: 'TOTAL STOCK UNITS', value: 0, formulaSumColumnKey: 'stock', format: 'number', color: 'FF6B21A8' },
          { label: 'ESTIMATED STOCK VALUE', value: 0, formulaSumColumnKey: 'retailValue', format: 'currency', color: 'FF047857' },
          {
            label: 'LOW / OUT OF STOCK (<5)',
            value: lowOrOutCount,
            format: 'number',
            color: lowOrOutCount > 0 ? 'FFB45309' : 'FF047857',
          },
        ],
        columns: [
          { key: 'name', header: 'Part / Component Name', width: 28, type: 'bold' },
          { key: 'sku', header: 'SKU', width: 20, type: 'textId' },
          { key: 'compatibleDevice', header: 'Compatible Device', width: 24, type: 'text' },
          { key: 'category', header: 'Category', width: 22, type: 'text' },
          { key: 'stock', header: isAllBranchesView ? 'Branch Stock' : `${cleanBranch} Stock`, width: 16, type: 'stock', sumInFooter: true },
          { key: 'price', header: 'Unit Price (PHP)', width: 17, type: 'currency' },
          { key: 'retailValue', header: 'Stock Value (PHP)', width: 20, type: 'currency', sumInFooter: true, highlightTotal: true },
          { key: 'status', header: 'Status', width: 15, type: 'badge' },
        ],
        rows,
      });
    } catch (err) {
      console.error('Failed to export Spare Parts Excel:', err);
      alert('Failed to export Spare Parts Excel report.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <div className={`flex-1 w-full max-w-[1440px] mx-auto ${isAdminPortal ? 'p-0' : 'p-3.5 sm:p-5 md:p-6 lg:p-8'} flex flex-col gap-5 sm:gap-6 font-['Inter'] overflow-x-hidden`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#E9D8FD] pb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#8b00cc] to-[#bd00ff] text-white flex items-center justify-center shadow-lg shadow-purple-500/20">
            <Wrench size={24} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight m-0">
                Spare Parts & Materials
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-[#8b00cc] border border-purple-200/80 shrink-0 whitespace-nowrap shadow-xs">
                <MapPin size={12} className="text-[#8b00cc] shrink-0" />
                <span>{branchLabel}</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-gray-500 font-medium m-0 mt-0.5">
              {isAllBranchesView
                ? 'Live stock tracking, parts availability, and repair components across all branches.'
                : `Live stock tracking, parts availability, and repair components for ${branchLabel}.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
          {/* Branded PDF Dropdown (matches Admin / Cashier Inventory) */}
          <div className="relative" ref={pdfMenuRef}>
            <button
              type="button"
              onClick={() => setIsPdfMenuOpen((prev) => !prev)}
              disabled={loading || isExportingPdf || items.length === 0}
              className={`flex items-center gap-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 px-3.5 py-2.5 rounded-xl font-bold text-xs border border-rose-200 transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isPdfMenuOpen ? 'ring-2 ring-rose-400 bg-rose-100' : ''
              }`}
              title="Export Spare Parts Inventory to PDF by Category or All Categories"
            >
              <FileText size={14} className="text-rose-600" />
              <span>
                {isExportingPdf
                  ? 'Exporting...'
                  : selectedCategory !== 'All Categories'
                    ? `PDF (${selectedCategory})`
                    : 'PDF'}
              </span>
              <ChevronDown
                size={13}
                className={`transition-transform duration-200 ${isPdfMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {isPdfMenuOpen && (
              <div className="absolute top-[115%] left-0 sm:left-auto sm:right-0 w-64 bg-white rounded-2xl shadow-2xl border border-rose-100 overflow-hidden z-[110] py-1.5 animate-in fade-in zoom-in-95">
                <div className="px-3.5 py-2 border-b border-gray-100 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-gray-500">
                    Export PDF by Category
                  </span>
                  <span className="text-[10px] bg-rose-50 text-rose-700 font-bold px-1.5 py-0.5 rounded border border-rose-200">
                    A4 PDF
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleExportPdf(null)}
                  className="w-full px-3.5 py-2.5 text-left text-xs font-bold hover:bg-rose-50 flex items-center justify-between transition-colors text-gray-800 hover:text-rose-700 cursor-pointer border-none bg-transparent"
                >
                  <div className="flex items-center gap-2">
                    <Package size={14} className="text-gray-400" />
                    <span>All Categories (Full Inventory)</span>
                  </div>
                  <span className="text-[10px] text-gray-400 font-normal">All</span>
                </button>

                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 bg-gray-50 border-y border-gray-100">
                  Select Specific Category
                </div>

                <div className="max-h-56 overflow-y-auto py-1">
                  {PART_CATEGORIES.slice(1).map((catName) => (
                    <button
                      key={catName}
                      type="button"
                      onClick={() => handleExportPdf(catName)}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-purple-50 flex items-center justify-between transition-colors text-gray-700 hover:text-[#5c0099] cursor-pointer border-none bg-transparent"
                    >
                      <span className="truncate pr-2 font-bold">{catName}</span>
                      <span className="text-[10px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-100 shrink-0">
                        Export
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Branded Excel Button (matches Admin / Cashier Inventory) */}
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading || isExportingExcel || items.length === 0}
            className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-3.5 py-2.5 rounded-xl font-bold text-xs border border-emerald-200 transition-colors shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title="Export Spare Parts Inventory to Styled Excel (.xlsx)"
          >
            <FileSpreadsheet size={14} className="text-emerald-600" />
            <span>{isExportingExcel ? 'Exporting...' : 'Excel'}</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] hover:from-[#7a00b3] hover:to-[#a900e6] text-white font-bold text-xs transition-all shadow-md shadow-purple-500/20 flex items-center gap-2 cursor-pointer border-none"
          >
            <Plus size={16} />
            <span>Add Spare Part</span>
          </button>
          <button
            onClick={fetchInventory}
            disabled={loading}
            className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-purple-50 text-gray-700 font-bold text-xs transition-colors flex items-center gap-2 border border-purple-200 cursor-pointer shadow-xs"
            title="Refresh Stock"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-purple-600' : 'text-gray-500'} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="flex-1 max-w-lg bg-white p-1 rounded-2xl border border-[#E9D8FD] shadow-2xs">
          <div className="flex items-center gap-2.5 px-3 py-2 bg-[#FAF7FF]/60 rounded-xl border border-[#E9D8FD]/70 focus-within:ring-2 focus-within:ring-purple-500 focus-within:bg-white transition-all">
            <Search size={16} className="text-gray-400 shrink-0" />
            <input
              type="text"
              placeholder="Search spare parts, component name, or compatible model..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs font-medium text-gray-900 bg-transparent outline-none placeholder-gray-400"
            />
            {search && (
              <button 
                onClick={() => setSearch('')}
                className="text-gray-400 hover:text-gray-600 p-0.5 border-none bg-transparent cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Stock Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { setStockFilter('all'); setCurrentPage(1); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border whitespace-nowrap ${
              stockFilter === 'all'
                ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                : 'bg-white text-gray-600 border-[#E9D8FD] hover:border-purple-300'
            }`}
          >
            All Stock ({stockCounts.all})
          </button>
          <button
            type="button"
            onClick={() => { setStockFilter('low'); setCurrentPage(1); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border whitespace-nowrap ${
              stockFilter === 'low'
                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                : 'bg-white text-gray-600 border-[#E9D8FD] hover:border-amber-300'
            }`}
          >
            Low Stock ({stockCounts.low})
          </button>
          <button
            type="button"
            onClick={() => { setStockFilter('out'); setCurrentPage(1); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border whitespace-nowrap ${
              stockFilter === 'out'
                ? 'bg-red-600 text-white border-red-600 shadow-xs'
                : 'bg-white text-gray-600 border-[#E9D8FD] hover:border-red-300'
            }`}
          >
            Out of Stock ({stockCounts.out})
          </button>
        </div>
      </div>

      {/* Main Spare Parts Table / Responsive Cards */}
      <div className="bg-white rounded-2xl border border-[#E9D8FD] shadow-[0_4px_24px_rgba(147,51,234,0.04)] overflow-hidden flex flex-col w-full">
        {loading ? (
          <div className="py-16 text-center">
            <div className="flex flex-col items-center justify-center gap-3">
              <FadeArc className="w-9 h-9 text-[#8b00cc]" />
              <span className="text-gray-500 font-semibold text-xs">
                Loading {isAllBranchesView ? 'all branches' : branchLabel} spare parts inventory...
              </span>
            </div>
          </div>
        ) : paginatedParts.length === 0 ? (
          <div className="py-16 text-center">
            <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto p-4">
              <div className="w-14 h-14 rounded-2xl bg-purple-50 text-[#8b00cc] flex items-center justify-center mb-1">
                <Box size={28} />
              </div>
              <h3 className="text-sm font-bold text-gray-900 m-0">No spare parts recorded yet</h3>
              <p className="text-xs text-gray-500 m-0 leading-relaxed text-center">
                {search 
                  ? 'No spare parts match your search query.' 
                  : 'You can add replacement screens, batteries, flex cables, and repair materials by clicking "+ Add Spare Part" above.'}
              </p>
              {search ? (
                <button
                  onClick={() => setSearch('')}
                  className="mt-2 px-3 py-1.5 rounded-xl bg-purple-100 text-purple-700 font-bold text-xs cursor-pointer border-none hover:bg-purple-200"
                >
                  Clear Search
                </button>
              ) : (
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="mt-2 px-4 py-2 rounded-xl bg-purple-600 text-white font-bold text-xs cursor-pointer border-none hover:bg-purple-700 shadow-sm flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>Add First Spare Part</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* --- DESKTOP VIEW: Fixed-Width Data Table (Zero Horizontal Scroll) --- */}
            <div className="hidden xl:block w-full">
              <table className="w-full table-fixed border-collapse text-left">
                <thead>
                  <tr className="bg-[#FAF7FF] text-[#5b4a7a] text-[11px] uppercase tracking-wider font-bold border-b border-[#E9D8FD]">
                    <th className="w-[27%] py-3.5 pl-5 pr-3">Part / Component Name</th>
                    <th className="w-[19%] py-3.5 px-3 text-left">Compatible Device</th>
                    <th className="w-[17%] py-3.5 px-3 text-center">Category</th>
                    <th className="w-[10%] py-3.5 px-2 text-center whitespace-nowrap">Stock</th>
                    <th className="w-[10%] py-3.5 px-2 text-right whitespace-nowrap">Unit Price</th>
                    <th className="w-[11%] py-3.5 px-2 text-center whitespace-nowrap">Status</th>
                    <th className="w-[6%] py-3.5 pl-2 pr-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E8FF] text-sm">
                  {paginatedParts.map((item) => {
                    const stock = item.stock ?? 0;
                    const isOut = stock === 0;
                    const isLow = stock > 0 && stock < 5;
                    const compatibleDevice = item.compatibleDevice || 'Universal';
                    const categoryName = item.category || 'Other Materials';
                    const sku = item.sku || `SP-${item.id.slice(-4).toUpperCase()}`;

                    return (
                      <tr key={item.id} className="hover:bg-[#FAF7FF]/70 transition-colors">
                        {/* Part Name & Thumbnail */}
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-[#FAF7FF] border border-[#E9D8FD] overflow-hidden flex items-center justify-center shrink-0">
                              {item.image ? (
                                <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                              ) : (
                                <Wrench size={18} className="text-purple-600" />
                              )}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-bold text-gray-900 text-xs sm:text-sm truncate" title={item.name}>
                                {item.name}
                              </span>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[11px] text-gray-400 font-mono truncate">
                                  SKU: {sku}
                                </span>
                                {isAllBranchesView && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-50 text-[#8b00cc] border border-purple-200/70 whitespace-nowrap shrink-0">
                                    {item.branch || 'Tagoloan'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Compatible Device */}
                        <td className="py-3.5 px-3 text-xs font-semibold text-gray-700">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Smartphone size={13} className="text-purple-600 shrink-0" />
                            <span className="truncate" title={compatibleDevice}>{compatibleDevice}</span>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="py-3.5 px-3 text-center">
                          <span
                            className="inline-block max-w-full truncate whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200/70 align-middle"
                            title={categoryName}
                          >
                            {categoryName}
                          </span>
                        </td>

                        {/* Live Branch Stock */}
                        <td className="py-3.5 px-2 text-center whitespace-nowrap">
                          <span className={`inline-block whitespace-nowrap px-2.5 py-1 rounded-lg font-mono font-extrabold text-xs ${
                            isOut ? 'bg-red-50 text-red-600 border border-red-200' :
                            isLow ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                            'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}>
                            {stock} pcs
                          </span>
                        </td>

                        {/* Unit Price */}
                        <td className="py-3.5 px-2 text-right whitespace-nowrap">
                          <span className="font-mono font-bold text-gray-900 text-xs sm:text-sm whitespace-nowrap">
                            ₱{(item.price || 0).toLocaleString()}
                          </span>
                        </td>

                        {/* Status Badge */}
                        <td className="py-3.5 px-2 text-center whitespace-nowrap">
                          <span className={`inline-flex items-center justify-center whitespace-nowrap px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            isOut ? 'bg-red-100 text-red-700' :
                            isLow ? 'bg-amber-100 text-amber-800' :
                            'bg-emerald-100 text-emerald-800'
                          }`}>
                            {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                          </span>
                        </td>

                        {/* Actions (3 Vertical Dots Dropdown) */}
                        <td className="py-3.5 pl-2 pr-4 text-center">
                          <div className="relative inline-block text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (activeActionMenuId === item.id) {
                                  setActiveActionMenuId(null);
                                  setActionMenuPosition(null);
                                } else {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const menuHeight = 96;
                                  const openAbove = rect.bottom + menuHeight + 12 > window.innerHeight;
                                  setActionMenuPosition({
                                    top: openAbove ? Math.max(10, rect.top - menuHeight - 6) : rect.bottom + 6,
                                    left: Math.max(10, Math.min(rect.right - 145, window.innerWidth - 156)),
                                  });
                                  setActiveActionMenuId(item.id);
                                }
                              }}
                              className={`p-2 rounded-xl transition-all cursor-pointer border ${
                                activeActionMenuId === item.id
                                  ? 'bg-[#8b00cc] text-white border-[#8b00cc] shadow-sm'
                                  : 'text-gray-500 hover:text-purple-900 hover:bg-purple-50 border-gray-200 bg-white'
                              }`}
                              title="Actions"
                            >
                              <MoreVertical size={16} />
                            </button>

                            {activeActionMenuId === item.id && actionMenuPosition && (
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
                                  className="fixed w-36 bg-white rounded-2xl shadow-xl border border-purple-100 py-1.5 z-50 animate-in fade-in zoom-in-95 text-left"
                                  style={{ top: `${actionMenuPosition.top}px`, left: `${actionMenuPosition.left}px` }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      setActionMenuPosition(null);
                                      handleOpenEditModal(item);
                                    }}
                                    className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-gray-700 hover:bg-purple-50 hover:text-purple-900 flex items-center gap-2.5 transition-colors cursor-pointer border-none bg-transparent"
                                  >
                                    <Pencil size={14} className="text-purple-600" />
                                    <span>Edit</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      setActionMenuPosition(null);
                                      handleDeletePart(item.id, item.name);
                                    }}
                                    className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors cursor-pointer border-none bg-transparent"
                                  >
                                    <Trash2 size={14} className="text-red-500" />
                                    <span>Delete</span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* --- MOBILE / TABLET / SMALL LAPTOP VIEW: Responsive 1-col / 2-col Card Grid --- */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-3.5 sm:p-4 xl:hidden">
              {paginatedParts.map((item) => {
                const stock = item.stock ?? 0;
                const isOut = stock === 0;
                const isLow = stock > 0 && stock < 5;
                const compatibleDevice = item.compatibleDevice || 'Universal';
                const categoryName = item.category || 'Other Materials';
                const sku = item.sku || `SP-${item.id.slice(-4).toUpperCase()}`;

                return (
                  <div 
                    key={item.id} 
                    className="p-4 rounded-2xl border border-[#E9D8FD] bg-[#FAF7FF]/50 shadow-2xs flex flex-col justify-between gap-3 hover:border-purple-300 transition-colors min-w-0"
                  >
                    {/* Header: Thumbnail, Name, SKU, Stock */}
                    <div className="flex items-start justify-between gap-3 min-w-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-white border border-[#E9D8FD] overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                          {item.image ? (
                            <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <Wrench size={18} className="text-[#8b00cc]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-sm text-gray-900 leading-tight truncate m-0" title={item.name}>
                            {item.name}
                          </h4>
                          <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                            <span className="text-[11px] text-gray-400 font-mono truncate">
                              SKU: {sku}
                            </span>
                            {isAllBranchesView && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-50 text-[#8b00cc] border border-purple-200/70 whitespace-nowrap shrink-0">
                                {item.branch || 'Tagoloan'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Stock Pill & Status */}
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`px-2.5 py-0.5 rounded-lg font-mono font-extrabold text-xs whitespace-nowrap ${
                          isOut ? 'bg-red-50 text-red-600 border border-red-200' :
                          isLow ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                          'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          {stock} pcs
                        </span>
                        <span className={`text-[10px] font-black uppercase tracking-wider whitespace-nowrap ${
                          isOut ? 'text-red-600' : isLow ? 'text-amber-700' : 'text-emerald-700'
                        }`}>
                          {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                        </span>
                      </div>
                    </div>

                    {/* Metadata: Device & Price */}
                    <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-[#E9D8FD]/70 items-center min-w-0">
                      <div className="flex items-center gap-1.5 text-gray-700 min-w-0">
                        <Smartphone size={13} className="text-[#8b00cc] shrink-0" />
                        <span className="truncate font-medium" title={compatibleDevice}>{compatibleDevice}</span>
                      </div>
                      <div className="text-right whitespace-nowrap">
                        <span className="font-mono font-bold text-gray-900 text-sm whitespace-nowrap">
                          ₱{(item.price || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Footer: Category & Direct Actions */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E9D8FD]/50 min-w-0">
                      <span
                        className="inline-block max-w-[55%] truncate whitespace-nowrap px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200/70"
                        title={categoryName}
                      >
                        {categoryName}
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(item)}
                          className="px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#8b00cc] font-bold text-xs flex items-center gap-1 transition-all border border-purple-200/80 cursor-pointer active:scale-95 whitespace-nowrap"
                        >
                          <Pencil size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePart(item.id, item.name)}
                          className="px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs flex items-center gap-1 transition-all border border-red-200/80 cursor-pointer active:scale-95 whitespace-nowrap"
                        >
                          <Trash2 size={12} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination Footer */}
        {totalCount > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 py-4 border-t border-[#E9D8FD] bg-[#FAF7FF]/60">
            <span className="text-xs font-semibold text-gray-500">
              Showing <span className="text-gray-900 font-bold">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="text-gray-900 font-bold">{Math.min(currentPage * itemsPerPage, totalCount)}</span> of <span className="text-gray-900 font-bold">{totalCount}</span> spare parts
            </span>

            <AppPagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </div>

      {/* Add Spare Part Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 border border-purple-100 shadow-2xl animate-in zoom-in-95 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Wrench size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900 m-0">Add Spare Part / Material</h3>
                  <p className="text-xs text-gray-500 m-0">
                    Add replacement part to {isAllBranchesView ? (availableBranchOptions.find((o) => o.value === addTargetBranch)?.label || `${addTargetBranch} Branch`) : branchLabel} inventory
                  </p>
                </div>
              </div>
            </div>

            {addModalError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
                {addModalError}
              </div>
            )}

            {addModalSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 size={16} />
                <span>{addModalSuccess}</span>
              </div>
            )}

            <form onSubmit={handleAddPartSubmit} className="flex flex-col gap-4">
              {isAllBranchesView && (
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Target Branch <span className="text-red-500">*</span>
                  </label>
                  <CustomDropdown
                    value={addTargetBranch}
                    onChange={setAddTargetBranch}
                    options={availableBranchOptions}
                    placeholder="Select branch"
                    size="sm"
                    usePortal
                    className="w-full"
                    buttonClassName="w-full !h-[38px] !rounded-xl !border !border-gray-200 hover:!border-purple-300 !bg-white !px-3.5 text-xs font-medium text-gray-900 shadow-none"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Part / Material Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. iPhone 11 Pro Max OLED Screen Assembly"
                  value={addPartName}
                  onChange={(e) => setAddPartName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white text-gray-900 placeholder-gray-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Compatible Device / Model
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. iPhone 11 Pro Max, Universal"
                    value={addCompatibleModel}
                    onChange={(e) => setAddCompatibleModel(e.target.value)}
                    className="w-full h-[38px] px-3.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white text-gray-900 placeholder-gray-400"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Category
                  </label>
                  <CustomDropdown
                    value={addCategory}
                    onChange={setAddCategory}
                    options={PART_CATEGORY_OPTIONS}
                    placeholder="Select category"
                    size="sm"
                    usePortal
                    className="w-full"
                    buttonClassName="w-full !h-[38px] !rounded-xl !border !border-gray-200 hover:!border-purple-300 !bg-white !px-3.5 text-xs font-medium text-gray-900 shadow-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Initial Stock (pcs) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={addStock}
                    onChange={(e) => setAddStock(e.target.value)}
                    className="w-full h-[38px] px-3.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white text-gray-900 placeholder-gray-400"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Selling Price (₱) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="0"
                    value={formatPriceWithCommas(addPrice)}
                    onChange={(e) => setAddPrice(sanitizePriceInput(e.target.value))}
                    className="w-full h-[38px] px-3.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white text-gray-900 placeholder-gray-400"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Part Photo (Optional)
                </label>
                <div className="flex items-center gap-3">
                  {addImagePreview ? (
                    <div className="relative w-14 h-14 rounded-xl border border-purple-200 overflow-hidden shrink-0">
                      <img src={addImagePreview} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => { setAddImageFile(null); setAddImagePreview(null); }}
                        className="absolute top-1 right-1 bg-red-600 text-white rounded-full p-0.5 cursor-pointer border-none"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ) : null}
                  <label className="flex-1 px-3 py-2 border-2 border-dashed border-gray-200 hover:border-purple-300 rounded-xl text-center cursor-pointer bg-gray-50/50 hover:bg-purple-50/30 transition-colors">
                    <span className="text-xs text-purple-700 font-bold">+ Upload Part Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setAddImageFile(file);
                          setAddImagePreview(URL.createObjectURL(file));
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleCloseAndResetModal}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-50 cursor-pointer bg-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] text-white font-bold text-xs hover:from-[#7a00b3] hover:to-[#a900e6] cursor-pointer border-none shadow-md shadow-purple-500/20 disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving Part...' : 'Save Part to Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Spare Part Modal */}
      {isEditModalOpen && editingPart && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 border border-purple-100 shadow-2xl animate-in zoom-in-95 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Pencil size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900 m-0">Edit Spare Part / Material</h3>
                  <p className="text-xs text-gray-500 m-0">
                    Update inventory details and stock for {isAllBranchesView ? `${editingPart.branch || 'Tagoloan'} Branch` : branchLabel}
                  </p>
                </div>
              </div>
            </div>

            {editModalError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
                {editModalError}
              </div>
            )}

            {editModalSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 size={16} />
                <span>{editModalSuccess}</span>
              </div>
            )}

            <form onSubmit={handleEditPartSubmit} className="flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Part / Material Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. LCD Screen, iPhone Battery, Charging Flex"
                  value={editPartName}
                  onChange={(e) => setEditPartName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white text-gray-900 placeholder-gray-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Compatible Device / Model
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. iPhone 13, Galaxy S21"
                    value={editCompatibleModel}
                    onChange={(e) => setEditCompatibleModel(e.target.value)}
                    className="w-full h-[38px] px-3.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white text-gray-900 placeholder-gray-400"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Category
                  </label>
                  <CustomDropdown
                    value={editCategory}
                    onChange={setEditCategory}
                    options={PART_CATEGORY_OPTIONS}
                    placeholder="Select category"
                    size="sm"
                    usePortal
                    className="w-full"
                    buttonClassName="w-full !h-[38px] !rounded-xl !border !border-gray-200 hover:!border-purple-300 !bg-white !px-3.5 text-xs font-medium text-gray-900 shadow-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    {isAllBranchesView ? (editingPart.branch || 'Branch') : effectiveBranch} Stock (pcs) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editStock}
                    onChange={(e) => setEditStock(e.target.value)}
                    className="w-full h-[38px] px-3.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 font-bold bg-white text-gray-900 placeholder-gray-400"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Selling Price (₱) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="0"
                    value={formatPriceWithCommas(editPrice)}
                    onChange={(e) => setEditPrice(sanitizePriceInput(e.target.value))}
                    className="w-full h-[38px] px-3.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white text-gray-900 placeholder-gray-400"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Part Photo (Optional)
                </label>
                <div className="flex items-center gap-3">
                  {editImagePreview ? (
                    <div className="relative w-14 h-14 rounded-xl border border-purple-200 overflow-hidden shrink-0">
                      <img src={editImagePreview} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => { setEditImageFile(null); setEditImagePreview(null); }}
                        className="absolute top-1 right-1 bg-red-600 text-white rounded-full p-0.5 cursor-pointer border-none"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ) : null}
                  <label className="flex-1 px-3 py-2 border-2 border-dashed border-gray-200 hover:border-purple-300 rounded-xl text-center cursor-pointer bg-gray-50/50 hover:bg-purple-50/30 transition-colors">
                    <span className="text-xs text-purple-700 font-bold">
                      {editImagePreview ? 'Change Part Photo' : '+ Upload Part Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setEditImageFile(file);
                          setEditImagePreview(URL.createObjectURL(file));
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => { setIsEditModalOpen(false); setEditingPart(null); }}
                  disabled={isEditSubmitting}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-50 cursor-pointer bg-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] text-white font-bold text-xs hover:from-[#7a00b3] hover:to-[#a900e6] cursor-pointer border-none shadow-md shadow-purple-500/20 disabled:opacity-50"
                >
                  {isEditSubmitting ? 'Saving Changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
