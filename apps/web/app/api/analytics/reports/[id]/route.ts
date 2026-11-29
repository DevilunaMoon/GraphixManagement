import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { getSession } from '../../../../../lib/session';

export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (session.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Only Super Admins can review submitted reports.' }, { status: 403 });
    }

    const { id } = await props.params;
    const body = await req.json();
    const nextStatus = body?.status === 'Pending' ? 'Pending' : 'Reviewed';

    const reviewer = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { name: true, email: true },
    });

    const updated = await prisma.branchReport.update({
      where: { id },
      data: {
        status: nextStatus,
        reviewedBy: nextStatus === 'Reviewed' ? (reviewer?.name || reviewer?.email || 'Super Admin') : null,
        reviewedAt: nextStatus === 'Reviewed' ? new Date() : null,
      },
      select: {
        id: true,
        status: true,
        reviewedBy: true,
        reviewedAt: true,
      },
    });

    return NextResponse.json({ report: updated });
  } catch (error) {
    console.error('Error updating branch report:', error);
    return NextResponse.json({ error: 'Failed to update report status' }, { status: 500 });
  }
}

export async function DELETE(_req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (session.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Only Super Admins can delete submitted reports.' }, { status: 403 });
    }

    const { id } = await props.params;
    await prisma.branchReport.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting branch report:', error);
    return NextResponse.json({ error: 'Failed to delete report' }, { status: 500 });
  }
}

