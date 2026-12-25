import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { breakEvenRoas, codProfit } from './calc.js';
import { COUNTRIES, matchData, normalizePhone, resolvePlace } from './lookup.js';
import { CURRENCY_CODES, tafqeet } from './tafqeet.js';
import { cleanText, matchKey, parsePrice } from './text.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const text = (max, about) => z.string().trim().min(1).max(max).describe(about);
const money = (about) => z.number().min(0).max(1e12).describe(about);
const percent = (about) => z.number().min(0).max(100).describe(about);
const country = z.preprocess((v) => (typeof v === 'string' ? v.trim().toUpperCase() : v), z.enum(COUNTRIES))
  .describe('Customer country: EG, SA, AE, KW, QA, BH or OM');

export function createServer() {
  const server = new McpServer(
    { name: 'abdelhamed-commerce-mcp', title: 'Abdelhamed Commerce Toolkit', version: pkg.version, websiteUrl: pkg.homepage },
    { instructions: 'Offline tools for online stores and ad tracking in Egypt and the GCC. Always pass the customer country: place names repeat across countries. When a result is ambiguous or invalid, ask the user instead of guessing.' }
  );

  const tool = (name, title, description, inputSchema, run) =>
    server.registerTool(
      name,
      { title, description, inputSchema, annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
      (args) => {
        try {
          return { content: [{ type: 'text', text: JSON.stringify(run(args), null, 2) }] };
        } catch (e) {
          return { isError: true, content: [{ type: 'text', text: e.message }] };
        }
      }
    );

  tool('normalize_phone', 'Normalize mobile numbers',
    'Convert mobile numbers typed by customers in Egypt or the GCC (Arabic digits, spaces, 00 or + prefixes, missing country code) to E.164. Also returns the SHA-256 values Meta and Google expect and a WhatsApp link. Checks the format only, not whether the number is active. Landlines are reported as invalid.',
    { country, phones: z.array(text(60, 'Phone number as the customer typed it')).min(1).max(200).describe('One or more numbers from the same country') },
    ({ country: c, phones }) => {
      const results = phones.map((p) => normalizePhone(p, c));
      return { country: c, valid: results.filter((r) => r.valid).length, invalid: results.filter((r) => !r.valid).length, results };
    });

  tool('resolve_city', 'Resolve a city or area',
    'Match a city, district or governorate typed in Arabic or English (القاهره, Cairo, El Qahera, التجمع) to one place in Egypt or the GCC, with its ISO 3166-2 region code and the city and region values for Meta and Google. Returns candidates when the name is ambiguous.',
    { country, city: text(120, 'City, district or governorate as typed'), region: text(120, 'Governorate or region as typed. Resolves ambiguous names').optional() },
    ({ country: c, city, region }) => resolvePlace(city, c, region));

  tool('prepare_ad_match_data', 'Prepare ad match data',
    'Normalize and SHA-256 hash one customer\'s details for Meta Conversions API (user_data) and Google enhanced conversions (gtag user_data), including Arabic city names and Gulf or Egyptian mobiles. Invalid or ambiguous fields are left out and listed in warnings. Runs locally and sends nothing. Use it only for customers whose consent covers ad measurement.',
    {
      country,
      phone: text(60, 'Mobile number as typed').optional(),
      email: text(254, 'Email address').optional(),
      first_name: text(100, 'First name').optional(),
      last_name: text(100, 'Last name').optional(),
      city: text(120, 'City or area as typed').optional(),
      region: text(120, 'Governorate or region as typed').optional(),
      postal_code: text(20, 'Postal code').optional(),
      external_id: text(200, 'Your own customer ID').optional(),
    },
    matchData);

  tool('normalize_arabic_text', 'Normalize Arabic text',
    'Clean Arabic text. "match" folds spelling variants (أ/إ/آ to ا, ة to ه, ى to ي), diacritics, tatweel, digits and punctuation into one key for search, deduplication or joins. "clean" only fixes digits, diacritics, hidden characters and spacing, so the text stays readable.',
    { text: z.string().min(1).max(20000).describe('Arabic or mixed text'), mode: z.enum(['match', 'clean']).default('match').describe('match for comparing, clean for display') },
    ({ text: t, mode }) => ({ mode, result: mode === 'match' ? matchKey(t) : cleanText(t) }));

  tool('parse_price', 'Parse prices',
    'Read numeric prices from text such as "١٬٢٥٠٫٥٠ ر.س", "EGP 1,250.50" or "1.250,50". A single comma before exactly three digits is read as thousands, a single dot as decimals. Returns null when there is no number.',
    { prices: z.array(z.string().max(200)).min(1).max(500).describe('Price strings') },
    ({ prices }) => ({ results: prices.map((p) => ({ input: p, value: parsePrice(p) })) }));

  tool('amount_to_words', 'Amount in words (tafqeet)',
    'Write an amount in Arabic and English words (تفقيط) for invoices, cheques and contracts, with correct Arabic number and gender agreement. 17 Arab currencies plus USD, EUR and GBP. Amounts below one trillion.',
    {
      amount: z.union([z.string().max(40), z.number().min(0)]).describe('Amount, for example "1250.50". Use a string to keep decimals exact'),
      currency: z.preprocess((v) => (typeof v === 'string' ? v.trim().toUpperCase() : v), z.enum(CURRENCY_CODES)).optional().describe('ISO 4217 code such as EGP or SAR. Leave out for a plain whole number'),
    },
    ({ amount, currency }) => tafqeet(amount, currency));

  tool('cod_profit', 'Cash-on-delivery profit',
    'Real profit per order for cash-on-delivery stores after unconfirmed orders, refusals, return shipping and ad cost. Also returns the highest affordable ad cost per order, break-even ROAS as the ad platform reports it, and break-even delivery rate. Fixed costs are not included.',
    {
      price: money('Average order value').refine((v) => v > 0, 'price must be above 0'),
      product_cost: money('Product cost per order'),
      shipping: money('Outbound shipping per shipped order'),
      confirmation_rate: percent('Orders confirmed, % of orders placed').refine((v) => v > 0, 'confirmation_rate must be above 0'),
      delivery_rate: percent('Orders delivered, % of orders shipped').refine((v) => v > 0, 'delivery_rate must be above 0'),
      ad_cost_per_order: money('Ad cost per order placed (platform cost per purchase)').default(0),
      return_shipping: money('Extra cost of a refused order').default(0),
      packaging: money('Packaging and call cost per shipped order').default(0),
      payment_fee_rate: percent('Collection or payment fee, % of price').default(0),
      damage_rate: percent('Product value lost on a refused order, %').default(0),
      orders_per_day: money('Orders placed per day, for a monthly figure').default(0),
    },
    codProfit);

  tool('break_even_roas', 'Break-even ROAS',
    'Break-even ROAS, highest affordable cost per purchase, and the ROAS needed for a target profit, for a store paid online. For cash on delivery use cod_profit.',
    {
      order_value: money('Average order value').refine((v) => v > 0, 'order_value must be above 0'),
      product_cost: money('Product cost per order'),
      shipping: money('Shipping per order').default(0),
      other_costs: money('Other variable costs per order').default(0),
      payment_fee_rate: percent('Payment gateway fee, %').default(0),
      return_rate: percent('Returned orders, %').default(0),
      target_profit_rate: percent('Profit wanted, % of order value').default(0),
      current_roas: z.number().positive().max(1e6).optional().describe('Current ROAS, to judge it'),
    },
    breakEvenRoas);

  return server;
}
