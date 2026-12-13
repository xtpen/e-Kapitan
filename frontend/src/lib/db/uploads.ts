/*
 * Files people attach to requests, in the private "uploads" bucket (supabase/migrations/006_uploads.sql).
 * Signed-in people write only to their own folder (named after their account id); guests write
 * report photos to guest/<random id>/. Staff open any file through a link that works for 10 minutes.
 */
import { supabase } from '../supabase';

export type UploadKind = 'requests' | 'prints' | 'reports';

/** "My ID (1).JPG" → "my-id-1.jpg": safe in a storage path, still recognisable. */
export const safeFileName = (raw: string) => {
  const name = raw.split(/[\\/]/).pop() ?? ''; // never a folder path (Windows or web)
  const dot = name.lastIndexOf('.');
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // drop accents: "ô" → "o"
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const ext = dot > 0 && /^[a-z0-9]{1,8}$/i.test(name.slice(dot + 1)) ? name.slice(dot + 1).toLowerCase() : '';
  return `${base || 'file'}${ext ? `.${ext}` : ''}`;
};

/** Where a file goes: the account's own folder, or a fresh guest folder. Exported for tests. */
export const uploadFolder = (userId: string | null, kind: UploadKind, itemId?: string) =>
  userId ? [userId, kind, itemId].filter(Boolean).join('/') : `guest/${crypto.randomUUID()}`;

/**
 * Uploads a file and returns its path in the bucket. Throws with a plain message if it fails
 * (too big, wrong type, no internet), so the request isn't sent without its file.
 */
export async function uploadFile(file: File, kind: UploadKind, itemId?: string): Promise<string> {
  if (!supabase) throw new Error('Not connected.');
  const { data } = await supabase.auth.getSession();
  const folder = uploadFolder(data.session?.user.id ?? null, kind, itemId);
  const path = `${folder}/${Date.now().toString(36)}-${safeFileName(file.name)}`;
  const { error } = await supabase.storage.from('uploads').upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes('mime') || m.includes('type')) throw new Error(`${file.name}: use a photo (JPG, PNG), PDF or Word file.`);
    if (m.includes('size') || m.includes('large')) throw new Error(`${file.name} is too big. Use a file up to 10 MB.`);
    throw new Error(`${file.name} couldn’t be uploaded. Check your internet connection and try again.`);
  }
  return path;
}

/** A link to open the file, good for 10 minutes. Null if it can't be opened. */
export async function fileLink(path: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.storage.from('uploads').createSignedUrl(path, 600);
  return error || !data ? null : data.signedUrl;
}

/** "abc/prints/x/lq3k-module-1.pdf" → "module-1.pdf" */
export const fileNameOf = (path: string) => path.split('/').pop()!.replace(/^[a-z0-9]+-/, '');
export const isImagePath = (path: string) => /\.(jpe?g|png|webp|heic)$/i.test(path);

/* ---------- The sign-up ID (<account>/valid-id.<ext>) ---------- */

/** True when this account already has its ID photo stored. Throws if the check can't be made. */
export async function hasIdPhoto(userId: string): Promise<boolean> {
  if (!supabase) return true;
  const { data, error } = await supabase.storage.from('uploads').list(userId, { search: 'valid-id' });
  if (error) throw new Error(error.message);
  return (data ?? []).some(f => f.name.startsWith('valid-id'));
}

/**
 * Stores the ID staff compare with the resident records. Never replaces one already there
 * (a verified ID can't be swapped quietly). Throws with a plain message if it fails.
 */
export async function uploadIdPhoto(userId: string, file: File): Promise<void> {
  if (!supabase) return;
  if (await hasIdPhoto(userId)) return; // already saved earlier (prevents duplicate .jpg/.png files)
  const clean = safeFileName(file.name);
  const dot = clean.lastIndexOf('.');
  const rawExt = dot > 0 ? clean.slice(dot + 1).toLowerCase() : '';
  const mimeExt = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : file.type === 'image/heic' ? 'heic' : 'jpg';
  const ext = /^[a-z0-9]{2,5}$/.test(rawExt) ? rawExt : mimeExt;
  const { error } = await supabase.storage
    .from('uploads')
    .upload(`${userId}/valid-id.${ext}`, file, { contentType: file.type || undefined, upsert: false });
  if (!error) return;
  const m = error.message.toLowerCase();
  if (m.includes('exists') || m.includes('duplicate')) return; // already saved earlier
  if (m.includes('mime') || m.includes('type')) throw new Error('Use a photo (JPG, PNG) or a PDF of your ID.');
  if (m.includes('size') || m.includes('large')) throw new Error('That file is too big. Use one up to 10 MB.');
  throw new Error('Your ID couldn’t be uploaded. Check your internet connection and try again.');
}
