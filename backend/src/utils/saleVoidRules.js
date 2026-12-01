const MAX_VOID_HOURS = 24;

/**
 * Checks whether a sale can be cancelled / voided / returned.
 * - Pending sales can always be cancelled.
 * - Completed sales (paid, partial, debt) can be cancelled within 24 hours of creation.
 * - Already cancelled sales cannot be cancelled again.
 */
const checkSaleVoidEligibility = (sale, now = new Date()) => {
  if (!sale) {
    return { eligible: false, message: 'Iibkan lama helin.' };
  }

  if (sale.paymentStatus === 'cancelled' || sale.isVoided) {
    return { eligible: false, message: 'Iibkan hore ayaa loo baajiyey/dib loogu celiyey.' };
  }

  const isPending = sale.paymentStatus === 'pending';
  if (isPending) {
    return {
      eligible: true,
      isPending: true,
      hoursElapsed: 0,
      hoursRemaining: MAX_VOID_HOURS,
    };
  }

  const createdAt = sale.createdAt ? new Date(sale.createdAt) : null;
  if (!createdAt || Number.isNaN(createdAt.getTime())) {
    return { eligible: false, message: 'Taariikhda iibka ma saxna.' };
  }

  const currentTime = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const diffMs = currentTime - createdAt.getTime();
  const hoursElapsed = Math.max(0, diffMs / (1000 * 60 * 60));

  if (hoursElapsed > MAX_VOID_HOURS) {
    const formattedHours = Math.floor(hoursElapsed);
    return {
      eligible: false,
      isPending: false,
      hoursElapsed,
      hoursRemaining: 0,
      message: `Iibkan lagama noqon karo sababtoo ah waxaa ka soo wareegtay in ka badan 24 saacadood (${formattedHours} saacadood ayaa laga joogaa).`,
    };
  }

  const hoursRemaining = Math.max(0, MAX_VOID_HOURS - hoursElapsed);
  return {
    eligible: true,
    isPending: false,
    hoursElapsed,
    hoursRemaining,
  };
};

module.exports = {
  MAX_VOID_HOURS,
  checkSaleVoidEligibility,
};
