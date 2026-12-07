import { NextResponse } from 'next/server';
import { getSession } from '../../../../lib/session';
import { isSmsApiEnabled } from '../../../../lib/sms';

export async function GET() {
  try {
    const session = await getSession();
    const isStaff = session && (
      session.role === 'SUPER_ADMIN' ||
      session.role === 'SUPERADMIN' ||
      session.role === 'ADMIN' ||
      session.role === 'TECHNICIAN'
    );

    if (!isStaff) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const enabled = await isSmsApiEnabled();
    return NextResponse.json({ enabled });
  } catch (error: any) {
    console.error('Error checking SMS API enabled status:', error);
    return NextResponse.json({ enabled: true }, { status: 200 });
  }
}

