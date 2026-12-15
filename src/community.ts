// Product reports that you (the admin) approved. Downloaded with the app, kept on the phone for offline use,
// and checked on every scan alongside the boycott list and the halal ingredient check.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchCommunityReports, type CommunityReport } from './api/backend';

const CACHE = 'bateekh:community:v1';
let reports: CommunityReport[] = [];
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

export async function refreshCommunity() {
  try {
    const saved = await AsyncStorage.getItem(CACHE);
    if (saved) reports = JSON.parse(saved);
  } catch {}
  try {
    reports = await fetchCommunityReports();
    await AsyncStorage.setItem(CACHE, JSON.stringify(reports));
  } catch {}
}

/** Approved reports for this product: same barcode, or same product name and brand. */
export function communityFor(p: { barcode: string | null; name: string; brand: string | null }): CommunityReport[] {
  const n = norm(p.name);
  const b = norm(p.brand ?? '');
  return reports.filter((r) => (p.barcode && r.barcode === p.barcode) || (n.length > 2 && norm(r.product_name) === n && (!b || !r.brand || norm(r.brand) === b)));
}
