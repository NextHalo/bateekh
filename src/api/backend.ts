// Everything the app reads from and writes to the bateekh backend (Supabase).
import { supabase } from '../lib/supabase';

export interface BoycottRow {
  name: string;
  status: string;
  reasons: string[];
  owner: string | null;
  description: string | null;
  source_url: string | null;
  alternatives: string[];
  categories: string[];
}

export interface CommunityReport {
  id: string;
  product_name: string;
  brand: string;
  barcode: string | null;
  kinds: ('haram' | 'boycott')[];
  reason: string;
  source_url: string | null;
}

export interface Submission extends CommunityReport {
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  photo_path: string | null;
  user_id: string;
  created_at: string;
}

// ---------- Accounts ----------
export async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
export async function isAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin');
  return !error && !!data;
}
export async function signOut() {
  await supabase.auth.signOut();
}

// ---------- Boycott list (synced daily from the Tech for Palestine dataset) ----------
/** Downloads the whole list once; the app keeps it on the phone so checks work offline. */
export async function fetchBoycottList(): Promise<BoycottRow[]> {
  const { data, error } = await supabase
    .from('boycott_brands')
    .select('name,status,reasons,owner,description,source_url,alternatives,categories')
    .range(0, 1999);
  if (error) throw error;
  return data as BoycottRow[];
}

// ---------- Community reports approved by the admin ----------
export async function fetchCommunityReports(): Promise<CommunityReport[]> {
  const { data, error } = await supabase.from('community_reports').select('*').order('approved_at', { ascending: false }).limit(1000);
  if (error) throw error;
  return data as CommunityReport[];
}

// ---------- Scans and put-backs ----------
export async function saveScan(s: { product_name: string; brand?: string | null; barcode?: string | null; halal_status: string; boycott_brand?: string | null }) {
  const { data, error } = await supabase.from('scans').insert(s).select('id').single();
  if (error) throw error;
  return data.id as string;
}
/** Records that the user put a boycotted product back. One per product per day. */
export async function putBack(p: { scan_id?: string; product_key: string; brand: string; amount_aud: number; kept_on?: string }) {
  const { error } = await supabase.from('kept').insert(p);
  if (error && error.code !== '23505') throw error; // 23505 = already counted today
}
export async function myKeptTotal(): Promise<number> {
  const { data, error } = await supabase.from('kept').select('amount_aud');
  if (error) throw error;
  return (data ?? []).reduce((a, r: { amount_aud: number }) => a + Number(r.amount_aud), 0);
}
export async function globalKeptTotal(): Promise<number> {
  const { data, error } = await supabase.rpc('global_kept_total');
  if (error) throw error;
  return Number(data ?? 0);
}

// ---------- Submissions ----------
export async function submitReport(r: { product_name: string; brand: string; barcode?: string; kinds: ('haram' | 'boycott')[]; reason: string; source_url?: string; photoUri?: string }) {
  const uid = await currentUserId();
  if (!uid) throw new Error('Sign in to send a report.');
  let photo_path: string | null = null;
  if (r.photoUri) {
    const body = await (await fetch(r.photoUri)).arrayBuffer();
    const head = new Uint8Array(body.slice(0, 12));
    const isJpeg = head[0] === 0xff && head[1] === 0xd8;
    const isPng = head[0] === 0x89 && head[1] === 0x50;
    const ext = isPng ? 'png' : 'jpg';
    photo_path = `${uid}/${Date.now()}.${ext}`;
    // Only real JPEG/PNG files are uploaded; anything else (e.g. HEIC) is skipped rather than saved as a broken image.
    const up = isJpeg || isPng
      ? await supabase.storage.from('submission-photos').upload(photo_path, body, { contentType: isPng ? 'image/png' : 'image/jpeg' })
      : { error: new Error('unsupported image') };
    if (up.error) photo_path = null;
  }
  const { error } = await supabase.from('submissions').insert({
    product_name: r.product_name, brand: r.brand, barcode: r.barcode || null, kinds: r.kinds,
    reason: r.reason, source_url: r.source_url || null, photo_path,
  });
  if (error) throw error;
}
export async function mySubmissions(): Promise<Submission[]> {
  const uid = await currentUserId();
  const { data, error } = await supabase.from('submissions').select('*').eq('user_id', uid ?? '').order('created_at', { ascending: false });
  if (error) throw error;
  return data as Submission[];
}

// ---------- Admin ----------
export async function adminQueue(status: 'pending' | 'approved' | 'rejected' = 'pending'): Promise<Submission[]> {
  const { data, error } = await supabase.from('submissions').select('*').eq('status', status).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return data as Submission[];
}
export async function photoUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('submission-photos').createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}
export async function reviewSubmission(id: string, decision: 'approved' | 'rejected', note?: string) {
  const { error } = await supabase.rpc('review_submission', { sub_id: id, decision, note: note ?? undefined });
  if (error) throw error;
}

// ---------- Profile (pal, XP, currency) ----------
export interface Profile {
  display_name: string | null;
  pal_char: string;
  xp: number;
  currency: string | null;
}
export async function getProfile(): Promise<Profile | null> {
  const uid = await currentUserId();
  if (!uid) return null;
  const { data } = await supabase.from('profiles').select('display_name,pal_char,xp,currency').eq('id', uid).maybeSingle();
  return (data as Profile) ?? null;
}
export async function updateProfile(p: Partial<Profile>) {
  const uid = await currentUserId();
  if (!uid) return;
  await supabase.from('profiles').update({ ...p, updated_at: new Date().toISOString() }).eq('id', uid);
}

// ---------- Family circle (family plan, up to 6 people) ----------
export interface FamilyInfo {
  id: string;
  invite_code: string;
  is_owner: boolean;
  members: number;
}
export interface BoardRow {
  user_id: string;
  display_name: string;
  pal_char: string;
  xp: number;
  scans_week: number;
  kept_week: number;
  is_me: boolean;
}
export async function myFamily(): Promise<FamilyInfo | null> {
  const { data, error } = await supabase.rpc('my_family');
  if (error) throw error;
  return (data as FamilyInfo[])[0] ?? null;
}
export async function createFamily(): Promise<{ id: string; invite_code: string }> {
  const { data, error } = await supabase.rpc('create_family');
  if (error) throw error;
  return (data as { id: string; invite_code: string }[])[0];
}
export async function joinFamily(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_family', { code });
  if (error) throw error;
  return data as string;
}
export async function leaveFamily(familyId: string) {
  const uid = await currentUserId();
  await supabase.from('family_members').delete().eq('family_id', familyId).eq('user_id', uid ?? '');
}
export async function familyBoard(): Promise<BoardRow[]> {
  const { data, error } = await supabase.rpc('family_board');
  if (error) throw error;
  return ((data as BoardRow[]) ?? []).map((r) => ({ ...r, scans_week: Number(r.scans_week), kept_week: Number(r.kept_week) })).sort((a, b) => b.scans_week - a.scans_week || b.xp - a.xp);
}

// ---------- Account deletion (Apple requires this inside the app) ----------
export async function deleteMyAccount() {
  const uid = await currentUserId();
  if (!uid) return;
  const { data: files } = await supabase.storage.from('submission-photos').list(uid, { limit: 1000 });
  if (files?.length) await supabase.storage.from('submission-photos').remove(files.map((f) => `${uid}/${f.name}`));
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  await supabase.auth.signOut({ scope: 'local' });
}
