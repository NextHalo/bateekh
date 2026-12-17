# bateekh 2.0 — build status

Single source of truth for picking this work up in a new session. Update it at the end of every milestone.

## How to resume

```bash
cd bateekh                     # GitHub: NextHalo/bateekh
npm ci
npm test                       # Jest (jest-expo), 83 tests
npm run typecheck              # tsc --noEmit
npm run i18n:check             # missing translation keys / placeholder mismatches
npx expo start                 # local build: no account, no cloud, no HalalLens
```

Build-time switches (all off by default):

| Variable | Effect |
|---|---|
| `EXPO_PUBLIC_BATEEKH_LEGACY_CLOUD=1` | Supabase sign-in, sync, family circle, community reports, global totals |
| `EXPO_PUBLIC_BATEEKH_LEGACY_HALALLENS=1` | HalalLens ingredient classifications (shown as "HalalLens says…") |
| `BATEEKH_INCLUDE_RESTRICTED_DATA=1` | Bundles `src/data/restricted/*` (currently empty). The boycott list and OFF extract are in `src/data/licensed/` and always bundled |
| `EXPO_PUBLIC_DEMO=1` | Demo samples for the web preview |

Rules from the brief that still apply: no pushing to GitHub, no deploys, no accounts, keys, purchases, remote DB changes or uploads. **Pushing to `main` starts an EAS build + TestFlight upload** (`.eas/workflows/testflight.yml`), so commits stay local until the owner says to push.

## Baseline (before 2.0 work, commit 5a769e1)

- Versions: Expo 58.1.3, React Native 0.88.2, React 19.3.0, TypeScript ~6.0.3, npm, custom stack navigation.
- `tsc --noEmit`: 0 errors. No test runner existed.
- `npx expo install --check`: could not run — api.expo.dev is not reachable from the build workspace. Versions were checked against `expo/bundledNativeModules.json` instead.

## Milestone status

Legend: ✅ working · 🟡 partial · ⛔ blocked · ⏸ deferred

### Milestone 1 — reliable results (this session)

| # | Item | Status | Notes |
|---|---|---|---|
| 1 | Ingredient parsing | ✅ | `src/ingredients/parse.ts`: balanced brackets `() [] {}`, nesting, decimals (`1.5%`, `1,5 %`), Arabic `، ؛ ٪` and digits, E-numbers, label order, original text, language, market, retrieval time, completeness. Unbalanced/truncated text is flagged, never dropped. Products now parse the printed text (`api/products.ts`). |
| 2 | No 30-item truncation | ✅ | `api/halal.ts`: chunked, bounded concurrency, cancellation, timeouts. One answer per requested id; batch answers matched by exact normalised text; skipped ones looked up singly; no first-result guessing; conflicts → UNRESOLVED; failures → ERROR. Legacy flag only. |
| 3 | Local ingredient dictionary | 🟡 | `src/ingredients/dictionary.ts` + `tools/build_dictionary.py`. 1,572 entries extracted from the Open Food Facts taxonomy (pinned commit), only "animal-derived / origin varies / alcohol" notes, each linking to its exact source line, reviewer status "unreviewed". **Never classifies halal/haram.** Bundled (permission obtained 2026-12-17). Gaps: synonyms kept in taxonomy comments (e.g. "gelatine", "E428") are not extracted; no multilingual coverage beyond what OFF provides; no import UI yet. |
| 4 | Separate evidence | ✅ | `src/assess.ts`, `src/verdict.ts`. Ingredient screening, certification (label claims only, never "verified"), boycott listing and community notes are separate. "No flagged ingredients found" only when every ingredient has a definitive answer, the text is complete, and not everything is "not food". Results, History, Share and rewards updated. Old v1 scans are re-read as incomplete (they may have been truncated). |
| 5 | Unicode matching | ✅ | `src/text/normalize.ts`: NFKD, accents and Arabic harakat removed, Arabic/Persian/Urdu letter variants unified, Arabic-Indic digits, empty keys rejected. Boycott: exact match only; prefix matches are suggestions the user picks; ambiguous / no-match / unavailable are distinct; owner matches are labelled as owner matches. Community: barcode first; a name match never overrides a different barcode. |
| 6 | Never lose a scan | ✅ | Scanner: cancel, repeat-read suppression, Retry, Save for later (Home "Waiting to check"), Add by hand, manual barcode, typed brand/ingredient. Not-found vs offline/timeout/throttled/service/disabled are distinct. OFF answers cached with timestamp; stale copies used and labelled when refresh fails; 429 back-off. Network-off setting (`src/net.ts`). No fabricated prices (typical-price fallback removed). |

