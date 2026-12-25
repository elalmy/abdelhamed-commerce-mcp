// Arabic digits, invisible characters and spelling folding.
const DIGITS = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹０１２３４５６７８９';
const INVISIBLE = /[\u061C\u200B-\u200F\uFEFF\u00AD\u202A-\u202E\u2066-\u2069]/g;
const SPACES = /[\u00A0\u202F\u2009\u2007]/g;
const MARKS = /[\u0640\u0670\u064B-\u065F\u06D6-\u06ED]/g; // tatweel and diacritics
const PUNCT = /[.,;:!?،؛؟()[\]{}"'«»/\\_-]/g;

export const toLatinDigits = (s) =>
  String(s).replace(/[٠-٩۰-۹０-９]/g, (c) => String(DIGITS.indexOf(c) % 10));

export const stripInvisible = (s) => String(s).replace(INVISIBLE, '').replace(SPACES, ' ');

const collapse = (s) => s.split(/\s+/).filter(Boolean).join(' ');

/** One spelling for matching or search: folds alef, teh marbuta and yeh forms. Not for display. */
export function matchKey(s) {
  return collapse(
    toLatinDigits(stripInvisible(s)).replace(MARKS, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىئی]/g, 'ي')
      .replace(PUNCT, ' ').toLowerCase()
  );
}

/** Readable cleanup: digits, invisible characters, diacritics and spacing. Letters stay as written. */
export const cleanText = (s) => collapse(toLatinDigits(stripInvisible(s)).replace(MARKS, ''));

/**
 * Reads a price such as "١٬٢٥٠٫٥٠ ر.س", "EGP 1,250.50" or "1.250,50 €". Returns null when there is no number.
 * One separator followed by exactly three digits is ambiguous: a comma is read as thousands, a dot as decimals.
 */
export function parsePrice(input) {
  const s = toLatinDigits(stripInvisible(input));
  const start = s.search(/\d/);
  if (start < 0) return null;
  let token = /^[\d.,٫٬]*/.exec(s.slice(start).replace(/(\d)['’ʼ](?=\d)/g, '$1'))[0].replace(/[.,٫٬]+$/, '');
  const count = (c) => token.split(c).length - 1;
  const dot = token.lastIndexOf('.');
  const comma = token.lastIndexOf(',');
  let point = -1;
  if (count('٫') > 1) return null;
  if (count('٫') === 1) point = token.indexOf('٫');
  else if (dot >= 0 && comma >= 0) point = Math.max(dot, comma);
  else if (count('.') === 1) point = dot;
  else if (count(',') === 1 && (token.length - comma !== 4 || token.slice(0, comma) === '0')) point = comma;
  const whole = (point < 0 ? token : token.slice(0, point)).replace(/\D/g, '');
  const frac = point < 0 ? '' : token.slice(point + 1).replace(/\D/g, '');
  const sign = /-\s*$/.test(s.slice(0, start)) ? '-' : '';
  const n = Number(`${sign}${whole || '0'}${frac ? '.' + frac : ''}`);
  return Number.isFinite(n) ? n : null;
}
