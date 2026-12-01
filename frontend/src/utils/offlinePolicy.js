/**
 * 3-Day (72-Hour) Offline Policy Engine for Khandal System
 * 
 * Rules:
 * - POS terminal can operate fully offline for up to 72 hours (3 days) since the last online sync.
 * - During this 72h window, offline sales and orders are enqueued locally into IndexedDB.
 * - Once 72 hours have elapsed without syncing to the server, new offline sales are locked
 *   until internet connection is restored and a successful sync occurs.
 */

export const MAX_OFFLINE_HOURS = 72; // 3 days
export const MAX_OFFLINE_MS = MAX_OFFLINE_HOURS * 60 * 60 * 1000;
export const WARNING_THRESHOLD_HOURS = 12; // Warning shown when under 12 hours remaining

const STORAGE_KEY_LAST_SYNC = 'khandal_meta_lastOnlineSyncTime';

/**
 * Returns the last recorded online synchronization timestamp.
 * Reads synchronously from localStorage with fallback to current time for brand-new instances.
 * @returns {string} ISO Date string
 */
export function getLastSyncTime() {
  if (typeof window === 'undefined') return new Date().toISOString();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LAST_SYNC);
    if (!raw) {
      // If never recorded before, initialize with now so terminal starts with fresh 72h lease
      const nowIso = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY_LAST_SYNC, JSON.stringify(nowIso));
      return nowIso;
    }
    return JSON.parse(raw);
  } catch {
    return new Date().toISOString();
  }
}

/**
 * Updates the last successful online sync timestamp.
 * Call this whenever an API call or sync successfully returns from the backend.
 * @param {string|number|Date} [timestamp]
 * @returns {string} Saved ISO timestamp
 */
export function recordOnlineSyncTime(timestamp = new Date()) {
  const iso = new Date(timestamp).toISOString();
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY_LAST_SYNC, JSON.stringify(iso));
    } catch (e) {
      console.warn('[offlinePolicy] Failed to persist sync timestamp:', e);
    }
  }
  return iso;
}

/**
 * Formats a duration in milliseconds into a localized Somali string.
 * @param {number} ms 
 * @returns {string} E.g. "2 maalmood iyo 14 saacadood" or "4 saacadood iyo 20 daqiiqo"
 */
export function formatDurationSomali(ms) {
  if (ms <= 0) return '0 daqiiqo';

  const totalMinutes = Math.floor(ms / (1000 * 60));
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  const remainingHours = totalHours % 24;
  const remainingMinutes = totalMinutes % 60;

  if (days > 0) {
    const dayStr = days === 1 ? '1 maalin' : `${days} maalmood`;
    if (remainingHours > 0) {
      const hourStr = remainingHours === 1 ? '1 saac' : `${remainingHours} saacadood`;
      return `${dayStr} iyo ${hourStr}`;
    }
    return dayStr;
  }

  if (totalHours > 0) {
    const hourStr = totalHours === 1 ? '1 saac' : `${totalHours} saacadood`;
    if (remainingMinutes > 0) {
      return `${hourStr} iyo ${remainingMinutes} daqiiqo`;
    }
    return hourStr;
  }

  return `${Math.max(1, totalMinutes)} daqiiqo`;
}

/**
 * Formats a duration in milliseconds into an English string.
 * @param {number} ms 
 * @returns {string} E.g. "2 days and 14 hours"
 */
export function formatDurationEnglish(ms) {
  if (ms <= 0) return '0 minutes';

  const totalMinutes = Math.floor(ms / (1000 * 60));
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  const remainingHours = totalHours % 24;
  const remainingMinutes = totalMinutes % 60;

  if (days > 0) {
    const dayStr = days === 1 ? '1 day' : `${days} days`;
    if (remainingHours > 0) {
      const hourStr = remainingHours === 1 ? '1 hour' : `${remainingHours} hours`;
      return `${dayStr} and ${hourStr}`;
    }
    return dayStr;
  }

  if (totalHours > 0) {
    const hourStr = totalHours === 1 ? '1 hour' : `${totalHours} hours`;
    if (remainingMinutes > 0) {
      return `${hourStr} and ${remainingMinutes} mins`;
    }
    return hourStr;
  }

  return `${Math.max(1, totalMinutes)} mins`;
}

/**
 * Calculates offline status metrics relative to the 72h policy.
 * @param {string|number|Date} [lastSyncTime]
 * @returns {Object} Detailed offline status
 */
