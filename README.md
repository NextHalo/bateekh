# bateekh — halal & boycott scanner with a watermelon pal

Scan a barcode → bateekh checks every ingredient (HalalLens), checks the brand and its owner against the
Tech for Palestine boycott list, and shows approved community reports. Your pal (bateekh the watermelon,
plus 5 more) levels up as you scan. 10% of profits go to Palestine.

Built with Expo SDK 58 (React Native, TypeScript). Backend: Supabase project **bateekh** (Sydney).

## Try it on your phone

1. Install Node.js 20+.
2. In this folder: `npm install`
3. Quick look: `npx expo start` and open it in Expo Go. Scanning, results, pals and email sign-in work there.
4. Apple and Google sign-in need a development build, because they return to the app's own `bateekh://` link:
   `eas build --profile development` (or `npx expo run:ios` / `npx expo run:android` on a Mac / PC with the SDKs).

## Screens

| Screen | What it does | Talks to |
|---|---|---|
| Onboarding | 3 steps: meet bateekh, what each scan checks, sign in or skip | Supabase Auth |
| Home | Pal, level, streak number, scan button, "kept from boycotted brands" (you + everyone) | `global_kept_total()` |
| Scan | Barcode camera, or type a brand / ingredient | Open Food Facts, HalalLens, boycott list, community reports |
| Result | Verdict, halal + boycott tiles, why it's boycotted, alternatives, "I put it back", ingredients, share, report | `scans`, `kept`, Open Prices |
| Pal | Switch pals, outfits, each pal's own exclusives (earned by bond) | profile (`xp`, `pal_char`) |
| Scans | History and your put-back total | — |
| More | Account, bateekh+, family circle, report a product, my reports, admin review, currency, delete account | |
| Report | Not halal / should be boycotted, reason, link, label photo | `submissions`, `submission-photos` |
| Review (admin only) | Waiting / approved / rejected, label photo, note, approve / reject / remove | `review_submission()` |
| Family circle | Create (family plan) or join with a code, weekly leaderboard, up to 6 people | `create_family()`, `join_family()`, `family_board()` |

## Where things are

- `App.tsx` — fonts, sign-in and app state providers, screen switching, tab bar.
- `src/theme.ts` — bateekh brand tokens: colours, Fredoka + Nunito, 2.5px outlines, hard 4px shadows (from the bateekh brand kit). `src/components/ui.tsx` — cards, buttons, tiles.
- `src/pal/art.ts` — all pal artwork (same SVG as the web demo). `src/game.ts` — levels, pals, outfits, exclusives, streaks.
- `src/auth.tsx` — Apple, Google and email sign-in. `src/store.tsx` — progress on the phone, synced to the server when signed in.
- `src/api/backend.ts` — every Supabase call. `src/boycott.ts`, `src/community.ts` — lists cached on the phone for offline use.
- `src/config.ts` — app name, free scans (5), donation %, charity name, share link.

## Backend (Supabase)

| | |
|---|---|
| Project URL | https://bqmzvpmnlnpoppbknkcb.supabase.co |
| Key in the app | publishable key in `src/lib/supabase.ts` (safe to ship; every table has row-level security) |
| Boycott list | `boycott_brands`, refreshed daily at 03:00 UTC from the Tech for Palestine dataset |
| Accounts | `profiles` created automatically on sign-up; `delete_my_account()` for in-app deletion (Apple requires it) |
| Reports | `submissions` → you approve → `community_reports` (public). Photos in private bucket `submission-photos` |

### Make yourself admin
Sign in to the app once, then run in the Supabase SQL editor (or ask Claude):
```sql
insert into public.admins (user_id) select id from auth.users where email = 'YOUR EMAIL';
```
The "Review reports (admin)" row then appears under More.

### Switch on Apple and Google sign-in
Supabase dashboard → Authentication → Sign In / Providers:
- **Apple**: needs your Apple Developer account. Add the app's bundle ID `com.getbateekh.app` as a Client ID.
- **Google**: create OAuth client IDs in Google Cloud, paste the Web client ID and secret.
- Authentication → URL Configuration → add `bateekh://**` to Redirect URLs (Google sign-in returns to the app this way).
- Email works now. To skip the confirmation email while testing, turn off "Confirm email" under Providers → Email.

## Before you publish
- The store ID is `com.getbateekh.app` (in `app.json`). It can't change after the app is published.
- Put a real contact email in `OFF_USER_AGENT` (`src/config.ts`), and your store link in `SHARE_URL`.
- Connect RevenueCat (see `src/purchases.ts`). Until then **the Unlock bateekh+ button unlocks it without paying** — test only.

## Also in the app
- Daily challenges (3 a day, +10 XP each, +20 bonus) on Home, and 13 badges on the Pal screen.
- Share cards: Story 9:16 and Post 4:5 images, shared through the phone's share sheet (Instagram, TikTok, Facebook, WhatsApp…).
- App icon, Android icon and launch screen from the bateekh brand kit.

## Languages
English, Arabic, Urdu, Malay, Indonesian and Turkish (`src/i18n/`). Strings are written in English in the code
(`t('Scan a product')`) and looked up in each language's JSON file; anything missing falls back to English.
Arabic and Urdu lay the app out right-to-left and use the brand's Arabic font, Baloo Bhaijaan 2.
The app follows the phone's language until the user picks one (onboarding or More → Language).
Translations were drafted by Claude: have a native speaker check each language before launch,
especially the halal terms. Boycott reasons from the dataset stay in English.

## Not in the phone app yet (in the web demo)
Custom halal standard and certifier choices.
