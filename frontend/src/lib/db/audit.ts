/*
 * The audit log in Supabase (Admin → Audit logs). Staff actions are written here; the database fills
 * in who and when from the signed-in account (supabase/migrations/009_audit_log.sql). Only staff with
 * "reports" access can read it, and no one can change or delete an entry.
 */
import { supabase } from '../supabase';
import type { AuditLog } from '../../types';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const fromAudit = (r: Row): AuditLog => ({
  id: r.id,
  timestamp: r.timestamp,
  userName: r.user_name,
  userRole: r.user_role,
  action: r.action,
  category: r.category,
  details: r.details ?? '',
  ipAddress: r.ip_address ?? undefined,
});

/** The newest entries (500 at most). Empty for staff without "reports" access. */
export async function loadAuditLogs(limit = 500): Promise<AuditLog[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('audit_logs').select('*').order('timestamp', { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).map(fromAudit);
}

/** Write one entry. Who and when are set by the database; a failure never stops the staff member's work. */
export async function writeAudit(entry: Pick<AuditLog, 'action' | 'category' | 'details' | 'userName' | 'userRole'>): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('audit_logs').insert({
    action: entry.action,
    category: entry.category,
    details: entry.details,
    user_name: entry.userName, // replaced by the database with the real account
    user_role: entry.userRole,
  });
  if (error) console.warn('Audit log entry not saved:', error.message);
}