export function getOfflineStatus(lastSyncTime) {
  const syncIso = lastSyncTime || getLastSyncTime();
  const syncDate = new Date(syncIso);
  const isValidDate = !isNaN(syncDate.getTime());
  const effectiveDate = isValidDate ? syncDate : new Date();

  const now = Date.now();
  const elapsedMs = Math.max(0, now - effectiveDate.getTime());
  const hoursElapsed = Math.round((elapsedMs / (1000 * 60 * 60)) * 10) / 10;

  const remainingMs = Math.max(0, MAX_OFFLINE_MS - elapsedMs);
  const hoursRemaining = Math.max(0, Math.round((remainingMs / (1000 * 60 * 60)) * 10) / 10);

  const isExpired = elapsedMs >= MAX_OFFLINE_MS;
  const isWarning = !isExpired && hoursRemaining <= WARNING_THRESHOLD_HOURS;

  const formattedTimeRemaining = isExpired
    ? 'Waqtigii wuu dhacay (72 saacadood)'
    : formatDurationSomali(remainingMs);

  const formattedTimeRemainingEn = isExpired
    ? 'Expired (72 hours reached)'
    : formatDurationEnglish(remainingMs);

  // Percentage of offline window consumed (0% to 100%)
  const percentageUsed = Math.min(100, Math.round((elapsedMs / MAX_OFFLINE_MS) * 100));

  return {
    lastSyncTime: effectiveDate.toISOString(),
    hoursElapsed,
    hoursRemaining,
    remainingMs,
    isExpired,
    isWarning,
    percentageUsed,
    maxHours: MAX_OFFLINE_HOURS,
    formattedTimeRemaining,
    formattedTimeRemainingEn
  };
}

/**
 * Asserts whether a new offline sale can be recorded right now.
 * Returns { allowed: true/false, message, ... }
 * @param {string|number|Date} [lastSyncTime]
 * @returns {{ allowed: boolean, reason?: string, message: string, messageEn?: string, status: Object }}
 */
export function assertCanMakeOfflineSale(lastSyncTime) {
  const status = getOfflineStatus(lastSyncTime);

  if (status.isExpired) {
    return {
      allowed: false,
      reason: 'OFFLINE_POLICY_EXPIRED',
      message: 'Muddadii 72-ka saac ee khad-la\'aanta (3 maalmood) way dhammaatay. Fadlan ku xir khadka internet-ka si nidaamka loo cusbooneysiiyo.',
      messageEn: 'The 72-hour offline policy has expired. Please connect to the internet to sync and resume sales.',
      status
    };
  }

  if (status.isWarning) {
    return {
      allowed: true,
      isWarning: true,
      message: `Digniin: Waxaa kuu haray ${status.formattedTimeRemaining} oo khad-la'aan ah. Fadlan dhowaan ku xir internet-ka si xogta loo keydiyo.`,
      messageEn: `Warning: You have ${status.formattedTimeRemainingEn} of offline time remaining. Please sync soon.`,
      status
    };
  }

  return {
    allowed: true,
    isWarning: false,
    message: 'Iibka khad-la\'aanta waa la oggol yahay.',
    messageEn: 'Offline sale is allowed.',
    status
  };
}

/**
 * UI Helper: Returns badge display props (color, icon, label, text) for header/footer offline indicators.
 * @param {string|number|Date} [lastSyncTime]
 * @param {boolean} [isOnline=navigator.onLine]
 * @returns {Object}
 */
export function getOfflineBadgeInfo(lastSyncTime, isOnline = (typeof navigator !== 'undefined' ? navigator.onLine : true)) {
  const status = getOfflineStatus(lastSyncTime);

  if (isOnline) {
    return {
      variant: 'online',
      badgeColor: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      dotColor: 'bg-emerald-500',
      label: 'Khadka wuu furan yahay',
      labelEn: 'Online',
      subtext: `Isku-xirka dambe: ${new Date(status.lastSyncTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      isLocked: false
    };
  }

  if (status.isExpired) {
    return {
      variant: 'expired',
      badgeColor: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      dotColor: 'bg-rose-500',
      label: 'Khad-la\'aan: Waqtigii dhacay',
      labelEn: 'Offline: Expired (72h)',
      subtext: 'Iibka waa la xannibay — Internet ku xir',
      isLocked: true
    };
  }

  if (status.isWarning) {
    return {
      variant: 'warning',
      badgeColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      dotColor: 'bg-amber-500',
      label: `Khad-la'aan: ${status.formattedTimeRemaining}`,
      labelEn: `Offline: ${status.formattedTimeRemainingEn} left`,
      subtext: 'Fadlan dhowaan ku xir internet-ka',
      isLocked: false
    };
  }

  return {
    variant: 'offline',
    badgeColor: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    dotColor: 'bg-blue-500',
    label: `Khad-la'aan (${status.formattedTimeRemaining})`,
    labelEn: `Offline Mode (${status.formattedTimeRemainingEn})`,
    subtext: 'Iibka maxalliga ah wuu shaqeynayaa',
    isLocked: false
  };
}
