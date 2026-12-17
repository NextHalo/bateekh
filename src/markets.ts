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
];
/** Translated market name, or null for "all markets". */
export const marketName = (tag: string | null | undefined) => {
  if (!tag) return null;
  const m = MARKETS.find((x) => x.tag === tag);
  return m ? t(m.name) : tag.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');
};
