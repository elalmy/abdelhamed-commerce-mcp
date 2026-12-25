// Builds data/lookup.json from the published dataset (CC BY 4.0):
// https://huggingface.co/datasets/elalmy/egypt-gcc-address-phone-normalization
// Usage: node scripts/build-data.mjs <folder with the .jsonl files>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) throw new Error('Pass the folder that holds places.jsonl, variants.jsonl and phone_rules.jsonl');
const read = (f) => readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

const places = {};
for (const p of read('places.jsonl')) {
  places[p.place_id] = {
    level: p.level, region_code: p.region_code, name_en: p.name_en, name_ar: p.name_ar,
    city_en: p.city_en, city_ar: p.city_ar, region_en: p.region_en, region_ar: p.region_ar,
    meta_ct: p.meta_ct, meta_st: p.meta_st, google_city: p.google_city, google_region: p.google_region,
  };
}
const index = {};
for (const v of read('variants.jsonl')) {
  const group = v.level === 'region' ? 'region' : 'city';
  const bucket = ((index[v.country] ??= { city: {}, region: {} })[group][v.match_key] ??= []);
  if (!bucket.includes(v.place_id)) bucket.push(v.place_id);
}
const phone = {};
for (const r of read('phone_rules.jsonl')) {
  phone[r.country] = { name: r.country_en, dial: r.dial_code, trunk: r.trunk_prefix, mobile: r.mobile_regex, example: r.example_local };
}
writeFileSync(new URL('../data/lookup.json', import.meta.url), JSON.stringify({ places, index, phone }) + '\n');
