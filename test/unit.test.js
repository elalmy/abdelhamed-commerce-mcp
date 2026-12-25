import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { breakEvenRoas, codProfit } from '../src/calc.js';
import { matchData, resolvePlace, toE164 } from '../src/lookup.js';
import { tafqeet } from '../src/tafqeet.js';
import { cleanText, matchKey, parsePrice } from '../src/text.js';

const h = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

test('phone: all dataset cases', () => {
  const rows = readFileSync(new URL('./fixtures/phone_tests.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(rows.length, 104);
  for (const r of rows) assert.equal(toE164(r.input, r.country), r.expected_e164, `${r.country} ${r.case} ${r.input}`);
});

test('city: examples from the dataset card', () => {
  for (const [typed, c, code, ct, st] of [
    ['٦ أكتوبر', 'EG', 'EG-GZ', '6thofoctober', 'giza'], ['التجمع', 'EG', 'EG-C', 'newcairo', 'cairo'],
    ['مدينه نصر', 'EG', 'EG-C', 'cairo', 'cairo'], ['shobra elkhima', 'EG', 'EG-KB', 'shubraelkheima', 'qalyubia'],
    ['جده', 'SA', 'SA-02', 'jeddah', 'makkah'], ['Al-Khobar', 'SA', 'SA-04', 'khobar', 'easternprovince'],
    ['ابو ظبى', 'AE', 'AE-AZ', 'abudhabi', 'abudhabi'], ['الجهرا', 'KW', 'KW-JA', 'jahra', 'aljahra'],
  ]) {
    const r = resolvePlace(typed, c);
    assert.equal(r.status, 'ok', typed);
    assert.deepEqual([r.place.region_code, r.place.meta_ct, r.place.meta_st], [code, ct, st]);
  }
  assert.equal(resolvePlace('المطرية', 'EG').status, 'ambiguous');
  assert.equal(resolvePlace('المطرية', 'EG', 'الدقهلية').place.place_id, 'eg-dk.city.el-matareya');
  assert.equal(resolvePlace('Atlantis', 'EG').status, 'not_found');
  assert.equal(resolvePlace('constructor', 'EG').status, 'not_found');
});

test('match data follows Meta and Google rules', () => {
  const r = matchData({ country: 'EG', phone: '٠١٠٠ ١٢٣ ٤٥٦٧', email: ' Jane.Doe+Shop@Gmail.com ', first_name: "O'Neil", last_name: 'عبد الحميد', city: 'القاهره', postal_code: '١١٥١١' });
  assert.deepEqual(r.warnings, []);
  assert.equal(r.meta_user_data.ph, h('201001234567'));
  assert.equal(r.google_user_data.sha256_phone_number, h('+201001234567'));
  assert.equal(r.meta_user_data.em, h('jane.doe+shop@gmail.com'));
  assert.equal(r.google_user_data.sha256_email_address, h('janedoe@gmail.com'));
  assert.equal(r.meta_user_data.fn, h('oneil'));
  assert.equal(r.google_user_data.address.sha256_first_name, h("o'neil"));
  assert.equal(r.meta_user_data.ln, h('عبد الحميد'));
  assert.equal(r.meta_user_data.ct, h('cairo'));
  assert.equal(r.meta_user_data.country, h('eg'));
  assert.equal(r.google_user_data.address.city, 'Cairo');
  assert.equal(r.google_user_data.address.postal_code, '11511');

  const bad = matchData({ country: 'EG', phone: '123', email: 'nope', city: 'المطرية' });
  assert.deepEqual(Object.keys(bad.meta_user_data), ['country']);
  assert.equal(bad.google_user_data.address, undefined);
  assert.equal(bad.warnings.length, 4);
});

test('text and prices', () => {
  assert.equal(matchKey('أَحْمَـد، القَاهِرَةُ'), 'احمد القاهره');
  assert.equal(cleanText('أَحْمَـد  ١٢٣'), 'أحمد 123');
  for (const [s, n] of [['١٬٢٥٠٫٥٠ ر.س', 1250.5], ['EGP 1,250.50', 1250.5], ['1.250,50', 1250.5], ['1,250', 1250], ['0,250', 0.25], ['12.500 KWD', 12.5], ['1,250,000', 1250000], ['1.250.000', 1250000], ['-50', -50], ["1'250", 1250], ['free', null], ['ر.س 99', 99]]) assert.equal(parsePrice(s), n, s);
});

test('tafqeet', () => {
  const r = tafqeet('1,250.50', 'EGP');
  assert.equal(r.ar_cheque, 'فقط ألف ومائتان وخمسون جنيهًا مصريًا وخمسون قرشًا لا غير');
  assert.equal(r.en_cheque, 'One thousand two hundred fifty Egyptian pounds and fifty piastres only');
  assert.equal(tafqeet('0.999', 'EGP').amount, '1.00');
  assert.throws(() => tafqeet('-5', 'EGP'), /Invalid amount/);
  assert.throws(() => tafqeet('1.5'), /currency/);
  assert.throws(() => tafqeet('999999999999.999', 'USD'), /too large/);
});

test('calculators', () => {
  // 100 orders placed, 80 shipped, 56 delivered, 24 refused.
  const r = codProfit({ price: 500, product_cost: 150, shipping: 50, return_shipping: 20, confirmation_rate: 80, delivery_rate: 70, ad_cost_per_order: 60 });
  const total = 56 * (500 - 150) - 80 * 50 - 24 * 20 - 100 * 60;
  assert.equal(r.profit_per_order_placed, total / 100);
  assert.equal(r.max_ad_cost_per_order, (total + 6000) / 100);
  assert.equal(r.verdict, 'profitable');
  const at = codProfit({ price: 500, product_cost: 150, shipping: 50, return_shipping: 20, confirmation_rate: 80, delivery_rate: (80 * 70 + 6000) / (80 * 370) * 100, ad_cost_per_order: 60 });
  assert.equal(Math.abs(at.profit_per_order_placed), 0);
  const b = breakEvenRoas({ order_value: 100, product_cost: 40, shipping: 10, target_profit_rate: 25, current_roas: 3 });
  assert.deepEqual([b.break_even_roas, b.max_cost_per_purchase, b.roas_for_target_profit, b.verdict], [2, 50, 4, 'above_break_even_below_target']);
  assert.equal(breakEvenRoas({ order_value: 100, product_cost: 120 }).verdict, 'loses_money_before_ads');
});
