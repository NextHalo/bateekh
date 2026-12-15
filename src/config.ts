// App-wide settings. Change names, limits and the donation details here.

export const APP_NAME = 'bateekh';

/** Free scans before the paywall appears. */
export const FREE_SCANS = 5;

/** Donation pledge shown on the paywall and settings. */
export const DONATION_PERCENT = 10;
/** Set this once you've chosen the charity, e.g. 'Example Relief Fund'. Null hides the line. */
export const CHARITY_NAME: string | null = null;

/** Shown at the end of shared results. Change to your App Store / website link when you have it. */
export const SHARE_URL = 'getbateekh.com';

/** Open Food Facts asks every app to identify itself. Put a real contact email here. */
export const OFF_USER_AGENT = 'bateekh/1.0 (contact@example.com)';

/** Deep link scheme used to come back from Google sign-in. Must match "scheme" in app.json. */
export const APP_SCHEME = 'bateekh';
