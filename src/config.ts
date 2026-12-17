// App-wide settings. Change names, limits and the donation details here.

export const APP_NAME = 'bateekh';


/** Donation pledge shown on the paywall and settings. */
export const DONATION_PERCENT = 10;
/** Set this once you've chosen the charity, e.g. 'Example Relief Fund'. Null hides the line. */
export const CHARITY_NAME: string | null = null;

/** Shown at the end of shared results. Change to your App Store / website link when you have it. */
export const SHARE_URL = 'getbateekh.com';

/** Privacy policy and support pages (Apple asks for both, and for the policy to be reachable in the app).
 *  Host the bateekh privacy and support page at these addresses before App Store submission. */
export const PRIVACY_URL = 'https://getbateekh.com/privacy';
export const SUPPORT_URL = 'https://getbateekh.com/support';

/** Open Food Facts asks every app to identify itself with a real contact. */
export const OFF_USER_AGENT = 'bateekh/2.0 (support@getbateekh.com)';

/** Deep link scheme used to come back from Google sign-in. Must match "scheme" in app.json. */
export const APP_SCHEME = 'bateekh';
