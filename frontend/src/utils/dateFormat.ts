/**
 * Parses an ISO-8601 DateTime string (from the backend) or a local
 * YYYY-MM-DD / YYYY-MM-DDTHH:mm string (from <input type="datetime-local">).
 */
function parseDateValue(value: string): { date: Date; hasTime: boolean } | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  const hasExplicitTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed);

  if (!hasExplicitTimezone) {
    const localMatch = trimmed.match(
      /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/
    );
    if (localMatch) {
      const year = Number(localMatch[1]);
      const month = Number(localMatch[2]);
      const day = Number(localMatch[3]);
      const hour = localMatch[4] !== undefined ? Number(localMatch[4]) : 0;
      const minute = localMatch[5] !== undefined ? Number(localMatch[5]) : 0;
      const parsed = new Date(year, month - 1, day, hour, minute);

      if (
        parsed.getFullYear() === year &&
        parsed.getMonth() === month - 1 &&
        parsed.getDate() === day
      ) {
        return { date: parsed, hasTime: hour !== 0 || minute !== 0 };
      }
      return null;
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return {
    date: parsed,
    hasTime: parsed.getHours() !== 0 || parsed.getMinutes() !== 0,
  };
}

/**
 * Formats a release date for table display (e.g., "September 20, 2026"
 * or "September 20, 2026, 2:30 PM" when a non-midnight time is set).
 */
export function formatReleaseDate(value: string): string {
  const parsed = parseDateValue(value);
  if (!parsed) {
    return value;
  }

  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed.date);

  if (!parsed.hasTime) {
    return datePart;
  }

  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed.date);

  return `${datePart}, ${timePart}`;
}

/**
 * Normalizes a stored ISO DateTime string into a local <input type="datetime-local"> value
 * (YYYY-MM-DDTHH:mm).
 */
export function toDateTimeLocalValue(value: string): string {
  const parsed = parseDateValue(value);
  if (!parsed) {
    return '';
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  const y = parsed.date.getFullYear();
  const m = pad(parsed.date.getMonth() + 1);
  const d = pad(parsed.date.getDate());
  const hh = pad(parsed.date.getHours());
  const mm = pad(parsed.date.getMinutes());

  return `${y}-${m}-${d}T${hh}:${mm}`;
}

/**
 * Converts a local datetime-local input value into an ISO-8601 UTC string for GraphQL.
 */
export function toIsoDateTimeString(localValue: string): string {
  const parsed = parseDateValue(localValue);
  if (!parsed) {
    return localValue;
  }
  return parsed.date.toISOString();
}
