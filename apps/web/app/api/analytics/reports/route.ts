import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { getSession } from '../../../../lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isSuperAdmin = session.role === 'SUPER_ADMIN';
    if (!isSuperAdmin && session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const branch = searchParams.get('branch') || 'all';
    const reportType = searchParams.get('reportType') || 'all';
    const status = searchParams.get('status') || 'all';
    const search = (searchParams.get('search') || '').trim();

    const where: any = {};
    if (!isSuperAdmin) {
      where.branch = { equals: session.branch || 'Tagoloan', mode: 'insensitive' };
    } else if (branch && branch !== 'all') {
      where.branch = { equals: branch, mode: 'insensitive' };
    }

    if (reportType && reportType !== 'all') {
      where.reportType = reportType;
    }

    if (status && status !== 'all') {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { fileName: { contains: search, mode: 'insensitive' } },
        { submittedBy: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
        { branch: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [reports, pendingCount, reviewedCount, totalCount] = await Promise.all([
      prisma.branchReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          title: true,
          fileName: true,
          reportType: true,
          branch: true,
          periodLabel: true,
          notes: true,
          fileSize: true,
          status: true,
          submittedById: true,
          submittedBy: true,
          reviewedBy: true,
          reviewedAt: true,
          createdAt: true,
        },
      }),
      prisma.branchReport.count({
        where: {
          ...(isSuperAdmin ? {} : { branch: { equals: session.branch || 'Tagoloan', mode: 'insensitive' } }),
          status: 'Pending',
        },
      }),
      prisma.branchReport.count({
        where: {
          ...(isSuperAdmin ? {} : { branch: { equals: session.branch || 'Tagoloan', mode: 'insensitive' } }),
          status: 'Reviewed',
        },
      }),
      prisma.branchReport.count({
        where: isSuperAdmin ? {} : { branch: { equals: session.branch || 'Tagoloan', mode: 'insensitive' } },
      }),
    ]);

    return NextResponse.json({
      reports,
      summary: {
        totalCount,
        pendingCount,
        reviewedCount,
      },
    });
  } catch (error) {
    console.error('Error fetching branch reports:', error);
    return NextResponse.json({ error: 'Failed to load branch reports' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { title, fileName, reportType, branch, periodLabel, notes, pdfBase64, fileSize } = body;

    if (!title || !fileName || !reportType || !pdfBase64) {
      return NextResponse.json({ error: 'Missing required report fields.' }, { status: 400 });
    }

    const sender = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { name: true, email: true, branch: true },
    });

    const effectiveBranch =
      session.role === 'SUPER_ADMIN'
        ? (branch || 'All Branches')
        : (sender?.branch || session.branch || 'Tagoloan');
    const submittedBy = sender?.name || sender?.email || 'Branch Admin';

    const created = await prisma.branchReport.create({
      data: {
        title: String(title).trim(),
        fileName: String(fileName).trim(),
        reportType: String(reportType).trim(),
        branch: String(effectiveBranch).trim(),
        periodLabel: String(periodLabel || 'Current Period').trim(),
        notes: notes ? String(notes).trim() : null,
        pdfBase64: String(pdfBase64),
        fileSize: typeof fileSize === 'number' ? fileSize : Math.round((String(pdfBase64).length * 3) / 4),
        status: 'Pending',
        submittedById: session.userId,
        submittedBy,
      },
      select: {
        id: true,
        title: true,
        fileName: true,
        reportType: true,
        branch: true,
        periodLabel: true,
        notes: true,
        fileSize: true,
        status: true,
        submittedBy: true,
        createdAt: true,
      },
    });

    // Notify all Super Admins
    const superAdmins = await prisma.user.findMany({
      where: { role: 'SUPER_ADMIN' },
      select: { id: true },
    });

    if (superAdmins.length > 0) {
      const typeLabel = reportType === 'REPAIR_ANALYTICS' ? 'Repair Analytics' : 'Product Analytics';
      const noteSnippet = notes ? ` — "${String(notes).trim()}"` : '';
      await prisma.notification.createMany({
        data: superAdmins.map((sa) => ({
          userId: sa.id,
          title: `New ${typeLabel} PDF Report (${effectiveBranch})`,
          message: `${submittedBy} submitted a ${typeLabel} PDF report (${periodLabel || 'Current Period'}) from ${effectiveBranch} Branch${noteSnippet}.`,
          type: 'REPORT_SUBMITTED',
          branch: effectiveBranch,
          isRead: false,
        })),
      });
    }

    return NextResponse.json({ report: created }, { status: 201 });
  } catch (error) {
    console.error('Error submitting branch report:', error);
    return NextResponse.json({ error: 'Failed to submit PDF report' }, { status: 500 });
  }
}

