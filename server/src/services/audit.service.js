import { AuditLog } from '../models/index.js';

export async function writeAudit({ req, user, action, target }) {
  try {
    const actor = user || req?.user;
    await AuditLog.create({
      actorId: actor?._id ? String(actor._id) : 'system',
      actorName: actor?.name || 'System',
      role: actor?.role || 'SYSTEM',
      action,
      target: target || '',
      ip: req?.ip || req?.socket?.remoteAddress || '127.0.0.1',
    });
  } catch {
    // audit logging should never crash business transactions
  }
}
