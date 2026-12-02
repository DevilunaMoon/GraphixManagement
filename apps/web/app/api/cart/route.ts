import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { getSession } from '../../../lib/session';

function parseStorageGb(name: string): number {
  const m = String(name || '').match(/(\d+(?:\.\d+)?)\s*(TB|GB)/i);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const val = parseFloat(m[1] || '0');
  return (m[2] || '').toUpperCase() === 'TB' ? val * 1024 : val;
}

function getBranchVariationStock(v: any, branch: string): number {
  const b = (branch || 'Tagoloan').toLowerCase();
  if (b === 'villanueva' && v.villanuevaStock !== null && v.villanuevaStock !== undefined) {
    return Math.max(0, Number(v.villanuevaStock) || 0);
  }
  if (b === 'jasaan' && v.jasaanStock !== null && v.jasaanStock !== undefined) {
    return Math.max(0, Number(v.jasaanStock) || 0);
  }
  if (b === 'tagoloan' && v.tagoloanStock !== null && v.tagoloanStock !== undefined) {
    return Math.max(0, Number(v.tagoloanStock) || 0);
  }
  return Math.max(0, Number(v.stock) || 0);
}

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const cartItems = await prisma.cartItem.findMany({
      where: { userId: session.userId },
      include: {
        device: {
          select: {
            id: true,
            name: true,
            branch: true,
            price: true,
            discount: true,
            discountStartDate: true,
            discountEndDate: true,
            stock: true,
            image: true,
            images: true,
            variations: {
              select: {
                id: true,
                type: true,
                name: true,
                productId: true,
                price: true,
                stock: true
              }
            },
            deviceUnits: {
              where: { status: 'Available' },
              select: {
                id: true,
                branch: true,
                variationId: true,
                productId: true,
                notes: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const enriched = cartItems.map((item) => {
      const dev = item.device;
      const devBranch = dev.branch || 'Tagoloan';
      const allVars = Array.isArray(dev.variations) ? dev.variations : [];

      const storages = allVars
        .filter((v) => String(v.type || '').toLowerCase() !== 'color')
        .map((v) => ({
          id: v.id,
          type: v.type || 'Storage',
          name: v.name,
          productId: v.productId,
          price: Number(v.price) > 0 ? Number(v.price) : Number(dev.price) || 0,
          stock: getBranchVariationStock(v, devBranch)
        }))
        .sort((a, b) => parseStorageGb(a.name) - parseStorageGb(b.name));

      const branchUnits = (Array.isArray(dev.deviceUnits) ? dev.deviceUnits : []).filter(
        (u) => String(u.branch || devBranch).toLowerCase() === devBranch.toLowerCase()
      );

      // Build variantColorStock: { [storageVariationId]: { [colorLower]: count } }
      const variantColorStock: Record<string, Record<string, number>> = {};
      const globalColorTotals: Record<string, { label: string; count: number }> = {};

      for (const u of branchUnits) {
        const colorMatch = String(u.notes || '').match(/(?:^|;\s*)Color:\s*([^;]+)/i);
        const colorName = colorMatch?.[1]?.trim();
        if (!colorName) continue;
        const colorKey = colorName.toLowerCase();

        // Resolve which storage variation this unit belongs to
        let matchedStorage = u.variationId
          ? storages.find((s) => s.id === u.variationId)
          : undefined;
        if (!matchedStorage && u.productId) {
          matchedStorage = storages.find((s) => s.productId === u.productId);
        }

        if (matchedStorage) {
          if (!variantColorStock[matchedStorage.id]) variantColorStock[matchedStorage.id] = {};
          variantColorStock[matchedStorage.id]![colorKey] =
            (variantColorStock[matchedStorage.id]![colorKey] || 0) + 1;
        }

        if (!globalColorTotals[colorKey]) {
          globalColorTotals[colorKey] = { label: colorName, count: 0 };
        }
        globalColorTotals[colorKey]!.count += 1;
      }

      // Also include any explicit Color DeviceVariation rows
      const explicitColors = allVars.filter((v) => String(v.type || '').toLowerCase() === 'color');
      for (const ec of explicitColors) {
        const key = String(ec.name || '').trim().toLowerCase();
        if (!key) continue;
        if (!globalColorTotals[key]) {
          globalColorTotals[key] = {
            label: ec.name,
            count: getBranchVariationStock(ec, devBranch)
          };
        }
      }

      const colors = Object.entries(globalColorTotals).map(([key, info]) => ({
        id: `color-${dev.id}-${key}`,
        type: 'Color',
        name: info.label,
        price: 0,
        stock: info.count
      }));

      // Parse the cart item's currently selected variations
      let parsedVars: any[] = [];
      if (item.variations) {
        try {
          const p = JSON.parse(item.variations);
          if (Array.isArray(p)) parsedVars = p;
        } catch (e) { }
      }

      const selStorageRaw = parsedVars.find((v) => String(v.type || '').toLowerCase() !== 'color');
      const selColorRaw = parsedVars.find((v) => String(v.type || '').toLowerCase() === 'color');

      const matchedStorage = selStorageRaw
        ? storages.find(
          (s) =>
            (selStorageRaw.id && s.id === selStorageRaw.id) ||
            s.name.trim().toLowerCase() === String(selStorageRaw.name || '').trim().toLowerCase()
        )
        : undefined;

      const hasPerStorageColorMap = Object.keys(variantColorStock).length > 0;
      const selColorKey = selColorRaw ? String(selColorRaw.name || '').trim().toLowerCase() : '';

      let liveMaxStock = Number(dev.stock) || 0;
      if (matchedStorage && selColorKey && hasPerStorageColorMap) {
        const cMap = variantColorStock[matchedStorage.id] || {};
        const colorCount = cMap[selColorKey] ?? 0;
        liveMaxStock = Math.min(matchedStorage.stock, colorCount);
      } else if (matchedStorage) {
        liveMaxStock = matchedStorage.stock;
      } else if (selColorKey) {
        liveMaxStock = globalColorTotals[selColorKey]?.count ?? 0;
      } else if (storages.length > 0) {
        liveMaxStock = storages.reduce((acc, s) => acc + s.stock, 0);
      }

      const liveUnitPrice = matchedStorage
        ? matchedStorage.price
        : Number(dev.price) || 0;

      const isSoldOut = liveMaxStock <= 0;
      const hasOtherAvailableVariations =
        storages.some((s) => s.stock > 0) ||
        colors.some((c) => c.stock > 0);

      // Strip heavy deviceUnits array from client payload
      const { deviceUnits: _units, variations: _rawVars, ...cleanDevice } = dev;

      return {
        ...item,
        device: cleanDevice,
        liveMaxStock,
        liveUnitPrice,
        isSoldOut,
        hasOtherAvailableVariations,
        variationOptions: {
          storages,
          colors,
          variantColorStock
        }
      };
    });

    return NextResponse.json(enriched, { status: 200 });
  } catch (error) {
    console.error('Error fetching cart:', error);
    return NextResponse.json({ error: 'Failed to fetch cart' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { deviceId, quantity, variations } = await req.json();

    if (!deviceId) {
      return NextResponse.json({ error: 'Missing deviceId' }, { status: 400 });
    }

    const device = await prisma.device.findUnique({
      where: { id: deviceId }
    });

    if (!device) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    let maxStock = device.stock;
    if (variations) {
      try {
        const parsed = typeof variations === 'string' ? JSON.parse(variations) : variations;
        if (Array.isArray(parsed) && parsed.length > 0) {
          maxStock = Math.min(...parsed.map((v: any) => (v.stock !== undefined ? v.stock : device.stock)));
        }
      } catch (e) { }
    }

    if (maxStock <= 0) {
      return NextResponse.json({ error: 'This item is currently out of stock.' }, { status: 400 });
    }

    // Check if item already exists with exact same variations
    const existingItem = await prisma.cartItem.findFirst({
      where: {
        userId: session.userId,
        deviceId: deviceId,
        variations: variations ? (typeof variations === 'string' ? variations : JSON.stringify(variations)) : null
      }
    });

    const addQty = Math.max(1, quantity || 1);

    if (existingItem) {
      const targetQty = Math.min(maxStock, existingItem.quantity + addQty);
      const updated = await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: targetQty }
      });
      return NextResponse.json(updated, { status: 200 });
    } else {
      const targetQty = Math.min(maxStock, addQty);
      // Create new cart item
      const newItem = await prisma.cartItem.create({
        data: {
          userId: session.userId,
          deviceId: deviceId,
          quantity: targetQty,
          variations: variations ? (typeof variations === 'string' ? variations : JSON.stringify(variations)) : null
        }
      });
      return NextResponse.json(newItem, { status: 201 });
    }
  } catch (error) {
    console.error('Error adding to cart:', error);
    return NextResponse.json({ error: 'Failed to add to cart' }, { status: 500 });
  }
}