Also done early because they block the M1 journey or regression tests:
- Legacy flags (`src/flags.ts`) guard Supabase session restore/refresh, admin check, server sync, community refresh, global totals, reset-link handling and the HalalLens host. Local build makes no startup requests to legacy hosts (not yet proven by an automated network test — see "Next").
- Bundling-time exclusion of restricted data (`metro.config.js`). Verified by exporting Android bundles: TFP text absent by default, present with the switch.
- Five-scan gate removed everywhere (`canScan` always true; historical counter kept). `devPro` fake purchase replaced: `purchase()` always throws `BillingUnavailable`, `restore()` returns false. `src/entitlements.ts` policy: release = local-full; Free/Plus/Family previews only when `__DEV__`.
- XP only for distinct products; "Find a halal product" challenge became "Complete a full ingredient check"; "Sharp eye" badge no longer implies a ruling.
- Translations: 436 keys in code, 0 missing, 0 placeholder mismatches in ar/ur/ms/id/tr (`tools/check_i18n.js`). New strings in `src/i18n/v2.ts` are machine-assisted — **need native-speaker review**.

### Milestone 2 — local storage and open data · ✅ done (not yet run on a phone)

| Item | Status | Notes |
|---|---|---|
| SQLite storage | ✅ | `src/db/`: expo-sqlite 58.0.19 on phones (`open.native.ts`); sql.js 1.17.0 (same SQLite, WebAssembly) for the web preview and tests (`open.ts`). SQL only in `src/db/repo.ts` and `src/watch.ts`; parameterised; re-entrant transactions; numbered migrations (`schema.ts`, now v2). |
| Schema | ✅ | v1: profiles, products, product_versions, scan_events, pantry, lists, list_items, price_observations, watch_events, achievements, receipt_drafts. v2: `watches` (what the person watches + last snapshot). |
| AsyncStorage migration | ✅ | `migrateLegacy.ts`: backup first, idempotent, verified, retried on failure. |
| Local search | 🟡 | `searchProducts` (barcode, then normalised name/brand). UI comes with Explore (M3). |
| Export / delete | ✅ (data layer) | `exportData`, `deleteAllData` (includes watches). Buttons in M3. |
| Beauty and household products | ✅ | `src/api/products.ts` tries Open Food Facts → Open Beauty Facts → Open Products Facts, moving on **only** on "not found" (a service error stops and is shown). Non-food results get no food check: headline "Not a food product", a Product details card listing the label for reference. |
| Open Prices | ✅ | `src/api/prices.ts`: exact amounts in the currency's own minor units (`money.ts` `minorDigits` via Intl: BHD 3, JPY 0, AUD 2), with date, place and pack size. Saved to `price_observations` only when the person keeps the observed price unchanged in put-back. No made-up "typical" prices. |
| Owner lookup (Wikidata) | ✅ | `src/api/wikidata.ts` + `OwnerScreen` ("Who owns this?" on results). Search → person picks the entity (never auto-matched) → P749 / P127 followed with start/end dates (P580/P582), deprecated statements ignored, past owners shown but not followed, depth limit 4, cycle detection, a link to each statement. Owners on a loaded boycott list get a pill. |
| Watched products + inbox | ✅ | `src/watch.ts` + `InboxScreen`, "Watch for changes" on results, unread card on Home, row in More. Checked when the app opens with lookups on, at most every 12 h per product, or "Check now". Meaningful changes only: ingredient text, ingredient result, newly flagged avoid-list item, boycott listing, owner, halal label claim. Failed lookups never create changes and are retried; fields that come back empty aren't "removed"; the same change is stored once (UNIQUE on product+field+value). Note: a value that flips A→B→A→B reports the second B only once. |
| Avoid lists + list import | ✅ | `AvoidScreen` (More → Avoid lists): ingredients and brands to avoid, the lists on the phone with dates and sources, import a JSON list file with expo-document-picker 58.0.5 (MIT, no account), remove imported lists. Files need a name, https source and date; 5 MB / 20,000-entry cap. |
| Saved results use today's lists | ✅ | `boycottMatchOf` re-matches saved scans against the lists loaded now (keeps the saved answer if no lists load, or if the person already resolved an ambiguous name). Lists load in every build, the demo included. |

Verified in the web build (headless Chromium, demo + old saved scan): watch toggle persists across reload; owner search offline shows "No connection"; inbox lists the watched product, notes the failed check and shows no false change; avoid-list ingredient and brand both flag an earlier scan after reload; no page errors. Android bundle (3.99 MB): expo-sqlite and the file picker included, sql.js not. **Not run on a phone**, and Wikidata / Open Prices / Open Beauty Facts were only tested with mocked responses (those hosts are blocked from this workspace).

