// App-wide settings. Change names, limits and the donation details here.

export const APP_NAME = 'bateekh';

/** Old five-scan limit. No longer enforced (scanning and evidence are never locked); kept so old counters still read. */
export const FREE_SCANS = 5;

/** Donation pledge shown on the paywall and settings. */
export const DONATION_PERCENT = 10;
/** Set this once you've chosen the charity, e.g. 'Example Relief Fund'. Null hides the line. */
export const CHARITY_NAME: string | null = null;

/** Shown at the end of shared results. Change to your App Store / website link when you have it. */
export const SHARE_URL = 'getbateekh.com';

/** Open Food Facts asks every app to identify itself with a real contact. */
export const OFF_USER_AGENT = 'bateekh/2.0 (support@getbateekh.com)';

/** Deep link scheme used to come back from Google sign-in. Must match "scheme" in app.json. */
export const APP_SCHEME = 'bateekh';
