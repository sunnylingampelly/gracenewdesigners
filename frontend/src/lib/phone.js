// Mobile-number rules per country, for the billing screen.
// `len` = allowed lengths of the national number (without country code or leading 0),
// `start` = what a mobile number must begin with, `group` = how to space it for display.
export const COUNTRIES = [
  { iso: 'IN', name: 'India',          code: '+91',  len: [10],    start: /^[6-9]/, group: [5, 5],    example: '98765 43210' },
  { iso: 'AE', name: 'UAE',            code: '+971', len: [9],     start: /^5/,     group: [2, 3, 4], example: '50 123 4567' },
  { iso: 'US', name: 'USA / Canada',   code: '+1',   len: [10],    start: /^[2-9]/, group: [3, 3, 4], example: '415 555 0123' },
  { iso: 'GB', name: 'United Kingdom', code: '+44',  len: [10],    start: /^7/,     group: [4, 6],    example: '7400 123456' },
  { iso: 'SA', name: 'Saudi Arabia',   code: '+966', len: [9],     start: /^5/,     group: [2, 3, 4], example: '51 234 5678' },
  { iso: 'QA', name: 'Qatar',          code: '+974', len: [8],     start: /^[3567]/, group: [4, 4],   example: '3312 3456' },
  { iso: 'KW', name: 'Kuwait',         code: '+965', len: [8],     start: /^[569]/, group: [4, 4],    example: '5001 2345' },
  { iso: 'OM', name: 'Oman',           code: '+968', len: [8],     start: /^[79]/,  group: [4, 4],    example: '9212 3456' },
  { iso: 'BH', name: 'Bahrain',        code: '+973', len: [8],     start: /^[36]/,  group: [4, 4],    example: '3600 1234' },
  { iso: 'SG', name: 'Singapore',      code: '+65',  len: [8],     start: /^[89]/,  group: [4, 4],    example: '8123 4567' },
  { iso: 'MY', name: 'Malaysia',       code: '+60',  len: [9, 10], start: /^1/,     group: [2, 4, 4], example: '12 345 6789' },
  { iso: 'AU', name: 'Australia',      code: '+61',  len: [9],     start: /^4/,     group: [3, 3, 3], example: '412 345 678' },
  { iso: 'NZ', name: 'New Zealand',    code: '+64',  len: [8, 9, 10], start: /^2/, group: [2, 3, 4], example: '21 123 4567' },
  { iso: 'DE', name: 'Germany',        code: '+49',  len: [10, 11], start: /^1/,    group: [3, 4, 4], example: '151 2345 6789' },
  { iso: 'FR', name: 'France',         code: '+33',  len: [9],     start: /^[67]/,  group: [1, 2, 2, 2, 2], example: '6 12 34 56 78' },
  { iso: 'NP', name: 'Nepal',          code: '+977', len: [10],    start: /^9/,     group: [3, 3, 4], example: '984 123 4567' },
  { iso: 'LK', name: 'Sri Lanka',      code: '+94',  len: [9],     start: /^7/,     group: [2, 3, 4], example: '71 234 5678' },
  { iso: 'BD', name: 'Bangladesh',     code: '+880', len: [10],    start: /^1/,     group: [4, 6],    example: '1812 345678' },
];

export const DEFAULT_COUNTRY = COUNTRIES[0];

export const countryByIso = iso => COUNTRIES.find(c => c.iso === iso) ?? DEFAULT_COUNTRY;

/** Digits only, without the trunk "0" many people type in front of a mobile number. */
export function cleanNumber(raw) {
  return String(raw ?? '').replace(/\D/g, '').replace(/^0+/, '');
}

export const maxLength = country => Math.max(...country.len);

/** null when the number is valid for the country, otherwise a short message. */
export function phoneError(country, raw) {
  const n = cleanNumber(raw);
  if (!n) return 'Enter a mobile number.';
  const lens = country.len.join(' or ');
  if (!country.len.includes(n.length)) return `${country.name} mobile numbers have ${lens} digits.`;
  if (!country.start.test(n)) return `This isn't a valid mobile number for ${country.name}.`;
  return null;
}

export const isValidPhone = (country, raw) => phoneError(country, raw) === null;

/** "+919876543210" */
export const toE164 = (country, raw) => `${country.code}${cleanNumber(raw)}`;

/** "98765 43210", grouped the local way as the user types. */
export function formatNational(country, raw) {
  const n = cleanNumber(raw);
  const parts = [];
  let i = 0;
  for (const size of country.group) {
    if (i >= n.length) break;
    parts.push(n.slice(i, i + size));
    i += size;
  }
  if (i < n.length) parts.push(n.slice(i));
  return parts.join(' ');
}

/**
 * Split a pasted number such as "+971 50 123 4567" or "0091 98765 43210" into country + number.
 * Returns null when it has no international prefix.
 */
export function splitInternational(raw) {
  const s = String(raw ?? '').trim();
  const digits = s.replace(/\D/g, '');
  if (!s.startsWith('+') && !digits.startsWith('00')) return null;
  const intl = digits.replace(/^00/, '');
  const match = [...COUNTRIES]
    .sort((a, b) => b.code.length - a.code.length)
    .find(c => intl.startsWith(c.code.slice(1)));
  return match ? { country: match, number: intl.slice(match.code.length - 1) } : null;
}

export const isValidEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v ?? '').trim());
