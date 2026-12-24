# bateekh 2.0 — build status

Single source of truth for picking this work up in a new session. Update it at the end of every milestone.

## How to resume

```bash
cd bateekh                     # GitHub: NextHalo/bateekh
npm ci
npm test                       # Jest (jest-expo), 91 tests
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

### Milestone 3 — UI/UX · ✅ done (web preview checked; not yet run on a phone)

| Area | Status | Notes |
|---|---|---|
| Navigation | ✅ | `App.tsx`: tabs Home \| Explore \| Scan \| My Pantry \| Profile. One stack per tab; every screen in a visited tab stays mounted (hidden) so scroll, filters and typed text survive switching tabs and going back. The camera unmounts when covered. Tab bar only on tab roots. Android back pops the tab, then returns to Home. Old routes (`history`, `settings`) redirect to Pantry › History and Profile. Legacy cloud screens render only with the legacy flag. Inbox badge on the Home tab. |
| Onboarding | ✅ | 4 steps: welcome + language, what you get, optional preferences (market, dietary, avoid ingredients; Skip), local storage note → "Scan my first product" or "Explore first". Copy no longer promises to say whether something "is halal". No tilt on cards. |
| Home | ✅ | Wordmark, inbox button with count, compact pal + greeting, dominant Scan, quick Search and Label. New users: example result clearly labelled Demo (a made-up "Sample Sweets" product; earns no XP/badges outside the web demo). Returning: waiting-to-check, watched changes, "Worth another look", active list progress, recent scans, saved swaps; challenges, level and impact below. Empty sections hidden. Five-scan countdown removed (`FREE_SCANS`, `scansLeft` deleted). **Ask** quick action waits for Milestone 5. |
| Explore | ✅ | `src/search.ts` + `ExploreScreen`: instant local search (saved products, loaded boycott lists, ingredient dictionary incl. E-numbers), filters, recent searches (clearable), followed brands, offline indicator, market chip → market picker. Open Food Facts text search only on tap (network setting respected). Brand page: each list entry with list name, date, owner as stated, reasons, evidence link, alternatives as stated, exact-name explanation, **"Different company?"** (dismisses that listing on this phone, with undo; shown on results) and **Report to the list** (share sheet, no network); linked brands by the list's owner; saved products; Follow; Who owns this. Ingredient page: concern, explanation, questions, aliases, source link, add to avoid list, saved products containing it (whole-word match). No trending feed. |
| Scanner | ✅ / 🟡 | Asks for the camera on first open only; denied → typed barcode, label paste, Settings. Torch. **Scan several in a row**: basket tray with count, undo, review, save all to pantry / add all to a list; failures saved for later. Haptics (expo-haptics, setting in Profile). Unknown barcode → "Add it from the label" as the main action. Real stages + Cancel kept. **Gallery scanning not added** (see open question 5). Receipt/Label OCR modes come with M5. |
| Results | ✅ | Top: photo or placeholder, name, brand · size · market, last checked date, save-to-pantry toggle. One next step: "Complete the check" when incomplete, else Save to pantry / Add to list. Evidence and boycott cards unchanged from M1. Sticky Share + Scan another with padding so nothing is hidden. Compare / Find alternatives / Ask come with M4–M5. |
| My Pantry | ✅ | Segments Products \| Lists \| History (each kept mounted). Products: attention summary from records only (past date, use within 7 days, running low, needs a check, on a boycott list), filters (all / needs a look / favourites / category), multi-select → add to list or remove with undo, ways to add (scan, search, type, from scans). Item page: favourite, quantity, unit, category, best-before (YYYY-MM-DD only), low-stock level, preferred swap, private notes, watch toggle, remove. Lists: create, progress, check-off, quantity, reorder (accessible ↑↓ buttons), substitute, remove with undo, rename, delete, repeat this shop, remaining total from recorded prices only (one currency, otherwise hidden), share as text, send/import a versioned list file (`src/listfile.ts`) with preview, skipped-row count and duplicate choice (add up / skip / keep both; different units never added together). "Nothing syncs" stated. |
| Profile | ✅ | Pal card, market, language, currency, avoid lists, household, watched products, dietary preferences (shown, not ruled on), prefer-certified switch (used by M4), allergy note, haptics, network switch, your data (export via share sheet; delete everything with confirm), sources & credits, impact (estimated put-back value; swap price differences "not tracked yet"; "no donations reported yet"), plans. Legacy account section behind the flag. |
| Household | ✅ | Named profiles on the phone (`profiles` table, no accounts), each with avoid ingredients and dietary choices; combined view shows who each term applies to and differing requirements; "Check results for everyone" switch makes results use everyone's avoid terms (`store.avoidAll`). |
| Rewards | ✅ | `rewardOnce(key, xp, badge)`: finishing a list (+10 XP, "List finisher") and first pantry save (+5, "Stocked up"), each once. No XP for repeat scans or for the demo example. |
| Translations | ✅ | 738 keys, 0 missing in ar/ur/ms/id/tr, 0 placeholder mismatches. Market names, dietary chips, segments and attention labels included. Arabic "Profile" tab shortened to ملفي so it fits at 320 pt. |

Verified in the web build (headless Chromium, 360×740; tab bar at 320×640 in all six languages): onboarding → Explore first; local ingredient and brand search; ingredient and brand pages; example result (Demo, avoid-list flag); list create / add / tick / expand row; tab state kept (Explore query, Pantry segment); Home list progress; household combined view; Arabic RTL on Home and Profile; no page errors. **Not tested:** a physical phone, the real camera, torch, haptics, the share sheet, document picker, native expo-sqlite, dynamic type at large sizes, screen readers.

### Milestone 4 — Recommendations, comparison, plan previews · ✅ done (web preview checked; not on a phone)

| Item | Status | Notes |
|---|---|---|
| Recommendation engine | ✅ | `src/recommend.ts` (pure, tested). Candidates: same kind (shared specific Open Food Facts category tag, or same named category), from your scans plus Open Food Facts category results fetched only on tap (`src/api/alternatives.ts`). Excludes the original and duplicates (barcode with or without leading zeros, or brand+name). Hard conflicts removed before ranking: Not halal, boycott-listed, avoid-list ingredient, non-food. Doubtful / Not sure → "Needs verification". Weights 25/25/20/15/10/5; missing factors left out and rescaled; gaps shown ("not seen in your shops yet", "no comparable price"). Availability = you scanned, saved or priced it (a country tag is never stock evidence). Community = only genuine notes (none in local build → omitted). Preferences = prefer halal label, vegetarian/vegan labels. |
| Units and savings | ✅ | `src/units.ts`: pack sizes ("6 x 330 ml", "1,5 L", Arabic units); unit price per 100 g / 100 ml / each; compared only within the same dimension and currency. `savingFor` only for equivalent quantities (±2%); otherwise "price difference unknown". |
| Alternatives screen | ✅ | "Find a halal alternative" (main action when Not halal, Doubtful, boycott-listed or avoid hit) / "Find alternatives". One-line reason per suggestion, gaps, Open, Compare, Save swap (pantry preferred swap, undo), Add to list (undo), Needs verification section, excluded counts, Search Open Food Facts (category, market), Scan a substitute. |
| Compare | ✅ | 2–4 products, aligned rows: halal check, why, boycott, avoid list, owner, pack size, price per unit, halal label, source/date. Differing rows highlighted. Fits two columns on a phone. |
| List swaps | ✅ | "Check this list for swaps": problem items, top suggestion, one-tap swap preserving quantity; price difference only for the same amount; "Partial" when not all known. |
| Plan previews | ✅ | `src/gate.ts`: release (`local-full`) never blocks. Dev-only preview modes gate pantry (10), watched (3), lists (1), compare (2), bulk scan, household profiles → dismissible Plan preview ("Not now" returns). Plan table lists only working capabilities, illustrative prices, same-device note. Billing unavailable. Assistant/receipts/travel not listed until they work (M5). |
| Rewards | ✅ | Save a swap: +5 XP once per product, "Swapper" badge. |
| Translations | ✅ | 0 missing (≈870 keys). |

Tests: recommend (7: conflicts, verification, duplicates, avoid, rescaling, price/availability ranking, units never mixed, certified preference), units and savings (regression 5), gates (3). Web preview: KitKat → Oat Biscuits / Red Velvet suggested with reasons, Oreo left out (boycott), compare with unit prices.

### Milestone 5 — Ask bateekh, OCR and offline travel · ✅ done without OCR (web preview checked; not on a phone)

| Item | Status | Notes |
|---|---|---|
| Guided answers engine | ✅ | `src/assistant/guided.ts`, no AI model. Intent matching with aliases in en/ar/ur/ms/id/tr (Arabic article-insensitive), ingredient-term extraction (incl. Turkish/Urdu word order, spelling variants, dictionary names), product resolution (named in the question → context product; several matches → "Which product do you mean?" chips). Answers for: why doubtful / not halal / halal, is X halal (ingredient), who owns this brand (Open Food Facts owner + list owner, Wikidata action), what can I buy instead (recommend engine), which pantry products mention X, what changed (watch inbox), which is cheaper (only fair unit-price comparisons, otherwise says what's missing), what to ask the manufacturer (per halal rule). Every answer: template text from app data, evidence cards opening the exact record, "Missing:" line when evidence is absent. |
| Chat screen | ✅ | `AskScreen`: "Guided answers" label + "not an AI model, nothing leaves your phone", pal avatar, product/compare context chip (removable), example questions (always available), answers appear progressively with Stop, Ask again, Clear conversation, confirmed actions (Compare, Add to list) and plain actions (Find a halal alternative, Look it up on Wikidata, Add the ingredients). History kept on the phone (last 40, text and evidence only). Entry points: Home (Ask), results (Ask bateekh about this), Compare (header), My Pantry (header). |
| Tests | ✅ | 28 tests: intents in 6 languages, every translated example question understood, term extraction, ambiguity, missing evidence, pantry search (spelling variants), cheaper (unfair comparisons refused), alternatives (confirmations, never not-halal). |
| On-device AI (llama.rn + Qwen3-0.6B) | ⏸ owner chose guided answers for now (2026-12-17) | **Verified (2026-12-17):** official repo `Qwen/Qwen3-0.6B-GGUF`, licence Apache-2.0, revision `23749fefcc72300e3a2ad315e1317431b06b590a`, file `Qwen3-0.6B-Q8_0.gguf` (the only quantisation published), size **639,446,688 bytes**, SHA-256 **`9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031`** (same value from the file page and from the Hugging Face API `lfs.oid`). Runtime `llama.rn` 0.13.0, MIT, requires the New Architecture (RN 0.88 is new-arch only) and `expo-build-properties` for Expo builds; Metal needs an Apple7 GPU (A14) or newer, otherwise CPU. **Not verified here:** anonymous download (Hugging Face is blocked from this workspace), a native build, speed and memory on real phones. **Open work before enabling:** native SHA-256 of a 640 MB file (no streaming hasher in the current dependencies), download manager with progress/cancel/retry/storage check, lazy load + memory release on background, grounded prompt from the evidence packet with output checks. **Waiting for the owner** because it adds a native module to the TestFlight build. |
| Label and receipt OCR | ⏸ by the brief's fallback | No OCR stack integrated: PaddleOCR mobile needs a native runtime build that can't be built or tested here. Per the brief, text paste and edit are fully functional (labels: Add a product / Check a whole label; receipts: paste text), and no inert camera modes are shown. Remaining native work: choose one runtime (Paddle Lite or ONNX Runtime Mobile with PP-OCRv5 mobile det + rec), confirm weight licences (Apache-2.0) and Arabic/Latin script support, add a native module, delete temp images after reading. |
| Receipts | ✅ | `src/receipt.ts` reads pasted text on the phone: shop, date (flags day/month ambiguity), currency (code, symbol, or the person's dollar currency for a bare "$"), items with quantity, discounts, total; 3-decimal currencies (BHD/KWD/OMR/JOD). Card, payment, loyalty and terminal lines are dropped before anything is kept; the pasted text and raw lines aren't stored. Totals reconciled (shows the difference), duplicate receipts detected (shop + date + currency + total + item count), products suggested from those already on the phone and only saved after a tap ("Is this X? Yes"); several matches → choose. Only confirmed lines become prices (`source: receipt`, unit price, shop, date). Screens: Profile → Receipts (`ReceiptScreen.tsx`). Migration 3 adds `receipt_drafts.fingerprint`. |
| Travel mode | ✅ | `src/travel.ts` + `TravelScreen.tsx`: temporary market (1 week / 2 weeks / 1 month / until off; restores the home market; picking a market by hand ends the trip; expired trips end at launch), Home banner. Offline label-word lookup through the same halal rules and dictionary as scanning (Not halal / Doubtful / Not flagged / Not in the word list = "doesn't mean it's fine"), always labelled "a word match, not a translation". Words to look for per market language (fr, de, ar, tr, ms, id, en); a test checks every listed word is one the halal check really flags. Restaurant and shop questions shown in the local language beside the app language (ar, ur, ms, id, tr; French/German say they aren't available yet), with copy. Original label stays visible (Check a whole label → manual entry keeps the printed text). Downloadable dictionaries: not added; the bundled dictionary already covers 10 label languages offline. |
| Community drafts | ✅ | Local mode: "Suggest a change" on every result (legacy cloud keeps "Report"). Correction / Source / Alternative / Photo drafts saved on the phone only (`community_drafts`, migration 3); photo from the library stays on the phone; links validated. My suggestions (Profile) lists them; selected drafts are shared through the share sheet as JSON that says "not reviewed by anyone", photos mentioned but never attached; status becomes "Shared by you". The app never says submitted, approved or verified. |
| Also fixed | ✅ | Text matching folds œ/æ/ß (so "bœuf" matches "boeuf"); text in another script keeps its own direction inside Arabic/Urdu screens. |

### Milestone 6 — prove it works · ✅ done in the web preview; real-device run pending
All seven regression cases covered (see `docs/DELIVERY_REPORT.md`): 1, 2, 4, 5, 7 automated in Jest; 3 and 6 run in a browser against the web export (guest journey; 88-screen layout sweep in English/Arabic, two sizes, 130% text). Fixed during M6: badge message blocked taps underneath; English text inside Arabic screens now keeps left-to-right reading; RTL input placeholders. Not possible here: native builds, expo install --check, device tests.

## Tests (latest run)

```
Tests:       171 passed, 171 total (20 files)
tsc --noEmit: 0 errors
i18n: 0 missing in ar/ur/ms/id/tr (1087 keys), 0 placeholder mismatches
```

Added in M5 (part 2): receipt reading (BHD receipt end to end, private lines never kept, VAT/subtotal not items, mismatch reported, $ ambiguity, amounts per currency, date ambiguity, barcodes not prices, duplicate fingerprint, receipt text treated as data), receipt storage (only confirmed matches become prices, unit price, confirm once, duplicates), community drafts (stay drafts, export says unreviewed, no photo path), travel (start/end/expiry/home market, every watch word flagged, lookups, questions in all question languages, bilingual display). Web walkthrough: suggestion draft from a result, receipt paste → review → confirm → price saved → duplicate warning, travel start → Arabic words and questions → Home banner → end trip, Arabic screen with Turkish questions.

Added in M3: pantry attention rules (dates, low stock), unambiguous dates, list files (round trip with leading zeros, malformed files and rows, newer version, duplicates: add up / skip / keep both, different units), share text, repeat shop, quantity validation, household profiles.

Added in M2 (part 2): OBF/OPF fallback order and error handling, non-food has no assessment, currency minor units and Open Prices parsing, Wikidata search/chain/dates/past owners/cycles/depth/deprecated, watch regression "one meaningful change = one inbox item" (case 4), failed lookups and network-off, empty-field handling, list import removal and refusals.

Covered: database (migrations once, leading zeros, product vs scan identity, evidence versions, pantry survives history clear, undo, lists reorder, price validation, idempotent achievements, Unicode search, export/delete, legacy migration twice / lost marker / unreadable data / fresh install), parser (nesting, decimals, Arabic, E-numbers, truncation, long text), normalisation, assessment (31st flagged item, gelatin in filling, missing/empty/NOT_FOOD/ERROR/truncated never positive, avoid list, dictionary by E-number and Arabic name, agreeing vs conflicting duplicate entries), HalalLens reconciliation (no truncation, singles fallback, no first-result guess, conflicts, cancellation), boycott/community matching ("co" suggests only, Arabic alias evidence, unavailable ≠ clear, ambiguity, owner match, personal list, bad files), product lookup (leading zeros, not-found vs service error, stale cache, network off, 429 back-off).

Visual check (web export of the demo, headless Chromium, 390×844 and 360×740): onboarding, Home, Scan, Results in English and Arabic (RTL). Not tested on a physical device, camera or native build in this session.

## Decisions log

- 2026-12-17 — Owner confirmed permission for the Tech for Palestine dataset and Open Food Facts data. Both moved to `src/data/licensed/` and bundled by default; boycott snapshot rebuilt from upstream commit `56f371f` (dated 2024-02-19) with its date shown in the app.
- 2026-12-17 — Owner: hold pushes until Milestone 2 is complete.
- 2026-12-17 — Saved scans are re-matched against current lists (so imported lists and the personal avoid list apply to history).
- 2026-12-17 — Watch refresh runs only in the foreground (no background task), to avoid new permissions and battery use.
- 2026-12-17 — **Owner: bring back the 1.x halal verdict as the main result.** Halal / Halal (certified on label) / Not halal / Doubtful / Not sure, from bateekh's own rule list (`src/halal/rules.ts`, offline) plus HalalLens when online (now ON by default, respects the network switch; build with `EXPO_PUBLIC_BATEEKH_HALALLENS=0` to disable). Owner choices: doubtful-source ingredients → Doubtful; a halal label wins over Doubtful but never over Not halal. This replaces the brief's "no single halal verdict" stance by the owner's decision. Every reason shows its source (bateekh rules / HalalLens). Review the rule list with `npx tsx tools/audit_halal_rules.ts --all`.
- 2026-12-17 — HalalLens is asked after the result is on screen (instant on-phone verdict first); results saved with `lens` status and retry.
- 2026-12-17 — Watch alerts: one recipe change = one inbox item (halal verdict change leads; ingredients/state changes in the same refresh are folded into it).
- 2026-12-17 — Navigation stays custom (no expo-router): one stack per tab, screens kept mounted while hidden.
- 2026-12-17 — "Different company?" on a boycott match is a local, per-list dismissal with undo, never an edit of the list; "Report to the list" uses the share sheet (no network).
- 2026-12-17 — **Owner: add Catch the Halal with a global monthly leaderboard on Supabase, prize given automatically.** Game: `src/catch/engine.ts` (rules, tested), `src/screens/GameScreen.tsx` (react-native-svg + Image, the player's own pal, The Fake Peacekeeper art from the prototype in `assets/game/`), entry from Home and the Pal page; XP 1 per 50 points, max 30/day. Leaderboard: Supabase migrations `catch_the_halal_leaderboard`, `_submit_once`, `_forget` — tables closed (RLS, no policies), 8 RPC functions only; guest player = random 256-bit secret from expo-crypto (server keeps a SHA-256 hash); `game_start`/`game_submit` measure real game time server-side and reject >55 points/second; one submission per start; nickname filter (2–16 chars + rude-word list, en/ar/ms/id/tr) plus reporting (3 reports hide a name); `game_forget` deletes the player. Month = UTC; #1 by score, earlier score wins ties; settled lazily when anyone opens the board. Prize: `champ-YYYY-MM` golden pal (unique gem colour per month), unlocked on the winner's phone via `game_prizes`. The app can reach only `/rest/v1/rpc/game_*` on that host (`net.allowPrefix`), and the network switch still blocks it. New dependency: expo-crypto ~58.0.9 (Expo, MIT).
- 2026-12-17 — Owner: keep building before pushing; assistant stays on guided answers (no on-device model) for now.
- 2026-12-17 — Owner accepted Google ML Kit for camera barcode scanning on Android (expo-camera). Earlier note — no new use of Google ML Kit: gallery barcode scanning (expo-camera `scanFromURLAsync` uses ML Kit on Android) left out. See open question 5.

- 2026-12-17 — Tech for Palestine repo has no licence file → snapshot moved to `src/data/restricted/`, excluded from bundles by default. In-app text explains the gap; personal avoid list and JSON list import work without it.
- 2026-12-17 — Dictionary source = OFF taxonomy (pinned `99cbbb7`), origin properties only, no description text copied. Restricted until licence confirmed.
- 2026-12-17 — HalalLens stays as an optional legacy classifier, attributed by name. Local mode never shows "no flagged ingredients" because no verified local rules exist yet — by design.
- 2026-12-17 — OFF User-Agent contact set to support@getbateekh.com (owner-supplied address).
- 2026-12-17 — Owner-match on the boycott list is shown as "matched the owner company given by Open Food Facts", never inferred from spelling.

### Halal verdict (owner request, 2026-12-17) · ✅

`src/halal/rules.ts` (rule list, multilingual via the ingredient dictionary's English names), `src/halal/verdict.ts` (combines rules + HalalLens + label), big verdict card at the top of results, ingredient card shows each ingredient's status, verdict in history rows, Home "worth another look", pantry attention ("Not halal"), share card, scan basket, watch alerts. Onboarding and Home copy lead with halal. 9 new tests; rule audit tool `tools/audit_halal_rules.ts`. **Needs a scholar's review of the rule list before release.**

## Open questions for the owner

1. ~~Tech for Palestine permission~~ — obtained 2026-12-17. Upstream data is dated 2024-02-19.
2. ~~Open Food Facts taxonomy permission~~ — obtained 2026-12-17.
3. Native-speaker review of `src/i18n/v2.ts` (ar, ur, ms, id, tr).
6. Scholar / certifier review of the halal rule list (`npx tsx tools/audit_halal_rules.ts --all` prints how every known ingredient is treated). Edge cases chosen for now: carmine/shellac = Doubtful; vinegar = fine; fish/seafood = fine; cheese/whey/rennet = Doubtful; flavourings = Doubtful; 'bacon flavour' = Doubtful.
4. Pushing: owner decided (2026-12-17) to **wait** until Milestone 2 is in. Milestone 3 is now also local. Ask before pushing.
5. ~~**Android camera uses Google ML Kit.**~~ **Owner decision 2026-12-17: accept ML Kit for the existing camera scan.** (Original note:) expo-camera 58 on Android reads barcodes with `com.google.mlkit:barcode-scanning` (it did in 1.x too). The brief excludes ML Kit. Options: (a) accept it for the existing camera scan, (b) build with `expo.camera.barcode-scanner-enabled=false` and add an open-source decoder (e.g. ZXing via a native module), which needs a native build and testing on devices. Not changed until the owner decides. iOS uses Apple's own scanner.

## Next steps (in order)

1. **Ask the owner before pushing** — Milestones 1–3 are committed locally; pushing to `main` starts a TestFlight build.
2. ML Kit decided (kept). Gallery barcode scanning via expo-camera `scanFromURLAsync` is now allowed and can be added.
4. Milestone 5 done except OCR (native work listed above). Owner chose guided answers over on-device AI for now (2026-12-17).
5. Milestone 6 done. Next: owner approves a push → TestFlight build → real-device check (see delivery report).
- 2026-12-24 — **Owner: replace Catch the Halal with Bateekh Dash.** Dash 8.7 (from the Bateekh Dash repo) is built offline (no `VITE_DASH_API`) and packed by `tools/pack_dash.py` into one 9.6 MB page, `assets/dash/dash.html` (script, styles, woff2 fonts and all 260 models inlined; `fetch('glb/…')` answered from the inlined copies; makes no network requests). Two changes to the Dash source before building, in `src/main.js`: fonts imported statically (line 7, so the single file has them), and at the end of `finishRun()` a post to `window.ReactNativeWebView` with `{type:'bateekh-dash:run', score, dist, record}` for counted, non-demo runs. App: `src/screens/DashScreen.tsx` (react-native-webview 14.0.1, expo-asset; loads the page from the app bundle, blocks any navigation away from it), `src/dash/index.ts` (checks the message shape, XP 1 per 50 m up to 30 a day, saved under `bateekh.dash.v1`). Challenges keep their ids: game1 play a run, game200 now "run 300 m in one run", game3 play 3 times. "Delete everything" also clears Dash progress (the page clears its own storage next time it opens) and still removes any old leaderboard name. Removed: GameScreen, catch engine/art/Mystery, assets/game. Kept: `src/catch/board.ts` (only to delete old leaderboard entries) and the `champ-YYYY-MM` pals already won. Ranked Dash play (accounts, hosted Dash, server) from the 8.7 app patch is not included.

- 2026-12-24 — **Modern-code pass (Chrome modern-web-guidance legacy scan).** 13 findings (9 game, 4 app), all real. Fixed: app `findLast()` (recommend.ts, AskScreen) and `.at(-1)` (SwapsScreen) instead of copying and reversing arrays; game `replaceChildren()` instead of `innerHTML = ''` (2 places), game repacked. Kept on purpose: `toSorted()` (GuideScreen; the Hermes build the app ships, 260318099 stable, has no Array.prototype.toSorted, checked in its source), and in the game `toSorted()`/`structuredClone()` (iOS 15.1 WebView lacks them; the app's minimum is iOS 15.1). Dev-only benchmark file left alone.
