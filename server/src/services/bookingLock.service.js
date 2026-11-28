import { RoomCategory, RoomDateLock } from '../models/index.js';
import { getNightDates } from './billing.service.js';

export async function getCategoryAvailability(roomCategoryId, checkIn, checkOut) {
  const category = await RoomCategory.findById(roomCategoryId).lean();
  if (!category || !category.isActive) {
    return { available: false, freeCount: 0, freeRooms: [] };
  }

  const usableRooms = (category.physicalRooms || []).filter((r) => r.status !== 'MAINTENANCE');
  if (!checkIn || !checkOut) {
    return { available: usableRooms.length > 0, freeCount: usableRooms.length, freeRooms: usableRooms };
  }

  const nights = getNightDates(checkIn, checkOut);
  const locks = await RoomDateLock.find({
    roomCategoryId,
    nightDate: { $in: nights },
  })
    .select('physicalRoomNumber')
    .lean();

  const lockedNumbers = new Set(locks.map((l) => l.physicalRoomNumber));
  const freeRooms = usableRooms.filter((r) => !lockedNumbers.has(r.number));

  return {
    available: freeRooms.length > 0,
    freeCount: freeRooms.length,
    freeRooms,
  };
}

/**
 * Atomically reserves a physical room across all stay nights using MongoDB's unique compound index
 * ({ roomCategoryId, physicalRoomNumber, nightDate }). Guarantees zero double-booking under concurrency.
 */
export async function acquireAtomicRoomLock({
  roomCategoryId,
  checkIn,
  checkOut,
  bookingRef,
  preferredRoomNumber = '',
}) {
  const category = await RoomCategory.findById(roomCategoryId).lean();
  if (!category || !category.isActive) {
    const err = new Error('Selected room category is unavailable.');
    err.statusCode = 404;
    throw err;
  }

  const usable = (category.physicalRooms || []).filter((r) => r.status !== 'MAINTENANCE');
  if (usable.length === 0) {
    const err = new Error('No active rooms configured in this category.');
    err.statusCode = 409;
    throw err;
  }

  const candidates = preferredRoomNumber
    ? [
        ...usable.filter((r) => r.number === preferredRoomNumber),
        ...usable.filter((r) => r.number !== preferredRoomNumber),
      ]
    : usable;

  const nights = getNightDates(checkIn, checkOut);

  for (const roomUnit of candidates) {
    const lockDocs = nights.map((nightDate) => ({
      roomCategoryId,
      physicalRoomNumber: roomUnit.number,
      nightDate,
      bookingRef,
    }));

    try {
      await RoomDateLock.insertMany(lockDocs, { ordered: true });
      return { assignedRoomNumber: roomUnit.number, nightsCount: nights.length };
    } catch (err) {
      // Clean up any partial night locks if a collision happened mid-insert
      await RoomDateLock.deleteMany({ bookingRef });
      if (err?.code === 11000) {
        continue; // Try next physical room in category
      }
      throw err;
    }
  }

  const conflict = new Error('No rooms available for the selected dates.');
  conflict.statusCode = 409;
  throw conflict;
}

export async function releaseBookingLocks(bookingRef) {
  if (!bookingRef) return;
  await RoomDateLock.deleteMany({ bookingRef });
}
