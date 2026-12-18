# bateekh: App Store listing prep

Draft for App Store Connect. Character limits are Apple's. Check every claim against the build you submit.

## Before you submit: read this first

1. **The bateekh+ subscription is a demo.** Apple requires digital subscriptions to use In-App Purchase (guideline 3.1.1). A subscribe screen with prices that doesn't charge is likely to be rejected or flagged as misleading (2.3.1). TestFlight is fine. Before App Store review, do one of these:
   - add real In-App Purchase (StoreKit), or
   - ship with bateekh+ hidden and everything unlocked.
2. **iPad.** The app is marked as supporting iPad (`supportsTablet: true`). Apple will then want iPad screenshots and will review it on iPad. It now shows as a centred phone-width column. To launch iPhone-only, set `supportsTablet` to `false` in app.json.
3. **Privacy policy URL and support URL** are required. The page is ready in `docs/site/privacy-and-support.html` (with #privacy and #support views). Host it at https://getbateekh.com/privacy and https://getbateekh.com/support; the app links to both from Profile.
4. **Leaderboard nicknames** are user-generated content. Apple expects a way to report and to block. The game already has Report; mention it in review notes.

## Name, subtitle, promo text

- **App name** (30): `bateekh: Halal & Boycott Scan` (29)
- **Subtitle** (30): `Scan food for halal & boycott` (29)
- **Promotional text** (170, can change without a new build):
  `Scan a barcode to see if it's halal, which ingredient is the reason, and whether the brand is on the boycott list. Works offline, no account needed.`

## Keywords (100, comma-separated, no spaces)

`halal,scanner,boycott,barcode,ingredients,e-number,muslim,haram,gelatin,food check,travel,palestine` (99)

Don't repeat words already in the name or subtitle if you need room. Apple indexes those separately, so "halal", "boycott" and "scan" could be swapped for "mushbooh,zabiha,cochineal".

## Description (4,000)

> Scan it. Know it.
>
> bateekh is your scanning pal: a little watermelon who checks food for you. Scan a barcode and see in seconds:
>
> • HALAL CHECK – Halal, Not halal or Doubtful, with the exact ingredient behind it, including E-numbers and anything in brackets. bateekh's own halal rules work offline; HalalLens adds its view when you're online.
> • BOYCOTT CHECK – whether the brand or its owner is on the Tech for Palestine boycott list, why, and what to try instead.
> • THE EVIDENCE – every answer shows its reason and its source. Scholars differ on some ingredients, and bateekh tells you when that's the case.
>
> MORE THAN A SCANNER
> • Ingredient guide: every E-number and ingredient bateekh knows, A to Z, offline.
> • Your pantry and shopping lists, with halal alternatives.
> • Ask bateekh: guided answers about your own scans.
> • Watch products and get told when a recipe or verdict changes.
>
> YOUR PAL
> Level up, unlock pals and outfits, keep a streak and finish three new challenges every day. Play Catch the Halal and win the month's one-of-a-kind golden pal.
>
> PRIVATE BY DESIGN
> No account needed. Your scans, pantry and pal stay on your phone. bateekh only goes online to look up a product, and you can switch that off.
>
> bateekh+
> Unlimited scans (free: 10 a month), Travel mode with label words and questions in the local language for 35+ countries, receipt prices, unlimited pantry and lists, and extra pals.
> [Add the real price and renewal terms here once In-App Purchase is in.]
>
> 10% of bateekh's profits go to Palestine.
>
> Product data from Open Food Facts (ODbL). Boycott data from Tech for Palestine. Always look for a trusted halal logo too.

## Category and age rating

- Primary: **Food & Drink**. Secondary: **Lifestyle**.
- Age rating answers: no violence, no mature themes. Two answers matter:
  - **Unrestricted web access: No**, since links open specific source pages.
  - **User-generated content: Yes**, because of leaderboard nicknames.
  - The result is likely 4+ (or 9+ depending on the UGC answer).

## App Privacy ("nutrition label")

What the release build sends, from the code:

| Data | Sent to | Linked to the person? | Used for tracking? |
|---|---|---|---|
| Barcodes and product names you look up | Open Food Facts | No | No |
| Ingredient lists of scanned products | HalalLens | No | No |
| Leaderboard: random player ID, nickname, scores | bateekh (Supabase) | Yes, to the random player ID only | No |
| Reports or suggestions you choose to send | bateekh | Only if you add contact details | No |
| Updates sign-up: name, email, market, language, consent | bateekh (Supabase) | Yes | No |
| Anonymous scan data: barcode, product, brand, results, market, language, app version, put-back values, random install ID | bateekh (Supabase) | No (random install ID only) | No |

Suggested answers:
- **Data Used to Track You:** none.
- **Data Linked to You:** "Name" and "Email Address" (updates sign-up), purposes Developer's Advertising or Marketing and App Functionality. "Gameplay Content" and "User ID" (leaderboard), purpose App Functionality.
- **Data Not Linked to You:** "Product Interaction" and "Other Usage Data" (anonymous scan data), purposes Analytics and Product Personalization/App Functionality as you use it. The market is a setting the person picks, not a location.
- **Coarse Location**: collected only with rain reminders on, used for App Functionality, not linked to the user, sent to Apple Weather only.
- No ads, no crash reporting, no precise location, no contacts, no tracking across apps.
- Reminders are local notifications set on the phone. No push server.

## Screenshots

Required: **6.9" iPhone** (1320 × 2868). iPad **13"** (2064 × 2752) only if iPad stays on. Up to 10 each; the first 3 matter most.

1. **Boycotted brand** result (KitKat style: pink banner and the two tilted cards). Caption: "Halal and boycott, in one scan"
2. **Doubtful** result showing the reason ingredient. Caption: "See exactly which ingredient, and why"
3. **Home** with your pal, Today's challenges and Your week. Caption: "A pal that grows as you scan"
4. **Travel mode** in Japan with label words. Caption: "Travelling? Read labels in 35+ countries"
5. **Ingredient guide**, E-numbers tab. Caption: "Every E-number, offline"
6. **Catch the Halal** leaderboard. Caption: "Play, and win the month's golden pal"
7. **Share card** (Story size). Caption: "Share what you find"

Capture them from a TestFlight build on a real iPhone, not from the web preview. Fonts and the camera differ in the preview.

## Review notes (for Apple)

> No sign-in is needed. To test, tap "Scan for halal" and scan any food barcode, or type 3017620422003 in the barcode field. Travel mode and receipts are part of bateekh+. [Explain how the reviewer unlocks them: real IAP sandbox, or say they're unlocked for review.] Every name on the Catch the Halal leaderboard has a Report option.

## Still to do (owner)

- [ ] Put the privacy and support page live at getbateekh.com/privacy and /support (written for Next Halo, Bahrain)
- [ ] Decide: real In-App Purchase, or ship without bateekh+ for v1
- [ ] Decide: iPad on or off
- [ ] Choose the charity name (shown when set in `src/config.ts`)
- [x] App icon is 1024 × 1024 with no transparency (checked)
