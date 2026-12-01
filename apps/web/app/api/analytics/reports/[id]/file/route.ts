import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { getSession } from '../../../../../../lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (session.role !== 'SUPER_ADMIN' && session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await props.params;
    const report = await prisma.branchReport.findUnique({
      where: { id },
      select: {
        id: true,
        fileName: true,
        branch: true,
        pdfBase64: true,
      },
    });

    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    if (
      session.role !== 'SUPER_ADMIN' &&
      report.branch.toLowerCase() !== (session.branch || 'Tagoloan').toLowerCase()
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const isDownload = searchParams.get('download') === '1';
    const buffer = Buffer.from(report.pdfBase64, 'base64');
    const safeFileName = (report.fileName || 'Graphix_Report.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${safeFileName}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Error streaming branch report PDF:', error);
    return NextResponse.json({ error: 'Failed to load PDF file' }, { status: 500 });
  }
}

