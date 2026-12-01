const MAX_OFFLINE_HOURS = 72; // 3 days policy limit

/**
 * Format remaining or elapsed hours into a friendly Somali duration string.
 * e.g. "2 maalmood iyo 14 saacadood" or "5 saacadood" or "30 daqiiqo"
 */
const formatDuration = (totalHours) => {
  if (totalHours <= 0) return '0 saacadood';
  const hours = Math.floor(totalHours);
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;

  if (days > 0) {
    if (remainingHours > 0) {
      return `${days} maalmood iyo ${remainingHours} saacadood`;
    }
    return `${days} maalmood`;
  }
  if (hours > 0) {
    return `${hours} saacadood`;
  }
  const minutes = Math.floor(totalHours * 60);
  return `${Math.max(1, minutes)} daqiiqo`;
};

/**
 * Calculates elapsed and remaining time relative to the 72-hour policy.
 * @param {Date|string|number} lastSyncTime
 * @param {Date|string|number} [now=new Date()]
 */
const getOfflineStatus = (lastSyncTime, now = new Date()) => {
  if (!lastSyncTime) {
    return {
      allowed: true,
      isExpired: false,
      hoursElapsed: 0,
      hoursRemaining: MAX_OFFLINE_HOURS,
      formattedTimeRemaining: formatDuration(MAX_OFFLINE_HOURS),
    };
  }

  const syncDate = lastSyncTime instanceof Date ? lastSyncTime : new Date(lastSyncTime);
  const nowDate = now instanceof Date ? now : new Date(now);

  if (Number.isNaN(syncDate.getTime()) || Number.isNaN(nowDate.getTime())) {
    return {
      allowed: false,
      isExpired: true,
      hoursElapsed: Infinity,
      hoursRemaining: 0,
      formattedTimeRemaining: '0 saacadood',
      message: 'Taariikhda sync-ka sax ma aha.',
    };
  }

  const diffMs = nowDate.getTime() - syncDate.getTime();
  const hoursElapsed = Math.max(0, diffMs / (1000 * 60 * 60));
  const isExpired = hoursElapsed > MAX_OFFLINE_HOURS;
  const hoursRemaining = isExpired ? 0 : Math.max(0, MAX_OFFLINE_HOURS - hoursElapsed);

  return {
    allowed: !isExpired,
    isExpired,
    hoursElapsed: Math.round(hoursElapsed * 100) / 100,
    hoursRemaining: Math.round(hoursRemaining * 100) / 100,
    formattedTimeRemaining: formatDuration(hoursRemaining),
  };
};

/**
 * Asserts whether a sale can be made while offline.
 * Allowed within 72 hours; rejected after 72 hours.
 */
const assertCanMakeOfflineSale = (lastSyncTime, now = new Date()) => {
  const status = getOfflineStatus(lastSyncTime, now);
  if (status.isExpired) {
    return {
      allowed: false,
      hoursElapsed: status.hoursElapsed,
      hoursRemaining: 0,
      message: `Muddadii 72-ka saacadood (3-da maalmood) ee offline-ka way dhammaatay! Waxaa laga joogaa ${Math.floor(status.hoursElapsed)} saacadood. Fadlan internet ku xir si xogta loo hubiyo.`,
    };
  }
  return {
    allowed: true,
    hoursElapsed: status.hoursElapsed,
    hoursRemaining: status.hoursRemaining,
    formattedTimeRemaining: status.formattedTimeRemaining,
  };
};

/**
 * Checks whether an incoming offline sale payload is within the allowed 72h window.
 * @param {Date|string|number} offlineCreatedAt
 * @param {Date|string|number} [now=new Date()]
 */
const checkOfflineSyncEligibility = (offlineCreatedAt, now = new Date()) => {
  if (!offlineCreatedAt) {
    return { eligible: true, hoursElapsed: 0, hoursRemaining: MAX_OFFLINE_HOURS };
  }

  const status = getOfflineStatus(offlineCreatedAt, now);
  if (status.isExpired) {
    return {
      eligible: false,
      hoursElapsed: status.hoursElapsed,
      hoursRemaining: 0,
      message: `Iibkan offline-ka ah waxaa laga joogaa in ka badan 72 saacadood (${Math.floor(status.hoursElapsed)} saacadood). Lama sync-gareyn karo sababo la xiriira bedbaadada xogta.`,
    };
  }

  return {
    eligible: true,
    hoursElapsed: status.hoursElapsed,
    hoursRemaining: status.hoursRemaining,
  };
};

module.exports = {
  MAX_OFFLINE_HOURS,
  formatDuration,
  getOfflineStatus,
  assertCanMakeOfflineSale,
  checkOfflineSyncEligibility,
};
