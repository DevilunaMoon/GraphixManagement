import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { uploadToCloudinary } from '../../../lib/cloudinary';
import { getSession } from '../../../lib/session';
import { triggerStockAlert } from '../../../lib/stock-alerts';
import { logActivity } from '../../../lib/logger';
import { generateUniqueDeviceId, extractSequenceIndexFromId } from '../../../lib/unique-id';
import { isAccessoryProduct, validateRequiredPhoneUnits } from '../../../lib/imei';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function formatProductId(
  modelName: string,
  variantName?: string,
  customProductId?: string,
  isPreOwned: boolean = false
) {
  if (customProductId && customProductId.trim()) {
    return customProductId.trim().toUpperCase();
  }
  const cleanModel = (modelName || 'DEVICE')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  
  let result = '';
  if (!variantName || !variantName.trim() || variantName.toLowerCase() === 'standard' || variantName.toLowerCase() === 'std') {
    result = `${cleanModel}-STD`;
  } else {
    const trimmedVariant = variantName.trim().toUpperCase();
    const storageNumMatch = trimmedVariant.match(/^(\d+)\s*(GB|TB)$/i);
    let cleanVariant = '';
    if (storageNumMatch && storageNumMatch[1]) {
      cleanVariant = storageNumMatch[1];
    } else {
      cleanVariant = trimmedVariant
        .replace(/[^A-Z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
    }

    if (!cleanVariant) cleanVariant = 'STD';
    result = `${cleanModel}-${cleanVariant}`;
  }

  if (isPreOwned && !result.endsWith('-PO')) {
    result = `${result}-PO`;
  }
  return result;
}

async function resolveUniqueProductId(
  tx: any,
  baseProdId: string,
  excludeDeviceId: string | undefined,
  isPreOwned: boolean,
  usedInBatch: Set<string>
): Promise<string> {
  const isTaken = async (candidate: string) => {
    const upper = candidate.toUpperCase();
    if (usedInBatch.has(upper)) return true;
    const dup = await tx.deviceVariation.findFirst({
      where: {
        productId: { equals: candidate, mode: 'insensitive' },
        ...(excludeDeviceId ? { deviceId: { not: excludeDeviceId } } : {})
      },
      select: { id: true }
    });
    return Boolean(dup);
  };

  if (!(await isTaken(baseProdId))) {
    usedInBatch.add(baseProdId.toUpperCase());
    return baseProdId;
  }

  const condSuffix = isPreOwned ? '-PO' : '-BN';
  if (!baseProdId.toUpperCase().endsWith(condSuffix)) {
    const withCond = `${baseProdId}${condSuffix}`;
    if (!(await isTaken(withCond))) {
      usedInBatch.add(withCond.toUpperCase());
      return withCond;
    }
  }

  let counter = 2;
  while (counter < 1000) {
    const candidate = `${baseProdId}-${counter}`;
    if (!(await isTaken(candidate))) {
      usedInBatch.add(candidate.toUpperCase());
      return candidate;
    }
    counter++;
  }

  const fallback = `${baseProdId}-${Date.now().toString().slice(-4)}`;
  usedInBatch.add(fallback.toUpperCase());
  return fallback;
}

export async function GET(req: Request) {
  try {
    const session = await getSession();
    const isSuperAdmin = session?.role === 'SUPER_ADMIN';

    const { searchParams } = new URL(req.url);
    const pageStr = searchParams.get('page');
    const limitStr = searchParams.get('limit');
    const search = searchParams.get('search') || '';
    const brand = searchParams.get('brand') || '';
    const typeFilter = searchParams.get('type') || '';
    const branchParam = searchParams.get('branch');
    const stockStatus = searchParams.get('stockStatus'); // 'all' | 'low' | 'out'
    const condition = searchParams.get('condition') || ''; // 'all' | 'new' | 'pre-owned'

    // RBAC: Super Admin can query any branch or 'all'. Branch Admin and Cashier are strictly scoped to their assigned branch.
    const activeBranch = isSuperAdmin
      ? (branchParam === 'all' ? undefined : (branchParam || undefined))
      : (session && (session.role === 'ADMIN' || session.role === 'CASHIER'))
        ? (session.branch || 'Tagoloan')
        : (branchParam === 'all' ? undefined : (branchParam || undefined));

    const branches = ['Tagoloan', 'Villanueva', 'Jasaan'];

    const where: any = {};
    if (condition === 'pre-owned' || condition === 'Pre-Owned') {
      where.isPreOwned = true;
    } else if (condition === 'new' || condition === 'New') {
      where.isPreOwned = false;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { specs: { contains: search, mode: 'insensitive' } },
        { variations: { some: { productId: { contains: search, mode: 'insensitive' } } } },
        { variations: { some: { name: { contains: search, mode: 'insensitive' } } } }
      ];
    }

    if (brand && brand !== 'All Brands') {
      where.name = {
        ...(where.name || {}),
        contains: brand,
        mode: 'insensitive'
      };
    }

    const categoryId = searchParams.get('categoryId') || '';
    if (categoryId && categoryId !== 'All' && categoryId !== 'All Categories') {
      where.categoryId = categoryId;
    }

    if (activeBranch) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { branch: { equals: activeBranch, mode: 'insensitive' } },
            { branchStocks: { some: { branch: { equals: activeBranch, mode: 'insensitive' }, stock: { gt: 0 } } } },
            { variations: { some: { branchStocks: { some: { branch: { equals: activeBranch, mode: 'insensitive' }, stock: { gt: 0 } } } } } }
          ]
        }
      ];
    }

    const rawDevices = await prisma.device.findMany({
      where,
      include: {
        category: true,
        variations: {
          include: {
            branchStocks: true
          }
        },
        branchStocks: true
      },
      orderBy: { createdAt: 'desc' }
    });

    // Format devices with rich multi-branch variant breakdowns
    let formattedDevices = rawDevices
      .map((device) => {
        const devVariations = (device.variations || []).map((v) => {
          const prodId = v.productId || formatProductId(device.name, v.name);
          const branchStockMap: Record<string, number> = {
            Tagoloan: 0,
            Villanueva: 0,
            Jasaan: 0
          };

          (v.branchStocks || []).forEach((bs) => {
            if (bs.branch) {
              branchStockMap[bs.branch] = bs.stock;
            }
          });

          const totalVariantStock = Object.values(branchStockMap).reduce((sum, s) => sum + s, 0);
          const currentBranchVariantStock = activeBranch ? (branchStockMap[activeBranch] ?? 0) : totalVariantStock;

          return {
            id: v.id,
            type: v.type || 'Storage',
            name: v.name,
            productId: prodId,
            price: v.price,
            cost: v.cost,
            stock: currentBranchVariantStock,
            totalStock: totalVariantStock,
            branchStocks: branchStockMap,
            tagoloanStock: branchStockMap.Tagoloan || 0,
            villanuevaStock: branchStockMap.Villanueva || 0,
            jasaanStock: branchStockMap.Jasaan || 0,
            isOutOfStock: currentBranchVariantStock === 0,
            isLowStock: currentBranchVariantStock > 0 && currentBranchVariantStock < 5
          };
        });

        // Compute device-level branch stock
        const devBranchStockMap: Record<string, number> = {
          Tagoloan: 0,
          Villanueva: 0,
          Jasaan: 0
        };

        branches.forEach((b) => {
          if (devVariations.length > 0) {
            devBranchStockMap[b] = devVariations.reduce((sum, v) => sum + (v.branchStocks[b] || 0), 0);
          } else {
            const bs = (device.branchStocks || []).find((s) => s.branch === b);
            devBranchStockMap[b] = bs ? bs.stock : (device.branch === b ? device.stock : 0);
          }
        });

        const totalDeviceStock = Object.values(devBranchStockMap).reduce((sum, s) => sum + s, 0);
        const activeBranchStock = activeBranch ? (devBranchStockMap[activeBranch] ?? 0) : totalDeviceStock;
        const belongsToActiveBranch = !activeBranch || (device.branch && device.branch.toLowerCase() === activeBranch.toLowerCase()) || activeBranchStock > 0;

        const parseCapacityGb = (name?: string | null) => {
          if (!name) return Number.MAX_SAFE_INTEGER;
          const m = String(name).trim().match(/(\d+)\s*(GB|TB)/i);
          if (!m || !m[1]) return Number.MAX_SAFE_INTEGER;
          const n = parseInt(m[1], 10);
          return (m[2] || 'GB').toUpperCase() === 'TB' ? n * 1024 : n;
        };
        devVariations.sort((a: any, b: any) => parseCapacityGb(a.name) - parseCapacityGb(b.name));

        return {
          ...device,
          stock: activeBranchStock,
          totalStock: totalDeviceStock,
          branchStockMap: devBranchStockMap,
          tagoloanStock: devBranchStockMap.Tagoloan || 0,
          villanuevaStock: devBranchStockMap.Villanueva || 0,
          jasaanStock: devBranchStockMap.Jasaan || 0,
          isOutOfStock: activeBranchStock === 0,
          isLowStock: activeBranchStock > 0 && activeBranchStock < 5,
          belongsToActiveBranch,
          variations: devVariations
        };
      })
      .filter((device) => {
        if (activeBranch) {
          return device.belongsToActiveBranch;
        }
        return true;
      });

    // Stock Status filter ('low' | 'out')
    if (stockStatus === 'low') {
      formattedDevices = formattedDevices.filter(d => d.isLowStock);
    } else if (stockStatus === 'out') {
      formattedDevices = formattedDevices.filter(d => d.isOutOfStock);
    }

    // Type filter
    if (typeFilter && typeFilter !== 'all') {
      formattedDevices = formattedDevices.filter(p => {
        const pName = (p.name || '').toLowerCase();
        const pSpecs = (p.specs || '').toLowerCase();
        const pCat = (p.category?.name || '').toLowerCase();

        if (typeFilter === 'smartphone') {
          const isPhoneWord = pName.includes('phone') || pName.includes('mobile') || pName.includes('smartphone') || 
                              pSpecs.includes('phone') || pSpecs.includes('mobile') ||
                              pCat.includes('phone') || pCat.includes('mobile') || pCat.includes('smartphone');
          
          const isPhoneBrand = ['apple', 'samsung', 'xiaomi', 'oppo', 'vivo', 'realme', 'infinix', 'itel', 'huawei', 'oneplus'].some(b => 
            pName.includes(b) || pCat.includes(b)
          );

          const isAccessory = pName.includes('case') || pName.includes('charger') || pName.includes('cable') || 
                              pName.includes('earphone') || pName.includes('headset') || pName.includes('buds') || 
                              pName.includes('watch') || pName.includes('peripherals') || pName.includes('accessories') ||
                              pName.includes('keyboard') || pName.includes('mouse') || pName.includes('tempered') ||
                              pCat.includes('accessories') || pCat.includes('peripherals');
                              
          const isIpadOrLaptop = pName.includes('ipad') || pName.includes('tablet') || pName.includes('tab') || 
                                 pName.includes('laptop') || pName.includes('macbook') || pName.includes('notebook') ||
                                 pSpecs.includes('ipad') || pSpecs.includes('tablet') || pSpecs.includes('laptop');

          return (isPhoneWord || isPhoneBrand) && !isAccessory && !isIpadOrLaptop;
        } 
        else if (typeFilter === 'laptop') {
          return pName.includes('laptop') || pName.includes('macbook') || pName.includes('notebook') || 
                 pName.includes('thinkpad') || pName.includes('zenbook') || pName.includes('chromebook') ||
                 pSpecs.includes('laptop') || pSpecs.includes('macbook') || pSpecs.includes('notebook') ||
                 pCat.includes('laptop') || pCat.includes('macbook');
        } 
        else if (typeFilter === 'ipad') {
          return pName.includes('ipad') || pName.includes('tablet') || pName.includes('tab') || pName.includes('pad') ||
                 pSpecs.includes('ipad') || pSpecs.includes('tablet') || pSpecs.includes('tab') ||
                 pCat.includes('ipad') || pCat.includes('tablet') || pCat.includes('tab');
        } 
        else if (typeFilter === 'tv') {
          return pName.includes('tv') || pName.includes('television') || pName.includes('smart tv') || pName.includes('led tv') ||
                 pSpecs.includes('tv') || pSpecs.includes('television') ||
                 pCat.includes('tv') || pCat.includes('television');
        } 
        else if (typeFilter === 'speaker') {
          return pName.includes('speaker') || pName.includes('audio') || pName.includes('soundbar') || pName.includes('subwoofer') ||
                 pSpecs.includes('speaker') || pSpecs.includes('audio') ||
                 pCat.includes('speaker') || pCat.includes('audio');
        } 
        else if (typeFilter === 'phone accessories') {
          return pName.includes('case') || pName.includes('charger') || pName.includes('cable') || 
                 pName.includes('earphone') || pName.includes('headset') || pName.includes('buds') || 
                 pName.includes('watch') || pName.includes('peripherals') || pName.includes('accessories') ||
                 pName.includes('tempered') || pName.includes('powerbank') || pName.includes('hub') ||
                 pCat.includes('accessories') || pCat.includes('peripherals');
        }
        return true;
      });
    }

    if (pageStr) {
      const page = Math.max(1, parseInt(pageStr, 10) || 1);
      const limit = Math.max(1, parseInt(limitStr || '15', 10) || 15);
      const skip = (page - 1) * limit;
      const total = formattedDevices.length;
      const paginated = formattedDevices.slice(skip, skip + limit);

      return NextResponse.json({
        devices: paginated,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }, {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate'
        }
      });
    }

    return NextResponse.json(formattedDevices, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate'
      }
    });
  } catch (error) {
    console.error('Error fetching devices:', error);
    return NextResponse.json({ error: 'Failed to fetch devices' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isSuperAdmin = session.role === 'SUPER_ADMIN';
    const formData = await req.formData();
    const customBranch = formData.get('branch') as string;

    const operatingBranch = isSuperAdmin
      ? (customBranch && customBranch !== 'all' ? customBranch : 'Tagoloan')
      : (session.branch || 'Tagoloan');

    const currentUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { name: true, email: true }
    });
    const performerName = currentUser?.name || currentUser?.email || (isSuperAdmin ? 'Super Admin' : `${operatingBranch} Branch Admin`);

    const name = formData.get('deviceName') as string;
    const priceStr = formData.get('devicePrice') as string;
    const costStr = (formData.get('deviceCost') as string) || (formData.get('cost') as string) || '0';
    const stockStr = formData.get('deviceStocks') as string;
    const categoryIdInput = (formData.get('deviceCategory') as string) || (formData.get('categoryId') as string);
    const specs = formData.get('deviceSpecs') as string;
    const asLowAs = formData.get('deviceAsLowAs') as string;
    const warranty = formData.get('deviceWarranty') as string;
    const downpayment = formData.get('deviceDownpayment') as string;
    const imagesForm = formData.getAll('deviceImages') as File[];
    const singleImage = formData.get('deviceImage') as File | null;
    const downpaymentFormImage = formData.get('deviceDownpaymentImage') as File | null;
    const variationsStr = formData.get('variations') as string;

    const type = (formData.get('deviceType') as string) || (formData.get('type') as string) || 'Smartphone';
    const isPreOwned = formData.get('isPreOwned') === 'true';

    let variations: any[] = [];
    if (variationsStr) {
      try {
        variations = JSON.parse(variationsStr);
      } catch (e) { }
    }

    // Server-side enforcement: non-accessory phone/device units must have valid 14-16 digit IMEI & Color
    if (variations.length > 0) {
      let resolvedCatName = '';
      if (categoryIdInput) {
        try {
          const catRecord = await prisma.category.findUnique({
            where: { id: categoryIdInput },
            select: { name: true }
          });
          resolvedCatName = catRecord?.name || '';
        } catch {}
      }
      if (!isAccessoryProduct(resolvedCatName, type, name)) {
        const validation = validateRequiredPhoneUnits(variations, (v) => {
          if (Array.isArray(v.unitDetails) && v.unitDetails.length > 0) return v.unitDetails.length;
          return Number(v.stock || 0);
        });
        if (!validation.valid) {
          return NextResponse.json(
            { error: validation.error || 'Required IMEI and Color fields are missing.' },
            { status: 400 }
          );
        }
      }
    }

    let categoryId = categoryIdInput;
    if (!categoryId) {
      try {
        const spareCatName = type === 'Spare Part' ? 'Spare Parts' : 'General';
        let defaultCat = await prisma.category.findFirst({
          where: { name: { in: ['Spare Parts', 'Spare Part', 'Repair Materials', 'Materials', spareCatName], mode: 'insensitive' } }
        });
        if (!defaultCat) {
          defaultCat = await prisma.category.create({
            data: { name: spareCatName }
          });
        }
        categoryId = defaultCat.id;
      } catch (catErr) {
        console.error('Error auto-resolving category:', catErr);
      }
    }

    if (!name || !priceStr || !costStr || !stockStr || !categoryId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const filesToUpload = (imagesForm.length > 0 ? imagesForm : (singleImage ? [singleImage] : [])).slice(0, 5);
    let imageUrls: string[] = [];

    if (filesToUpload.length > 0) {
      for (const file of filesToUpload) {
        if (file && file.name && file.size > 0) {
          const buffer = Buffer.from(await file.arrayBuffer());
          const imageUrl = await uploadToCloudinary(buffer, 'devices');
          imageUrls.push(imageUrl);
        }
      }
    }

    const primaryImage = imageUrls.length > 0 ? imageUrls[0] : null;

    let downpaymentImageUrl = null;
    if (downpaymentFormImage && downpaymentFormImage.name && downpaymentFormImage.size > 0) {
      const buffer = Buffer.from(await downpaymentFormImage.arrayBuffer());
      downpaymentImageUrl = await uploadToCloudinary(buffer, 'devices/downpayments');
    }

    const discountStr = (formData.get('deviceDiscount') as string) || (formData.get('discount') as string) || '0';
    const discount = Math.max(0, Math.min(100, parseFloat(discountStr) || 0));

    const discountStartDateStr = (formData.get('discountStartDate') as string) || null;
    const discountEndDateStr = (formData.get('discountEndDate') as string) || null;
    const discountStartDate = discountStartDateStr ? new Date(discountStartDateStr) : null;
    const discountEndDate = discountEndDateStr ? new Date(discountEndDateStr) : null;

    const branches = ['Tagoloan', 'Villanueva', 'Jasaan'];

    const device = await prisma.$transaction(async (tx) => {
      // Check if product already exists to avoid duplication (Section 17)
      const existingDevice = await tx.device.findFirst({
        where: {
          name: { equals: name.trim(), mode: 'insensitive' },
          isPreOwned: isPreOwned
        },
        include: {
          variations: true,
          branchStocks: true
        }
      });

      // Resolve unique Product IDs across other devices (never collide Brand New vs Pre-Owned)
      const usedProdIdsInBatch = new Set<string>();
      const resolvedProdIds: string[] = [];
      if (variations.length > 0) {
        for (const v of variations) {
          const baseProdId = formatProductId(name, v.name, v.productId, isPreOwned);
          const uniqueProdId = await resolveUniqueProductId(
            tx,
            baseProdId,
            existingDevice?.id,
            isPreOwned,
            usedProdIdsInBatch
          );
          resolvedProdIds.push(uniqueProdId);
        }
      }

      if (existingDevice) {
        // Product already exists: synchronize variations and branch inventory
        let addedTotalStock = 0;

        if (variations.length > 0) {
          for (let vIdx = 0; vIdx < variations.length; vIdx++) {
            const v = variations[vIdx];
            const prodId = resolvedProdIds[vIdx] || formatProductId(name, v.name, v.productId, isPreOwned);
            const varStock = parseInt(v.stock || 0, 10);

            // Compute branch stock values
            const opBranchLower = (operatingBranch || 'Tagoloan').trim().toLowerCase();
            const tagStock = isSuperAdmin 
              ? (v.tagoloanStock !== undefined ? parseInt(v.tagoloanStock, 10) : (opBranchLower === 'tagoloan' ? varStock : 0))
              : (opBranchLower === 'tagoloan' ? (parseInt(v.tagoloanStock ?? v.stock ?? 0, 10)) : 0);

            const vilStock = isSuperAdmin
              ? (v.villanuevaStock !== undefined ? parseInt(v.villanuevaStock, 10) : (opBranchLower === 'villanueva' ? varStock : 0))
              : (opBranchLower === 'villanueva' ? (parseInt(v.villanuevaStock ?? v.stock ?? 0, 10)) : 0);

            const jasStock = isSuperAdmin
              ? (v.jasaanStock !== undefined ? parseInt(v.jasaanStock, 10) : (opBranchLower === 'jasaan' ? varStock : 0))
              : (opBranchLower === 'jasaan' ? (parseInt(v.jasaanStock ?? v.stock ?? 0, 10)) : 0);

            const branchStockValues: Record<string, number> = {
              Tagoloan: isNaN(tagStock) ? 0 : tagStock,
              Villanueva: isNaN(vilStock) ? 0 : vilStock,
              Jasaan: isNaN(jasStock) ? 0 : jasStock
            };

            const allocatedStock = isSuperAdmin ? (tagStock + vilStock + jasStock) : (branchStockValues[operatingBranch] || 0);
            addedTotalStock += allocatedStock;

            // Check if this specific variation exists on the device
            let existingVar = existingDevice.variations.find(
              ev => (ev.name && v.name && ev.name.toLowerCase() === v.name.toLowerCase()) ||
                    (ev.productId && prodId && ev.productId.toUpperCase() === prodId.toUpperCase())
            );

            if (existingVar) {
              // Update price/cost and add stock
              await tx.deviceVariation.update({
                where: { id: existingVar.id },
                data: {
                  price: parseFloat(v.price || priceStr),
                  cost: parseFloat(v.cost || costStr),
                  stock: { increment: allocatedStock }
                }
              });

              // Update branch stocks
              for (const b of branches) {
                const existingBs = await tx.branchStock.findFirst({
                  where: {
                    deviceId: existingDevice.id,
                    variationId: existingVar.id,
                    branch: b
                  }
                });

                if (existingBs) {
                  const stockToAdd = isSuperAdmin ? (branchStockValues[b] || 0) : (b === operatingBranch ? (branchStockValues[b] || 0) : 0);
                  if (stockToAdd > 0) {
                    await tx.branchStock.update({
                      where: { id: existingBs.id },
                      data: {
                        stock: { increment: stockToAdd }
                      }
                    });
                  }
                } else {
                  await tx.branchStock.create({
                    data: {
                      deviceId: existingDevice.id,
                      variationId: existingVar.id,
                      branch: b,
                      productId: prodId,
                      stock: branchStockValues[b] || 0,
                      sold: 0
                    }
                  });
                }
              }
            } else {
              // Create new variant on existing device
              const createdVar = await tx.deviceVariation.create({
                data: {
                  deviceId: existingDevice.id,
                  type: v.type || 'Storage',
                  name: v.name,
                  productId: prodId,
                  price: parseFloat(v.price || priceStr),
                  cost: parseFloat(v.cost || costStr),
                  stock: allocatedStock
                }
              });

              for (const b of branches) {
                await tx.branchStock.create({
                  data: {
                    deviceId: existingDevice.id,
                    variationId: createdVar.id,
                    branch: b,
                    productId: prodId,
                    stock: branchStockValues[b] || 0,
                    sold: 0
                  }
                });
              }

              const unitIds: string[] = Array.isArray(v.uniqueIds) && v.uniqueIds.length > 0
                ? v.uniqueIds
                : (v.uniqueId && String(v.uniqueId).trim() ? [String(v.uniqueId).trim()] : []);
              const unitDetails: Array<{ uniqueId?: string; imei?: string; color?: string }> = Array.isArray(v.unitDetails)
                ? v.unitDetails
                : [];

              const branchUnits = await tx.deviceUnit.findMany({
                where: { branch: { equals: operatingBranch, mode: 'insensitive' } },
                select: { imei: true, notes: true }
              });
              let branchMaxSeq = 0;
              for (const bu of branchUnits) {
                const s1 = extractSequenceIndexFromId(bu.imei);
                const s2 = extractSequenceIndexFromId(bu.notes || '');
                const s = Math.max(s1, s2);
                if (s > branchMaxSeq) branchMaxSeq = s;
              }
              let nextBranchSeq = Math.max(branchMaxSeq, branchUnits.length);

              for (let u = 0; u < allocatedStock; u++) {
                nextBranchSeq++;
                const detail = unitDetails[u] || {};
                const fallbackUid = generateUniqueDeviceId(name, operatingBranch, nextBranchSeq);
                const rawUid = detail.uniqueId || unitIds[u] || fallbackUid;
                let cleanUid = String(rawUid || fallbackUid).trim().toUpperCase();
                const rawRealImei = detail.imei ? String(detail.imei).trim() : '';
                const unitColor = (detail.color || v.color || '').trim();

                let storedImei = rawRealImei || cleanUid;
                const exists = await tx.deviceUnit.findUnique({ where: { imei: storedImei } });
                if (exists) {
                  let probe = nextBranchSeq;
                  while (await tx.deviceUnit.findUnique({ where: { imei: generateUniqueDeviceId(name, operatingBranch, probe) } })) {
                    probe++;
                  }
                  cleanUid = generateUniqueDeviceId(name, operatingBranch, probe);
                  storedImei = cleanUid;
                  nextBranchSeq = probe;
                }

                const noteParts = [`UID:${cleanUid}`];
                if (unitColor) noteParts.push(`Color:${unitColor}`);

                await tx.deviceUnit.create({
                  data: {
                    deviceId: existingDevice.id,
                    variationId: createdVar.id,
                    productId: prodId,
                    branch: operatingBranch,
                    imei: storedImei,
                    notes: noteParts.join('; '),
                    status: 'Available'
                  }
                }).catch(() => {});
              }
            }
          }
        } else {
          // Standard item without capacity variations
          const defaultProdId = await resolveUniqueProductId(
            tx,
            formatProductId(name, 'STD', undefined, isPreOwned),
            existingDevice.id,
            isPreOwned,
            usedProdIdsInBatch
          );
          const totalStock = parseInt(stockStr, 10);
          addedTotalStock += totalStock;

          let existingVar = existingDevice.variations.find(ev => ev.name === 'Standard' || ev.productId === defaultProdId);
          if (existingVar) {
            await tx.deviceVariation.update({
              where: { id: existingVar.id },
              data: {
                stock: { increment: totalStock },
                price: parseFloat(priceStr),
                cost: parseFloat(costStr)
              }
            });

            const existingBs = await tx.branchStock.findFirst({
              where: {
                deviceId: existingDevice.id,
                variationId: existingVar.id,
                branch: operatingBranch
              }
            });

            if (existingBs) {
              await tx.branchStock.update({
                where: { id: existingBs.id },
                data: { stock: { increment: totalStock } }
              });
            } else {
              await tx.branchStock.create({
                data: {
                  deviceId: existingDevice.id,
                  variationId: existingVar.id,
                  branch: operatingBranch,
                  productId: defaultProdId,
                  stock: totalStock,
                  sold: 0
                }
              });
            }
          } else {
            const createdVar = await tx.deviceVariation.create({
              data: {
                deviceId: existingDevice.id,
                type: 'Model',
                name: 'Standard',
                productId: defaultProdId,
                price: parseFloat(priceStr),
                cost: parseFloat(costStr),
                stock: totalStock
              }
            });

            for (const b of branches) {
              const bStock = b === operatingBranch ? totalStock : 0;
              await tx.branchStock.create({
                data: {
                  deviceId: existingDevice.id,
                  variationId: createdVar.id,
                  branch: b,
                  productId: defaultProdId,
                  stock: bStock,
                  sold: 0
                }
              });
            }
          }
        }

        // Update existing device aggregate stock
        const updatedDevice = await tx.device.update({
          where: { id: existingDevice.id },
          data: {
            stock: { increment: addedTotalStock },
            ...(specs ? { specs } : {}),
            ...(primaryImage ? { image: primaryImage } : {}),
            ...(imageUrls.length > 0 ? { images: imageUrls } : {})
          }
        });

        return updatedDevice;
      }

      // New product creation
      const createdDevice = await tx.device.create({
        data: {
          name,
          price: parseFloat(priceStr),
          cost: parseFloat(costStr),
          stock: parseInt(stockStr, 10),
          branch: operatingBranch,
          type,
          discount,
          discountStartDate,
          discountEndDate,
          isPreOwned,
          ...(categoryId ? { category: { connect: { id: categoryId } } } : {}),
          specs: specs || null,
          image: primaryImage,
          images: imageUrls,
          downpaymentImage: downpaymentImageUrl,
          asLowAs: asLowAs || null,
          warranty: warranty || null,
          downpayment: downpayment || null
        }
      });

      if (variations.length > 0) {
        for (let vIdx = 0; vIdx < variations.length; vIdx++) {
          const v = variations[vIdx];
          const prodId = resolvedProdIds[vIdx] || formatProductId(name, v.name, v.productId, isPreOwned);
          const varStock = parseInt(v.stock || 0, 10);
          
          // Branch stock allocation
          const opBranchLower = (operatingBranch || 'Tagoloan').trim().toLowerCase();
          const tagStock = isSuperAdmin
            ? (v.tagoloanStock !== undefined ? parseInt(v.tagoloanStock, 10) : (opBranchLower === 'tagoloan' ? varStock : 0))
            : (opBranchLower === 'tagoloan' ? (parseInt(v.tagoloanStock ?? v.stock ?? 0, 10)) : 0);

          const vilStock = isSuperAdmin
            ? (v.villanuevaStock !== undefined ? parseInt(v.villanuevaStock, 10) : (opBranchLower === 'villanueva' ? varStock : 0))
            : (opBranchLower === 'villanueva' ? (parseInt(v.villanuevaStock ?? v.stock ?? 0, 10)) : 0);

          const jasStock = isSuperAdmin
            ? (v.jasaanStock !== undefined ? parseInt(v.jasaanStock, 10) : (opBranchLower === 'jasaan' ? varStock : 0))
            : (opBranchLower === 'jasaan' ? (parseInt(v.jasaanStock ?? v.stock ?? 0, 10)) : 0);

          const branchStockValues: Record<string, number> = {
            Tagoloan: isNaN(tagStock) ? 0 : tagStock,
            Villanueva: isNaN(vilStock) ? 0 : vilStock,
            Jasaan: isNaN(jasStock) ? 0 : jasStock
          };

          const allocatedStock = isSuperAdmin ? (tagStock + vilStock + jasStock) : (branchStockValues[operatingBranch] || 0);

          const createdVar = await tx.deviceVariation.create({
            data: {
              deviceId: createdDevice.id,
              type: v.type || 'Storage',
              name: v.name,
              productId: prodId,
              price: parseFloat(v.price || priceStr),
              cost: parseFloat(v.cost || costStr),
              stock: allocatedStock
            }
          });

          const unitIds: string[] = Array.isArray(v.uniqueIds) && v.uniqueIds.length > 0
            ? v.uniqueIds
            : (v.uniqueId && String(v.uniqueId).trim() ? [String(v.uniqueId).trim()] : []);
          const unitDetails: Array<{ uniqueId?: string; imei?: string; color?: string }> = Array.isArray(v.unitDetails)
            ? v.unitDetails
            : [];

          const branchUnits = await tx.deviceUnit.findMany({
            where: { branch: { equals: operatingBranch, mode: 'insensitive' } },
            select: { imei: true, notes: true }
          });
          let branchMaxSeq = 0;
          for (const bu of branchUnits) {
            const s1 = extractSequenceIndexFromId(bu.imei);
            const s2 = extractSequenceIndexFromId(bu.notes || '');
            const s = Math.max(s1, s2);
            if (s > branchMaxSeq) branchMaxSeq = s;
          }
          let nextBranchSeq = Math.max(branchMaxSeq, branchUnits.length);

          for (let u = 0; u < allocatedStock; u++) {
            nextBranchSeq++;
            const detail = unitDetails[u] || {};
            const fallbackUid = generateUniqueDeviceId(name, operatingBranch, nextBranchSeq);
            const rawUid = detail.uniqueId || unitIds[u] || fallbackUid;
            let cleanUid = String(rawUid || fallbackUid).trim().toUpperCase();
            const rawRealImei = detail.imei ? String(detail.imei).trim() : '';
            const unitColor = (detail.color || v.color || '').trim();

            let storedImei = rawRealImei || cleanUid;
            const exists = await tx.deviceUnit.findUnique({ where: { imei: storedImei } });
            if (exists) {
              let probe = nextBranchSeq;
              while (await tx.deviceUnit.findUnique({ where: { imei: generateUniqueDeviceId(name, operatingBranch, probe) } })) {
                probe++;
              }
              cleanUid = generateUniqueDeviceId(name, operatingBranch, probe);
              storedImei = cleanUid;
              nextBranchSeq = probe;
            }

            const noteParts = [`UID:${cleanUid}`];
            if (unitColor) noteParts.push(`Color:${unitColor}`);

            await tx.deviceUnit.create({
              data: {
                deviceId: createdDevice.id,
                variationId: createdVar.id,
                productId: prodId,
                branch: operatingBranch,
                imei: storedImei,
                notes: noteParts.join('; '),
                status: 'Available'
              }
            }).catch(() => {});
          }

          for (const b of branches) {
            const bStock = branchStockValues[b] || 0;
            await tx.branchStock.create({
              data: {
                deviceId: createdDevice.id,
                variationId: createdVar.id,
                branch: b,
                productId: prodId,
                stock: bStock,
                sold: 0
              }
            });

            // Log stock movement for newly added product variation
            if (bStock > 0 || b === operatingBranch) {
              await tx.stockMovement.create({
                data: {
                  type: 'NEW_PRODUCT',
                  deviceId: createdDevice.id,
                  variationId: createdVar.id,
                  productId: prodId,
                  productName: `${name} (${v.name})`,
                  branch: b,
                  quantity: bStock,
                  previousStock: 0,
                  newStock: bStock,
                  notes: `Initial stock registration under ${b} branch`,
                  performedBy: performerName,
                  userRole: session.role || 'ADMIN'
                }
              }).catch((smErr) => console.error('Failed to log stock movement for new variant:', smErr));
            }
          }
        }
      } else {
        // Standard item without capacity variations
        const defaultProdId = await resolveUniqueProductId(
          tx,
          formatProductId(name, 'STD', undefined, isPreOwned),
          undefined,
          isPreOwned,
          usedProdIdsInBatch
        );
        const totalStock = parseInt(stockStr, 10);
        const createdVar = await tx.deviceVariation.create({
          data: {
            deviceId: createdDevice.id,
            type: 'Model',
            name: 'Standard',
            productId: defaultProdId,
            price: parseFloat(priceStr),
            cost: parseFloat(costStr),
            stock: totalStock
          }
        });

        for (const b of branches) {
          const bStock = b === operatingBranch ? totalStock : 0;
          await tx.branchStock.create({
            data: {
              deviceId: createdDevice.id,
              variationId: createdVar.id,
              branch: b,
              productId: defaultProdId,
              stock: bStock,
              sold: 0
            }
          });

          // Log stock movement for newly added standard product
          if (bStock > 0 || b === operatingBranch) {
            await tx.stockMovement.create({
              data: {
                type: 'NEW_PRODUCT',
                deviceId: createdDevice.id,
                variationId: createdVar.id,
                productId: defaultProdId,
                productName: name,
                branch: b,
                quantity: bStock,
                previousStock: 0,
                newStock: bStock,
                notes: `Initial stock registration under ${b} branch`,
                performedBy: performerName,
                userRole: session.role || 'ADMIN'
              }
            }).catch((smErr) => console.error('Failed to log stock movement for new standard product:', smErr));
          }
        }
      }

      return createdDevice;
    });

    await logActivity({
      action: 'ADD_DEVICE',
      description: `Added/synchronized product '${name}' with multi-branch variant support (Stock: ${stockStr})`,
      branch: operatingBranch,
      userId: session.userId,
      userRole: session.role
    });

    // Strict Branch Scoping (Option A):
    // Only notify Super Admins and the specific Branch Admins of the branch where the product was added.
    try {
      const adminUsers = await prisma.user.findMany({
        where: {
          status: 'Active',
          OR: [
            { role: 'SUPER_ADMIN' },
            {
              role: 'ADMIN',
              branch: { equals: operatingBranch, mode: 'insensitive' }
            }
          ]
        },
        select: { id: true, role: true, branch: true }
      });

      if (adminUsers.length > 0) {
        const notificationsData = adminUsers.map((admin) => ({
          userId: admin.id,
          title: `New Product Added: ${name}`,
          message: `A new product "${name}" was newly registered under ${operatingBranch} branch by ${performerName}.`,
          type: 'NEW_PRODUCT',
          branch: operatingBranch
        }));

        await prisma.notification.createMany({
          data: notificationsData
        });
      }
    } catch (notifErr) {
      console.error('Failed to broadcast new product notification to branch admins:', notifErr);
    }

    await triggerStockAlert({
      deviceId: device.id,
      branch: isSuperAdmin ? undefined : operatingBranch,
      ignoreNeverStockedZero: true
    });

    return NextResponse.json(device, { status: 201 });
  } catch (error: any) {
    console.error('Error creating device:', error);
    return NextResponse.json({ error: error?.message || 'Failed to create device' }, { status: 400 });
  }
}
