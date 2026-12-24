# bateekh security report — 24 December 2026

The 12 checks from the "Tell Claude this before you launch" video, applied to bateekh as it really is:
an iPhone app with no sign-in, which keeps everything on the phone except three opt-in things on
Supabase (email updates, anonymous scan data, the community "put it back" total).

No app can be made "hack proof". The aim is that nothing private can be read, nothing can be bought
for free, and anything shared can't easily be faked or flooded.

| # | Check | Status | What was done / found |
|---|---|---|---|
| 1 | Real login, hashed passwords | Not used | The app has no sign-in or passwords. Phone-only secrets (email sign-up) live in the iOS Keychain; the server keeps only a SHA-256 hash. |
| 2 | API keys on the server, never in the app | Pass | Only public keys are in the app: the Supabase *publishable* key (made to be public; it can only call the functions below) and, later, RevenueCat's public `appl_` key. No secret keys anywhere. Test added. |
| 3 | Lock the database, people only see their own data | Pass | Every table has row-level security. Private tables (email sign-ups, scan data, put-backs) have no read access at all; the app can only call fixed functions that check every field. |
| 4 | HTTPS everywhere | Pass + fix | All server calls are HTTPS and iOS's HTTPS-only rule is on. Fix: product "source" links from outside data are now opened over HTTPS even if the data says http. Test added. |
| 5 | Check every form on the server | Pass | The server functions check every field (email format, name length, barcode format, amounts, batch sizes). |
| 6 | XSS and safe queries | Pass | All database queries pass values separately (no text pasted into SQL); the two places that build column lists use fixed lists. The app shows text, never runs it. The game page can only send one message shape, which the app checks (test added). |
| 7 | Rate limit and CSRF | **Fix waiting for approval** | Limits were per phone ID, which a script can make up. New limits per network address (see below). CSRF doesn't apply: no cookies, no web sign-in. |
| 8 | Secure session cookies | Not used | No cookies or sessions. |
| 9 | Password reset links expire | Not used | No passwords. |
| 10 | Limit uploads | Pass + fix | Nothing is uploaded: label and report photos stay on the phone. Fix: imported avoid lists are now size-checked after reading too (some file apps don't report a size). |
| 11 | Lock admin pages, recheck prices on the server | **Fixed** | Hole: a store build without the RevenueCat key let anyone switch on bateekh+ free with the "demo subscription". Now the demo only exists in development and the web preview; real purchases are checked by Apple and RevenueCat, not the app. No admin pages in the app. Test added. |
| 12 | Debug mode off | Pass | No debug logging in app code; the game's developer panel isn't in the shipped build. Test added. |
| + | Risky packages | Partly fixed | Safe updates applied. What's left is in build-time tools (they never ship to phones) or in react-native-svg, which only reads bateekh's own pictures; the suggested "fix" would downgrade Expo and break the app. |
| + | Leaked keys in git history | Pass | Whole history scanned: no secret keys, no .env, certificates or provisioning files. |

## Database fix (written, not applied)

`supabase/migrations/20261224120000_security_hardening.sql`

- Limits by network address, stored only as a salted hash and deleted after 2 days:
  email sign-up 20 an hour, scan data 600 batches an hour, put-backs 300 a day (plus 30 per phone a
  day and 5,000 an hour overall), delete requests 60 an hour. Generous because many phones on a
  mobile network share one address.
- Public functions get an empty search path and fully named tables.
- The old Catch the Halal leaderboard functions are closed; only "forget me" stays, so
  "Delete everything" still removes old names.

After applying: test as the anonymous role (301st put-back from one address is refused, other
addresses still work), re-run the Supabase security advisor, and add a line to the privacy page about
the 2-day hashed network address.

## For the owner (dashboard only)

- Supabase → Authentication: turn off new sign-ups while the app has no accounts, and turn on
  leaked-password protection before accounts come back.
- Email updates: send a confirmation email before any marketing email (someone could type another
  person's address).
- What can't be fully stopped without Apple App Attest: a determined person with many network
  addresses can still add some fake put-backs. The limits keep that slow and small.
