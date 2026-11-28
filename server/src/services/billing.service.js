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
