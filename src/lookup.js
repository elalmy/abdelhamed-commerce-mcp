// City, region and mobile number lookup for Egypt and the six GCC countries.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { matchKey, stripInvisible, toLatinDigits } from './text.js';

const { places, index, phone } = JSON.parse(readFileSync(new URL('../data/lookup.json', import.meta.url), 'utf8'));
for (const r of Object.values(phone)) r.re = new RegExp(`^(?:${r.mobile})$`);

export const COUNTRIES = Object.keys(phone);
export const sha256 = (v) => (v ? createHash('sha256').update(v, 'utf8').digest('hex') : '');

const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);

function find(text, country, region, groups) {
  const key = matchKey(text);
  for (const g of groups) {
    let ids = own(index[country][g], key) ?? [];
    if (ids.length > 1 && region) {
      const hit = find(region, country, '', ['region']);
      if (hit.status === 'ok') {
        const narrowed = ids.filter((id) => places[id].region_code === places[hit.ids[0]].region_code);
        if (narrowed.length) ids = narrowed;
      }
    }
    if (ids.length) return { status: ids.length === 1 ? 'ok' : 'ambiguous', ids };
  }
  return { status: 'not_found', ids: [] };
}

export function resolvePlace(text, country, region = '', groups = ['city', 'region']) {
  const { status, ids } = find(text, country, region, groups);
  if (status === 'ok') return { status, place: { place_id: ids[0], country, ...places[ids[0]] } };
  if (status === 'ambiguous') {
    return {
      status,
      candidates: ids.map((id) => ({ place_id: id, name_en: places[id].name_en, name_ar: places[id].name_ar, region_en: places[id].region_en, region_ar: places[id].region_ar })),
    };
  }
  return { status };
}

/** Mobile number to E.164, or '' when it is not a valid mobile format for that country. */
export function toE164(input, country) {
  const rule = phone[country];
  const raw = toLatinDigits(stripInvisible(input));
  let digits = raw.replace(/\D/g, '');
  let intl = digits !== '' && raw.slice(0, raw.search(/\d/)).includes('+');
  if (!intl && digits.startsWith('00')) {
    digits = digits.slice(2);
    intl = true;
  }
  const candidates = [];
  if (digits.startsWith(rule.dial)) candidates.push(digits.slice(rule.dial.length));
  if (!intl) candidates.push(digits);
  for (let nsn of candidates) {
    if (rule.trunk && nsn.startsWith(rule.trunk)) nsn = nsn.slice(rule.trunk.length);
    if (rule.re.test(nsn)) return `+${rule.dial}${nsn}`;
  }
  return '';
}

export function normalizePhone(input, country) {
  const e164 = toE164(input, country);
  if (!e164) return { input, valid: false, hint: `Not a valid ${phone[country].name} mobile number. Example: ${phone[country].example}` };
  const digits = e164.slice(1);
  return { input, valid: true, e164, meta_ph: digits, meta_ph_sha256: sha256(digits), google_phone_sha256: sha256(e164), whatsapp_link: `https://wa.me/${digits}` };
}

/**
 * Customer details to hashed match keys. Fields that fail validation are reported, never guessed.
 * Meta: https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/customer-information-parameters
 * Google: https://support.google.com/google-ads/answer/13258081 (field names) and
 * https://developers.google.com/google-ads/api/docs/conversions/upload-identifiers (email rules)
 */
export function matchData({ country, phone: tel, email, first_name, last_name, city, region, postal_code, external_id }) {
  const meta = { country: sha256(country.toLowerCase()) };
  const address = { country };
  const google = {};
  const warnings = [];

  if (email) {
    const em = stripInvisible(email).trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      meta.em = sha256(em);
      const [user, domain] = em.split('@');
      // Google drops dots and the +suffix for Gmail only. Meta does not.
      google.sha256_email_address = sha256(/^(gmail|googlemail)\.com$/.test(domain) ? `${user.split('+')[0].replace(/\./g, '')}@${domain}` : em);
    } else warnings.push('email: not a valid address, left out');
  }
  if (tel) {
    const e164 = toE164(tel, country);
    if (e164) {
      meta.ph = sha256(e164.slice(1));
      google.sha256_phone_number = sha256(e164);
    } else warnings.push(`phone: not a valid ${phone[country].name} mobile number, left out`);
  }
  for (const [value, key, field] of [[first_name, 'fn', 'sha256_first_name'], [last_name, 'ln', 'sha256_last_name']]) {
    // Letters stay as typed: neither platform asks for transliteration or alef folding.
    const n = value ? stripInvisible(value).trim().toLowerCase() : '';
    const bare = n.replace(/\p{P}/gu, '').trim();
    if (bare) {
      meta[key] = sha256(bare);
      address[field] = sha256(n);
    }
  }
  let reg = null;
  if (region) {
    const r = resolvePlace(region, country, '', ['region']);
    if (r.status === 'ok') reg = r.place;
    else warnings.push(`region: ${r.status}, left out`);
  }
  if (city) {
    const c = resolvePlace(city, country, region ?? '');
    if (c.status === 'ok') {
      if (reg && reg.region_code !== c.place.region_code) warnings.push(`city: ${c.place.name_en} is in ${c.place.region_en}, not ${reg.region_en}; check the address. The city's region was used`);
      reg = c.place;
      if (c.place.meta_ct) {
        meta.ct = sha256(c.place.meta_ct);
        address.city = c.place.google_city;
      }
    } else if (c.status === 'ambiguous') {
      warnings.push(`city: matches ${c.candidates.map((x) => `${x.name_en} (${x.region_en})`).join(' or ')}, left out; pass the region`);
    } else warnings.push('city: not in the dataset, left out');
  }
  if (reg) {
    meta.st = sha256(reg.meta_st);
    address.region = reg.google_region;
  }
  if (postal_code) {
    const zp = toLatinDigits(stripInvisible(postal_code)).toLowerCase().replace(/[\s-]/g, '');
    if (zp) {
      meta.zp = sha256(zp);
      address.postal_code = zp;
    }
  }
  if (external_id) meta.external_id = sha256(String(external_id).trim());
  if (address.sha256_first_name && address.sha256_last_name && address.postal_code) google.address = address;
  else if (first_name || last_name || city || region || postal_code) warnings.push('google address: needs first name, last name and postal code, left out');
  return { meta_user_data: meta, google_user_data: google, warnings };
}
