# bateekh 2.0 — build status

Single source of truth for picking this work up in a new session. Update it at the end of every milestone.

## How to resume

```bash
cd bateekh                     # GitHub: NextHalo/bateekh
npm ci
npm test                       # Jest (jest-expo), 61 tests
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

### Milestone 2 — local storage and open data · 🟡 in progress

| Item | Status | Notes |
|---|---|---|
| SQLite storage | ✅ | `src/db/`: expo-sqlite 58.0.19 on phones (`open.native.ts`); sql.js 1.17.0 (same SQLite, WebAssembly) for the web preview and tests (`open.ts`), persisted to local storage. SQL only in `src/db/repo.ts`; parameterised queries; re-entrant transactions; numbered migrations (`schema.ts`). |
| Schema | ✅ | profiles (guest), products (key = barcode\|market\|variant, barcode TEXT), product_versions (hash of evidence), scan_events, pantry (survives clearing history, soft delete/undo), lists + list_items (position), price_observations (integer minor units, currency, pack size/unit, place, date, source, confirmed), watch_events, achievements (idempotent), receipt_drafts. Indexes on dates, barcodes and normalised name/brand keys. |
| AsyncStorage migration | ✅ | `migrateLegacy.ts`: backup copy first, idempotent by scan id, verifies every id arrived before marking done, retries next launch on failure, unreadable data left untouched. XP, pals, outfits, settings and language stay in AsyncStorage unchanged. Badges copied to achievements. Store reads history from the database and stops duplicating it in the settings blob only after a successful migration; if the database can't open, the old storage keeps working. |
| Local search | 🟡 | `searchProducts` (barcode first, then Unicode-normalised name/brand keys). FTS5 not used: sql.js doesn't include it, and one code path is kept. No UI yet (Explore is Milestone 3). |
| Export / delete | ✅ (data layer) | `exportData`, `deleteAllData`. Profile buttons come with Milestone 3. |
| Typed providers | ⏸ | OFF done (M1). Open Beauty Facts, Open Products Facts, Wikidata P749/P127, Open Prices provider in minor units — next. |
| Boycott list import | 🟡 | Import/validation done (M1); file picker UI next. |
| Watchlist + inbox | ⏸ | Table exists; change detection next. |

Verified end to end in the web build (headless Chromium): a 1.x saved history moved into the database, backup created, XP unchanged, history survives reloads, a new scan survives reload, no page errors. Android bundle: expo-sqlite included, sql.js not included. **Not yet run on a phone** — expo-sqlite native behaviour is untested here.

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
Test Suites: 7 passed, 7 total
Tests:       61 passed, 61 total
tsc --noEmit: 0 errors
i18n: 0 missing in ar/ur/ms/id/tr, 0 placeholder mismatches
```

Covered: database (migrations once, leading zeros, product vs scan identity, evidence versions, pantry survives history clear, undo, lists reorder, price validation, idempotent achievements, Unicode search, export/delete, legacy migration twice / lost marker / unreadable data / fresh install), parser (nesting, decimals, Arabic, E-numbers, truncation, long text), normalisation, assessment (31st flagged item, gelatin in filling, missing/empty/NOT_FOOD/ERROR/truncated never positive, avoid list, dictionary by E-number and Arabic name, agreeing vs conflicting duplicate entries), HalalLens reconciliation (no truncation, singles fallback, no first-result guess, conflicts, cancellation), boycott/community matching ("co" suggests only, Arabic alias evidence, unavailable ≠ clear, ambiguity, owner match, personal list, bad files), product lookup (leading zeros, not-found vs service error, stale cache, network off, 429 back-off).

Visual check (web export of the demo, headless Chromium, 390×844 and 360×740): onboarding, Home, Scan, Results in English and Arabic (RTL). Not tested on a physical device, camera or native build in this session.

## Decisions log

- 2026-12-17 — Owner confirmed permission for the Tech for Palestine dataset and Open Food Facts data. Both moved to `src/data/licensed/` and bundled by default; boycott snapshot rebuilt from upstream commit `56f371f` (dated 2024-02-19) with its date shown in the app.
- 2026-12-17 — Owner: hold pushes until Milestone 2 is complete.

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

1. Automated "no startup requests to legacy hosts" test (mock fetch + render App).
2. Milestone 2: expo-sqlite storage + migration with tests (regression case 3: six scans, restart offline, migration twice = no duplicates).
3. Profile screens for avoid lists, list import, network switch, sources and credits.
4. Then Milestones 3 → 5 in order.
