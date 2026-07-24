/**
 * Timezone utilities — reads the user's chosen timezone from their Supabase profile
 * and provides helpers to format dates/times in that timezone.
 *
 * Profile timezone values look like:  'Asia/Kolkata (IST, UTC+5:30)'
 * We extract the IANA identifier (e.g. 'Asia/Kolkata') from the first token.
 */

// ── Map display strings → IANA identifiers ──
const TZ_MAP = {
  'Asia/Kolkata (IST, UTC+5:30)':        'Asia/Kolkata',
  'America/New_York (EST, UTC-5)':        'America/New_York',
  'America/Los_Angeles (PST, UTC-8)':     'America/Los_Angeles',
  'Europe/London (GMT, UTC+0)':           'Europe/London',
  'Asia/Singapore (SGT, UTC+8)':          'Asia/Singapore',
  'Australia/Sydney (AEDT, UTC+11)':      'Australia/Sydney',
};

/**
 * Parse the display timezone string from the profile into a valid IANA timezone.
 * Falls back to browser local timezone when unknown.
 */
export function parseProfileTimezone(profileTzString) {
  if (!profileTzString) return Intl.DateTimeFormat().resolvedOptions().timeZone;

  // Direct lookup
  if (TZ_MAP[profileTzString]) return TZ_MAP[profileTzString];

  // Try extracting the IANA part before the first space/paren
  const iana = profileTzString.split(/[\s(]/)[0];
  try {
    // Validate by trying to format with it
    Intl.DateTimeFormat('en-US', { timeZone: iana });
    return iana;
  } catch {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
}

/**
 * Get the current Date adjusted for display in a given IANA timezone.
 * Returns a normal Date object whose *local* methods reflect that timezone.
 */
export function nowInTimezone(ianaTz) {
  return new Date(
    new Date().toLocaleString('en-US', { timeZone: ianaTz })
  );
}

/**
 * Format a date in the user's profile timezone.
 * @param {Date|string|number} date
 * @param {string} ianaTz  — IANA timezone string
 * @param {Intl.DateTimeFormatOptions} options
 */
export function formatInTimezone(date, ianaTz, options = {}) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: ianaTz,
    ...options,
  }).format(new Date(date));
}

/**
 * Shorthand: format current time as HH:MM (24h) in the given timezone.
 */
export function currentTimeHHMM(ianaTz) {
  const d = nowInTimezone(ianaTz);
  const h = d.getHours().toString().padStart(2, '0');
  const m = d.getMinutes().toString().padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Get the greeting text for the current hour in the given timezone.
 */
export function getGreeting(ianaTz) {
  const hour = nowInTimezone(ianaTz).getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Format the current date as a friendly string (e.g. "Wednesday, July 23") in the timezone.
 */
export function friendlyDate(ianaTz) {
  return formatInTimezone(new Date(), ianaTz, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}
