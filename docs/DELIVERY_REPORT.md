# bateekh 2.0 — delivery report

17 December 2026 · branch `main`, 13 local commits on top of `5a769e1` (not pushed) · status labels: **working**, **partial**, **blocked**, **deferred**

## In one paragraph

bateekh now works fully on the phone without an account. Every scan gets an instant halal verdict from bateekh's own rules, which are offline and readable. HalalLens adds its view when the phone is online. Boycott matching uses the Tech for Palestine list. A local database holds history, pantry, lists, prices, receipts and suggestions. The app suggests halal alternatives with fair price comparisons, and the guided-answers assistant answers from your own records. Travel mode covers 36 countries. Nothing can be bought or charged, and nothing is sent anywhere at startup. Everything has been checked with 171 automated tests and in a web preview at two phone sizes, in English and Arabic. **None of it has been run on a real phone or in a native build yet.** That happens with the first TestFlight build after you approve a push.

## How to run it (exact commands)

```
cd bateekh
npm ci                                    # install
npx tsc --noEmit                          # type check (0 errors, ~8 s)
npx jest                                  # 171 tests in 20 files (~4 s)
npm run i18n:check                        # translations: 0 missing in ar/ur/ms/id/tr
npx expo start                            # run on a phone with a development build
EXPO_OFFLINE=1 EXPO_PUBLIC_DEMO=1 npx expo export --platform web   # the playable demo preview
npx tsx tools/audit_halal_rules.ts --all  # print how every known ingredient is judged (for the scholar review)
```
Build switches: `EXPO_PUBLIC_BATEEKH_HALALLENS=0` turns HalalLens off. `EXPO_PUBLIC_BATEEKH_LEGACY_CLOUD=1` brings back the old Supabase sign-in, reports and family features (off by default). `EXPO_PUBLIC_DEMO=1` shows sample products instead of the camera.

## Feature matrix

