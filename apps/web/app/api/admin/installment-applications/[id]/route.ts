import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { getSession } from '../../../../../lib/session';
import { ensureInstallmentTableExists } from '../../../../../lib/installment';

export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await ensureInstallmentTableExists();
    const session = await getSession();

    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, role: true, branch: true }
    });

    if (!user || !['ADMIN', 'SUPER_ADMIN', 'CASHIER'].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden: Staff access required" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { status, notes } = body;

    // Fetch target application to verify branch ownership
    const existing = await (prisma as any).installmentApplication.findUnique({
      where: { id }
    });

    if (!existing) {
      return NextResponse.json({ error: "Installment application not found" }, { status: 404 });
    }

    // Branch Admin & Cashier can only edit applications belonging to their assigned branch
    if ((user.role === 'ADMIN' || user.role === 'CASHIER') && existing.branch !== user.branch) {
      return NextResponse.json({ error: "Forbidden: You cannot modify records for other branches" }, { status: 403 });
    }

    const updateData: any = {};
    if (status) updateData.status = status;
    if (notes !== undefined) updateData.notes = notes;

    const updated = await (prisma as any).installmentApplication.update({
      where: { id },
      data: updateData
    });

    // Notify the customer whenever their installment application status changes
    if (status && status !== existing.status && existing.customerId) {
      try {
        const provider = existing.provider || 'Installment';
        const deviceName = existing.deviceName || 'your device';
        const branchName = existing.branch || 'GraphiX';

        let title = `${provider} Installment Update — ${deviceName}`;
        let message = `Your ${provider} installment application for "${deviceName}" at ${branchName} Branch has been updated to ${status}.`;

        if (status === 'Approved') {
          title = `${provider} Installment Approved — ${deviceName}`;
          message = `Congratulations! Your ${provider} installment application for "${deviceName}" at ${branchName} Branch has been APPROVED. Please visit ${branchName} Branch with your valid ID to finalize and claim your device.`;
        } else if (status === 'Declined') {
          title = `${provider} Installment Declined — ${deviceName}`;
          message = `Your ${provider} installment application for "${deviceName}" at ${branchName} Branch was declined. Please contact ${branchName} Branch for more details or to re-submit requirements.`;
        } else if (status === 'Contacted') {
          title = `${provider} Installment Under Review — ${deviceName}`;
          message = `Our ${branchName} Branch staff has reviewed your ${provider} installment requirements for "${deviceName}" and will contact you shortly.`;
        }

        await prisma.notification.create({
          data: {
            userId: existing.customerId,
            title,
            message,
            branch: branchName,
            type: 'INSTALLMENT_STATUS',
            isRead: false
          }
        });
      } catch (notifErr) {
        console.warn("Failed to send customer installment status notification:", notifErr);
      }
    }

    return NextResponse.json({ success: true, application: updated });
  } catch (error: any) {
    console.error("Error updating installment application:", error);
    return NextResponse.json({ error: error?.message || "Failed to update installment application" }, { status: 500 });
  }
}

