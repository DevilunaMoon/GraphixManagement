import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { getSession } from '../../../../../lib/session';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session?.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const { id } = resolvedParams;
    if (!id) return NextResponse.json({ error: 'Missing transaction ID' }, { status: 400 });

    const purchase = await prisma.purchase.findUnique({ where: { id } });
    if (!purchase) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });

    const role = String(session.role || '').toUpperCase();
    const isSuperAdmin = role === 'SUPER_ADMIN';
    const isBranchStaff = ['ADMIN', 'BRANCH_ADMIN', 'CASHIER'].includes(role);
    const isOwner = Boolean(purchase.userId && purchase.userId === session.userId);

    if (!isSuperAdmin && !isBranchStaff && !isOwner) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (isBranchStaff && !isSuperAdmin && session.branch && purchase.branch) {
      const cleanSessionBranch = String(session.branch).trim().toLowerCase().replace(/\s+branch$/, '');
      const cleanPurchaseBranch = String(purchase.branch).trim().toLowerCase().replace(/\s+branch$/, '');
      if (cleanSessionBranch && cleanPurchaseBranch && cleanSessionBranch !== cleanPurchaseBranch) {
        return NextResponse.json({ error: 'Forbidden: Cross-branch cancellation denied' }, { status: 403 });
      }
    }

    if (purchase.status === 'Cancelled') {
      return NextResponse.json({ error: 'Transaction is already cancelled' }, { status: 400 });
    }

    // Cancel the transaction and restore stock
    const updatedPurchase = await prisma.$transaction([
      prisma.purchase.update({
        where: { id },
        data: { status: 'Cancelled' }
      }),
      prisma.device.update({
        where: { id: purchase.deviceId },
        data: { stock: { increment: purchase.quantity } }
      })
    ]);

    return NextResponse.json({ success: true, purchase: updatedPurchase[0] });
  } catch (error) {
    console.error('Error cancelling transaction:', error);
    return NextResponse.json({ error: 'Failed to cancel transaction' }, { status: 500 });
  }
}