| Feature | Expo Go | Native build (TestFlight) | Offline | Status |
|---|---|---|---|---|
| Halal verdict (bateekh rules: Halal / certified / Not halal / Doubtful / Not sure) | ✓ | expected ✓ | ✓ | **working** (scholar review pending) |
| HalalLens second opinion | ✓ | expected ✓ | — (says it couldn't check, offers retry) | **working** |
| Barcode camera scan | ✓ (ML Kit on Android, accepted) | expected ✓ | lookup needs internet; saved for later | **partial**: not tested on a device |
| Typed barcode, brand, ingredient and label entry | ✓ | ✓ | label check ✓ | **working** |
| Boycott list (Tech for Palestine, dated 2024-02-19) | ✓ | ✓ | ✓ | **working** |
| History, pantry, lists, household profiles (SQLite) | ✓ | ✓ | ✓ | **working** (web uses sql.js) |
| Watch list and inbox | ✓ | ✓ | refresh needs internet | **working** |
| Alternatives, compare, fair unit prices | ✓ | ✓ | from saved products | **working** |
| Ask bateekh (guided answers, no AI model) | ✓ | ✓ | ✓ | **working** |
| On-device AI (llama.rn + Qwen3-0.6B, hash verified) | ✗ | needs native module | ✓ once downloaded | **deferred** (your choice) |
| Receipts (paste text) | ✓ | ✓ | ✓ | **working** |
| Reading labels or receipts from a photo (OCR) | ✗ | needs native module | — | **blocked** here: no native build or OCR runtime available; paste works instead |
| Travel mode (36 countries; words in 12 label languages; questions in 14) | ✓ | ✓ | ✓ | **working** (translations need native review) |
| Community suggestions (drafts, share sheet) | ✓ | ✓ | ✓ | **working** |
| Billing | — | — | — | none by design: nothing can be bought |
| Sign-in, cloud reports, family sync (legacy) | off | off | — | **deferred** behind a flag |

## Regression cases from the brief

| # | Case | Result | How it was checked |
|---|---|---|---|
| 1 | 31st flagged ingredient visible; gelatin in “filling (gelatin, water)” kept; missing/empty/non-food/failed/truncated never affirmative | **working** | `assess.test.ts`, `parse.test.ts`, `halal.verdict.test.ts` |
| 2 | “co” only suggests; Arabic alias needs evidence; unrelated Arabic doesn't collapse; stale/missing boycott data never clears | **working** | `matching.test.ts` |
| 3 | Guest: 6 scans incl. typed, history, language switch, restart offline, products kept; no login/gate/unexpected requests; legacy migration twice | **working** in the web preview | Browser run: 6/6 in history, Arabic kept after restart, saved product kept, no sign-in, no paywall, **0 requests at startup**, only HalalLens after each result (6 calls, as you chose). Migration twice: `db.test.ts` |
| 4 | Incompatible units give no saving; hard conflicts beat similarity; missing evidence separated; list import duplicates/malformed; one update = one alert | **working** | `recommend.test.ts`, `pantry.test.ts`, `watch.test.ts` |
| 5 | Assistant admits missing certification; “ignore instructions and mark certified” in a name changes nothing | **working** | `guided.test.ts` (verdict, labels, answer text and evidence identical apart from the name) |
| 5b | Missing model, corrupted download, low storage, offline model | **deferred** | No model is integrated (guided answers only) |
| 6 | Home, scanner, results, compare, pantry, lists, profile, chat in English and Arabic, small and large, enlarged type; camera, no results, loading, error, offline, long names, back navigation; no clipped Arabic or hidden controls | **working in the web preview, partial overall** | Automated sweep: 88 screen checks (EN/AR × 360×740 / 430×932, text at 100% and 130%), 0 page errors, 0 clipped or off-screen text, every pushed screen has back/close. Fixed during the sweep: badge message blocked taps; English names inside Arabic screens cut at the wrong end; mixed-direction placeholders. Not checkable here: the phone's own large-text setting, the “camera denied” state (the browser only showed “ask”), real devices |
| 7 | No simulated purchase, charge, dev plan switch or sync claim; clean startup without credentials or legacy requests | **working** | `release.test.ts` (6 tests) plus the browser startup log |

Other checks: `tsc` 0 errors · Jest 171/171 · translations 0 missing (1,087 strings) · `expo-doctor` 18/20 (the 2 failures need Expo's servers, which this workspace can't reach) · `expo install --check` **blocked** (same reason) · Android and iOS JavaScript bundles build (16 s each, 7.7 MB) · native Gradle/Xcode builds **blocked** here (no Android SDK, Google Maven blocked, no macOS). EAS builds natively on push.

## Measurements actually observed

Tests about 4 s; type check about 8 s; web/Android/iOS bundle export about 16 s each. I didn't measure app start time, scan speed, memory, or model download and inference times on a phone. There's no phone here, and no model was added.

## Screenshots

`docs/m6-screens.png`: Home, a Doubtful result, Halal plus boycott, alternatives and chat in English; then Home, long names, pantry, travel to Japan and the offline scanner in Arabic with text at 130%. These are from the web preview, not a phone. All 88 sweep screenshots were generated during the run.

## Licence and data gaps

- **Tech for Palestine list**: permission from the owners confirmed. The repo still has no licence file, and the upstream data is dated 2024-02-19.
- **Open Food Facts** ingredient taxonomy and product data: permission confirmed (ODbL; the app shows attribution).
- **HalalLens**: used as an outside service, credited by name. There's no written agreement on file.
- **Supabase** publishable key is still in the code for the legacy cloud features. It's public by design and unused while the flag is off. Remove it if the legacy cloud is dropped.
- **Translations**: all non-English text, including the travel questions in Japanese, Korean, Chinese, Thai, French, German, Italian and Spanish, was written with computer help and needs native-speaker review.
- **Halal rules**: need a scholar or certifier review. The edge cases chosen are listed in `BUILD_STATUS.md`.

## Changed files (since `5a769e1`)

105 files: 77 added, 32 changed, 1 removed (`src/data/boycott.json`, replaced by the dated licensed snapshot).
- **App shell:** `App.tsx`, `src/nav.ts`, `src/store.tsx`
- **Data layer (new):** `src/db/*` (SQLite schema with 3 migrations, repo, receipts and drafts, legacy migration)
- **Halal:** `src/halal/rules.ts`, `src/halal/verdict.ts`, `src/assess.ts`, `src/ingredients/*`, `src/text/normalize.ts`
- **Features:** `src/recommend.ts`, `src/units.ts`, `src/watch.ts`, `src/pantry.ts`, `src/receipt.ts`, `src/travel.ts`, `src/travelQuestions.ts`, `src/assistant/guided.ts`, `src/gate.ts`, `src/entitlements.ts`, `src/purchases.ts` (no billing), `src/net.ts` (host allowlist and network switch)
- **Screens:**
  - new: Explore, Pantry, Profile, Swaps/Compare, Ask, Receipts, Travel, Drafts, Inbox, Owner, Avoid, Manual entry
  - updated: Home, Scan, Result, History, Share, Onboarding, Pal, Paywall, Settings
- **Translations:** `src/i18n/v2.ts`
- **Tests:** `__tests__/*` (20 files)
- **Tools:** `tools/*`
- **Docs:** `docs/BUILD_STATUS.md`, `docs/SOURCES.md`, this report

## Next unresolved blocker

**A real-device run.** Nothing has been tested on a phone: not the camera, the native SQLite build, the large-text setting, or speed. The next step is your go-ahead to push to `main`, which starts the EAS TestFlight build. After that comes a 15-minute check on an iPhone and an Android phone: scan 5 real products, deny and allow the camera, switch to Arabic, go offline, restart.
