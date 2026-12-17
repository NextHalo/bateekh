// Read an ingredient label from a photo, on the phone: Apple's Vision on iPhone, ML Kit on
// Android (expo-text-extractor, MIT). The photo never leaves the phone and isn't kept.
// What it reads is untrusted text: it only ever fills the ingredients box for the person to check.
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

type TE = typeof import('expo-text-extractor');
let te: TE | null = null;
try {
  te = Platform.OS === 'web' ? null : (require('expo-text-extractor') as TE);
} catch {
  te = null;
}
export const ocrSupported = () => !!te?.isSupported;

export type OcrResult = { ok: true; text: string; found: boolean } | { ok: false; reason: 'cancelled' | 'no-permission' | 'no-text' | 'failed' };

export async function readLabel(from: 'camera' | 'library'): Promise<OcrResult> {
  if (!te) return { ok: false, reason: 'failed' };
  try {
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      quality: 0.9, // re-saved upright, so the text reads the right way round
      exif: false,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    };
    if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return { ok: false, reason: 'no-permission' };
    const res = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.[0]) return { ok: false, reason: 'cancelled' };
    const lines = (await te.extractTextFromImage(res.assets[0].uri)).filter((x) => typeof x === 'string').slice(0, 400);
    if (!lines.join('').trim()) return { ok: false, reason: 'no-text' };
    const { text, found } = ingredientsFromLines(lines);
    return { ok: true, text: text.slice(0, 5000), found };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

const START = /(ingredients?|ingr[ée]dients?|zutaten|ingredienti|ingredientes|bahan(?:-bahan)?|ramuan|komposisi|i[çc]indekiler|المكونات|مكونات|المحتويات|原材料名?|配料|成分|원재료명?|ส่วนประกอบ)\s*[:：]?/i;
const STOP = /^(nutrition|nutritional|typical values|per 100|allerg(?:y|en)s? (?:advice|information)|storage|store in|best before|use by|net (?:wt|weight|contents)|keep refrigerated|produced (?:by|in|for)|manufactured|distributed|packed|made in|country of origin|valeurs nutritionnelles|n[äa]hrwert|informasi nilai gizi|besin de[ğg]erleri|القيمة الغذائية|معلومات غذائية|栄養成分|营养成分|영양정보)/i;

/** Finds the ingredients paragraph among the lines read from a label. Exported for tests. */
export function ingredientsFromLines(lines: string[]): { text: string; found: boolean } {
  const clean = lines.map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const i = clean.findIndex((l) => START.test(l));
  if (i < 0) return { text: join(clean), found: false };
  const first = clean[i].slice(clean[i].search(START)).replace(START, '').trim();
  const out = first ? [first] : [];
  for (const l of clean.slice(i + 1)) {
    if (STOP.test(l)) break;
    out.push(l);
    // A full stop at the end of a line usually ends the list.
    if (/[.。]$/.test(l) && out.join(' ').length > 40) break;
  }
  return { text: join(out), found: true };
}

// Re-join lines, mending words split with a hyphen at the end of a line.
const join = (ls: string[]) => ls.reduce((a, l) => (a.endsWith('-') ? a.slice(0, -1) + l : a ? a + ' ' + l : l), '').trim();