### Milestone 3 — UI/UX · ⏸
Tabs Home | Explore | Scan | My Pantry | Profile; onboarding choices; Explore search; scanner modes/bulk/torch/gallery; results sticky actions and alternatives; pantry & lists; profile (avoid lists, import, export/delete, sources, credits).

### Milestone 4 — recommendations, compare, plan previews · 🟡
Entitlement policy and billing-unavailable done. Recommendation engine, compare, plan comparison screens not started.

### Milestone 5 — Ask bateekh, OCR, travel · ⏸
Deterministic "Guided answers" first. llama.rn + Qwen3-0.6B-GGUF only after licence/size/hash verification (huggingface.co is not reachable from this workspace, so hashes can't be verified here yet). PaddleOCR evaluation.

### Milestone 6 — prove it works · 🟡
Regression cases 1 and 2 automated (see `__tests__/`). Cases 3–7 pending the later milestones.

## Tests (latest run)

```
Test Suites: 11 passed, 11 total
Tests:       83 passed, 83 total
tsc --noEmit: 0 errors
i18n: 0 missing in ar/ur/ms/id/tr (510 keys), 0 placeholder mismatches
```

Added in M2 (part 2): OBF/OPF fallback order and error handling, non-food has no assessment, currency minor units and Open Prices parsing, Wikidata search/chain/dates/past owners/cycles/depth/deprecated, watch regression "one meaningful change = one inbox item" (case 4), failed lookups and network-off, empty-field handling, list import removal and refusals.

Covered: database (migrations once, leading zeros, product vs scan identity, evidence versions, pantry survives history clear, undo, lists reorder, price validation, idempotent achievements, Unicode search, export/delete, legacy migration twice / lost marker / unreadable data / fresh install), parser (nesting, decimals, Arabic, E-numbers, truncation, long text), normalisation, assessment (31st flagged item, gelatin in filling, missing/empty/NOT_FOOD/ERROR/truncated never positive, avoid list, dictionary by E-number and Arabic name, agreeing vs conflicting duplicate entries), HalalLens reconciliation (no truncation, singles fallback, no first-result guess, conflicts, cancellation), boycott/community matching ("co" suggests only, Arabic alias evidence, unavailable ≠ clear, ambiguity, owner match, personal list, bad files), product lookup (leading zeros, not-found vs service error, stale cache, network off, 429 back-off).

Visual check (web export of the demo, headless Chromium, 390×844 and 360×740): onboarding, Home, Scan, Results in English and Arabic (RTL). Not tested on a physical device, camera or native build in this session.

## Decisions log

- 2026-12-17 — Owner confirmed permission for the Tech for Palestine dataset and Open Food Facts data. Both moved to `src/data/licensed/` and bundled by default; boycott snapshot rebuilt from upstream commit `56f371f` (dated 2024-02-19) with its date shown in the app.
- 2026-12-17 — Owner: hold pushes until Milestone 2 is complete.
- 2026-12-17 — Saved scans are re-matched against current lists (so imported lists and the personal avoid list apply to history).
- 2026-12-17 — Watch refresh runs only in the foreground (no background task), to avoid new permissions and battery use.

- 2026-12-17 — Tech for Palestine repo has no licence file → snapshot moved to `src/data/restricted/`, excluded from bundles by default. In-app text explains the gap; personal avoid list and JSON list import work without it.
- 2026-12-17 — Dictionary source = OFF taxonomy (pinned `99cbbb7`), origin properties only, no description text copied. Restricted until licence confirmed.
- 2026-12-17 — HalalLens stays as an optional legacy classifier, attributed by name. Local mode never shows "no flagged ingredients" because no verified local rules exist yet — by design.
- 2026-12-17 — OFF User-Agent contact set to support@getbateekh.com (owner-supplied address).
- 2026-12-17 — Owner-match on the boycott list is shown as "matched the owner company given by Open Food Facts", never inferred from spelling.

## Open questions for the owner

1. ~~Tech for Palestine permission~~ — obtained 2026-12-17. Upstream data is dated 2024-02-19.
2. ~~Open Food Facts taxonomy permission~~ — obtained 2026-12-17.
3. Native-speaker review of `src/i18n/v2.ts` (ar, ur, ms, id, tr).
4. Pushing: owner decided (2026-12-17) to **wait** until Milestone 2 is in. Do not push before that.

## Next steps (in order)

1. **Ask the owner before pushing** — Milestone 2 is complete locally; pushing to `main` starts a TestFlight build.
2. Automated "no startup requests to legacy hosts" test (mock fetch + render App).
3. Milestone 3: tabs Home | Explore | Scan | My Pantry | Profile, Explore search over local products, pantry & lists screens, export/delete buttons, sources & credits screen.
4. Then Milestones 4 → 6.
