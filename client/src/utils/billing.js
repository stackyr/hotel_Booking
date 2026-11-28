export function formatMoney(amount, settings) {
  const symbol = settings?.operations?.currencySymbol || '₹';
  const currency = settings?.operations?.currency || 'INR';
  const num = Number(amount || 0);
  const absFormatted = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    maximumFractionDigits: 0,
  }).format(Math.abs(Math.round(num)));
  return num < 0 ? `-${symbol}${absFormatted}` : `${symbol}${absFormatted}`;
}

export function getNightsCount(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 1;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 1;
}

export function hasWeekendNight(checkIn, nights) {
  if (!checkIn) return false;
  const start = new Date(checkIn);
  for (let i = 0; i < nights; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const day = d.getDay(); // 5 = Fri, 6 = Sat
    if (day === 5 || day === 6) return true;
  }
  return false;
}

export function calculateStayPricing({
  room,
  checkIn,
  checkOut,
  mealPlanCode = 'EP',
  selectedAddonIds = [],
  addonsCatalog = [],
  coupon = null,
  settings,
  featureFlags,
}) {
  if (!room) {
    return {
      nights: 1,
      nightlyRate: 0,
      roomSubtotal: 0,
      weekendSurgeApplied: false,
      mealTotal: 0,
      addonsTotal: 0,
      discountTotal: 0,
      taxableAmount: 0,
      taxPercent: 12,
      taxAmount: 0,
      grandTotal: 0,
      lineItems: [],
    };
  }

  const nights = getNightsCount(checkIn, checkOut);
  const dynamicEnabled = featureFlags?.enableDynamicPricing;
  const weekendSurgeApplied = Boolean(dynamicEnabled && room.weekendSurgePercent > 0 && hasWeekendNight(checkIn, nights));
  const nightlyRate = weekendSurgeApplied
    ? Math.round(room.basePrice * (1 + room.weekendSurgePercent / 100))
    : room.basePrice;

  const roomSubtotal = nightlyRate * nights;
  const lineItems = [
    {
      id: `li-room-${Date.now()}`,
      label: `${room.name} (${nights} ${nights === 1 ? 'night' : 'nights'} @ ${formatMoney(nightlyRate, settings)})${
        weekendSurgeApplied ? ` • Weekend +${room.weekendSurgePercent}%` : ''
      }`,
      qty: nights,
      unitPrice: nightlyRate,
      total: roomSubtotal,
      type: 'ROOM',
    },
  ];

  let mealTotal = 0;
  let activeMealPlan = null;
  if (featureFlags?.enableBreakfastAndMeals && room.mealPlans?.length) {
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
  if (featureFlags?.enableAddonsAndServices && selectedAddonIds.length > 0) {
    selectedAddonIds.forEach((addonId) => {
      const addon = addonsCatalog.find((a) => a.id === addonId);
      if (!addon) return;
      const qty = addon.unit === 'per_night' ? nights : 1;
      const total = addon.price * qty;
      addonsTotal += total;
      lineItems.push({
        id: `li-addon-${addon.id}`,
        label: addon.name,
        qty,
        unitPrice: addon.price,
        total,
        type: 'ADDON',
      });
    });
  }

  let discountTotal = 0;
  const preDiscount = roomSubtotal + mealTotal + addonsTotal;
  if (featureFlags?.enableCouponsAndPromos && coupon && coupon.isActive) {
    if (nights >= (coupon.minNights || 1)) {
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
  }

  const taxableAmount = Math.max(0, preDiscount - discountTotal);
  const slabs = settings?.invoiceConfig?.taxSlabs || [{ maxRate: 9999999, percent: 12 }];
  const matchedSlab = slabs.find((s) => nightlyRate <= s.maxRate) || slabs[slabs.length - 1];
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

  const grandTotal = taxableAmount + taxAmount;

  return {
    nights,
    nightlyRate,
    roomSubtotal,
    weekendSurgeApplied,
    mealTotal,
    activeMealPlan,
    addonsTotal,
    discountTotal,
    taxableAmount,
    taxPercent,
    taxAmount,
    grandTotal,
    lineItems,
  };
}

function shiftIsoDate(dateStr, deltaDays) {
  const dt = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

/**
 * Mirrors server-side `calculateCancellationOutcome` for client UI previews and badges.
 */
export function calculateCancellationOutcome({ booking, settings, featureFlags, nowDateIso }) {
  const ops = settings?.operations || {};
  const todayIso = nowDateIso || new Date().toISOString().slice(0, 10);
  const checkIn = booking?.checkIn || todayIso;
  const totalAmount = Math.max(0, Number(booking?.totalAmount ?? booking?.pricing?.grandTotal ?? 0));
  const paidAmount = Math.max(0, Number(booking?.paidAmount ?? 0));
  const freeDays = Math.max(0, Number(ops.freeCancellationDays ?? Math.round((ops.cancellationHours ?? 48) / 24)));
  const cutoffDate = shiftIsoDate(checkIn, -freeDays);
  const isWithinFreeWindow = todayIso <= cutoffDate;

  if (featureFlags?.enableCancellationCharges === false) {
    return {
      featureEnabled: false,
      canCancel: true,
      isWithinFreeWindow: true,
      freeCancellationDays: freeDays,
      cutoffDate,
      cancellationFee: 0,
      refundAmount: paidAmount,
      reason: 'Free cancellation (cancellation charges disabled)',
    };
  }

  if (isWithinFreeWindow) {
    return {
      featureEnabled: true,
      canCancel: true,
      isWithinFreeWindow: true,
      freeCancellationDays: freeDays,
      cutoffDate,
      cancellationFee: 0,
      refundAmount: paidAmount,
      reason: `Free cancellation until ${cutoffDate} (${freeDays} day${freeDays === 1 ? '' : 's'} before check-in)`,
    };
  }

  const allowCancelAfterCutoff = ops.allowCancelAfterCutoff !== false;
  if (!allowCancelAfterCutoff) {
    return {
      featureEnabled: true,
      canCancel: false,
      isWithinFreeWindow: false,
      freeCancellationDays: freeDays,
      cutoffDate,
      cancellationFee: 0,
      refundAmount: 0,
      reason: `Free cancellation window ended on ${cutoffDate}. Online self-cancellation is closed after cutoff.`,
    };
  }

  const chargeEnabled = ops.cancellationChargeEnabled !== false;
  let cancellationFee = 0;

  if (chargeEnabled) {
    const chargeType = ops.cancellationChargeType || 'FLAT';
    const chargeValue = Math.max(0, Number(ops.cancellationChargeValue ?? 0));
    if (chargeType === 'PERCENT') {
      cancellationFee = Math.round((totalAmount * Math.min(100, chargeValue)) / 100);
    } else if (chargeType === 'ONE_NIGHT') {
      const nights = Math.max(1, Number(booking?.pricing?.nights || getNightsCount(booking?.checkIn, booking?.checkOut) || 1));
      cancellationFee = Math.round((booking?.pricing?.roomSubtotal || totalAmount) / nights);
    } else {
      cancellationFee = Math.round(chargeValue);
    }
    cancellationFee = Math.min(cancellationFee, totalAmount);
  }

  const refundAmount = Math.max(0, paidAmount - cancellationFee);
  return {
    featureEnabled: true,
    canCancel: true,
    isWithinFreeWindow: false,
    freeCancellationDays: freeDays,
    cutoffDate,
    cancellationFee,
    refundAmount,
    reason: cancellationFee > 0
      ? `Cancelled after ${cutoffDate} cutoff (${ops.cancellationChargeType || 'FLAT'} fee applied)`
      : `Cancelled after ${cutoffDate} cutoff (₹0 fee)`,
  };
}

export function describeCancellationPolicy(settings, featureFlags) {
  if (featureFlags?.enableCancellationCharges === false) {
    return 'Flexible free cancellation anytime';
  }
  const ops = settings?.operations || {};
  const freeDays = Math.max(0, Number(ops.freeCancellationDays ?? Math.round((ops.cancellationHours ?? 48) / 24)));
  const dayLabel = `up to ${freeDays} day${freeDays === 1 ? '' : 's'} before check-in`;

  if (ops.allowCancelAfterCutoff === false) {
    return `Free cancellation ${dayLabel}; non-cancellable afterwards`;
  }
  if (ops.cancellationChargeEnabled === false) {
    return `Free cancellation ${dayLabel}`;
  }
  const type = ops.cancellationChargeType || 'FLAT';
  const val = Math.max(0, Number(ops.cancellationChargeValue ?? 0));
  if (type === 'PERCENT') {
    return `Free cancellation ${dayLabel}; ${val}% fee afterwards`;
  }
  if (type === 'ONE_NIGHT') {
    return `Free cancellation ${dayLabel}; 1 night charge afterwards`;
  }
  return `Free cancellation ${dayLabel}; ${formatMoney(val, settings)} fee afterwards`;
}
