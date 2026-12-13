import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { prisma } from 'database';
import CustomerDeals from '../../../CustomerSide/CustomerDeals';
import { FadeArc } from '../../../../components/ui/FadeArc';

export const dynamic = 'force-dynamic';

export default async function DealsPage() {
  const now = new Date();
  let activeDiscountCount = 0;

  try {
    activeDiscountCount = await prisma.device.count({
      where: {
        discount: { gt: 0 },
        AND: [
          { OR: [{ discountStartDate: null }, { discountStartDate: { lte: now } }] },
          { OR: [{ discountEndDate: null }, { discountEndDate: { gte: now } }] },
        ],
      },
    });
  } catch (err) {
    console.warn('Failed to verify active deals count:', err);
  }

  if (activeDiscountCount === 0) {
    redirect('/customer/dashboard');
  }

  return (
    <Suspense
      fallback={
        <div className="flex flex-col justify-center items-center py-24 gap-3 text-gray-500 font-semibold text-sm">
          <FadeArc size={36} />
          <span>Loading discounted products...</span>
        </div>
      }
    >
      <CustomerDeals />
    </Suspense>
  );
}

