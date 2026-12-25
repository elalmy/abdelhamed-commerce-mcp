// Tafqeet: amounts in Arabic and English words, with Arabic number and gender agreement.
// The amount stays a string until it is split, so there are no floating point errors.
import { stripInvisible, toLatinDigits } from './text.js';

const ONES = {
  m: ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'],
  f: ['', 'واحدة', 'اثنتان', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع'],
};
const TENS = ['', 'عشرة', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
const SCALE = [null, ['ألف', 'ألفان', 'آلاف', 'ألفًا'], ['مليون', 'مليونان', 'ملايين', 'مليونًا'], ['مليار', 'ملياران', 'مليارات', 'مليارًا']];
const DUAL_CONSTRUCT = ['', 'ألفا', 'مليونا', 'مليارا'];

// Noun forms: [singular, dual, plural (3-10), accusative singular (11-99), gender]
const FILS = ['فلس', 'فلسان', 'فلوس', 'فلسًا', 'm'];
const QIRSH = ['قرش', 'قرشان', 'قروش', 'قرشًا', 'm'];
const CENT = ['سنت', 'سنتان', 'سنتات', 'سنتًا', 'm'];
const CENTIME = ['سنتيم', 'سنتيمان', 'سنتيمات', 'سنتيمًا', 'm'];
const DIRHAM = ['درهم', 'درهمان', 'دراهم', 'درهمًا', 'm'];
const dinar = (a) => [`دينار ${a}`, `ديناران ${a}ان`, `دنانير ${a}ة`, `دينارًا ${a}ًا`, 'm'];
const riyal = (a) => [`ريال ${a}`, `ريالان ${a}ان`, `ريالات ${a}ة`, `ريالًا ${a}ًا`, 'm'];

// code: [main unit, subunit, ISO 4217 decimals, English names]
const CURRENCIES = {
  EGP: [['جنيه مصري', 'جنيهان مصريان', 'جنيهات مصرية', 'جنيهًا مصريًا', 'm'], QIRSH, 2, ['Egyptian pound', 'Egyptian pounds', 'piastre', 'piastres']],
  SAR: [riyal('سعودي'), ['هللة', 'هللتان', 'هللات', 'هللة', 'f'], 2, ['Saudi riyal', 'Saudi riyals', 'halala', 'halalas']],
  AED: [['درهم إماراتي', 'درهمان إماراتيان', 'دراهم إماراتية', 'درهمًا إماراتيًا', 'm'], FILS, 2, ['UAE dirham', 'UAE dirhams', 'fils', 'fils']],
  KWD: [dinar('كويتي'), FILS, 3, ['Kuwaiti dinar', 'Kuwaiti dinars', 'fils', 'fils']],
  QAR: [riyal('قطري'), DIRHAM, 2, ['Qatari riyal', 'Qatari riyals', 'dirham', 'dirhams']],
  BHD: [dinar('بحريني'), FILS, 3, ['Bahraini dinar', 'Bahraini dinars', 'fils', 'fils']],
  OMR: [riyal('عماني'), ['بيسة', 'بيستان', 'بيسات', 'بيسة', 'f'], 3, ['Omani rial', 'Omani rials', 'baisa', 'baisas']],
  JOD: [dinar('أردني'), FILS, 3, ['Jordanian dinar', 'Jordanian dinars', 'fils', 'fils']],
  IQD: [dinar('عراقي'), FILS, 3, ['Iraqi dinar', 'Iraqi dinars', 'fils', 'fils']],
  LBP: [['ليرة لبنانية', 'ليرتان لبنانيتان', 'ليرات لبنانية', 'ليرة لبنانية', 'f'], QIRSH, 2, ['Lebanese pound', 'Lebanese pounds', 'piastre', 'piastres']],
  SYP: [['ليرة سورية', 'ليرتان سوريتان', 'ليرات سورية', 'ليرة سورية', 'f'], QIRSH, 2, ['Syrian pound', 'Syrian pounds', 'piastre', 'piastres']],
  YER: [riyal('يمني'), FILS, 2, ['Yemeni rial', 'Yemeni rials', 'fils', 'fils']],
  SDG: [['جنيه سوداني', 'جنيهان سودانيان', 'جنيهات سودانية', 'جنيهًا سودانيًا', 'm'], QIRSH, 2, ['Sudanese pound', 'Sudanese pounds', 'piastre', 'piastres']],
  LYD: [dinar('ليبي'), DIRHAM, 3, ['Libyan dinar', 'Libyan dinars', 'dirham', 'dirhams']],
  TND: [dinar('تونسي'), ['مليم', 'مليمان', 'مليمات', 'مليمًا', 'm'], 3, ['Tunisian dinar', 'Tunisian dinars', 'millime', 'millimes']],
  DZD: [dinar('جزائري'), CENTIME, 2, ['Algerian dinar', 'Algerian dinars', 'centime', 'centimes']],
  MAD: [['درهم مغربي', 'درهمان مغربيان', 'دراهم مغربية', 'درهمًا مغربيًا', 'm'], CENTIME, 2, ['Moroccan dirham', 'Moroccan dirhams', 'centime', 'centimes']],
  USD: [['دولار أمريكي', 'دولاران أمريكيان', 'دولارات أمريكية', 'دولارًا أمريكيًا', 'm'], CENT, 2, ['US dollar', 'US dollars', 'cent', 'cents']],
  EUR: [['يورو', 'يوروان', 'يوروهات', 'يورو', 'm'], CENT, 2, ['euro', 'euros', 'cent', 'cents']],
  GBP: [['جنيه إسترليني', 'جنيهان إسترلينيان', 'جنيهات إسترلينية', 'جنيهًا إسترلينيًا', 'm'], ['بنس', 'بنسان', 'بنسات', 'بنسًا', 'm'], 2, ['pound sterling', 'pounds sterling', 'penny', 'pence']],
};
export const CURRENCY_CODES = Object.keys(CURRENCIES);

const div = (a, b) => Math.floor(a / b);
const joinAnd = (parts) => parts.join(' و');

function ar99(n, g) {
  if (n < 10) return ONES[g][n];
  if (n === 10) return g === 'f' ? 'عشر' : 'عشرة';
  if (n === 11) return g === 'f' ? 'إحدى عشرة' : 'أحد عشر';
  if (n === 12) return g === 'f' ? 'اثنتا عشرة' : 'اثنا عشر';
  if (n < 20) return ONES[g][n - 10] + (g === 'f' ? ' عشرة' : ' عشر');
  const u = n % 10;
  const t = TENS[div(n, 10)];
  if (!u) return t;
  const w = g === 'f' ? (u === 1 ? 'إحدى' : u === 8 ? 'ثمانٍ' : ONES.f[u]) : ONES.m[u];
  return `${w} و${t}`;
}

function ar999(n, g, construct) {
  const h = div(n, 100);
  const r = n % 100;
  const out = [];
  if (h) out.push(h === 2 && !r && construct ? 'مائتا' : HUNDREDS[h]);
  if (r) out.push(ar99(r, g));
  return joinAnd(out);
}

function arScale(n, i, construct) {
  const forms = SCALE[i];
  if (n === 1) return forms[0];
  if (n === 2) return construct ? DUAL_CONSTRUCT[i] : forms[1];
  const r = n % 100;
  const w = ar999(n, 'm', true);
  if (r >= 3 && r <= 10) return `${w} ${forms[2]}`;
  if (r >= 11) return `${w} ${construct ? forms[0] : forms[3]}`;
  return `${w} ${forms[0]}`;
}

function arWords(n, g, tail) {
  if (n === 0) return 'صفر';
  const parts = [];
  let low = -1;
  for (let i = 0; n > 0; i++, n = div(n, 1000)) {
    const group = n % 1000;
    if (!group) continue;
    if (low < 0) low = i;
    parts.unshift(i === 0 ? ar999(group, g, tail) : arScale(group, i, tail && low === i));
  }
  return joinAnd(parts);
}

function arNoun(n, c) {
  if (n === 0) return `صفر ${c[0]}`;
  if (n === 1) return `${c[0]} ${c[4] === 'f' ? 'واحدة' : 'واحد'}`;
  if (n === 2) return c[1];
  const r = n % 100;
  const few = r >= 3 && r <= 10;
  return `${arWords(n, c[4], !few)} ${few ? c[2] : r >= 11 ? c[3] : c[0]}`;
}

const E1 = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const E10 = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ES = ['', ' thousand', ' million', ' billion'];

function enWords(n) {
  if (n === 0) return 'zero';
  const parts = [];
  for (let i = 0; n > 0; i++, n = div(n, 1000)) {
    const g = n % 1000;
    if (!g) continue;
    const r = g % 100;
    const o = [];
    if (g >= 100) o.push(`${E1[div(g, 100)]} hundred`);
    if (r) o.push(r < 20 ? E1[r] : E10[div(r, 10)] + (r % 10 ? `-${E1[r % 10]}` : ''));
    parts.unshift(o.join(' ') + ES[i]);
  }
  return parts.join(' ');
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Throws an Error with a readable message when the amount cannot be converted. */
export function tafqeet(amount, currency) {
  const s = toLatinDigits(stripInvisible(amount)).trim().replace(/٫/g, '.').replace(/٬/g, ',');
  const m = /^(\d{1,30}|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,20}))?$/.exec(s);
  if (!m) throw new Error('Invalid amount. Use a positive number such as 1250.50 or 1,250.50');
  const whole = m[1].replace(/,/g, '').replace(/^0+(?=\d)/, '');
  const frac = m[2] ?? '';
  if (whole.length > 12) throw new Error('Amount too large. The limit is below one trillion');
  let n = Number(whole);
  if (!currency) {
    if (/[1-9]/.test(frac)) throw new Error('Pass a currency to convert an amount with decimals');
    return { amount: String(n), currency: null, ar: arWords(n, 'm', false), en: capitalize(enWords(n)) };
  }
  const [main, sub, decimals, en] = CURRENCIES[currency];
  const padded = frac.padEnd(decimals + 1, '0');
  let minor = Number(padded.slice(0, decimals)) + (Number(padded[decimals]) >= 5 ? 1 : 0);
  if (minor >= 10 ** decimals) {
    minor -= 10 ** decimals;
    n += 1;
  }
  if (n >= 1e12) throw new Error('Amount too large. The limit is below one trillion');
  const ar = [];
  const e = [];
  if (n || !minor) {
    ar.push(arNoun(n, main));
    e.push(`${enWords(n)} ${n === 1 ? en[0] : en[1]}`);
  }
  if (minor) {
    ar.push(arNoun(minor, sub));
    e.push(`${enWords(minor)} ${minor === 1 ? en[2] : en[3]}`);
  }
  const arabic = joinAnd(ar);
  const english = capitalize(e.join(' and '));
  return {
    amount: `${n}.${String(minor).padStart(decimals, '0')}`,
    currency,
    ar: arabic,
    en: english,
    ar_cheque: `فقط ${arabic} لا غير`,
    en_cheque: `${english} only`,
  };
}
