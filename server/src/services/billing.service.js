export function getNightsCount(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 1;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 1;
}

export function getNightDates(checkIn, checkOut) {
  const nights = getNightsCount(checkIn, checkOut);
  const start = new Date(checkIn);
  const dates = [];
  for (let i = 0; i < nights; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    dates.push(d.toISOString().split('T')[0]);
  }
  return dates;
}

export function hasWeekendNight(checkIn, nights) {
  if (!checkIn) return false;
  const start = new Date(checkIn);
  for (let i = 0; i < nights; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const day = d.getDay();
    if (day === 5 || day === 6) return true;
  }
  return false;
}

export function formatCurrency(amount, settings) {
  const symbol = settings?.operations?.currencySymbol || '₹';
  const currency = settings?.operations?.currency || 'INR';
  const num = Number(amount || 0);
  const formatted = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    maximumFractionDigits: 0,
  }).format(Math.abs(Math.round(num)));
  return num < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

export function calculateStayPricingServer({
  room,
  checkIn,
  checkOut,
  mealPlanCode = 'EP',
  addons = [],
  coupon = null,
  settings,
}) {
  const flags = settings?.featureFlags || {};
  const nights = getNightsCount(checkIn, checkOut);
  const weekendSurgeApplied = Boolean(
    flags.enableDynamicPricing && room.weekendSurgePercent > 0 && hasWeekendNight(checkIn, nights)
  );
  const nightlyRate = weekendSurgeApplied
    ? Math.round(room.basePrice * (1 + room.weekendSurgePercent / 100))
    : room.basePrice;

  const roomSubtotal = nightlyRate * nights;
  const lineItems = [
    {
      id: `li-room-${Date.now()}`,
      label: `${room.name} (${nights} ${nights === 1 ? 'night' : 'nights'} @ ${formatCurrency(nightlyRate, settings)})${
        weekendSurgeApplied ? ` • Weekend +${room.weekendSurgePercent}%` : ''
      }`,
      qty: nights,
      unitPrice: nightlyRate,
      total: roomSubtotal,
      type: 'ROOM',
    },
  ];

  let mealTotal = 0;
  let activeMealPlan = { code: 'EP', name: 'Room Only (EP)', pricePerNight: 0 };
  if (flags.enableBreakfastAndMeals && room.mealPlans?.length) {
    activeMealPlan = room.mealPlans.find((m) => m.code === mealPlanCode) || room.mealPlans[0];
    if (activeMealPlan && activeMealPlan.pricePerNight > 0) {
      mealTotal = activeMealPlan.pricePerNight * nights;
      lineItems.push({
        id: `li-meal-${Date.now()}`,
        label: activeMealPlan.name,
        qty: nights,
        unitPrice: activeMealPlan.pricePerNight,
        total: mealTotal,
        type: 'MEAL',
      });
    }
  }

  let addonsTotal = 0;
  if (flags.enableAddonsAndServices && addons.length > 0) {
    for (const addon of addons) {
      const qty = addon.unit === 'per_night' ? nights : 1;
      const total = addon.price * qty;
      addonsTotal += total;
      lineItems.push({
        id: `li-addon-${addon._id}`,
        label: addon.name,
        qty,
        unitPrice: addon.price,
        total,
        type: 'ADDON',
      });
    }
  }

  let discountTotal = 0;
  const preDiscount = roomSubtotal + mealTotal + addonsTotal;
  if (flags.enableCouponsAndPromos && coupon && coupon.isActive && nights >= (coupon.minNights || 1)) {
    if (coupon.type === 'PERCENT') {
      discountTotal = Math.min(Math.round((preDiscount * coupon.value) / 100), coupon.maxDiscount || 999999);
    } else {
      discountTotal = Math.min(coupon.value, preDiscount);
    }
    if (discountTotal > 0) {
      lineItems.push({
        id: `li-disc-${coupon.code}`,
        label: `Promo Discount (${coupon.code})`,
        qty: 1,
        unitPrice: -discountTotal,
        total: -discountTotal,
        type: 'DISCOUNT',
      });
    }
  }

  const taxableAmount = Math.max(0, preDiscount - discountTotal);
  const slabs = settings?.invoiceConfig?.taxSlabs || [{ maxRate: 9999999, percent: 12 }];
  const sortedSlabs = [...slabs].sort((a, b) => a.maxRate - b.maxRate);
  const matchedSlab = sortedSlabs.find((s) => nightlyRate <= s.maxRate) || sortedSlabs[sortedSlabs.length - 1];
  const taxPercent = matchedSlab?.percent ?? 12;
  const taxAmount = Math.round((taxableAmount * taxPercent) / 100);
  const taxLabel = settings?.invoiceConfig?.taxLabel || 'GST';
  const splitNote = settings?.invoiceConfig?.splitTax
    ? ` (${taxLabel} ${taxPercent}% — C${taxLabel} ${taxPercent / 2}% + S${taxLabel} ${taxPercent / 2}%)`
    : ` (${taxLabel} ${taxPercent}%)`;

  lineItems.push({
    id: `li-tax-${Date.now()}`,
    label: `Taxes & Statutory Charges${splitNote}`,
    qty: 1,
    unitPrice: taxAmount,
    total: taxAmount,
    type: 'TAX',
  });

  const totalAmount = taxableAmount + taxAmount;

  return {
    nights,
    nightlyRate,
    mealPlanCode: activeMealPlan.code,
    mealPlanName: activeMealPlan.name,
    taxPercent,
    taxAmount,
    totalAmount,
    lineItems,
  };
}

