import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { stat } from 'fs/promises';
import { getSession } from '../../../../lib/session';

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const role = String(session.role || '').toUpperCase();
    if (!['SUPER_ADMIN', 'ADMIN', 'BRANCH_ADMIN'].includes(role)) {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const bannerId = (await params).id;
    
    // First find the banner to get its imageUrl so we can delete the file
    const banner = await prisma.banner.findUnique({
      where: { id: bannerId }
    });

    if (!banner) {
      return NextResponse.json({ error: 'Banner not found' }, { status: 404 });
    }

    // Try to delete the file only if stored locally under /banners/
    if (banner.imageUrl && banner.imageUrl.startsWith('/banners/')) {
      const fileName = banner.imageUrl.slice('/banners/'.length);
      if (fileName && !fileName.includes('..') && !fileName.includes('/') && !fileName.includes('\\')) {
        const filePath = join(process.cwd(), 'public', 'banners', fileName);
        
        try {
          await stat(filePath); // Check if exists
          await unlink(filePath);
        } catch (fileErr) {
          console.warn('Could not delete banner file, probably already removed:', fileErr);
        }
      }
    }

    // Delete record from DB
    await prisma.banner.delete({
      where: { id: bannerId }
    });

    return NextResponse.json({ success: true, deletedId: bannerId });
  } catch (error) {
    console.error('Error deleting banner:', error);
    return NextResponse.json({ error: 'Failed to delete banner' }, { status: 500 });
  }
}
