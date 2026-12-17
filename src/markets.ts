// Markets the person can pick. Tags are Open Food Facts country tags.
import { t } from './i18n';
export const MARKETS: { tag: string; name: string }[] = [
  { tag: 'en:australia', name: 'Australia' },
  { tag: 'en:bahrain', name: 'Bahrain' },
  { tag: 'en:saudi-arabia', name: 'Saudi Arabia' },
  { tag: 'en:united-arab-emirates', name: 'United Arab Emirates' },
  { tag: 'en:kuwait', name: 'Kuwait' },
  { tag: 'en:qatar', name: 'Qatar' },
  { tag: 'en:oman', name: 'Oman' },
  { tag: 'en:jordan', name: 'Jordan' },
  { tag: 'en:egypt', name: 'Egypt' },
  { tag: 'en:morocco', name: 'Morocco' },
  { tag: 'en:turkey', name: 'Turkey' },
  { tag: 'en:pakistan', name: 'Pakistan' },
  { tag: 'en:malaysia', name: 'Malaysia' },
  { tag: 'en:indonesia', name: 'Indonesia' },
  { tag: 'en:united-kingdom', name: 'United Kingdom' },
  { tag: 'en:united-states', name: 'United States' },
  { tag: 'en:canada', name: 'Canada' },
  { tag: 'en:france', name: 'France' },
  { tag: 'en:germany', name: 'Germany' },
  { tag: 'en:new-zealand', name: 'New Zealand' },
  { tag: 'en:japan', name: 'Japan' },
  { tag: 'en:south-korea', name: 'South Korea' },
  { tag: 'en:china', name: 'China' },
  { tag: 'en:hong-kong', name: 'Hong Kong' },
  { tag: 'en:taiwan', name: 'Taiwan' },
  { tag: 'en:thailand', name: 'Thailand' },
  { tag: 'en:singapore', name: 'Singapore' },
  { tag: 'en:brunei', name: 'Brunei' },
  { tag: 'en:maldives', name: 'Maldives' },
  { tag: 'en:sri-lanka', name: 'Sri Lanka' },
  { tag: 'en:india', name: 'India' },
  { tag: 'en:philippines', name: 'Philippines' },
  { tag: 'en:italy', name: 'Italy' },
  { tag: 'en:spain', name: 'Spain' },
  { tag: 'en:bosnia-and-herzegovina', name: 'Bosnia and Herzegovina' },
  { tag: 'en:azerbaijan', name: 'Azerbaijan' },
];
/** Translated market name, or null for "all markets". */
export const marketName = (tag: string | null | undefined) => {
  if (!tag) return null;
  const m = MARKETS.find((x) => x.tag === tag);
  return m ? t(m.name) : tag.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');
};
