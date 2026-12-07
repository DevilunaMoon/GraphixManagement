import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { getSession } from '../../../../../lib/session';
import { getSemaphoreStatus, setSmsApiEnabled } from '../../../../../lib/sms';

export async function GET() {
  try {
    const session = await getSession();
    const isAuthorized = session && (
      session.role === 'ADMIN' || 
      session.role === 'SUPER_ADMIN' || 
      session.role === 'SUPERADMIN'
    );
    if (!isAuthorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const status = await getSemaphoreStatus();
    return NextResponse.json(status);
  } catch (error: any) {
    console.error('Error fetching Semaphore status:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isSuperAdmin = session.role === 'SUPER_ADMIN' || session.role === 'SUPERADMIN';
    if (!isSuperAdmin) {
      return NextResponse.json(
        { error: 'Forbidden: Only Super Admin can turn the SMS API on or off.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    if (typeof body?.enabled !== 'boolean') {
      return NextResponse.json(
        { error: 'Invalid request body: expected boolean "enabled".' },
        { status: 400 }
      );
    }

    const updatedEnabled = await setSmsApiEnabled(body.enabled, session.userId);

    try {
      await prisma.activityLog.create({
        data: {
          action: 'SMS_API_TOGGLED',
          description: `Super Admin turned Semaphore SMS API ${updatedEnabled ? 'ON' : 'OFF'}.`,
          details: JSON.stringify({ enabled: updatedEnabled }),
          branch: 'All Branches',
          userId: session.userId,
          userRole: session.role,
        }
      });
    } catch (logErr) {
      console.warn('Failed to log SMS API toggle activity:', logErr);
    }

    return NextResponse.json({
      success: true,
      enabled: updatedEnabled
    });
  } catch (error: any) {
    console.error('Error toggling SMS API status:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

