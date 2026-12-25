// Runs the real server over stdio. Set MCP_TEST_IMAGE to test a Docker image instead of the source.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const image = process.env.MCP_TEST_IMAGE;
const launch = image
  ? { command: 'docker', args: ['run', '-i', '--rm', '--network=none', '--read-only', image] }
  : { command: process.execPath, args: [fileURLToPath(new URL('../src/index.js', import.meta.url))] };

test('server over stdio', async (t) => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StdioClientTransport(launch));
  t.after(() => client.close());
  const call = async (name, args) => {
    const r = await client.callTool({ name, arguments: args });
    return r.isError ? { error: r.content[0].text } : JSON.parse(r.content[0].text);
  };

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((x) => x.name).sort(), ['amount_to_words', 'break_even_roas', 'cod_profit', 'normalize_arabic_text', 'normalize_phone', 'parse_price', 'prepare_ad_match_data', 'resolve_city']);
  for (const x of tools) {
    assert.equal(x.annotations.readOnlyHint, true);
    for (const [k, p] of Object.entries(x.inputSchema.properties)) assert.ok(p.description, `${x.name}.${k} has no description`);
  }

  const phones = await call('normalize_phone', { country: 'eg', phones: ['٠١٠٠١٢٣٤٥٦٧', '12'] });
  assert.equal(phones.results[0].whatsapp_link, 'https://wa.me/201001234567');
  assert.equal(phones.invalid, 1);
  assert.equal((await call('resolve_city', { country: 'SA', city: 'جده' })).place.name_en, 'Jeddah');
  assert.ok((await call('prepare_ad_match_data', { country: 'AE', phone: '0501234567' })).meta_user_data.ph);
  assert.equal((await call('normalize_arabic_text', { text: 'مكّة' })).result, 'مكه');
  assert.equal((await call('parse_price', { prices: ['٢٥٠ ر.س'] })).results[0].value, 250);
  assert.match((await call('amount_to_words', { amount: 3, currency: 'sar' })).ar, /ثلاثة ريالات سعودية/);
  assert.equal((await call('amount_to_words', { amount: '1250' })).en, 'One thousand two hundred fifty');
  assert.equal((await call('cod_profit', { price: 500, product_cost: 150, shipping: 50, confirmation_rate: 100, delivery_rate: 100 })).profit_per_order_placed, 300);
  assert.equal((await call('break_even_roas', { order_value: 100, product_cost: 50 })).break_even_roas, 2);

  assert.match((await call('amount_to_words', { amount: 'abc', currency: 'EGP' })).error, /Invalid amount/);
  assert.match((await call('resolve_city', { country: 'FR', city: 'Paris' })).error, /country|Invalid/i);
  assert.match((await call('cod_profit', { price: 0, product_cost: 1, shipping: 1, confirmation_rate: 80, delivery_rate: 80 })).error, /price/);
});
