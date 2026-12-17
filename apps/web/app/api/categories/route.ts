import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { uploadToCloudinary } from '../../../lib/cloudinary';
import { getSession } from '../../../lib/session';

export const revalidate = 30;

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { createdAt: 'desc' }
    });
    return NextResponse.json(categories, {
      headers: {
        'Cache-Control': 's-maxage=60, stale-while-revalidate=300'
      }
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session?.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const role = String(session.role || '').toUpperCase();
    if (!['SUPER_ADMIN', 'ADMIN', 'BRANCH_ADMIN', 'CASHIER'].includes(role)) {
      return NextResponse.json({ error: 'Forbidden: Staff access required' }, { status: 403 });
    }

    const formData = await req.formData();

    const name = formData.get('categoryName') as string;
    const image = formData.get('categoryImage') as File | null;

    if (!name) {
      return NextResponse.json({ error: 'Missing required field: categoryName' }, { status: 400 });
    }

    let logoUrl = null;
    if (image && image.name && image.size > 0) {
      const buffer = Buffer.from(await image.arrayBuffer());
      logoUrl = await uploadToCloudinary(buffer, 'categories');
    }

    const category = await prisma.category.create({
      data: {
        name,
        logoUrl: logoUrl,
      }
    });

    return NextResponse.json(category, { status: 201 });
  } catch (error: any) {
    console.error('Error creating category:', error);
    return NextResponse.json({ error: error.message || 'Failed to create category' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getSession();
    if (!session || (session.role !== 'SUPER_ADMIN' && session.role !== 'ADMIN' && session.role !== 'CASHIER')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const id = String(formData.get('id') || '').trim();
    const name = String(formData.get('categoryName') || '').trim();
    const image = formData.get('categoryImage') as File | null;
    const removeLogo = formData.get('removeLogo') === 'true';

    if (!id) {
      return NextResponse.json({ error: 'Missing required field: id' }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ error: 'Brand name cannot be empty' }, { status: 400 });
    }

    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
    }

    const duplicate = await prisma.category.findFirst({
      where: {
        id: { not: id },
        name: { equals: name, mode: 'insensitive' }
      }
    });
    if (duplicate) {
      return NextResponse.json({ error: `A brand named "${duplicate.name}" already exists.` }, { status: 409 });
    }

    let logoUrl: string | null = existing.logoUrl;
    if (image && image.name && image.size > 0) {
      const buffer = Buffer.from(await image.arrayBuffer());
      logoUrl = await uploadToCloudinary(buffer, 'categories');
    } else if (removeLogo) {
      logoUrl = null;
    }

    const updated = await prisma.category.update({
      where: { id },
      data: { name, logoUrl }
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (error: any) {
    console.error('Error updating category:', error);
    return NextResponse.json({ error: error.message || 'Failed to update brand' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getSession();
    if (!session || (session.role !== 'SUPER_ADMIN' && session.role !== 'ADMIN' && session.role !== 'CASHIER')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { ids } = await req.json();
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: 'No category IDs provided' }, { status: 400 });
    }

    // Safely unlink any devices referencing these categories before deleting
    await prisma.$transaction(async (tx) => {
      await tx.device.updateMany({
        where: { categoryId: { in: ids } },
        data: { categoryId: null }
      });

      await tx.category.deleteMany({
        where: { id: { in: ids } }
      });
    });

    return NextResponse.json({ success: true, deletedCount: ids.length });
  } catch (error: any) {
    console.error('Error deleting categories:', error);
    return NextResponse.json({ error: 'Failed to delete categories. Please try again.' }, { status: 500 });
  }
}
