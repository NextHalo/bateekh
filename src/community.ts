// Community reports approved by the bateekh team. LEGACY: only with EXPO_PUBLIC_BATEEKH_LEGACY_CLOUD=1.
// A report is evidence to read, never an automatic verdict.
// Matching: the same barcode first. A name match never applies when the barcodes disagree.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchCommunityReports, type CommunityReport } from './api/backend';
import { FLAGS } from './flags';
import { normKey } from './text/normalize';

const CACHE = 'bateekh:community:v1';
let reports: CommunityReport[] = [];

export async function refreshCommunity() {
  if (!FLAGS.legacyCloud) return;
  try {
    const saved = await AsyncStorage.getItem(CACHE);
    if (saved) reports = JSON.parse(saved);
  } catch {}
  try {
    reports = await fetchCommunityReports();
    await AsyncStorage.setItem(CACHE, JSON.stringify(reports));
  } catch {}
}

export function __setReports(r: CommunityReport[]) {
  reports = r;
}

const digits = (b: string | null | undefined) => (b ?? '').replace(/\D/g, '');

export function communityFor(p: { barcode: string | null; name: string; brand: string | null }): CommunityReport[] {
  const code = digits(p.barcode);
  const n = normKey(p.name);
  const b = normKey(p.brand);
  return reports.filter((r) => {
    const rc = digits(r.barcode);
    if (code && rc) return code === rc; // both have barcodes: only an exact barcode match counts
    if (n.length < 3) return false;
    // Name match also needs the brand to agree when both sides give one.
    return normKey(r.product_name) === n && (!b || !normKey(r.brand) || normKey(r.brand) === b);
  });
}
