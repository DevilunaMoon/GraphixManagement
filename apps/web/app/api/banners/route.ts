import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { uploadToCloudinary } from '../../../lib/cloudinary';
import { getSession } from '../../../lib/session';

export const dynamic = 'force-dynamic';

const ALLOWED_BANNER_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);
const MAX_BANNER_SIZE = 10 * 1024 * 1024; // 10 MB

export async function GET() {
  try {
    const banners = await prisma.banner.findMany({
      select: {
        id: true,
        imageUrl: true,
        name: true,
        linkUrl: true,
      },
      orderBy: { createdAt: 'desc' }
    });
    return NextResponse.json(banners, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
  } catch (error) {
    console.error('Error fetching banners:', error);
    return NextResponse.json({ error: 'Failed to fetch banners' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session?.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const role = String(session.role || '').toUpperCase();
    if (!['SUPER_ADMIN', 'ADMIN', 'BRANCH_ADMIN'].includes(role)) {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const formData = await req.formData();
    
    const image = formData.get('bannerImage') as File | null;
    const name = formData.get('bannerName') as string | null;
    const linkUrl = formData.get('bannerLink') as string | null;

    if (!image || !image.name || image.size === 0) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 });
    }

    const mimeType = (image.type || '').toLowerCase();
    if (!ALLOWED_BANNER_TYPES.has(mimeType)) {
      return NextResponse.json({ error: 'Only image files (JPG, PNG, WEBP, GIF, AVIF) are allowed.' }, { status: 400 });
    }

    if (image.size > MAX_BANNER_SIZE) {
      return NextResponse.json({ error: 'Banner image exceeds the 10MB limit.' }, { status: 413 });
    }

    const buffer = Buffer.from(await image.arrayBuffer());
    const imageUrl = await uploadToCloudinary(buffer, 'banners');

    const banner = await prisma.banner.create({
      data: {
        imageUrl,
        name: name || null,
        linkUrl: linkUrl || null,
      }
    });

    return NextResponse.json(banner, { status: 201 });
  } catch (error) {
    console.error('Error uploading banner:', error);
    return NextResponse.json({ error: 'Failed to upload banner' }, { status: 500 });
  }
}
