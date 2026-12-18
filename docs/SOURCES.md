# Data sources, libraries and licences

Every outside source bateekh reads or ships, what it is used for, and what is still unresolved.
Independent datasets are kept separate, each with its own provenance. Bundled data the owner has
permission to use lives in `src/data/licensed/`. Anything with unclear redistribution rights goes in
`src/data/restricted/`, which is left out of app bundles unless the build sets
`BATEEKH_INCLUDE_RESTRICTED_DATA=1` (see `metro.config.js`).

## Read at runtime (keyless public APIs, on explicit lookup only)

| Source | Use | Licence / terms | Attribution | Notes |
|---|---|---|---|---|
| Open Food Facts API v2 — https://world.openfoodfacts.org | Product name, brands, owner, quantity, full ingredient text, labels, countries, image | Database: ODbL 1.0; images: CC BY-SA. https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/ | "Products: Open Food Facts (ODbL)" in Profile → About the data; source + date on every result | User-Agent `bateekh/2.0 (support@getbateekh.com)`. Selected fields only. Cached on the phone with timestamp; 429 → back-off. Global database is not copied. |
| Open Beauty Facts — https://world.openbeautyfacts.org | Barcode lookup when Open Food Facts has no match | ODbL (Open Food Facts project) | Source name + product link on the result | Read-only; shown as "not a food product", no food assessment. |
| Open Products Facts — https://world.openproductsfacts.org | Barcode lookup after Open Beauty Facts | ODbL (Open Food Facts project) | Source name + product link | Read-only. |
| Wikidata — https://www.wikidata.org | Owner / parent company (P749, P127) on request, for an entity the person picks | CC0 | "Wikidata, CC0" + a link to each statement | Read-only, on demand only. Anyone can edit Wikidata; the app says so. |
| Open Prices — https://prices.openfoodfacts.org | Most recent observed shelf price for a barcode (read-only) | ODbL (Open Food Facts project) — confirm before showing prices outside the app | "Open Prices · date · place" next to the price | No uploads. No price shown when there is no observation. |
| HalalLens public API — https://halallens.no (LEGACY, off by default) | Ingredient classifications | API terms not published in the reference client; client code reference github.com/halallens-no/halal-scanner (MIT) | "HalalLens says: …" per ingredient; listed in Sources | Only with `EXPO_PUBLIC_BATEEKH_LEGACY_HALALLENS=1`. Treated as a third-party opinion, never bateekh's ruling. |
| bateekh Supabase (LEGACY, off by default) | Sign-in, sync, family, community reports | Own service | — | Only with `EXPO_PUBLIC_BATEEKH_LEGACY_CLOUD=1`. |

## Bundled data

| File | Source | Version | Licence status | In release builds? |
|---|---|---|---|---|
| `src/data/licensed/boycott.tfp.json` | Tech for Palestine boycott dataset — https://github.com/TechForPalestine/boycott-israeli-consumer-goods-dataset | commit `56f371fa88c37a2b5388dc623ef6374852a9de75`, dated 2024-02-19 (latest upstream on 2026-12-17); 984 entries | No licence file in the repository. **Used with permission obtained by the owner (recorded 2026-12-17).** Keep the written permission on file. | Yes. List name, source link and date shown on every boycott result. |
| `src/data/licensed/tech.tfp.json` | Tech for Palestine Israeli tech companies dataset — https://github.com/TechForPalestine/boycott-israeli-tech-companies-dataset | commit `3a8e18bc7d6e5d109169a9a2d37203ea99d2c638`, dated 2024-05-28 (latest upstream on 2026-12-18); 201 entries, 197 companies after merging duplicates across categories | No licence file in the repository. **Used with permission obtained by the owner (confirmed 2026-12-18).** Keep the written permission on file. | Yes. List name, date and GitHub link shown on the Tech & apps screens. Rebuild: `python3 -I tools/build_tech.py <clone> <commit> <date> src/data/licensed/tech.tfp.json` |
| `src/data/licensed/ingredients.off.json` | Open Food Facts taxonomies `taxonomies/food/ingredients.txt` and `taxonomies/additives.txt` | commit `99cbbb773602939b09630310be6e1ddce9d14e33`; 1,572 entries | Open Food Facts data (ODbL). **Used with permission obtained by the owner (recorded 2026-12-17).** Only names, E-numbers, vegan/vegetarian properties and Wikidata IDs extracted; description text not copied. | Yes. Each note links to its exact taxonomy line; source named in Results and Profile. |
| `src/demo.ts` | Synthetic demo samples written for the preview | — | Own content, clearly labelled "Demo sample" in the app | Only in `EXPO_PUBLIC_DEMO=1` web preview |
| `__tests__/fixtures/*` | Synthetic test data | — | Own content | No |

### Updating the boycott snapshot
```bash
git clone --depth 1 https://github.com/TechForPalestine/boycott-israeli-consumer-goods-dataset /tmp/tfp
python3 tools/build_boycott.py /tmp/tfp/output/json/data.json /tmp/entries.json
# then wrap as { name, url, commit, date, permission, entries } in src/data/licensed/boycott.tfp.json
```

### Updating the dictionary extract
```bash
python3 tools/build_dictionary.py <openfoodfacts-server commit sha>
```
Record the new commit here and in `docs/BUILD_STATUS.md`. Review a sample of entries before shipping.

### Boycott list import format (user-chosen lists)
```json
{ "name": "List name", "source": "https://…", "date": "2026-12-01",
  "entries": [{ "name": "Brand", "aliases": ["…"], "owner": "…", "reason": "…",
                "evidence_url": "https://…", "alternatives": ["…"] }] }
```
Lists without an https source or a date are rejected. Imported lists stay on the phone.

## Libraries added in 2.0

| Package | Version | Licence | Why |
|---|---|---|---|
| jest-expo | 58.0.17 | MIT | Test runner preset for Expo SDK 58 (dev only) |
| jest | 30.5.2 | MIT | Tests (dev only) |
| @types/jest | 30.0.0 | MIT | Test types (dev only) |
| @react-native/jest-preset | 0.88.2 | MIT | Required peer of jest-expo 58 (dev only) |

| expo-sqlite | 58.0.19 | MIT | On-phone database (Milestone 2) |
| sql.js | 1.17.0 | MIT | Same SQLite engine as WebAssembly, for the web preview and tests only (not in phone bundles) |

No other runtime dependencies were added.

## Exclusions and open permissions

1. Tech for Palestine dataset — permission obtained (2026-12-17). Note: the newest upstream commit is from 2024-02-19, so the list may be out of date; the app shows its date.
2. Open Food Facts taxonomy extract — permission obtained (2026-12-17). Attribution to Open Food Facts contributors (ODbL) is kept in the app.
3. HalalLens — no published API terms found; kept off by default.
4. Planned but not yet evaluated: PaddleOCR (Apache-2.0 code; check model weights separately), llama.rn (MIT), Qwen3-0.6B-GGUF (check model licence, revision and SHA-256 before any download is enabled).

## bateekh's own entries in Tech & apps

`BATEEKH_PICKS` in `src/tech.ts` holds entries the owner added (currently Meta, with Wahda as the alternative). They are pinned first and shown as "Added by bateekh", never credited to Tech for Palestine.

Logos in Tech & apps come from Wikidata (P154) and Wikimedia Commons. A logo is only used when the Wikidata item's official website (P856) matches the website on the list. The answer is kept on the phone for 30 days.
