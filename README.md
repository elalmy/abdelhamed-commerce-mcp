# Abdelhamed Commerce MCP
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-elalmy-abdelhamed-commerce-mcp-e8aee4fd/badge.svg)](https://www.tensorblock.co/mcp/servers/github-elalmy-abdelhamed-commerce-mcp-e8aee4fd)


[![Abdelhamed Commerce MCP server on Glama](https://glama.ai/mcp/servers/elalmy/abdelhamed-commerce-mcp/badges/score.svg)](https://glama.ai/mcp/servers/elalmy/abdelhamed-commerce-mcp)
[![CI](https://github.com/elalmy/abdelhamed-commerce-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/elalmy/abdelhamed-commerce-mcp/actions/workflows/ci.yml)
[![Docker image version](https://img.shields.io/docker/v/elalmy/abdelhamed-commerce-mcp?sort=semver&label=Docker%20Hub&logo=docker)](https://hub.docker.com/r/elalmy/abdelhamed-commerce-mcp)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](https://github.com/elalmy/abdelhamed-commerce-mcp/blob/main/LICENSE)

An MCP server for online stores and ad tracking in Egypt and the GCC. It gives Claude, Cursor, VS Code and other MCP clients eight tools for the jobs that generic models get wrong: Arabic phone numbers, city names written ten different ways, amounts in Arabic words, and cash-on-delivery profit.

It runs fully offline. No API key, no account, no network access.

**[Product page](https://ahmed-abdelhamed.com/en/abdelhamed-commerce-mcp/)** · **[Docker Hub](https://hub.docker.com/r/elalmy/abdelhamed-commerce-mcp)** · **[بالعربي](#بالعربي)**

Built and maintained by [Ahmed Abdelhamed](https://ahmed-abdelhamed.com/en/).

## Quick start

You need Docker. Add this to your MCP client configuration:

```json
{
  "mcpServers": {
    "abdelhamed-commerce": {
      "command": "docker",
      "args": ["run", "-i", "--rm", "--network=none", "elalmy/abdelhamed-commerce-mcp"]
    }
  }
}
```

Claude Code:

```bash
claude mcp add abdelhamed-commerce -- docker run -i --rm --network=none elalmy/abdelhamed-commerce-mcp
```

`--network=none` is optional. The server never needs the network, and this flag guarantees it.

## Tools

| Tool | What it does |
|---|---|
| `normalize_phone` | Customer-typed mobiles to E.164, with Meta and Google SHA-256 values and a WhatsApp link |
| `resolve_city` | Arabic or English city, district or governorate to one place, its ISO 3166-2 region and ad platform values |
| `prepare_ad_match_data` | One customer's details to hashed `user_data` for Meta Conversions API and Google enhanced conversions |
| `normalize_arabic_text` | One key for Arabic spelling variants, or a readable cleanup |
| `parse_price` | `١٬٢٥٠٫٥٠ ر.س` to `1250.5` |
| `amount_to_words` | Tafqeet: amounts in Arabic and English words, 20 currencies |
| `cod_profit` | Profit per order after unconfirmed and refused orders, plus break-even ROAS and delivery rate |
| `break_even_roas` | Break-even ROAS and highest cost per purchase for stores paid online |

## Try asking

- "Clean these 40 phone numbers from my Egyptian orders sheet and list the invalid ones."
- "Which governorate is التجمع in, and what should I send to Meta as `ct` and `st`?"
- "Write 12,750.50 SAR in Arabic words for a cheque."
- "My order is 600 EGP, product 220, shipping 65, 75% confirm and 68% deliver. What can I pay per purchase?"

## Example

`normalize_phone` with `{"country": "EG", "phones": ["٠١٠٠ ١٢٣ ٤٥٦٧"]}`:

```json
{
  "input": "٠١٠٠ ١٢٣ ٤٥٦٧",
  "valid": true,
  "e164": "+201001234567",
  "meta_ph": "201001234567",
  "meta_ph_sha256": "6993ec5cc979510592725a267129b73cee2e99c29488027fe094dd24a9e1bfb3",
  "google_phone_sha256": "9476e557c9e413deae474978709659f5b4f1c6a18553eddff8f042702843d0c7",
  "whatsapp_link": "https://wa.me/201001234567"
}
```

## Good to know

- **Countries:** Egypt, Saudi Arabia, UAE, Kuwait, Qatar, Bahrain and Oman. Always pass the country, because place names repeat across borders.
- **Ambiguous names are not guessed.** `المطرية` is in both Cairo and Dakahlia, so the server returns both until you pass the region.
- **Phone checks cover format only,** not whether a number is active. Landlines are out of scope.
- **Place data:** 4,241 written forms of 812 places. About half of the cities and districts were matched against GeoNames; the rest have not been checked against a second source.
- **Match data follows the published formatting rules** of Meta and Google. It does not promise a higher match rate. `meta_ct` for 6th of October, 10th of Ramadan and 15th of May contains digits, which some of Meta's own SDKs strip before hashing.
- **Privacy:** the server sends nothing anywhere. Your AI client does see what you give it, so use customer data only with the consent and legal basis you need.

## Background

- [Guide to Arabic data in ad tracking](https://ahmed-abdelhamed.com/en/gtm-arabic-normalizer/), with a Google Tag Manager template for the same job
- [The place and phone dataset on Hugging Face](https://huggingface.co/datasets/elalmy/egypt-gcc-address-phone-normalization)
- Web versions: [COD profit calculator](https://ahmed-abdelhamed.com/en/tools/cod-profit-calculator/) and [Tafqeet API](https://ahmed-abdelhamed.com/en/tools/tafqeet-api/)

## Development

```bash
npm ci
npm test
docker build -t abdelhamed-commerce-mcp .
MCP_TEST_IMAGE=abdelhamed-commerce-mcp npm test
```

`node scripts/build-data.mjs <dataset folder>` rebuilds `data/lookup.json` from the dataset files.

## License

Code: [MIT](https://github.com/elalmy/abdelhamed-commerce-mcp/blob/main/LICENSE). Bundled place data: CC BY 4.0, see [NOTICE](https://github.com/elalmy/abdelhamed-commerce-mcp/blob/main/NOTICE).

---

## بالعربي

سيرفر MCP مجاني لأصحاب المتاجر ومديري الإعلانات في مصر والخليج. بيدّي Claude وCursor وباقي البرامج اللي بتدعم MCP تمن أدوات: تظبيط أرقام الموبايل، والتعرف على المدينة مهما كانت مكتوبة إزاي، وتجهيز بيانات العميل لـ Meta وGoogle، والتفقيط بـ 20 عملة، وحساب ربح الدفع عند الاستلام.

بيشتغل على جهازك من غير إنترنت ومن غير مفتاح API أو حساب. انسخ الإعدادات من [Quick start](#quick-start) وحطها في البرنامج اللي بتستخدمه، وبعدها اسأل بالعربي عادي، زي:

- "ظبط أرقام الموبايل دي وقولي الغلط فيهم"
- "اكتب 12,750.50 ريال سعودي بالحروف لشيك"
- "الأوردر بـ 600 جنيه والمنتج بـ 220 والشحن 65، والتأكيد 75% والتسليم 68%. أقصى تكلفة للأوردر في الإعلان كام؟"

الشرح الكامل بالأمثلة في [صفحة السيرفر](https://ahmed-abdelhamed.com/abdelhamed-commerce-mcp/). من عمل [أحمد عبد الحميد](https://ahmed-abdelhamed.com/).
