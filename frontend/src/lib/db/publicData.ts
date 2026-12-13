import { supabase } from '../supabase';
import type { Announcement, CourtClosure, CourtSlot, KnowledgeBaseItem, Official, ServiceItem } from '../../types';

/*
 * Public barangay information in Supabase (supabase/schema.sql): services, officials,
 * announcements, chatbot answers, court time slots and closed dates. Anyone can read these;
 * staff with "management" (or "court" for closures) can change them.
 *
 * The database uses snake_case columns; the app uses camelCase. These helpers translate.
 */

type Row = Record<string, any>;

/** Drop keys whose value is undefined, so an update only touches the fields that changed. */
const defined = (o: Row) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
/**
 * A database date as YYYY-MM-DD on this device's calendar. Plain dates pass through; a timestamp
 * ("2026-03-01T17:30:00+00") is read in local time, so 1:30 AM in Manila isn't shown as the day before.
 */
const day = (v: string | null | undefined) => {
  if (!v) return '';
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/* ---------- Services ---------- */
export const fromService = (r: Row): ServiceItem => ({
  id: r.id,
  title: r.title,
  category: r.category,
  description: r.description,
  fee: Number(r.fee),
  isFreeForEligible: r.is_free_for_eligible,
  eligibleCriteria: r.eligible_criteria,
  processingTime: r.processing_time,
  requirements: r.requirements ?? [],
  validityMonths: r.validity_months,
  availableOnline: r.available_online,
});
export const toService = (s: Partial<ServiceItem>) =>
  defined({
    id: s.id,
    title: s.title,
    category: s.category,
    description: s.description,
    fee: s.fee,
    is_free_for_eligible: s.isFreeForEligible,
    eligible_criteria: s.eligibleCriteria,
    processing_time: s.processingTime,
    requirements: s.requirements,
    validity_months: s.validityMonths,
    available_online: s.availableOnline,
  });

/* ---------- Officials ---------- */
export const fromOfficial = (r: Row): Official => ({
  id: r.id,
  name: r.name,
  position: r.position,
  committee: r.committee,
  contactDetails: r.contact_details ?? '',
  status: r.status,
  avatarUrl: r.avatar_url ?? undefined,
});
export const toOfficial = (o: Partial<Official>) =>
  defined({ id: o.id, name: o.name, position: o.position, committee: o.committee, contact_details: o.contactDetails, status: o.status, avatar_url: o.avatarUrl });

/* ---------- Announcements ---------- */
export const fromAnnouncement = (r: Row): Announcement => ({
  id: r.id,
  title: r.title,
  category: r.category,
  content: r.content,
  date: day(r.date),
  author: r.author,
  isUrgent: r.is_urgent,
  targetPurok: r.target_purok ?? undefined,
});
export const toAnnouncement = (a: Partial<Announcement>) =>
  defined({
    id: a.id,
    title: a.title,
    category: a.category,
    content: a.content,
    date: a.date,
    author: a.author,
    is_urgent: a.isUrgent,
    target_purok: a.targetPurok === 'All' ? null : a.targetPurok,
  });

/* ---------- Chatbot answers ---------- */
export const fromKnowledge = (r: Row): KnowledgeBaseItem => ({
  id: r.id,
  category: r.category,
  question: r.question,
  answer: r.answer,
  keywords: r.keywords ?? [],
  lastUpdated: day(r.last_updated),
});
export const toKnowledge = (k: Partial<KnowledgeBaseItem>) =>
  defined({ id: k.id, category: k.category, question: k.question, answer: k.answer, keywords: k.keywords });

/* ---------- Court ---------- */
const fromSlot = (r: Row): CourtSlot => ({ id: r.id, label: r.label, short: r.short });
const fromClosure = (r: Row): CourtClosure => ({ date: day(r.date), reason: r.reason });

export interface PublicData {
  services: ServiceItem[];
  officials: Official[];
  announcements: Announcement[];
  knowledgeBase: KnowledgeBaseItem[];
  courtSlots: CourtSlot[];
  courtClosures: CourtClosure[];
}

/**
 * Load everything at once. What comes back depends on who is signed in: guests and residents
 * see only services open online; staff also see hidden ones. Throws on failure.
 */
export const loadPublicData = async (): Promise<PublicData> => {
  if (!supabase) throw new Error('Supabase is not connected.');
  const [services, officials, announcements, knowledge, slots, closures] = await Promise.all([
    supabase.from('services').select('*').order('title'),
    supabase.from('officials').select('*').order('created_at'),
    supabase.from('announcements').select('*').order('date', { ascending: false }),
    supabase.from('knowledge_base').select('*').order('last_updated', { ascending: false }),
    supabase.from('court_slots').select('*').order('sort_order'),
    supabase.from('court_closures').select('*').order('date'),
  ]);
  const failed = [services, officials, announcements, knowledge, slots, closures].find(r => r.error);
  if (failed?.error) throw new Error(failed.error.message);
  return {
    services: (services.data ?? []).map(fromService),
    officials: (officials.data ?? []).map(fromOfficial),
    announcements: (announcements.data ?? []).map(fromAnnouncement),
    knowledgeBase: (knowledge.data ?? []).map(fromKnowledge),
    courtSlots: (slots.data ?? []).map(fromSlot),
    courtClosures: (closures.data ?? []).map(fromClosure),
  };
};

/** Plain words for database errors shown to staff. */
export const friendlyDbError = (message: string): string => {
  const m = message.toLowerCase();
  // Rules the database explains in its own words (supabase/schema.sql guards & triggers).
  if (m.includes('at least one active super administrator')) return 'Keep at least one active super administrator. Make someone else one first.';
  if (
    m.includes('the court is closed') ||
    m.includes('pick today or a later day') ||
    m.includes('up to 60 days ahead') ||
    m.includes('monday to friday') ||
    m.includes('already passed') ||
    m.includes('not available online') ||
    m.includes('too many reports') ||
    m.includes('attach up to 5 photos') ||
    m.includes('attach only photos you added') ||
    m.includes('some details are too long or missing') ||
    m.includes('only a super administrator') ||
    m.includes("can't change your own account") ||
    m.includes('only cancel your')
  ) {
    return message;
  }
  if (m.includes('duplicate key') && m.includes('profile_id')) return 'That app account already belongs to another staff member.';
  if (m.includes('row-level security') || m.includes('permission denied')) return 'Your account doesn’t have access to change this.';
  if (m.includes('duplicate key')) return 'That already exists.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Can’t reach the server. Check your internet connection.';
  if (m.includes('jwt') || m.includes('session')) return 'Your session ended. Sign in again.';
  return 'Please try again.';
};
