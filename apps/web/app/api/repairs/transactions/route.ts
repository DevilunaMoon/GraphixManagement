import { NextResponse } from 'next/server';
import { prisma } from 'database';
import { getSession } from '../../../../lib/session';

function parseRepairDetails(repairHistory: string | null | undefined) {
  if (!repairHistory) return null;
  try {
    const parsed = JSON.parse(repairHistory);
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
  } catch (e) {
    // Not JSON
  }
  return null;
}

const STORE_PAPER_RECEIPTS: any[] = [];

export async function GET(req: Request) {
  try {
    const session = await getSession();
    const role = String(session?.role || '').toUpperCase();
    const ALLOWED_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'BRANCH_ADMIN', 'CASHIER']);
    if (!session || !ALLOWED_ROLES.has(role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isSuperAdmin = role === 'SUPER_ADMIN';
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'full'; // 'full' or 'downpayment'
    const pageStr = searchParams.get('page');
    const limitStr = searchParams.get('limit');
    const search = searchParams.get('search') || '';
    const date = searchParams.get('date') || '';
    const branchParam = searchParams.get('branch');

    // Build database AND conditions
    const andConditions: any[] = [];

    // 1. Branch condition:
    // For Super Admin: if 'all' or empty, no branch filter (fetch all branches). If specific branch, filter by it.
    // For regular Admin / Cashier: restrict strictly to session branch.
    if (isSuperAdmin) {
      if (branchParam && branchParam.toLowerCase() !== 'all') {
        andConditions.push({
          branch: { contains: branchParam, mode: 'insensitive' }
        });
      }
    } else {
      andConditions.push({
        branch: { equals: session.branch || 'Tagoloan', mode: 'insensitive' }
      });
    }

    // 2. Progress / Status condition
    if (type === 'downpayment') {
      andConditions.push({
        status: { notIn: ['Completed', 'completed', 'COMPLETED', 'Cancelled', 'cancelled', 'CANCELLED'] },
        progress: { notIn: ['Completed', 'completed', 'COMPLETED', '100%', 'Cancelled', 'cancelled', 'CANCELLED'] },
        OR: [
          { downpayment: { not: null } },
          { materials: { not: null } }
        ]
      });
    } else {
      andConditions.push({
        OR: [
          { status: { equals: 'Completed', mode: 'insensitive' } },
          { progress: { in: ['Completed', 'completed', '100%'] } }
        ]
      });
    }

    // 3. Search condition
    if (search.trim()) {
      const q = search.trim();
      andConditions.push({
        OR: [
          { id: { contains: q, mode: 'insensitive' } },
          { deviceName: { contains: q, mode: 'insensitive' } },
          { ownerName: { contains: q, mode: 'insensitive' } },
          { branch: { contains: q, mode: 'insensitive' } },
          { technician: { contains: q, mode: 'insensitive' } },
          { cause: { contains: q, mode: 'insensitive' } },
          { repairHistory: { contains: q, mode: 'insensitive' } },
          {
            user: {
              name: { contains: q, mode: 'insensitive' }
            }
          },
          {
            user: {
              email: { contains: q, mode: 'insensitive' }
            }
          }
        ]
      });
    }

    // 4. Date condition
    if (date) {
      const startDate = new Date(date);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
      andConditions.push({
        createdAt: {
          gte: startDate,
          lte: endDate,
        }
      });
    }

    const whereClause: any = andConditions.length > 0 ? { AND: andConditions } : {};

    // Calculate branch sequence numbers (GRPX-TAG-A1, GRPX-VIL-A1, GRPX-JAS-A1)
    const allBranchRepairs = await prisma.repairRequest.findMany({
      select: { id: true, branch: true, createdAt: true },
      orderBy: { createdAt: 'asc' }
    });

    const branchCounters: Record<string, number> = {};
    const trackingMap = new Map<string, { trackingNumber: string; orderIndex: number }>();

    for (const r of allBranchRepairs) {
      const bLower = (r.branch || 'Tagoloan').toLowerCase();
      let code = 'TAG';
      if (bLower.includes('vil')) code = 'VIL';
      else if (bLower.includes('jas')) code = 'JAS';

      const count = (branchCounters[code] || 0) + 1;
      branchCounters[code] = count;
      const letterIndex = Math.floor((count - 1) / 1000);
      const letter = String.fromCharCode(65 + (letterIndex % 26));
      const seriesNum = ((count - 1) % 1000) + 1;
      trackingMap.set(r.id, {
        trackingNumber: `GRPX-${code}-${letter}${seriesNum}`,
        orderIndex: count
      });
    }

    // Assign sequential tracking numbers to paper store receipts
    STORE_PAPER_RECEIPTS.forEach(p => {
      const bLower = (p.branch || 'Tagoloan').toLowerCase();
      let code = 'TAG';
      if (bLower.includes('vil')) code = 'VIL';
      else if (bLower.includes('jas')) code = 'JAS';

      const count = (branchCounters[code] || 0) + 1;
      branchCounters[code] = count;
      const letterIndex = Math.floor((count - 1) / 1000);
      const letter = String.fromCharCode(65 + (letterIndex % 26));
      const seriesNum = ((count - 1) % 1000) + 1;
      trackingMap.set(p.id, {
        trackingNumber: `GRPX-${code}-${letter}${seriesNum}`,
        orderIndex: count
      });
    });

    let dbTransactions: any[] = [];
    try {
      // Fetch all matching repair records from Database
      const repairs = await prisma.repairRequest.findMany({
        where: whereClause,
        include: {
          user: {
            select: { name: true, email: true, id: true, phone: true },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      // Format DB repairs as transaction objects
      dbTransactions = repairs.map((repair) => {
        const costStr = repair.repairCost || '0';
        let totalCost = parseFloat(costStr.replace(/[^0-9.]/g, '')) || 0;

        if (totalCost === 0 && repair.materials) {
          try {
            const mats = JSON.parse(repair.materials);
            if (mats && typeof mats === 'object') {
              const itemsSum = Array.isArray(mats.items)
                ? mats.items.reduce((acc: number, item: any) => acc + (parseFloat(item.total || (item.unitPrice || item.price || item.cost || 0) * (item.qty || item.quantity || 1)) || 0), 0)
                : 0;
              totalCost = itemsSum;
            }
          } catch (e) {
            // Ignore JSON error
          }
        }

        const parsedHistory = parseRepairDetails(repair.repairHistory);

        let downpaymentAmount = 0;
        if (repair.downpayment) {
          downpaymentAmount = parseFloat(String(repair.downpayment).replace(/[^0-9.]/g, '')) || 0;
        }

        let matsPaid = 0;
        let matsBalanceDue: number | null = null;
        let isMatsFullyPaid = false;
        if (repair.materials) {
          try {
            const mats = typeof repair.materials === 'string' ? JSON.parse(repair.materials) : repair.materials;
            if (mats && typeof mats === 'object') {
              if (mats.isFullyPaid === true) isMatsFullyPaid = true;
              if (mats.balanceDue !== undefined && mats.balanceDue !== null) {
                const b = parseFloat(String(mats.balanceDue).replace(/[^0-9.]/g, ''));
                if (!isNaN(b)) matsBalanceDue = b;
              }
              const parsedTotalPaid = parseFloat(String(mats.totalPaid || 0).replace(/[^0-9.]/g, '')) || 0;
              const parsedCash = parseFloat(String(mats.cashAmount || 0).replace(/[^0-9.]/g, '')) || 0;
              const parsedGcash = parseFloat(String(mats.gcashAmount || 0).replace(/[^0-9.]/g, '')) || 0;
              const parsedDp = parseFloat(String(mats.downpayment || 0).replace(/[^0-9.]/g, '')) || 0;
              matsPaid = parsedTotalPaid > 0
                ? parsedTotalPaid
                : (parsedCash + parsedGcash) > 0
                  ? (parsedCash + parsedGcash)
                  : parsedDp;
            }
          } catch (e) {}
        }

        const isDownpayment = type === 'downpayment';
        const effectiveDownpayment = matsPaid > 0 ? matsPaid : downpaymentAmount;
        const remainingBalance = isDownpayment
          ? (isMatsFullyPaid ? 0 : (matsBalanceDue !== null ? matsBalanceDue : Math.max(0, totalCost - effectiveDownpayment)))
          : 0;
        const isSettledTx = isDownpayment
          ? (isMatsFullyPaid || (matsBalanceDue !== null && matsBalanceDue <= 0 && effectiveDownpayment > 0) || (totalCost > 0 && effectiveDownpayment >= totalCost))
          : true;
        const amount = isDownpayment ? effectiveDownpayment : totalCost;
        const repairBranch = repair.branch || session.branch || 'Tagoloan';

        const customerName = repair.user?.name || parsedHistory?.customerName || (repair.ownerName && repair.ownerName.trim() ? repair.ownerName : 'Walk-In Customer');
        const customerEmail = repair.user?.email || parsedHistory?.customerEmail || 'walkin@graphix.com';
        const customerPhone = repair.user?.phone || parsedHistory?.customerPhone || 'N/A';
        const photoUrl = repair.proofImage || repair.image || (parsedHistory?.photos && parsedHistory.photos[0]) || null;

        const track = trackingMap.get(repair.id);
        const trackingNumber = track?.trackingNumber || `GRPX-TAG-A1`;
        const orderIndex = track?.orderIndex || 1;

        return {
          id: `rp_${repair.id.substring(0, 10)}`,
          repairId: repair.id,
          trackingNumber,
          orderIndex,
          createdAt: repair.createdAt.toISOString(),
          amount,
          quantity: 1,
          variations: repair.cause || (parsedHistory?.problem ? `${parsedHistory.problem} - ${parsedHistory.problemDescription || ''}` : 'General Repair'),
          paymentType: isDownpayment ? 'Downpayment' : 'Full',
          source: 'In-Store',
          status: repair.status || (isDownpayment ? 'Active' : 'Completed'),
          isExpired: false,
          downpaymentAmount: effectiveDownpayment,
          remainingBalance,
          isSettled: isSettledTx,
          address: parsedHistory?.address || 'Walk-In / Online Request',
          originalReceiptNo: parsedHistory?.originalReceiptNo || null,
          warranty: parsedHistory?.warranty || null,
          branch: repairBranch,
          cause: repair.cause,
          technician: repair.technician || 'Lead Tech',
          repairCost: repair.repairCost || String(totalCost),
          downpayment: repair.downpayment || String(effectiveDownpayment),
          materials: repair.materials,
          deviceName: repair.deviceName,
          ownerName: customerName,
          user: {
            id: repair.userId || 'guest',
            name: customerName,
            email: customerEmail,
            phone: customerPhone,
          },
          device: {
            id: repair.id,
            name: repair.deviceName,
            price: totalCost,
            image: photoUrl,
            technician: repair.technician || 'Lead Tech',
          },
        };
      });

      if (type === 'downpayment') {
        dbTransactions = dbTransactions.filter((tx) => {
          const stat = (tx.status || '').toLowerCase();
          if (stat === 'completed' || stat === 'cancelled') return false;
          if (tx.isSettled) return false;
          if ((tx.downpaymentAmount || 0) <= 0) return false;
          return true;
        });
      }
    } catch (dbErr) {
      console.error("Database query warning (falling back to store receipts if needed):", dbErr);
    }

    // Match physical receipts for Tagoloan / All Branches
    let matchedPaper: any[] = [];
    const shouldIncludeTagoloanPaper = type !== 'downpayment' && (
      (isSuperAdmin && (!branchParam || branchParam.toLowerCase() === 'all' || branchParam.toLowerCase().includes('tagoloan'))) ||
      (!isSuperAdmin && (session.branch || 'Tagoloan').toLowerCase().includes('tagoloan'))
    );

    if (shouldIncludeTagoloanPaper) {
      const dbIds = new Set(dbTransactions.map(tx => tx.repairId));
      matchedPaper = STORE_PAPER_RECEIPTS.filter((tx) => {
        if (dbIds.has(tx.repairId)) return false;
        const track = trackingMap.get(tx.id);
        const trackingNo = track?.trackingNumber || '';
        if (date) {
          const txDateStr = new Date(tx.createdAt).toDateString();
          const filterDateStr = new Date(date).toDateString();
          if (txDateStr !== filterDateStr) return false;
        }
        if (search) {
          const s = search.toLowerCase();
          return (
            tx.id.toLowerCase().includes(s) ||
            trackingNo.toLowerCase().includes(s) ||
            tx.user.name.toLowerCase().includes(s) ||
            tx.user.email.toLowerCase().includes(s) ||
            tx.device.name.toLowerCase().includes(s) ||
            tx.variations.toLowerCase().includes(s) ||
            (tx.branch && tx.branch.toLowerCase().includes(s))
          );
        }
        return true;
      }).map(tx => {
        const track = trackingMap.get(tx.id);
        return {
          ...tx,
          trackingNumber: track?.trackingNumber || `GRPX-TAG-A1`,
          orderIndex: track?.orderIndex || 1,
          deviceName: tx.device?.name,
          cause: tx.variations,
          technician: tx.device?.technician,
          repairCost: String(tx.amount),
          downpayment: String(tx.downpaymentAmount || 0),
          ownerName: tx.user?.name,
        };
      });
    }

    // Combine database results + physical store receipts
    const allTransactions = [...dbTransactions, ...matchedPaper];

    // If search term is present, also allow filtering by tracking number for DB records
    let filteredTransactions = allTransactions;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      filteredTransactions = allTransactions.filter(tx => {
        const trackNo = (tx.trackingNumber || '').toLowerCase();
        const idNo = (tx.id || '').toLowerCase();
        const devName = (tx.device?.name || tx.deviceName || '').toLowerCase();
        const uName = (tx.user?.name || '').toLowerCase();
        const uEmail = (tx.user?.email || '').toLowerCase();
        const varText = (tx.variations || tx.cause || '').toLowerCase();
        const brText = (tx.branch || '').toLowerCase();
        return (
          trackNo.includes(q) ||
          idNo.includes(q) ||
          devName.includes(q) ||
          uName.includes(q) ||
          uEmail.includes(q) ||
          varText.includes(q) ||
          brText.includes(q)
        );
      });
    }

    // Sort combined transactions by date (newest first)
    filteredTransactions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Calculate Pagination
    const total = filteredTransactions.length;
    const page = Math.max(1, parseInt(pageStr || '1', 10) || 1);
    const limit = Math.max(1, parseInt(limitStr || '8', 10) || 8);
    const skip = (page - 1) * limit;

    const paginatedTransactions = filteredTransactions.slice(skip, skip + limit);

    // Calculate Total Sales
    const totalSales = filteredTransactions.reduce((sum, tx) => sum + tx.amount, 0);

    return NextResponse.json({
      transactions: paginatedTransactions,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalSales,
    });
  } catch (error) {
    console.error('Error fetching repair transactions:', error);
    return NextResponse.json({ error: 'Failed to fetch repair transactions' }, { status: 500 });
  }
}
