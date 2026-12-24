# Bateekh Dash in the app

The game is `assets/dash/dash.html`: one offline page built from the Bateekh Dash repo.

To update it to a new Dash version:

1. In the Dash repo, make the two edits in `src/main.js`:
   - line 7: `import './fonts.js';` (instead of the `VITE_CDN` dynamic import)
   - at the end of `finishRun()`:
     ```js
     try { if (counted && !G.demo && window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'bateekh-dash:run', score, dist, record: isRecord })); } catch {}
     ```
2. `npm ci && VITE_DASH_API= npx vite build` (an empty `VITE_DASH_API` means offline only).
3. `python3 -I tools/pack_dash.py <dash repo>/dist assets/dash/dash.html`
4. Run the tests (`__tests__/dash.test.ts` checks the message rules).

Ranked play needs the hosted Dash, its server and accounts (the 8.7 app patch). Not in this build.

Modern-code pass (24 Dec): in the Dash source, `src/ui.js` (clearNotices) and `src/competeui.js`
(rankedStatus) clear elements with `replaceChildren()` instead of `innerHTML = ''`. `toSorted()` and
`structuredClone()` were NOT used: the app supports iOS 15.1, whose WebView lacks them (iOS 16 and
15.4). If the app's minimum iOS goes up to 16, those can be switched too.