function shiftIsoDate(isoDate, deltaDays) {
  const [y, m, d] = String(isoDate || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(Date.UTC(y, m - 1, d + Number(deltaDays || 0)));
  return dt.toISOString().split('T')[0];
}

export function calculateCancellationOutcome({ booking, settings, featureFlags, nowDateIso } = {}) {
  const ops = settings?.operations || {};
  const flags = featureFlags || settings?.featureFlags || {};
  const paidAmount = Number(booking?.paidAmount || 0);
  const totalAmount = Number(booking?.totalAmount || 0);

  if (!flags.enableCancellationCharges) {
    return {
      moduleEnabled: false,
      inFreeWindow: true,
      canCancel: true,
      cutoffDate: booking?.checkIn || '',
      fee: 0,
      refundAmount: paidAmount,
      balanceDue: 0,
      reason: 'Free cancellation applies.',
    };
  }

  const freeDays =
    ops.freeCancellationDays !== undefined
      ? Math.max(0, Number(ops.freeCancellationDays))
      : Math.max(0, Math.floor(Number(ops.cancellationHours ?? 48) / 24));
  const cutoffDate = shiftIsoDate(booking?.checkIn, -freeDays);
  const todayIso = nowDateIso || new Date().toISOString().split('T')[0];
  const inFreeWindow = Boolean(cutoffDate && todayIso <= cutoffDate);

  if (inFreeWindow) {
    return {
      moduleEnabled: true,
      inFreeWindow: true,
      canCancel: true,
      cutoffDate,
      freeDays,
      fee: 0,
      refundAmount: paidAmount,
      balanceDue: 0,
      reason: `Free cancellation until ${cutoffDate}.`,
    };
  }

  const allowAfterCutoff = ops.allowCancelAfterCutoff !== false;
  if (!allowAfterCutoff) {
    return {
      moduleEnabled: true,
      inFreeWindow: false,
      canCancel: false,
      cutoffDate,
      freeDays,
      fee: 0,
      refundAmount: 0,
      balanceDue: 0,
      reason: `Free cancellation deadline (${cutoffDate}, ${freeDays} day${freeDays === 1 ? '' : 's'} before check-in) has passed.`,
    };
  }

  let fee = 0;
  if (ops.cancellationChargeEnabled !== false) {
    const type = ops.cancellationChargeType || 'FLAT';
    const val = Math.max(0, Number(ops.cancellationChargeValue ?? 1500));
    if (type === 'PERCENT') {
      fee = Math.round((totalAmount * Math.min(100, val)) / 100);
    } else if (type === 'ONE_NIGHT') {
      const roomLine = booking?.lineItems?.find((li) => li.type === 'ROOM');
      const oneNight = roomLine?.unitPrice
        ? Number(roomLine.unitPrice)
        : Math.round(totalAmount / Math.max(1, Number(booking?.nights || 1)));
      fee = Math.min(totalAmount, oneNight);
    } else {
      fee = Math.min(totalAmount, val);
    }
  }

  const refundAmount = Math.max(0, paidAmount - fee);
  const balanceDue = Math.max(0, fee - paidAmount);

  return {
    moduleEnabled: true,
    inFreeWindow: false,
    canCancel: true,
    cutoffDate,
    freeDays,
    fee,
    refundAmount,
    balanceDue,
    reason: fee > 0 ? `Cancellation charge of ${formatCurrency(fee, settings)} applies after ${cutoffDate}.` : 'Free cancellation.',
  };
}
