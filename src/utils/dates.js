import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';

dayjs.extend(utc);
dayjs.extend(timezone);

export const PERIODS = ['today', 'week', 'month', 'last_month'];

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Resolve a named reporting period into an absolute [from, to] range
 * expressed in the user's timezone.
 * Periods: today | week (last 7 days) | month (current) | last_month.
 * Returns { from: Date, to: Date, label: string }.
 */
export function resolveRange(period, tz, now = new Date()) {
  const d = dayjs(now).tz(tz);
  let from;
  let to;
  let label;

  switch (period) {
    case 'today':
      from = d.startOf('day');
      to = d.endOf('day');
      label = d.format('dddd, MMMM D, YYYY');
      break;
    case 'week': {
      const weekStart = d.subtract(6, 'day').startOf('day');
      from = weekStart;
      to = d.endOf('day');
      label = `Last 7 days (${weekStart.format('MMM D')} - ${d.format('MMM D, YYYY')})`;
      break;
    }
    case 'month':
      from = d.startOf('month');
      to = d.endOf('month');
      label = d.format('MMMM YYYY');
      break;
    case 'last_month': {
      const lastMonth = d.subtract(1, 'month');
      from = lastMonth.startOf('month');
      to = lastMonth.endOf('month');
      label = lastMonth.format('MMMM YYYY');
      break;
    }
    default:
      throw new Error(`Unknown period: ${period}`);
  }

  return { from: from.toDate(), to: to.toDate(), label };
}

/** Validate an IANA timezone identifier such as "Asia/Tehran". */
export function isValidTimezone(tz) {
  if (typeof tz !== 'string' || !tz.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Number of days that have already elapsed inside the range (>= 1).
 * Future days (e.g. the rest of the current month) are not counted.
 */
export function elapsedDays(from, to, now = new Date()) {
  const end = to.getTime() > now.getTime() ? now : to;
  return Math.max(1, Math.ceil((end.getTime() - from.getTime()) / DAY_MS));
}

/** Total number of inclusive days covered by the range. */
export function totalDays(from, to) {
  return Math.max(1, Math.round((to.getTime() - from.getTime()) / DAY_MS) + 1);
}
