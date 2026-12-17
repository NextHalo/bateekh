import { TRAVEL_Q } from '../src/travelQuestions';
import { LANG_NAME, MARKET_LANGS, bilingual, endTravel, expireTravel, labelLangs, lookupWord, MENU_QUESTIONS, questionLang, SHOP_QUESTIONS, startTravel, WATCH_WORDS } from '../src/travel';
import { hasIn, setLang } from '../src/i18n';

describe('travel mode', () => {
  test('starts, ends and goes back to the home market', () => {
    const home = { market: 'en:australia', travel: null };
    const away = startTravel(home, 'en:bahrain', 7, 1000);
    expect(away.market).toBe('en:bahrain');
    expect(away.travel).toMatchObject({ home: 'en:australia', until: 1000 + 7 * 86_400_000 });
    // a second trip keeps the original home
    const next = startTravel(away, 'en:turkey', null, 2000);
    expect(next.travel?.home).toBe('en:australia');
    expect(endTravel(next)).toEqual({ market: 'en:australia', travel: null });
    expect(expireTravel(away, 1000 + 7 * 86_400_000).market).toBe('en:australia');
    expect(expireTravel(away, 5000).market).toBe('en:bahrain');
    expect(expireTravel(next, 9e15).market).toBe('en:turkey'); // no end date: stays on
  });

  test('every watch word is one the halal check actually flags', () => {
    for (const [lang, words] of Object.entries(WATCH_WORDS)) {
      for (const [en, local] of words) {
        const r = lookupWord(local);
        expect({ lang, en, local, verdict: r?.verdict }).toEqual({ lang, en, local, verdict: expect.stringMatching(/^(not-halal|doubtful)$/) });
      }
    }
  });

  test('pork and alcohol words are not halal; gelatin is doubtful; unknown stays unknown', () => {
    expect(lookupWord('saindoux')?.verdict).toBe('not-halal');
    expect(lookupWord('خنزير')?.verdict).toBe('not-halal');
    expect(lookupWord('Schweinefleisch')?.verdict).toBe('not-halal');
    expect(lookupWord('gélatine')?.verdict).toBe('doubtful');
    expect(lookupWord('vinaigre')?.verdict).not.toBe('not-halal');
    expect(lookupWord('qwzxv')?.verdict).toBe('unknown');
    expect(lookupWord('   ')).toBeNull();
  });

  test('questions exist in each question language', () => {
    expect(labelLangs('en:bahrain')[0]).toBe('ar');
    expect(questionLang('en:france')).toBe('fr');
    expect(questionLang('en:japan')).toBe('ja');
    expect(questionLang('en:taiwan')).toBe('zh-Hant');
    expect(questionLang('en:bosnia-and-herzegovina')).toBeNull();
    expect(questionLang('en:malaysia')).toBe('ms');
    for (const lang of ['ar', 'ur', 'ms', 'id', 'tr'] as const) {
      for (const q of [...MENU_QUESTIONS, ...SHOP_QUESTIONS]) expect({ lang, q, ok: hasIn(lang, q) }).toEqual({ lang, q, ok: true });
    }
    for (const [lang, qs] of Object.entries(TRAVEL_Q)) {
      for (const q of [...MENU_QUESTIONS, ...SHOP_QUESTIONS]) expect({ lang, q, ok: !!qs[q] && !qs[q].includes('{x}') }).toEqual({ lang, q, ok: true });
    }
    // every market with a word list or questions has a known language name
    for (const langs of Object.values(MARKET_LANGS)) for (const l of langs) expect(LANG_NAME[l]).toBeTruthy();
  });

  test('shows the local version beside the app language', () => {
    setLang('en');
    const b = bilingual('Is the meat halal? Which certifier?', 'ar');
    expect(b.mine).toBe('Is the meat halal? Which certifier?');
    expect(b.theirs).toMatch(/حلال/);
    expect(bilingual('Is the meat halal? Which certifier?', null).theirs).toBeNull();
    expect(bilingual('Is there pork, ham or bacon in this dish?', 'ja').theirs).toContain('豚肉');
    expect(bilingual('Is the {x} from a plant or an animal source?', 'ko', { x: 'ingredient' }).theirs).toBe('이 원료는 식물성인가요, 동물성인가요?');
  });
});

import { RULE_ASK, RULE_TEXT } from '../src/halal/rules';
import { MARKETS } from '../src/markets';
import { ALLERGEN_NAME, NOVA_TEXT } from '../src/health';
test('rule texts, language names, market names, allergens and processing levels are translated', () => {
  const keys = [...Object.values(RULE_TEXT).map((r) => r.why), ...Object.values(RULE_ASK).flat(), ...Object.values(LANG_NAME), ...MARKETS.map((m) => m.name), ...Object.values(ALLERGEN_NAME), ...Object.values(NOVA_TEXT)];
  for (const lang of ['ar', 'ur', 'ms', 'id', 'tr'] as const) for (const k of keys) expect({ lang, k, ok: hasIn(lang, k) }).toEqual({ lang, k, ok: true });
});

test('every travel country has a region', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../src/screens/TravelScreen.tsx'), 'utf8');
  for (const m of MARKETS) expect({ tag: m.tag, ok: src.includes(`'${m.tag}':`) }).toEqual({ tag: m.tag, ok: true });
});
