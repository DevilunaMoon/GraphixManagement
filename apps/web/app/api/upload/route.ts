import { NextResponse } from 'next/server';
import { uploadToCloudinary } from '../../../lib/cloudinary';
import { getSession } from '../../../lib/session';

export const dynamic = 'force-dynamic';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session?.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file || !file.name || file.size === 0) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const mimeType = (file.type || '').toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: 'Only image files (JPG, PNG, WEBP, GIF, AVIF) are allowed.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds the 10MB limit.' },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const rawFolder = (formData.get('folder') as string) || 'uploads';
    const folder =
      rawFolder.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/\.\./g, '').replace(/^\/+|\/+$/g, '') || 'uploads';

    // 1. Try Cloudinary if environment variables are provided
    const hasCloudinary = Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
    );

    if (hasCloudinary) {
      try {
        const imageUrl = await uploadToCloudinary(buffer, folder);
        return NextResponse.json({ url: imageUrl }, { status: 200 });
      } catch (cloudErr: any) {
        console.warn('Cloudinary upload failed, falling back to data URL storage:', cloudErr?.message || cloudErr);
      }
    }

    // 2. Resilient Fallback: Base64 Data URL (guarantees zero-failure uploads in Docker/staging)
    const base64Data = buffer.toString('base64');
    const dataUrl = `data:${mimeType};base64,${base64Data}`;

    return NextResponse.json({ url: dataUrl }, { status: 200 });
  } catch (error: any) {
    console.error('Error uploading file:', error);
    return NextResponse.json({ error: error?.message || 'Failed to upload file' }, { status: 500 });
  }
}
