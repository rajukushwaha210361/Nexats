import AuditLog from '../models/AuditLog.js';

const getClientIp = (req) => {
  if (!req) return '';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
};

export const logAudit = async ({
  req = null,
  actor = null,
  action,
  targetEntity,
  targetId = '',
  metadata = {},
}) => {
  try {
    const resolvedActor = actor || req?.user || null;
    await AuditLog.create({
      actorId: resolvedActor?._id || null,
      actorName: resolvedActor?.name || 'System',
      actorEmail: resolvedActor?.email || '',
      actorRole: resolvedActor?.role || 'system',
      action,
      targetEntity,
      targetId: targetId ? String(targetId) : '',
      ip: getClientIp(req),
      metadata,
    });
  } catch (error) {
    console.error('[audit] Failed to write audit log:', error.message);
  }
};
