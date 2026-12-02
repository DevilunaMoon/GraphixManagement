import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { getSession } from '../../../../lib/session';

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

function computeLiveVariationStock(device: any, variationsArr: any[]): number {
  const devBranch = device.branch || 'Tagoloan';
  const allVars = Array.isArray(device.variations) ? device.variations : [];
  const storages = allVars.filter((v: any) => String(v.type || '').toLowerCase() !== 'color');
  const branchUnits = (Array.isArray(device.deviceUnits) ? device.deviceUnits : []).filter(
    (u: any) => String(u.branch || devBranch).toLowerCase() === devBranch.toLowerCase()
  );

  const selStorageRaw = variationsArr.find((v) => String(v.type || '').toLowerCase() !== 'color');
  const selColorRaw = variationsArr.find((v) => String(v.type || '').toLowerCase() === 'color');

  const matchedStorage = selStorageRaw
    ? storages.find(
        (s: any) =>
          (selStorageRaw.id && s.id === selStorageRaw.id) ||
          String(s.name || '').trim().toLowerCase() === String(selStorageRaw.name || '').trim().toLowerCase()
      )
    : undefined;

  const selColorKey = selColorRaw ? String(selColorRaw.name || '').trim().toLowerCase() : '';

  if (matchedStorage && selColorKey) {
    const storageStock = getBranchVariationStock(matchedStorage, devBranch);
    const matchingColorUnits = branchUnits.filter((u: any) => {
      const sameStorage =
        (u.variationId && u.variationId === matchedStorage.id) ||
        (!u.variationId && matchedStorage.productId && u.productId === matchedStorage.productId);
      if (!sameStorage) return false;
      const cm = String(u.notes || '').match(/(?:^|;\s*)Color:\s*([^;]+)/i);
      return (cm?.[1]?.trim().toLowerCase() || '') === selColorKey;
    });
    const anyUnitHasColor = branchUnits.some((u: any) => /(?:^|;\s*)Color:\s*[^;]+/i.test(String(u.notes || '')));
    return anyUnitHasColor ? Math.min(storageStock, matchingColorUnits.length) : storageStock;
  }

  if (matchedStorage) {
    return getBranchVariationStock(matchedStorage, devBranch);
  }

  return Math.max(0, Number(device.stock) || 0);
}

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const params = await props.params;
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { quantity, variations } = body;

    if (quantity === undefined && variations === undefined) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    }
    if (quantity !== undefined && quantity < 1) {
      return NextResponse.json({ error: 'Invalid quantity' }, { status: 400 });
    }

    const cartItem = await prisma.cartItem.findFirst({
      where: {
        id: params.id,
        userId: session.userId
      },
      include: {
        device: {
          include: {
            variations: true,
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
      }
    });

    if (!cartItem) {
      return NextResponse.json({ error: 'Cart item not found or unauthorized' }, { status: 404 });
    }

    const nextVariationsStr =
      variations !== undefined
        ? (variations === null ? null : (typeof variations === 'string' ? variations : JSON.stringify(variations)))
        : cartItem.variations;

    let parsedVariations: any[] = [];
    if (nextVariationsStr) {
      try {
        const p = JSON.parse(nextVariationsStr);
        if (Array.isArray(p)) parsedVariations = p;
      } catch (e) {}
    }

    const liveMaxStock = computeLiveVariationStock(cartItem.device, parsedVariations);

    if (variations !== undefined && liveMaxStock <= 0) {
      return NextResponse.json({ error: 'Selected variation is sold out.' }, { status: 400 });
    }

    const targetQtyRaw = quantity !== undefined ? quantity : cartItem.quantity;
    const validQty = Math.max(1, Math.min(targetQtyRaw, Math.max(1, liveMaxStock)));

    // If variations changed, check if another cart item already has this exact variation and merge
    if (variations !== undefined && nextVariationsStr !== cartItem.variations) {
      const duplicate = await prisma.cartItem.findFirst({
        where: {
          userId: session.userId,
          deviceId: cartItem.deviceId,
          variations: nextVariationsStr,
          id: { not: cartItem.id }
        }
      });

      if (duplicate) {
        const mergedQty = Math.max(1, Math.min(duplicate.quantity + validQty, Math.max(1, liveMaxStock)));
        await prisma.$transaction([
          prisma.cartItem.update({
            where: { id: duplicate.id },
            data: { quantity: mergedQty }
          }),
          prisma.cartItem.delete({
            where: { id: cartItem.id }
          })
        ]);
        return NextResponse.json(
          { success: true, merged: true, id: duplicate.id, quantity: mergedQty },
          { status: 200 }
        );
      }
    }

    await prisma.cartItem.update({
      where: { id: cartItem.id },
      data: {
        quantity: validQty,
        ...(variations !== undefined ? { variations: nextVariationsStr } : {})
      }
    });

    return NextResponse.json({ success: true, quantity: validQty, liveMaxStock }, { status: 200 });
  } catch (error) {
    console.error('Error updating cart item:', error);
    return NextResponse.json({ error: 'Failed to update cart item' }, { status: 500 });
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const params = await props.params;
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const deleted = await prisma.cartItem.deleteMany({
      where: {
        id: params.id,
        userId: session.userId // Ensure user owns the cart item
      }
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: 'Cart item not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error deleting cart item:', error);
    return NextResponse.json({ error: 'Failed to delete cart item' }, { status: 500 });
  }
}
