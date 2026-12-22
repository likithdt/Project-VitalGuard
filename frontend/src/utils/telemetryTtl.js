export const VITAL_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Returns true if a vital or AI assessment record is still within the 5-minute live window.
 * Records without a `recordedAt` timestamp (e.g. minimal mock fixtures) are treated as fresh.
 */
export function isRecordFresh(record, nowMs = Date.now(), ttlMs = VITAL_TTL_MS) {
  if (!record) return false;
  if (!record.recordedAt) return true;
  const ts = Date.parse(record.recordedAt);
  if (Number.isNaN(ts)) return true;
  return nowMs - ts <= ttlMs;
}

/**
 * Formats the remaining live window (e.g. "4m 12s") for the newest record, or null if none.
 */
export function formatRemainingTtl(record, nowMs = Date.now(), ttlMs = VITAL_TTL_MS) {
  if (!record?.recordedAt) return null;
  const ts = Date.parse(record.recordedAt);
  if (Number.isNaN(ts)) return null;
  const remainingMs = ttlMs - (nowMs - ts);
  if (remainingMs <= 0) return null;
  const totalSec = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
}
