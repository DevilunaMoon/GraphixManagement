import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { uploadToCloudinary } from '../../../../lib/cloudinary';
import { getSession } from '../../../../lib/session';
import { triggerStockAlert } from '../../../../lib/stock-alerts';
import { isAccessoryProduct, validateRequiredPhoneUnits } from '../../../../lib/imei';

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
  excludeDeviceId: string,
  isPreOwned: boolean,
  usedInBatch: Set<string>
): Promise<string> {
  const isTaken = async (candidate: string) => {
    const upper = candidate.toUpperCase();
    if (usedInBatch.has(upper)) return true;
    const dup = await tx.deviceVariation.findFirst({
      where: {
        productId: { equals: candidate, mode: 'insensitive' },
        deviceId: { not: excludeDeviceId }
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

function isStorageCapacityLabel(name?: string | null): boolean {
  if (!name) return false;
  return /\b\d+\s*(GB|TB)\b/i.test(name.trim());
}

function parseStorageSizeInGb(name?: string | null): number {
  if (!name) return Number.MAX_SAFE_INTEGER;
  const match = name.trim().match(/(\d+)\s*(GB|TB)/i);
  if (!match || !match[1]) return Number.MAX_SAFE_INTEGER;
  const num = parseInt(match[1], 10);
  const unit = (match[2] || 'GB').toUpperCase();
  return unit === 'TB' ? num * 1024 : num;
}

function normalizeVariationType(rawType?: string | null, name?: string | null): string {
  const t = (rawType || '').trim();
  if (!t || (t.toLowerCase() === 'unit' && isStorageCapacityLabel(name))) {
    return 'Storage';
  }
  return t;
}

function extractColorsFromNotes(notes?: string | null): string[] {
  if (!notes) return [];
  const match = notes.match(/(?:^|;\s*)Color:\s*([^;]+)/i);
  if (!match || !match[1]) return [];
  return match[1]
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c.length > 0 && c !== '—' && c !== '-');
}

function upsertColorInNotes(notes: string | null | undefined, color: string): string {
  const cleanColor = color.trim();
  const parts = (notes || '')
    .split(';')
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !/^Color:/i.test(p));
  if (cleanColor) {
    parts.push(`Color:${cleanColor}`);
  }
  return parts.join('; ');
}

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const params = await props.params;
    const { id } = params;
    const [device, activeBranchesDb] = await Promise.all([
      prisma.device.findUnique({
        where: { id },
        include: {
          variations: {
            include: {
              branchStocks: true
            }
          },
          deviceUnits: {
            where: { status: 'Available' },
            select: {
              id: true,
              imei: true,
              branch: true,
              variationId: true,
              productId: true,
              notes: true,
              status: true
            }
          },
          category: true,
          branchStocks: true
        }
      }),
      prisma.branch.findMany({
        where: { status: 'Active' },
        select: { name: true }
      })
    ]);

    if (!device) {
      return NextResponse.json({ error: 'Device not found' }, { status: 404 });
    }

    let hasPurchased = false;
    const session = await getSession();
    if (session && session.userId) {
      const purchase = await prisma.purchase.findFirst({
        where: {
          userId: session.userId,
          deviceId: id
        }
      });
      if (purchase) {
        hasPurchased = true;
      }
    }

    const branches = Array.from(
      new Set(['Tagoloan', 'Villanueva', 'Jasaan', ...activeBranchesDb.map((b) => b.name)])
    );
    const branchAvailability: Record<string, {
      deviceId: string;
      stock: number;
      isAvailable: boolean;
      price: number;
      discount: number;
      discountStartDate?: Date | string | null;
      discountEndDate?: Date | string | null;
      variations: any[];
      variantColorStock: Record<string, Record<string, number>>;
    }> = {};

    for (const b of branches) {
      const bVariants = (device.variations || []).map(v => {
        const bs = (v.branchStocks || []).find(s => s.branch.toLowerCase() === b.toLowerCase());
        return {
          id: v.id,
          name: v.name,
          type: normalizeVariationType(v.type, v.name),
          productId: v.productId || formatProductId(device.name, v.name),
          price: v.price,
          cost: v.cost,
          stock: bs ? bs.stock : 0
        };
      });

      // Sort Storage variants naturally (32 GB -> 64 GB -> 128 GB -> 256 GB -> 512 GB -> 1 TB)
      bVariants.sort((a, bVar) => {
        const aIsStorage = a.type.toLowerCase() === 'storage';
        const bIsStorage = bVar.type.toLowerCase() === 'storage';
        if (aIsStorage && bIsStorage) {
          return parseStorageSizeInGb(a.name) - parseStorageSizeInGb(bVar.name);
        }
        if (aIsStorage && !bIsStorage) return -1;
        if (!aIsStorage && bIsStorage) return 1;
        return 0;
      });

      const primaryVars = bVariants.filter((v) => (v.type || '').toLowerCase() !== 'color');
      const totalBranchStock = (primaryVars.length > 0 ? primaryVars : bVariants).reduce((sum, v) => sum + v.stock, 0);

      // Derive available Color variations & per-storage color counts from physical DeviceUnit.notes
      const branchUnits = (device.deviceUnits || []).filter(
        (u) => (u.branch || '').toLowerCase() === b.toLowerCase()
      );
      const colorCounts = new Map<string, { label: string; count: number }>();
      const variantColorStock: Record<string, Record<string, number>> = {};

      for (const unit of branchUnits) {
        const colors = extractColorsFromNotes(unit.notes);
        for (const c of colors) {
          const key = c.toLowerCase();
          const existing = colorCounts.get(key);
          if (existing) {
            existing.count += 1;
          } else {
            colorCounts.set(key, { label: c, count: 1 });
          }

          if (unit.variationId) {
            if (!variantColorStock[unit.variationId]) {
              variantColorStock[unit.variationId] = {};
            }
            variantColorStock[unit.variationId]![key] =
              (variantColorStock[unit.variationId]![key] || 0) + 1;
          }
        }
      }

      const existingColorKeys = new Set(
        bVariants
          .filter((v) => (v.type || '').toLowerCase() === 'color')
          .map((v) => v.name.trim().toLowerCase())
      );

      const existingOptionKeys = new Set(
        bVariants
          .filter((v) => (v.type || '').toLowerCase() === 'option')
          .map((v) => v.name.trim().toLowerCase())
      );

      for (const [key, info] of colorCounts.entries()) {
        if (!existingColorKeys.has(key) && !existingOptionKeys.has(key)) {
          const slug = key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'color';
          bVariants.push({
            id: `color-${b.toLowerCase()}-${slug}`,
            name: info.label,
            type: 'Color',
            productId: formatProductId(device.name, info.label),
            price: 0,
            cost: 0,
            stock: info.count
          });
        }
      }

      branchAvailability[b] = {
        deviceId: device.id,
        stock: totalBranchStock,
        isAvailable: totalBranchStock > 0,
        price: device.price,
        discount: device.discount || 0,
        discountStartDate: device.discountStartDate || null,
        discountEndDate: device.discountEndDate || null,
        variations: bVariants,
        variantColorStock
      };
    }

    return NextResponse.json({
      ...device,
      hasPurchased,
      branchAvailability
    });
  } catch (error) {
    console.error('Error fetching device:', error);
    return NextResponse.json({ error: 'Failed to fetch device' }, { status: 500 });
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session || (session.role !== 'SUPER_ADMIN' && session.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const params = await props.params;
    const { id } = params;

    const existingDevice = await prisma.device.findUnique({
      where: { id },
      select: { id: true, name: true, branch: true },
    });

    if (!existingDevice) {
      return NextResponse.json({ error: 'Device not found' }, { status: 404 });
    }

    if (session.role === 'SUPER_ADMIN') {
      await prisma.device.delete({ where: { id } });
      return NextResponse.json({
        message: `"${existingDevice.name}" has been permanently deleted across all branches.`,
      });
    }

    // Branch Admin: only delete globally if no other branch has remaining stock
    const assignedBranch = (session.branch || 'Tagoloan').trim();
    const otherBranchStocks = await prisma.branchStock.findMany({
      where: {
        deviceId: id,
        stock: { gt: 0 },
        NOT: { branch: { equals: assignedBranch, mode: 'insensitive' } },
      },
      select: { id: true, stock: true },
    });

    if (otherBranchStocks.length > 0) {
      await prisma.$transaction(async (tx) => {
        await tx.branchStock.deleteMany({
          where: {
            deviceId: id,
            branch: { equals: assignedBranch, mode: 'insensitive' },
          },
        });
        await tx.deviceUnit.deleteMany({
          where: {
            deviceId: id,
            branch: { equals: assignedBranch, mode: 'insensitive' },
          },
        });

        const remainingAgg = await tx.branchStock.aggregate({
          where: { deviceId: id },
          _sum: { stock: true },
        });
        await tx.device.update({
          where: { id },
          data: { stock: remainingAgg._sum.stock || 0 },
        });
      });

      return NextResponse.json({
        message: `"${existingDevice.name}" has been removed from ${assignedBranch} Branch inventory.`,
      });
    }

    await prisma.device.delete({ where: { id } });
    return NextResponse.json({
      message: `"${existingDevice.name}" has been deleted from inventory.`,
    });
  } catch (error) {
    console.error('Error deleting device:', error);
    return NextResponse.json({ error: 'Failed to delete device' }, { status: 500 });
  }
}

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const params = await props.params;
    const { id } = params;
    const formData = await req.formData();

    const session = await getSession();
    const name = formData.get('deviceName') as string;
    const priceStr = formData.get('devicePrice') as string;
    const costStr = formData.get('deviceCost') as string;
    const stockStr = formData.get('deviceStocks') as string;
    const categoryId = (formData.get('deviceCategory') as string) || (formData.get('categoryId') as string);
    const specs = formData.get('deviceSpecs') as string;
    const asLowAs = formData.get('deviceAsLowAs') as string;
    const warranty = formData.get('deviceWarranty') as string;
    const downpayment = formData.get('deviceDownpayment') as string;
    const imagesForm = formData.getAll('deviceImages') as File[];
    const singleImage = formData.get('deviceImage') as File | null;
    const downpaymentFormImage = formData.get('deviceDownpaymentImage') as File | null;
    const variationsStr = formData.get('variations') as string;

    const discountStr = formData.get('deviceDiscount') ?? formData.get('discount');
    const discountStartDateStr = formData.get('discountStartDate');
    const discountEndDateStr = formData.get('discountEndDate');

    const isPreOwnedVal = formData.get('isPreOwned');
    const isPreOwned = isPreOwnedVal !== null ? isPreOwnedVal === 'true' : undefined;
    const typeStr = (formData.get('deviceType') as string) || (formData.get('type') as string);

    let variations: any[] = [];
    if (variationsStr) {
      try {
        variations = JSON.parse(variationsStr);
      } catch (e) { }
    }

    // Server-side enforcement: non-accessory phone/device units with unitDetails must have valid 14-16 digit IMEI & Color
    if (variations.length > 0 && variations.some((v: any) => Array.isArray(v.unitDetails) && v.unitDetails.length > 0)) {
      let resolvedCatName = '';
      if (categoryId) {
        try {
          const catRecord = await prisma.category.findUnique({
            where: { id: categoryId },
            select: { name: true }
          });
          resolvedCatName = catRecord?.name || '';
        } catch {}
      }
      if (!isAccessoryProduct(resolvedCatName, typeStr, name)) {
        const validation = validateRequiredPhoneUnits(variations, (v) =>
          Array.isArray(v.unitDetails) ? v.unitDetails.length : 0
        );
        if (!validation.valid) {
          return NextResponse.json(
            { error: validation.error || 'Required IMEI and Color fields are missing.' },
            { status: 400 }
          );
        }
      }
    }

    const existingImagesStr = formData.get('existingImages') as string | null;
    let existingImages: string[] = [];
    if (existingImagesStr) {
      try {
        const parsed = JSON.parse(existingImagesStr);
        if (Array.isArray(parsed)) {
          existingImages = parsed.filter(url => typeof url === 'string' && url.trim().length > 0);
        }
      } catch (e) {
        existingImages = [];
      }
    }

    const filesToUpload = imagesForm.length > 0 ? imagesForm : (singleImage ? [singleImage] : []);
    let newImageUrls: string[] = [];

    if (filesToUpload.length > 0) {
      for (const file of filesToUpload) {
        if (file && file.name && file.size > 0) {
          const buffer = Buffer.from(await file.arrayBuffer());
          const imageUrl = await uploadToCloudinary(buffer, 'devices');
          newImageUrls.push(imageUrl);
        }
      }
    }

    // Combine existing images with newly uploaded images, limited to 5
    let finalImages: string[] | undefined = undefined;
    if (existingImagesStr !== null || filesToUpload.length > 0) {
      finalImages = [...existingImages, ...newImageUrls].slice(0, 5);
    }

    const primaryImage = finalImages !== undefined
      ? (finalImages.length > 0 ? finalImages[0] : null)
      : undefined;

    let downpaymentImageUrl = undefined;
    if (downpaymentFormImage && downpaymentFormImage.name && downpaymentFormImage.size > 0) {
      const buffer = Buffer.from(await downpaymentFormImage.arrayBuffer());
      downpaymentImageUrl = await uploadToCloudinary(buffer, 'devices/downpayments');
    }

    const branches = ['Tagoloan', 'Villanueva', 'Jasaan'];

    const device = await prisma.$transaction(async (tx) => {
      const updatedDevice = await tx.device.update({
        where: { id },
        data: {
          ...(name && { name }),
          ...(priceStr && { price: parseFloat(priceStr) }),
          ...(costStr && { cost: parseFloat(costStr) }),
          ...(stockStr && { stock: parseInt(stockStr, 10) }),
          ...(typeStr && { type: typeStr }),
          ...(discountStr !== null && discountStr !== undefined && { 
            discount: Math.max(0, Math.min(100, parseFloat(discountStr as string) || 0)) 
          }),
          ...(discountStartDateStr !== null && {
            discountStartDate: discountStartDateStr ? new Date(discountStartDateStr as string) : null
          }),
          ...(discountEndDateStr !== null && {
            discountEndDate: discountEndDateStr ? new Date(discountEndDateStr as string) : null
          }),
          ...(isPreOwned !== undefined && { isPreOwned }),
          ...(categoryId && { category: { connect: { id: categoryId } } }),
          ...(specs !== null && { specs: specs || null }),
          ...(asLowAs !== null && { asLowAs: asLowAs || null }),
          ...(warranty !== null && { warranty: warranty || null }),
          ...(downpayment !== null && { downpayment: downpayment || null }),
          ...(primaryImage !== undefined && { image: primaryImage }),
          ...(finalImages !== undefined && { images: finalImages }),
          ...(downpaymentImageUrl && { downpaymentImage: downpaymentImageUrl }),
        }
      });

      if (variationsStr) {
        const effectiveIsPreOwned = Boolean(updatedDevice.isPreOwned);
        const usedProdIdsInBatch = new Set<string>();
        const resolvedProdIds: string[] = [];

        if (variations.length > 0) {
          // Resolve unique Product IDs across other devices (never collide Brand New vs Pre-Owned)
          for (const v of variations) {
            const baseProdId = formatProductId(name || updatedDevice.name, v.name, v.productId, effectiveIsPreOwned);
            const uniqueProdId = await resolveUniqueProductId(
              tx,
              baseProdId,
              id,
              effectiveIsPreOwned,
              usedProdIdsInBatch
            );
            resolvedProdIds.push(uniqueProdId);
          }
        }

        // Snapshot existing DeviceUnits before recreating variations so real IMEIs & notes stay linked
        const existingDeviceUnits = await tx.deviceUnit.findMany({
          where: { deviceId: id }
        });

        // Delete old variations and recreate with fresh branch stocks
        await tx.deviceVariation.deleteMany({ where: { deviceId: id } });

        if (variations.length > 0) {
          const targetBranch = (formData.get('branch') as string) || session?.branch || 'Tagoloan';

          for (let vIdx = 0; vIdx < variations.length; vIdx++) {
            const v = variations[vIdx];
            const prodId = resolvedProdIds[vIdx] || formatProductId(name || updatedDevice.name, v.name, v.productId, effectiveIsPreOwned);
            const varStock = parseInt(v.stock || 0, 10);
            const rawColorStr = typeof v.color === 'string' ? v.color.trim() : '';
            const colorList = rawColorStr
              ? rawColorStr.split(',').map((c: string) => c.trim()).filter(Boolean)
              : [];

            const createdVar = await tx.deviceVariation.create({
              data: {
                deviceId: id,
                type: normalizeVariationType(v.type, v.name),
                name: v.name,
                productId: prodId,
                price: parseFloat(v.price || updatedDevice.price),
                cost: parseFloat(v.cost || updatedDevice.cost),
                stock: varStock
              }
            });

            const tagStock = v.tagoloanStock !== undefined ? parseInt(v.tagoloanStock, 10) : (v.branchStocks?.Tagoloan ?? varStock);
            const vilStock = v.villanuevaStock !== undefined ? parseInt(v.villanuevaStock, 10) : (v.branchStocks?.Villanueva ?? 0);
            const jasStock = v.jasaanStock !== undefined ? parseInt(v.jasaanStock, 10) : (v.branchStocks?.Jasaan ?? 0);

            const bStockMap: Record<string, number> = {
              Tagoloan: isNaN(tagStock) ? 0 : tagStock,
              Villanueva: isNaN(vilStock) ? 0 : vilStock,
              Jasaan: isNaN(jasStock) ? 0 : jasStock
            };

            for (const b of branches) {
              await tx.branchStock.create({
                data: {
                  deviceId: id,
                  variationId: createdVar.id,
                  branch: b,
                  productId: prodId,
                  stock: bStockMap[b] || 0,
                  sold: 0
                }
              });
            }

            // Re-link existing DeviceUnit records belonging to this variant and apply per-unit IMEI/Color edits
            const matchedUnits = existingDeviceUnits.filter(
              (u) =>
                (v.id && u.variationId === v.id) ||
                (u.productId && u.productId.toUpperCase() === prodId.toUpperCase())
            );
            const submittedUnitDetails: Array<{ id?: string; uniqueId?: string; imei?: string; color?: string }> =
              Array.isArray(v.unitDetails) ? v.unitDetails : [];
            const handledUnitIds = new Set<string>();

            let colorCursor = 0;
            for (const eu of matchedUnits) {
              const unitDetail = submittedUnitDetails.find((d) => d.id && d.id === eu.id);
              const isTargetAvailable =
                eu.status === 'Available' &&
                (targetBranch === 'all' || eu.branch.toLowerCase() === targetBranch.toLowerCase());

              let nextNotes = eu.notes;
              let nextImei = eu.imei;

              if (unitDetail && isTargetAvailable) {
                handledUnitIds.add(eu.id);
                const editedColor = (unitDetail.color || '').trim();
                nextNotes = upsertColorInNotes(eu.notes, editedColor);

                const editedImei = (unitDetail.imei || '').trim();
                if (editedImei && /^\d{14,16}$/.test(editedImei) && editedImei !== eu.imei) {
                  const conflict = await tx.deviceUnit.findUnique({ where: { imei: editedImei } });
                  if (!conflict || conflict.id === eu.id) {
                    // Preserve original UID in notes before replacing imei with real 15-digit IMEI
                    const hasUidNote = /(?:^|;\s*)UID:/i.test(nextNotes || '');
                    if (!hasUidNote && !/^\d{14,16}$/.test(eu.imei)) {
                      nextNotes = nextNotes ? `UID:${eu.imei}; ${nextNotes}` : `UID:${eu.imei}`;
                    }
                    nextImei = editedImei;
                  }
                }
              } else if (colorList.length > 0 && isTargetAvailable) {
                nextNotes = upsertColorInNotes(eu.notes, colorList[colorCursor % colorList.length]!);
                colorCursor++;
              }

              await tx.deviceUnit.update({
                where: { id: eu.id },
                data: {
                  variationId: createdVar.id,
                  productId: prodId,
                  ...(nextImei !== eu.imei ? { imei: nextImei } : {}),
                  ...(nextNotes !== eu.notes ? { notes: nextNotes } : {})
                }
              });
            }

            // Create any newly added units from submittedUnitDetails (when stock was increased in Edit Product)
            const newUnitDetails = submittedUnitDetails.filter((d) => !d.id || !handledUnitIds.has(d.id));
            if (newUnitDetails.length > 0) {
              const createBranch = targetBranch === 'all' ? 'Tagoloan' : targetBranch;
              for (const detail of newUnitDetails) {
                const rawUid = (detail.uniqueId || '').trim().toUpperCase();
                const rawImei = (detail.imei || '').trim();
                const assignedColor = (detail.color || '').trim();
                const storedImei = (/^\d{14,16}$/.test(rawImei) ? rawImei : rawUid) || `${prodId}-${Date.now().toString().slice(-4)}`;
                const conflict = await tx.deviceUnit.findUnique({ where: { imei: storedImei } });
                if (conflict) continue;
                const noteParts: string[] = [];
                if (rawUid) noteParts.push(`UID:${rawUid}`);
                if (assignedColor) noteParts.push(`Color:${assignedColor}`);
                await tx.deviceUnit.create({
                  data: {
                    imei: storedImei,
                    deviceId: id,
                    variationId: createdVar.id,
                    productId: prodId,
                    branch: createBranch,
                    notes: noteParts.join('; ') || null,
                    status: 'Available'
                  }
                }).catch(() => {});
              }
            }

            // If unique IDs are provided and no physical units existed yet, create or link DeviceUnit records
            const rawUniqueIds: string[] = Array.isArray(v.uniqueIds)
              ? v.uniqueIds
              : (v.uniqueId ? [v.uniqueId] : []);
            const availableMatchedInTarget = matchedUnits.filter(
              (u) => u.status === 'Available' && (targetBranch === 'all' || u.branch.toLowerCase() === targetBranch.toLowerCase())
            );

            if (rawUniqueIds.length > 0 && availableMatchedInTarget.length === 0) {
              const createBranch = targetBranch === 'all' ? 'Tagoloan' : targetBranch;
              for (let uIdx = 0; uIdx < rawUniqueIds.length; uIdx++) {
                const uImei = rawUniqueIds[uIdx];
                if (!uImei || !uImei.trim()) continue;
                const cleanImei = uImei.trim().toUpperCase();
                const assignedColor = colorList.length > 0 ? colorList[uIdx % colorList.length]! : '';
                const existingUnit = await tx.deviceUnit.findUnique({ where: { imei: cleanImei } });
                if (!existingUnit) {
                  const noteParts = [`UID:${cleanImei}`];
                  if (assignedColor) noteParts.push(`Color:${assignedColor}`);
                  await tx.deviceUnit.create({
                    data: {
                      imei: cleanImei,
                      deviceId: id,
                      variationId: createdVar.id,
                      productId: prodId,
                      branch: createBranch,
                      notes: noteParts.join('; '),
                      status: 'Available'
                    }
                  });
                } else {
                  const nextNotes = assignedColor
                    ? upsertColorInNotes(existingUnit.notes, assignedColor)
                    : existingUnit.notes;
                  await tx.deviceUnit.update({
                    where: { id: existingUnit.id },
                    data: {
                      variationId: createdVar.id,
                      productId: prodId,
                      ...(nextNotes !== existingUnit.notes ? { notes: nextNotes } : {})
                    }
                  });
                }
              }
            }
          }
        }
      } else if (stockStr) {
        const branchParam = (formData.get('branch') as string) || session?.branch || 'Tagoloan';
        const newStock = parseInt(stockStr, 10);

        const stdVar = await tx.deviceVariation.findFirst({
          where: { deviceId: id }
        });

        if (stdVar) {
          await tx.deviceVariation.update({
            where: { id: stdVar.id },
            data: {
              ...(name && { name }),
              ...(priceStr && { price: parseFloat(priceStr) }),
              ...(costStr && { cost: parseFloat(costStr) }),
              stock: newStock
            }
          });

          const bs = await tx.branchStock.findFirst({
            where: { deviceId: id, branch: branchParam }
          });
          if (bs) {
            await tx.branchStock.update({
              where: { id: bs.id },
              data: { stock: newStock }
            });
          } else {
            await tx.branchStock.create({
              data: {
                deviceId: id,
                variationId: stdVar.id,
                branch: branchParam,
                productId: stdVar.productId || formatProductId(name || updatedDevice.name, 'STD'),
                stock: newStock,
                sold: 0
              }
            });
          }
        } else {
          const bs = await tx.branchStock.findFirst({
            where: { deviceId: id, branch: branchParam }
          });
          if (bs) {
            await tx.branchStock.update({
              where: { id: bs.id },
              data: { stock: newStock }
            });
          } else {
            await tx.branchStock.create({
              data: {
                deviceId: id,
                branch: branchParam,
                productId: formatProductId(name || updatedDevice.name, 'STD'),
                stock: newStock,
                sold: 0
              }
            });
          }
        }
      }

      return updatedDevice;
    });

    const alertBranch = ((formData.get('branch') as string) || session?.branch || '').trim();
    await triggerStockAlert({
      deviceId: id,
      branch: alertBranch && alertBranch.toLowerCase() !== 'all' ? alertBranch : undefined,
      ignoreNeverStockedZero: true
    });

    return NextResponse.json(device);
  } catch (error: any) {
    console.error('Error updating device:', error);
    return NextResponse.json({ error: error?.message || 'Failed to update device' }, { status: 400 });
  }
}
