import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { normalizeMobile } from '../lib/phone';
import { loadPublicData, toService, toOfficial, toAnnouncement, toKnowledge, friendlyDbError } from '../lib/db/publicData';
import { loadDuplicateFlags, loadResidents, toFlagInsert, toResident } from '../lib/db/residents';
import { ISSUED, documentHash } from '../lib/docHash';
import { findDuplicates, flaggedPairs, orderPair, pairKey, scanAll, type Match } from '../lib/duplicates';
import { loadReportKeywords, loadReportRoles, loadRequests, saveReportNote, toAppointmentInsert, toCourtInsert, toDocumentInsert, toPrintInsert, toReportRpc, toScreeningUpdate } from '../lib/db/requests';
import { DEFAULT_KEYWORDS, findRelated, higher, ruleUrgency, type Keyword } from '../lib/screening';
import { DEFAULT_ROLE_MAP, FULL_CASELOAD, type Assignment, type RoleMap } from '../lib/assignment';
import { SAMPLE_PROGRAMS, type Program } from '../lib/eligibility';
import { loadPrograms, toProgram } from '../lib/db/programs';
import { uploadFile, uploadIdPhoto } from '../lib/db/uploads';
import { loadAuditLogs, writeAudit } from '../lib/db/audit';
import { createInvite, loadMyAccess, loadPersonnel, toPersonnel, type StaffInvite } from '../lib/db/personnel';
import type { User } from '@supabase/supabase-js';
import { TEXTED_REPORT_STEPS, TEXTED_REQUEST_STEPS, notifySms, type SmsOutcome } from '../lib/sms';
import { supabase, usingSupabase, friendlyAuthError, setRememberMe, openedFromResetLink, hasSavedSession } from '../lib/supabase';
import { savedTextSizeIsLarge } from './preferencesStorage';
import { devTrouble } from '../lib/devTools';
import { DEFAULT_WEIGHTS, type Weights } from '../lib/priority';
import { 
  UserRole, 
  UserProfile, 
  Resident, 
  Household, 
  DocumentRequest, 
  ServiceItem, 
  IncidentReport, 
  Appointment, 
  Announcement, 
  AuditLog, 
  KnowledgeBaseItem, 
  DuplicateRecordFlag,
  RequestStatus,
  IncidentStatus,
  Official,
  PrintRequest,
  PrintStatus,
  CourtReservation,
  CourtReservationStatus,
  CourtSlot,
  CourtClosure,
  Personnel,
  AccessArea
} from '../types';
import { 
  INITIAL_SERVICES, 
  INITIAL_RESIDENTS, 
  INITIAL_HOUSEHOLDS, 
  INITIAL_DOCUMENT_REQUESTS, 
  INITIAL_INCIDENTS, 
  INITIAL_ANNOUNCEMENTS, 
  INITIAL_KNOWLEDGE_BASE, 
  INITIAL_AUDIT_LOGS,
  INITIAL_OFFICIALS,
  INITIAL_PRINT_REQUESTS,
  INITIAL_PERSONNEL,
  COURT_SLOTS,
  INITIAL_COURT_RESERVATIONS,
  INITIAL_COURT_CLOSURES
} from '../data/mockData';

/** Who Settings → Developer → "Switch who you are" signs you in as (demo mode only). */
export type DevPersona = 'guest' | 'resident_pending' | 'resident_rejected' | 'resident_verified' | 'staff_limited' | 'admin' | 'superadmin';
/** Screens Developer → "Switch who you are" can jump straight to. */
export type DevSituation = 'returned' | 'ready';

/** Settings → Developer actions (npm run dev only; undefined in the real app). Demo mode only. */
export interface DevActions {
  switchTo: (who: DevPersona) => void;
  situation: (kind: DevSituation) => void;
  /** Hundreds of requests, reports and residents, to see whether long lists stay fast and tidy. */
  fillBusy: () => void;
  /** Fourteen months of finished work, for the Trends page. */
  fillHistory: () => void;
  /** Long names, emoji and missing details, to find text that overflows. */
  addWorstCase: () => void;
  /** Everything back to the starting sample data. */
  resetData: () => void;
  /** A resident's request moves one step, or (staff) a new request comes in. */
  simulateActivity: () => void;
}

export interface ToastMessage {
  id: string;
  title: string;
  description: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

interface BarangayContextType {
  // Authentication / Role
  isAuthenticated: boolean;
  setIsAuthenticated: (val: boolean) => void;
  currentRole: UserRole;
  currentUser: UserProfile;
  switchUserRole: (role: UserRole) => void;

  /** True when connected to Supabase (frontend/.env.local has keys); false means demo data and no sign-in. */
  usingSupabase: boolean;
  /** Real sign-in. Returns an error message to show, or null when signed in. */
  signIn: (email: string, password: string, remember: boolean) => Promise<string | null>;
  /** Real sign-up. The account starts 'pending' until staff verify the person. */
  signUp: (data: SignUpData) => Promise<{ error?: string; field?: 'email'; needsEmailConfirm?: boolean }>;
  /** Password reset: email a link; opening it sets passwordRecovery, then saving the new password signs them in. */
  sendResetLink: (email: string) => Promise<string | null>;
  passwordRecovery: boolean;
  /** A saved sign-in is being restored after a refresh: show a loading screen, not the welcome page. */
  restoringSession: boolean;
  setNewPassword: (password: string) => Promise<string | null>;
  /** Leave the "Choose a new password" screen without saving (signs the reset session out). */
  cancelPasswordRecovery: () => void;

  // Navigation
  activeTab: string;
  setActiveTab: (tab: string) => void;

  // Accessibility
  largeTextMode: boolean;
  setLargeTextMode: (val: boolean | ((prev: boolean) => boolean)) => void;

  /** Development only: made-up records on or off. */
  sampleData: boolean;
  setSampleData: (on: boolean) => void;
  /** Settings → Developer actions; undefined in the real app. */
  devActions?: DevActions;

  // Data
  services: ServiceItem[];
  residents: Resident[];
  households: Household[];
  duplicateFlags: DuplicateRecordFlag[];
  officials: Official[];
  documentRequests: DocumentRequest[];
  incidents: IncidentReport[];
  appointments: Appointment[];
  announcements: Announcement[];
  auditLogs: AuditLog[];
  knowledgeBase: KnowledgeBaseItem[];

  // Interactive Operations
  /** `files.validId`: the ID photo, uploaded with the request (connected only). */
  /** `onResult` hears whether the database accepted it (true right away in demo mode). */
  createDocumentRequest: (data: Partial<DocumentRequest>, files?: { validId?: File | null }, onResult?: (saved: DocumentRequest | null) => void) => DocumentRequest;
  updateDocumentRequestStatus: (id: string, status: RequestStatus, staffNotes?: string, rejectionReason?: string) => void;
  assignDocumentRequest: (id: string, staffName: string) => void;
  /** Staff: confirm or decline an emergency, or mark a pregnant resident (lib/priority.ts). */
  setRequestPriority: (id: string, changes: { emergency?: DocumentRequest['emergency']; isPregnant?: boolean }) => void;
  /** How much each priority reason counts (Table 3.8). */
  priorityWeights: Weights;
  /** Staff with "management" access: change the weights. */
  savePriorityWeights: (weights: Weights) => void;
  /** Words that make a report urgent or high (migrations/015). Everyone reads; management edits. */
  reportKeywords: Keyword[];
  saveReportKeywords: (keywords: Keyword[]) => void;
  /** Who handles each kind of report (migrations/016, Table 3.9). Staff read; management edits. */
  reportRoles: RoleMap;
  /** Open reports counted as a full caseload (C in the load score). */
  fullCaseload: number;
  saveReportRoles: (roles: RoleMap, caseload: number) => void;
  /** Barangay programs and their eligibility rules (migrations/017). Staff with resident access. */
  programs: Program[];
  addProgram: (data: Omit<Program, 'id'>) => Program;
  updateProgram: (id: string, updates: Partial<Program>) => void;
  removeProgram: (id: string) => void;
  /** An eligibility list was exported (recorded in the audit log). */
  noteProgramExport: (program: Program, households: number) => void;
  /** Household profile fields used for eligibility (income bracket, 4Ps). */
  updateHousehold: (id: string, updates: { monthlyIncomeBracket?: string; is4PsBeneficiary?: boolean }) => void;
  /** A resident with no household record (e.g. verified from a sign-up): make one with them as head. */
  startHousehold: (residentId: string) => void;
  /** Resident fixes a request that staff returned, and sends it again for checking. */
  resubmitDocumentRequest: (id: string, changes: { purpose?: string; contactNumber?: string; appointmentDate?: string; newIdFileName?: string; note?: string }, newIdFile?: File | null) => void;
  /** Active staff who have access to one area (e.g. only staff who handle documents). */
  staffFor: (area: AccessArea) => string[];
  personnel: Personnel[];
  /** `options.invite`: make an invite link as soon as the staff row is saved (connected only). */
  addPersonnel: (data: Omit<Personnel, 'id' | 'addedOn' | 'lastActive'>, options?: { invite?: boolean }) => Personnel;
  /** Invite links made during this visit, by staff id. */
  staffInvites: Record<string, StaffInvite>;
  /** Make a new invite link for a staff member who has no account yet (replaces an unused one). */
  createStaffInvite: (id: string) => Promise<StaffInvite | null>;
  updatePersonnel: (id: string, updates: Partial<Personnel>) => void;
  /** Connected: link a staff row to the app account that has its email (after they sign up). */
  linkPersonnelAccount: (id: string) => void;
  /** Connected staff: the areas the signed-in staff member may open; null means all of them. */
  myAccess: AccessArea[] | null;
  
  
  createIncidentReport: (data: Partial<IncidentReport>, files?: File[], onResult?: (saved: IncidentReport | null) => void) => IncidentReport;
  updateIncidentReportStatus: (id: string, status: IncidentStatus, note: string, assignedTo?: string, assignment?: Assignment) => void;
  setIncidentInternalNote: (id: string, note: string) => void;
  
  registerResident: (data: Omit<Resident, 'id' | 'residentNumber' | 'registeredDate'>) => Resident;
  /** Read the resident records again (e.g. after Accounts made a new one). */
  reloadResidents: () => void;
  /** Re-fetch requests, public data, and residents from Supabase (e.g. pull-to-refresh). */
  refreshData: () => void;
  updateResident: (id: string, updates: Partial<Resident>) => void;
  addService: (data: Omit<ServiceItem, 'id'>) => ServiceItem;
  updateService: (id: string, updates: Partial<ServiceItem>) => void;
  recordResidentAccess: (id: string) => void;
  resolveDuplicateFlag: (flagId: string, resolution: 'merge' | 'keep_separate' | 'false_positive', notes: string) => void;
  /** Staff: compare every resident record and flag pairs that may be the same person. Returns how many new. */
  scanDuplicates: () => number;
  
  addKnowledgeItem: (item: Omit<KnowledgeBaseItem, 'id' | 'lastUpdated'>) => void;
  updateKnowledgeItem: (id: string, updates: Partial<KnowledgeBaseItem>) => void;
  removeKnowledgeItem: (id: string) => void;
  
  bookAppointment: (data: Omit<Appointment, 'id' | 'referenceNumber'>, onResult?: (saved: Appointment | null) => void) => Appointment;
  /** Staff (Admin → Hall visits): mark a visit done, or cancel it. */
  updateAppointmentStatus: (id: string, status: Appointment['status']) => void;

  // Printing
  printRequests: PrintRequest[];
  createPrintRequest: (data: Omit<PrintRequest, 'id' | 'referenceNumber' | 'status' | 'submittedAt'>, file?: File | null, onResult?: (saved: PrintRequest | null) => void) => PrintRequest;
  updatePrintRequestStatus: (id: string, status: PrintStatus, notes?: string) => void;

  // Court reservation
  courtSlots: CourtSlot[];
  courtReservations: CourtReservation[];
  courtClosures: CourtClosure[];
  createCourtReservation: (data: Pick<CourtReservation, 'date' | 'slotId' | 'activity'>, onResult?: (saved: CourtReservation | null) => void) => CourtReservation;
  updateCourtReservationStatus: (id: string, status: CourtReservationStatus, notes?: string) => void;
  closeCourtDate: (date: string, reason: string) => void;
  reopenCourtDate: (date: string) => void;

  // Resident account
  readNotificationIds: string[];
  /** Write an entry to the audit log (e.g. a report was exported). */
  logAudit: (action: string, category: 'Records' | 'Documents' | 'Queue' | 'Security' | 'Configuration', details: string) => void;
  markNotificationsRead: (ids: string[]) => void;
  updateResidentContact: (residentId: string, contact: { contactNumber: string; email?: string }) => void;
  createAnnouncement: (data: Partial<Announcement>) => void;

  updateOfficial: (id: string, updates: Partial<Official>) => void;
  addOfficial: (data: Omit<Official, 'id'>) => Official;

  // Certificate viewer (opened from resident and admin screens)
  selectedDocumentForPrint: DocumentRequest | null;
  setSelectedDocumentForPrint: (doc: DocumentRequest | null) => void;

  // Toast Alerts
  toasts: ToastMessage[];
  addToast: (title: string, description: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  removeToast: (id: string) => void;
}

export interface SignUpData {
  name: string;
  email: string;
  mobile: string;
  address: string;
  password: string;
  idFile: File | null;
}

const BarangayContext = createContext<BarangayContextType | undefined>(undefined);

const ROLE_PROFILES: Record<UserRole, UserProfile> = {
  citizen: {
    id: 'user-maria',
    name: 'Maria Corazon Santos',
    role: 'citizen',
    roleTitle: 'Resident / Citizen (Purok 2)',
    email: 'maria.santos@email.ph',
    residentId: 'res-001',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80'
  },
  guest: {
    id: 'user-guest',
    name: 'Public Guest',
    role: 'guest',
    roleTitle: 'Unregistered Guest / Non-Resident',
    email: 'guest@public.web'
  },
  // Made-up staff for demo mode (Developer → Who you are). Not accounts: nobody can sign in as them.
  // Admin: runs the barangay's work (requests, records, reports) but not user accounts.
  admin: {
    id: 'user-admin',
    name: 'Juan Carlos T. Ramos',
    role: 'admin',
    roleTitle: 'Administrator · Barangay Secretary',
    email: 'juan.ramos@example.com'
  },
  // Super admin: everything an admin does, plus user accounts and permissions.
  superadmin: {
    id: 'user-superadmin',
    name: 'Roberto V. Gomez',
    role: 'superadmin',
    roleTitle: 'Super administrator · Punong Barangay',
    email: 'roberto.gomez@example.com'
  }
};

/** Development only: whether the app shows made-up records (on unless turned off). */
const SAMPLE_DATA_KEY = 'ekapitan:dev-sample-data';
const savedSampleData = () => {
  if (!import.meta.env.DEV) return true; // the real app keeps today's behaviour until a backend replaces it
  try {
    return localStorage.getItem(SAMPLE_DATA_KEY) !== 'off';
  } catch {
    return true;
  }
};

/** The n-th weekday from today (0 = today if it's a weekday), as YYYY-MM-DD. Keeps the demo visits upcoming. */
const weekdayFromToday = (n: number) => {
  const d = new Date();
  let left = n;
  while (d.getDay() === 0 || d.getDay() === 6 || left > 0) {
    if (d.getDay() !== 0 && d.getDay() !== 6) left -= 1;
    d.setDate(d.getDate() + 1);
  }
  return d.toLocaleDateString('en-CA');
};

const SAMPLE_APPOINTMENTS: Appointment[] = [
  { id: 'apt-002', residentName: 'Maria Corazon Santos', residentId: 'res-001', contactNumber: '0917-555-0123', serviceTitle: 'Barangay Clearance', date: weekdayFromToday(0), timeSlot: '08:30 AM - 09:30 AM', status: 'confirmed', referenceNumber: 'APT-2026-0051' },
  { id: 'apt-003', residentName: 'Juan Paolo Mendoza', residentId: 'res-004', contactNumber: '0920-111-2233', serviceTitle: 'Certificate of Indigency', date: weekdayFromToday(0), timeSlot: '10:30 AM - 11:30 AM', status: 'confirmed', referenceNumber: 'APT-2026-0052' },
  { id: 'apt-004', residentName: 'Theresa Bernardo Lim', residentId: 'res-005', contactNumber: '0918-333-4455', serviceTitle: 'Lupon / Barangay mediation desk', date: weekdayFromToday(1), timeSlot: '01:30 PM - 02:30 PM', status: 'confirmed', referenceNumber: 'APT-2026-0053' },
  {
    id: 'apt-001',
    residentName: 'Eduardo Villanueva Reyes Sr.',
    residentId: 'res-003',
    contactNumber: '0918-222-4411',
    serviceTitle: 'Certificate of Residency',
    date: '2026-09-10',
    timeSlot: '09:00 AM - 10:00 AM',
    status: 'confirmed',
    referenceNumber: 'APT-2026-0044',
  },
];

/** A flag for review: `source` is archived if staff merge, `kept` stays. */
const flagFor = (source: Resident, kept: Resident, match: Match, id: string): DuplicateRecordFlag => ({
  id,
  sourceResidentId: source.id,
  matchedResidentId: kept.id,
  matchScore: Math.round(match.score * 100),
  matchingFields: match.fields,
  status: 'pending_review',
  detectedDate: new Date().toISOString(),
});

export const BarangayProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticatedState] = useState<boolean>(false);
  const [currentRole, setCurrentRole] = useState<UserRole>('citizen');
  const [currentUser, setCurrentUser] = useState<UserProfile>(ROLE_PROFILES.citizen);
  const [activeTab, setActiveTab] = useState<string>('home');
  // Starts from the Settings page's saved text size, so Large text survives a reload.
  const [largeTextMode, setLargeTextMode] = useState<boolean>(savedTextSizeIsLarge);

  // Development only: sample data on or off (Display & language → Developer). Off empties
  // everything a resident creates, to see the app as a brand-new resident would.
  const [sampleData, setSampleDataState] = useState<boolean>(savedSampleData);
  const sample = <T,>(rows: T[]): T[] => (sampleData ? rows : []);

  // Data states
  const [services, setServices] = useState<ServiceItem[]>(usingSupabase ? [] : INITIAL_SERVICES);
  // Connected: loaded from Supabase after sign-in (staff see everyone, a resident only themselves).
  const [residents, setResidents] = useState<Resident[]>(usingSupabase ? [] : INITIAL_RESIDENTS);
  const [households, setHouseholds] = useState<Household[]>(usingSupabase ? [] : INITIAL_HOUSEHOLDS);
  // Duplicate warnings have no table yet: connected, they are found when a resident is added and kept for this visit.
  // Demo: the sample records are checked the same way as real ones.
  const [duplicateFlags, setDuplicateFlags] = useState<DuplicateRecordFlag[]>(() =>
    usingSupabase ? [] : scanAll(INITIAL_RESIDENTS).map(({ a, b, match }) => flagFor(...orderPair(a, b), match, 'demo-dup-' + a.id + b.id)),
  );
  const [officials, setOfficials] = useState<Official[]>(usingSupabase ? [] : INITIAL_OFFICIALS);
  const [documentRequests, setDocumentRequests] = useState<DocumentRequest[]>(() => (usingSupabase ? [] : sample(INITIAL_DOCUMENT_REQUESTS)));
  // Demo: sample documents that are already approved get their hash, issued the day they were last updated.
  useEffect(() => {
    if (usingSupabase) return;
    let cancelled = false;
    Promise.all(
      documentRequests
        .filter((d) => ISSUED.includes(d.status) && !d.documentHash)
        .map(async (d) => {
          const day = /^\d{4}-\d{2}-\d{2}/.test(d.updatedAt) ? d.updatedAt.slice(0, 10) : null;
          const parsed = new Date(d.updatedAt);
          const issuedAt = day ? `${day}T09:00:00+08:00` : Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
          return { id: d.id, issuedAt, hash: await documentHash(d, issuedAt) };
        }),
    ).then((done) => {
      if (cancelled || !done.length) return;
      setDocumentRequests((prev) => prev.map((r) => {
        const x = done.find((h) => h.id === r.id);
        return x ? { ...r, issuedAt: x.issuedAt, documentHash: x.hash } : r;
      }));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [incidents, setIncidents] = useState<IncidentReport[]>(() => (usingSupabase ? [] : sample(INITIAL_INCIDENTS)));
  const [appointments, setAppointments] = useState<Appointment[]>(() => (usingSupabase ? [] : sample(SAMPLE_APPOINTMENTS)));
  const [priorityWeights, setPriorityWeights] = useState<Weights>(DEFAULT_WEIGHTS);
  const [reportKeywords, setReportKeywords] = useState<Keyword[]>(DEFAULT_KEYWORDS);
  const [reportRoles, setReportRoles] = useState<RoleMap>(DEFAULT_ROLE_MAP);
  const [fullCaseload, setFullCaseload] = useState(FULL_CASELOAD);
  const [programs, setPrograms] = useState<Program[]>(() =>
    usingSupabase ? [] : SAMPLE_PROGRAMS.map((p, i) => ({ ...p, id: `prog-${i + 1}` })),
  );
  /** Connected: true once migrations/016 has run (its table answered). Demo: always. */
  const [assignmentReady, setAssignmentReady] = useState(!usingSupabase);
  const [printRequests, setPrintRequests] = useState<PrintRequest[]>(() => (usingSupabase ? [] : sample(INITIAL_PRINT_REQUESTS)));
  const [courtSlots, setCourtSlots] = useState<CourtSlot[]>(usingSupabase ? [] : COURT_SLOTS);
  const [courtReservations, setCourtReservations] = useState<CourtReservation[]>(() => (usingSupabase ? [] : sample(INITIAL_COURT_RESERVATIONS)));
  const [courtClosures, setCourtClosures] = useState<CourtClosure[]>(usingSupabase ? [] : INITIAL_COURT_CLOSURES);
  const [personnel, setPersonnel] = useState<Personnel[]>(usingSupabase ? [] : INITIAL_PERSONNEL);
  /** Connected staff: the areas the signed-in staff member may open (null = everything / not loaded). */
  const [myAccess, setMyAccess] = useState<AccessArea[] | null>(null);
  const [staffInvites, setStaffInvites] = useState<Record<string, StaffInvite>>({});
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>(() => (usingSupabase ? [] : sample(INITIAL_ANNOUNCEMENTS)));
  // Connected: loaded from Supabase for staff with "reports" access (others get none).
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(usingSupabase ? [] : INITIAL_AUDIT_LOGS);
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseItem[]>(usingSupabase ? [] : INITIAL_KNOWLEDGE_BASE);

  // Certificate viewer
  const [selectedDocumentForPrint, setSelectedDocumentForPrint] = useState<DocumentRequest | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (title: string, description: string, type: 'success' | 'info' | 'warning' | 'error' = 'info') => {
    const id = 'toast-' + Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, title, description, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const setSampleData = (on: boolean) => {
    if (!import.meta.env.DEV) return;
    try {
      localStorage.setItem(SAMPLE_DATA_KEY, on ? 'on' : 'off');
    } catch {
      /* lasts for this visit */
    }
    const pick = <T,>(rows: T[]): T[] => (on ? rows : []);
    setSampleDataState(on);
    if (!usingSupabase) {
      // Connected, these are real requests from the database and stay.
      setDocumentRequests(pick(INITIAL_DOCUMENT_REQUESTS));
      setIncidents(pick(INITIAL_INCIDENTS));
      setAppointments(pick(SAMPLE_APPOINTMENTS));
      setPrintRequests(pick(INITIAL_PRINT_REQUESTS));
      setCourtReservations(pick(INITIAL_COURT_RESERVATIONS));
    }
    if (!usingSupabase) setAnnouncements(pick(INITIAL_ANNOUNCEMENTS)); // real announcements stay
    setReadNotificationIds([]);
    addToast(on ? 'Sample data on' : 'Sample data off', on ? 'Showing made-up records.' : 'Showing an empty, new account.', 'info');
  };

  /* ---------- Settings → Developer (npm run dev, demo mode) ---------- */
  const devActions: DevActions | undefined = !import.meta.env.DEV
    ? undefined
    : (() => {
        const demoOnly = () => {
          if (!usingSupabase) return true;
          addToast('Demo mode only', 'Connected to the database, this would change real records.', 'warning');
          return false;
        };
        const now = () => new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        const signInAs = (role: UserRole, patch: Partial<UserProfile> = {}, access: AccessArea[] | null = null) => {
          switchUserRole(role);
          setCurrentUser({ ...ROLE_PROFILES[role], ...patch });
          setMyAccess(access);
          setIsAuthenticatedState(true);
        };
        /** The signed-in resident's newest document request (one is made from the samples if they have none). */
        const myRequest = (change: Partial<DocumentRequest>) => {
          const me = ROLE_PROFILES.citizen.residentId!;
          setDocumentRequests((prev) => {
            const mine = prev.find((r) => r.residentId === me);
            if (mine) return prev.map((r) => (r.id === mine.id ? { ...r, ...change, updatedAt: now() } : r));
            const made: DocumentRequest = { ...INITIAL_DOCUMENT_REQUESTS[0], id: 'req-dev-' + Date.now(), residentId: me, residentName: ROLE_PROFILES.citizen.name, ...change, updatedAt: now() };
            return [made, ...prev];
          });
        };
        return {
          switchTo: (who) => {
            if (!demoOnly()) return;
            const at = new Date().toISOString();
            if (who === 'guest') signInAs('guest');
            else if (who === 'resident_pending') signInAs('citizen', { accountStatus: 'pending' });
            else if (who === 'resident_rejected') signInAs('citizen', { accountStatus: 'rejected', rejectionReason: 'The ID photo is blurry. Upload a clearer one.' });
            else if (who === 'resident_verified') signInAs('citizen', { accountStatus: 'verified', verifiedAt: at });
            else if (who === 'staff_limited') signInAs('admin', { roleTitle: 'Staff · Documents and printing only' }, ['documents', 'printing']);
            else signInAs(who);
          },
          situation: (kind) => {
            if (!demoOnly()) return;
            if (currentRole !== 'citizen') signInAs('citizen', { accountStatus: 'verified', verifiedAt: new Date().toISOString() });
            myRequest(
              kind === 'returned'
                ? { status: 'returned', staffNotes: 'The ID photo is blurry. Please send a clearer photo of your ID.' }
                : { status: 'ready_for_release', staffNotes: undefined },
            );
            setActiveTab('tracking');
          },
          fillBusy: () => {
            if (!demoOnly()) return;
            void import('../data/devData').then((m) => {
              const d = m.busyBarangay();
              setResidents((prev) => [...prev, ...d.residents]);
              setDocumentRequests((prev) => [...prev, ...d.documentRequests]);
              setIncidents((prev) => [...prev, ...d.incidents]);
              setPrintRequests((prev) => [...prev, ...d.printRequests]);
              setAnnouncements((prev) => [...prev, ...d.announcements]);
              addToast('Busy barangay', `Added ${d.residents.length} residents and ${d.documentRequests.length + d.incidents.length + d.printRequests.length} requests.`, 'info');
            });
          },
          fillHistory: () => {
            if (!demoOnly()) return;
            void import('../data/devData').then((m) => {
              const d = m.yearOfHistory();
              setDocumentRequests((prev) => [...prev, ...d.documentRequests]);
              setIncidents((prev) => [...prev, ...d.incidents]);
              setAppointments((prev) => [...prev, ...d.appointments]);
              addToast('A year of history', `Added ${d.documentRequests.length} documents, ${d.incidents.length} reports and ${d.appointments.length} hall visits from the past 14 months.`, 'info');
            });
          },
          addWorstCase: () => {
            if (!demoOnly()) return;
            void import('../data/devData').then((m) => {
              const d = m.worstCase(ROLE_PROFILES.citizen.residentId!);
              setResidents((prev) => [...d.residents, ...prev]);
              setDocumentRequests((prev) => [...d.documentRequests, ...prev]);
              setIncidents((prev) => [...d.incidents, ...prev]);
              setAnnouncements((prev) => [...d.announcements, ...prev]);
              addToast('Worst-case data added', 'Long names, emoji and missing details are at the top of each list.', 'info');
            });
          },
          resetData: () => {
            if (!demoOnly()) return;
            setResidents(INITIAL_RESIDENTS);
            setSampleData(true);
          },
          simulateActivity: () => {
            if (!demoOnly()) return;
            if (currentRole === 'citizen') {
              const order: RequestStatus[] = ['submitted', 'under_review', 'approved', 'ready_for_release', 'completed'];
              const mine = documentRequests.find((r) => r.residentId === currentUser.residentId && order.indexOf(r.status) >= 0 && r.status !== 'completed');
              if (!mine) {
                myRequest({ status: 'under_review' });
                addToast('Pretend update sent', 'One of your requests is now being checked. See the bell.', 'info');
                return;
              }
              const next = order[order.indexOf(mine.status) + 1];
              setDocumentRequests((prev) => prev.map((r) => (r.id === mine.id ? { ...r, status: next, updatedAt: now() } : r)));
              addToast('Pretend update sent', `${mine.referenceNumber} moved to the next step. See the bell.`, 'info');
            } else if (currentRole === 'admin' || currentRole === 'superadmin') {
              const who = INITIAL_RESIDENTS[Math.floor(Math.random() * INITIAL_RESIDENTS.length)];
              const made: DocumentRequest = {
                ...INITIAL_DOCUMENT_REQUESTS[0],
                id: 'req-dev-' + Date.now(),
                referenceNumber: `REQ-2026-${Math.floor(1000 + Math.random() * 9000)}`,
                residentId: who.id,
                residentName: `${who.firstName} ${who.lastName}`,
                status: 'submitted',
                submittedAt: now(),
                updatedAt: now(),
              };
              setDocumentRequests((prev) => [made, ...prev]);
              addToast('Pretend request sent', `${made.residentName} asked for a ${made.documentTitle}. See the bell.`, 'info');
            } else {
              addToast('Nothing to notify', 'Switch to a resident or staff member first.', 'info');
            }
          },
        };
      })();

  const logAudit = (action: string, category: 'Records' | 'Documents' | 'Queue' | 'Security' | 'Configuration', details: string) => {
    // Connected: only staff actions go in the log (residents' requests already record who sent what).
    const staff = currentRole === 'admin' || currentRole === 'superadmin';
    if (usingSupabase && !staff) return;
    const newLog: AuditLog = {
      id: usingSupabase ? crypto.randomUUID() : 'log-' + Date.now(),
      timestamp: usingSupabase ? new Date().toISOString() : new Date().toLocaleString('en-US', { hour12: false }),
      userName: currentUser.name,
      userRole: currentUser.roleTitle,
      action,
      category,
      details,
      ipAddress: usingSupabase ? undefined : '192.168.1.45 (Local Node)'
    };
    setAuditLogs((prev) => [newLog, ...prev]);
    // The database records the real account and time with it (migrations/009_audit_log.sql).
    if (usingSupabase) void writeAudit(newLog);
  };

  /* ---------- Sign-in (Supabase). Without keys nobody can sign in; Developer → Who you are switches people in demo mode. ---------- */
  // Who is signed in, so a repeated sign-in event (e.g. returning to the tab) doesn't reset the page.
  const signedInId = useRef<string | null>(null);
  // While true, a sign-in event doesn't enter the app yet (sign-up thank-you screen, password reset).
  const holdAuth = useRef(openedFromResetLink);
  // Opened from the reset email: show "Choose a new password" instead of entering the app.
  const [passwordRecovery, setPasswordRecovery] = useState(openedFromResetLink);

  /** Signing out (every Sign out button calls this with false) also ends the Supabase session. */
  const setIsAuthenticated = (val: boolean) => {
    if (!val && supabase && signedInId.current) {
      signedInId.current = null;
      void supabase.auth.signOut({ scope: 'local' }).then(({ error }) => {
        if (error) addToast('Signed out here', 'The server couldn’t be reached.', 'info');
      });
    }
    setIsAuthenticatedState(val);
  };

  const loadProfile = async (user: User): Promise<UserProfile> => {
    // Tries three times; if the account still can't be read, sign-in stops with a message
    // (guessing "resident, pending" would show staff the wrong portal).
    let data: Record<string, any> | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (let attempt = 0; ; attempt++) {
      const res = await supabase!
        .from('profiles')
        // All columns, so sign-in keeps working on a database that hasn't run the newest migration yet.
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (!res.error) {
        data = res.data;
        break;
      }
      if (attempt >= 2) throw new Error(res.error.message);
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
    return {
      id: user.id,
      name: data?.full_name || user.email || 'Resident',
      role: (data?.role ?? 'citizen') as UserRole,
      roleTitle: data?.role_title ?? 'Resident',
      email: data?.email ?? user.email ?? '',
      residentId: data?.resident_id ?? undefined,
      mobile: data?.mobile ?? '',
      accountStatus: data?.verification_status ?? 'pending',
      rejectionReason: data?.rejection_reason ?? undefined,
      verifiedAt: data?.verified_at ?? undefined,
    };
  };

  const enterAs = (profile: UserProfile, welcome: boolean) => {
    signedInId.current = profile.id;
    setCurrentRole(profile.role);
    setCurrentUser(profile);
    setActiveTab(profile.role === 'citizen' ? 'home' : 'admin_overview');
    setIsAuthenticatedState(true);
    if (welcome) addToast(`Welcome, ${profile.name.split(' ')[0]}`, `Signed in as ${profile.roleTitle}.`, 'info');
  };

  // Restore the session on page load, and follow sign-in / sign-out events.
  const [restoringSession, setRestoringSession] = useState(() => hasSavedSession() && !openedFromResetLink);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    // Never leave someone on the loading screen: after 10 seconds, show the welcome page.
    const giveUp = setTimeout(() => setRestoringSession(false), 10_000);
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        signedInId.current = null;
        setIsAuthenticatedState(false);
        setRestoringSession(false);
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        holdAuth.current = true;
        setPasswordRecovery(true);
        setRestoringSession(false);
        return;
      }
      if ((event === 'INITIAL_SESSION' || event === 'SIGNED_IN') && session && !holdAuth.current && signedInId.current !== session.user.id) {
        // Load the profile outside this callback; Supabase advises against awaiting its calls in here.
        setTimeout(async () => {
          try {
            if (active && !holdAuth.current) enterAs(await loadProfile(session.user), event === 'SIGNED_IN');
          } catch {
            addToast('Couldn’t open your account', 'Check your connection, then sign in again.', 'error');
            signedInId.current = null;
            void supabase!.auth.signOut({ scope: 'local' });
          } finally {
            setRestoringSession(false);
          }
        }, 0);
        return;
      }
      if (event === 'INITIAL_SESSION') setRestoringSession(false); // no saved session after all (expired)
    });
    return () => {
      active = false;
      clearTimeout(giveUp);
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Staff (Admin → Users & permissions) ---------- */
  useEffect(() => {
    if (!supabase) return;
    const staff = isAuthenticated && (currentRole === 'admin' || currentRole === 'superadmin');
    if (!staff) {
      setPersonnel([]);
      setMyAccess(null);
      return;
    }
    let cancelled = false;
    // Until an admin's access has loaded, show nothing they might not be allowed to open.
    if (currentRole !== 'superadmin') setMyAccess([]);
    Promise.all([loadPersonnel(currentRole === 'superadmin'), currentRole === 'superadmin' ? Promise.resolve(null) : loadMyAccess(currentUser.id)]).then(
      ([list, access]) => {
        if (cancelled) return;
        setPersonnel(list);
        setMyAccess(access);
      },
      () => {
        if (!cancelled) addToast('Couldn’t load the staff list', 'Check your connection, then refresh.', 'error');
      },
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, currentRole, currentUser.id]);

  /* ---------- Resident records from Supabase ---------- */
  const [residentsVersion, setResidentsVersion] = useState(0);
  const reloadResidents = () => setResidentsVersion((v) => v + 1);
  useEffect(() => {
    if (!supabase) return;
    if (!isAuthenticated || currentRole === 'guest') {
      setResidents([]);
      setHouseholds([]);
      return;
    }
    let cancelled = false;
    loadResidents().then(
      (d) => {
        if (cancelled) return;
        setResidents(d.residents);
        setHouseholds(d.households);
        if (currentRole === 'admin' || currentRole === 'superadmin') {
          loadDuplicateFlags().then((flags) => {
            if (!cancelled) setDuplicateFlags(flags);
          });
        }
      },
      () => {
        if (!cancelled) addToast('Couldn’t load resident records', 'Check your connection, then refresh.', 'error');
      },
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, currentUser.id, currentRole, residentsVersion]);

  /* ---------- Requests from Supabase (documents, reports, printing, court, hall visits) ---------- */
  const [requestsVersion, setRequestsVersion] = useState(0);
  const [publicVersion, setPublicVersion] = useState(0);
  const refreshData = () => {
    setRequestsVersion((v) => v + 1);
    setPublicVersion((v) => v + 1);
    setResidentsVersion((v) => v + 1);
  };
  /** How many new requests are still being sent (uploads included). */
  const sendingRef = useRef(0);
  useEffect(() => {
    if (!supabase) return;
    if (!isAuthenticated || currentRole === 'guest') {
      // Guests only see the reports they file during this visit.
      setDocumentRequests([]);
      setPrintRequests([]);
      setCourtReservations([]);
      setAppointments([]);
      if (!isAuthenticated) setIncidents([]);
      return;
    }
    let cancelled = false;
    loadRequests(currentRole === 'admin' || currentRole === 'superadmin').then(
      (d) => {
        if (cancelled) return;
        if (sendingRef.current > 0) {
          // Something is still being saved: try again shortly, so a live update isn't lost.
          setTimeout(() => setRequestsVersion((v) => v + 1), 3000);
          return;
        }
        setDocumentRequests(d.documentRequests);
        setIncidents(d.incidents);
        setPrintRequests(d.printRequests);
        setCourtReservations(d.courtReservations);
        setAppointments(d.appointments);
        if (d.failed.length) addToast('Some lists didn’t load', 'Refresh to try again.', 'warning');
      },
      () => {
        if (!cancelled) addToast('Couldn’t load requests', 'Check your connection, then refresh.', 'error');
      },
    );
    return () => {
      cancelled = true;
    };
    // A newly verified resident (now linked to a record) loads again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, currentUser.id, currentRole, currentUser.residentId, requestsVersion]);

  // Staff see new requests, and residents see what staff decided, without refreshing the page.
  // (Skipped while something is still being sent, so a "Saving…" request isn't replaced mid-way.)
  useEffect(() => {
    if (!supabase || !isAuthenticated || currentRole === 'guest') return;
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 20_000) return;
      last = Date.now();
      setRequestsVersion((v) => v + 1);
    };
    const timer = setInterval(() => {
      last = 0;
      refresh();
    }, 120_000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [isAuthenticated, currentRole]);

  /* ---------- Report screening (migrations/015, lib/screening.ts) ---------- */
  // The keyword lists: everyone, guests included (the report form shows hotlines for urgent words).
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    loadReportKeywords().then((k) => {
      if (!cancelled && k) setReportKeywords(k);
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // Who handles each kind of report: staff only (the table refuses everyone else).
  const isStaffRole = currentRole === 'admin' || currentRole === 'superadmin';
  useEffect(() => {
    if (!supabase || !isAuthenticated || !isStaffRole) return;
    let cancelled = false;
    loadReportRoles().then((loaded) => {
      if (cancelled || !loaded) return;
      setReportRoles(loaded.roles);
      setFullCaseload(loaded.caseload);
      setAssignmentReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isStaffRole]);

  /* ---------- Eligibility programs (migrations/017, lib/eligibility.ts) ---------- */
  useEffect(() => {
    if (!supabase || !isAuthenticated || !isStaffRole) return;
    let cancelled = false;
    loadPrograms().then((loaded) => {
      if (!cancelled && loaded) setPrograms(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isStaffRole]);

  const addProgram = (data: Omit<Program, 'id'>) => {
    const program: Program = { ...data, id: crypto.randomUUID(), updatedAt: new Date().toISOString() };
    setPrograms((prev) => [program, ...prev]);
    persist('The program', () => supabase!.from('programs').insert(toProgram(program)), () =>
      setPrograms((prev) => prev.filter((p) => p.id !== program.id)),
    );
    logAudit('Added Program', 'Configuration', `"${program.name}" added by ${currentUser.name}`);
    addToast('Program added', 'The list of eligible households is ready to check.', 'success');
    return program;
  };

  const updateProgram = (id: string, updates: Partial<Program>) => {
    const before = programs.find((p) => p.id === id);
    setPrograms((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p)));
    persist(
      'The program',
      async () => {
        const res = await supabase!.from('programs').update({ ...toProgram(updates), updated_at: new Date().toISOString() }).eq('id', id).select('id');
        if (res.error) return res;
        return res.data?.length ? { error: null } : { error: { message: 'permission denied for programs' } };
      },
      () => setPrograms((prev) => prev.map((p) => (p.id === id && before ? before : p))),
    );
    logAudit('Updated Program', 'Configuration', `"${updates.name ?? before?.name ?? id}" (${Object.keys(updates).join(', ')}) by ${currentUser.name}`);
    addToast('Program saved', 'The list now uses the new rules.', 'success');
  };

  const removeProgram = (id: string) => {
    const program = programs.find((p) => p.id === id);
    setPrograms((prev) => prev.filter((p) => p.id !== id));
    persist(
      'Removing the program',
      async () => {
        const res = await supabase!.from('programs').delete().eq('id', id).select('id');
        if (res.error) return res;
        return res.data?.length ? { error: null } : { error: { message: 'permission denied for programs' } };
      },
      () => program && setPrograms((prev) => [program, ...prev]),
    );
    logAudit('Removed Program', 'Configuration', `"${program?.name ?? id}" removed by ${currentUser.name}`);
    addToast('Program removed', program ? `“${program.name}” is gone.` : '', 'success');
  };

  const noteProgramExport = (program: Program, count: number) =>
    logAudit('Exported Eligibility List', 'Records', `"${program.name}": ${count} household${count === 1 ? '' : 's'}. Staff: ${currentUser.name}`);

  const updateHousehold = (id: string, updates: { monthlyIncomeBracket?: string; is4PsBeneficiary?: boolean }) => {
    const before = households.find((h) => h.id === id);
    setHouseholds((prev) => prev.map((h) => (h.id === id ? { ...h, ...updates } : h)));
    const row: Record<string, unknown> = {};
    if (updates.monthlyIncomeBracket !== undefined) row.monthly_income_bracket = updates.monthlyIncomeBracket;
    if (updates.is4PsBeneficiary !== undefined) row.is_4ps_beneficiary = updates.is4PsBeneficiary;
    persist(
      'The household',
      async () => {
        const res = await supabase!.from('households').update(row).eq('id', id).select('id');
        if (res.error) return res;
        return res.data?.length ? { error: null } : { error: { message: 'permission denied for households' } };
      },
      () => setHouseholds((prev) => prev.map((h) => (h.id === id && before ? before : h))),
    );
    logAudit('Updated Household', 'Records', `${before?.householdNumber ?? id} (${Object.keys(updates).join(', ')}). Staff: ${currentUser.name}`);
    addToast('Household saved', before ? `${before.householdNumber} updated.` : '', 'success');
  };

  const startHousehold = (residentId: string) => {
    const r = residents.find((x) => x.id === residentId);
    if (!r) return;
    const before = { householdId: r.householdId, isHouseholdHead: r.isHouseholdHead };
    const id = usingSupabase ? crypto.randomUUID() : `hh-${Date.now()}`;
    const household: Household = {
      id,
      householdNumber: usingSupabase ? 'Saving…' : `HH-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      headName: [r.firstName, r.middleName, r.lastName, r.suffix].filter(Boolean).join(' '),
      headResidentId: r.id,
      purok: r.purok,
      address: r.address,
      memberCount: 1,
      monthlyIncomeBracket: '',
      is4PsBeneficiary: false,
    };
    setHouseholds((prev) => [...prev, household]);
    setResidents((prev) => prev.map((x) => (x.id === residentId ? { ...x, householdId: id, isHouseholdHead: true } : x)));
    persist(
      'The household',
      async () => {
        const hh = await supabase!
          .from('households')
          .insert({ id, purok: r.purok, address: r.address, head_resident_id: r.id })
          .select('household_number')
          .single();
        if (hh.error) return hh;
        setHouseholds((prev) => prev.map((h) => (h.id === id ? { ...h, householdNumber: hh.data.household_number } : h)));
        const res = await supabase!.from('residents').update({ household_id: id, is_household_head: true }).eq('id', residentId).select('id');
        if (res.error || !res.data?.length) {
          await supabase!.from('households').delete().eq('id', id); // don't leave an empty household behind
          return res.error ? res : { error: { message: 'permission denied for residents' } };
        }
        return { error: null };
      },
      () => {
        setHouseholds((prev) => prev.filter((h) => h.id !== id));
        setResidents((prev) => prev.map((x) => (x.id === residentId ? { ...x, ...before } : x)));
      },
    );
    logAudit('Started Household', 'Records', `${r.residentNumber} is now the head of a new household. Staff: ${currentUser.name}`);
    addToast('Household started', `${r.firstName} ${r.lastName} is its head. Add the income and 4Ps below.`, 'success');
  };

  const saveReportRoles = (roles: RoleMap, caseload: number) => {
    const before = reportRoles;
    const beforeCaseload = fullCaseload;
    setReportRoles(roles);
    setFullCaseload(caseload);
    persist(
      'Who handles each kind of report',
      async () => {
        const res = await supabase!
          .from('report_roles')
          .upsert(
            Object.entries(roles).map(([category, r]) => ({
              category,
              primary_roles: r.primary,
              related_roles: r.related,
              updated_at: new Date().toISOString(),
            })),
          )
          .select('category');
        if (res.error) return res;
        if (!res.data?.length) return { error: { message: 'permission denied for report_roles' } };
        if (caseload !== beforeCaseload) {
          const cs = await supabase!
            .from('assignment_settings')
            .update({ full_caseload: caseload, updated_at: new Date().toISOString() })
            .eq('id', true)
            .select('id');
          if (cs.error) return cs;
          if (!cs.data?.length) return { error: { message: 'permission denied for assignment_settings' } };
        }
        return { error: null };
      },
      () => {
        setReportRoles(before);
        setFullCaseload(beforeCaseload);
      },
      () => {
        const changed: string[] = (Object.keys(roles) as (keyof RoleMap)[]).filter((c) => JSON.stringify(roles[c]) !== JSON.stringify(before[c]));
        if (caseload !== beforeCaseload) changed.push(`full caseload ${beforeCaseload} → ${caseload}`);
        logAudit('Changed who handles reports', 'Records', changed.length ? `Changed: ${changed.join(', ')}` : 'No change');
        addToast('Saved', 'New suggestions use these roles.', 'success');
      },
    );
  };

  /*
   * Staff browsers screen new open reports a few at a time: the AI model suggests a category and
   * level (backend/screening.ts; the text is masked there) and TF-IDF finds a similar open report.
   * The database already set the keyword level when the report was filed, and it keeps the higher
   * of the two. If the AI model can't be reached, only the keyword level counts.
   */
  const latestIncidents = useRef(incidents);
  latestIncidents.current = incidents;
  const screeningIds = useRef(new Set<string>());
  const canScreen =
    isAuthenticated && (currentRole === 'admin' || currentRole === 'superadmin') && (myAccess === null || myAccess.includes('complaints'));
  useEffect(() => {
    if (!canScreen) return;
    // Demo: the keyword level the database would have set.
    if (!supabase && incidents.some((i) => !i.ruleUrgency)) {
      setIncidents((prev) =>
        prev.map((i) => {
          if (i.ruleUrgency) return i;
          const k = ruleUrgency(i.description, reportKeywords); // the reporter's words, like the database
          return { ...i, ruleUrgency: k.level, matchedKeywords: k.matched, urgency: higher(k.level, i.aiUrgency) };
        }),
      );
      return;
    }
    const since = Date.now() - 30 * 86_400_000;
    const todo = incidents
      .filter(
        (i) =>
          !i.screenedAt &&
          i.ruleUrgency && // connected: undefined until migration 015 runs
          i.status !== 'resolved' &&
          i.status !== 'dismissed' &&
          i.referenceNumber !== 'Saving…' &&
          (!supabase || new Date(i.submittedAt).getTime() >= since) &&
          !screeningIds.current.has(i.id),
      )
      .slice(0, 3);
    if (!todo.length) return;
    todo.forEach((i) => screeningIds.current.add(i.id));
    (async () => {
      for (const r of todo) {
        const ai = await fetch('/api/screen-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ report: { category: r.category, title: r.title, description: r.description, location: r.location } }),
        })
          .then((res) => (res.ok ? res.json() : null))
          .catch(() => null);
        const related = findRelated(r, latestIncidents.current);
        const patch = {
          aiCategory: ai?.available ? ai.category : undefined,
          aiUrgency: ai?.available ? ai.urgency : undefined,
          relatedReportId: related?.report.id,
          similarity: related?.similarity,
          screenedAt: new Date().toISOString(),
        };
        setIncidents((prev) => prev.map((i) => (i.id === r.id ? { ...i, ...patch, urgency: higher(i.ruleUrgency, patch.aiUrgency) } : i)));
        if (supabase) {
          const { error } = await supabase.from('incident_reports').update(toScreeningUpdate(patch)).eq('id', r.id);
          if (error) console.warn('Screening was not saved:', error.message);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incidents, canScreen]);

  const saveReportKeywords = (keywords: Keyword[]) => {
    const before = reportKeywords;
    const clean = [...new Map(keywords.map((k) => [k.phrase.trim().toLowerCase(), { ...k, phrase: k.phrase.trim().toLowerCase() }])).values()].filter(
      (k) => k.phrase.length >= 2,
    );
    setReportKeywords(clean);
    const removed = before.filter((b) => !clean.some((k) => k.phrase === b.phrase)).map((b) => b.phrase);
    persist(
      'The urgent words',
      async () => {
        if (removed.length) {
          const del = await supabase!.from('report_keywords').delete().in('phrase', removed);
          if (del.error) return del;
        }
        const up = await supabase!
          .from('report_keywords')
          .upsert(clean.map((k) => ({ phrase: k.phrase, level: k.level, updated_at: new Date().toISOString() })))
          .select('phrase');
        if (up.error) return up;
        if (!up.data?.length && clean.length) return { error: { message: 'permission denied for report_keywords' } };
        return { error: null };
      },
      () => setReportKeywords(before),
      () => {
        const added = clean.filter((k) => !before.some((b) => b.phrase === k.phrase && b.level === k.level)).map((k) => `${k.phrase} (${k.level})`);
        logAudit('Changed report keywords', 'Records', [added.length && `Added ${added.join(', ')}`, removed.length && `Removed ${removed.join(', ')}`].filter(Boolean).join('. ') || 'No change');
        addToast('Words saved', 'New reports are checked with them.', 'success');
      },
    );
  };

  /* ---------- Priority weights (staff; migrations/012). Until it is run, the defaults apply. ---------- */
  useEffect(() => {
    if (!supabase || !isAuthenticated || (currentRole !== 'admin' && currentRole !== 'superadmin')) return;
    let cancelled = false;
    supabase
      .from('priority_weights')
      .select('criterion, weight')
      .then(({ data, error }) => {
        if (cancelled || error || !data?.length) return;
        const w = { ...DEFAULT_WEIGHTS };
        data.forEach((r: { criterion: string; weight: number }) => {
          if (r.criterion in w) w[r.criterion as keyof Weights] = r.weight;
        });
        setPriorityWeights(w);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, currentRole, currentUser.id]);

  /* ---------- Audit log (staff with "reports" access can read it) ---------- */
  useEffect(() => {
    if (!supabase) return;
    if (!isAuthenticated || (currentRole !== 'admin' && currentRole !== 'superadmin')) {
      setAuditLogs([]);
      return;
    }
    let cancelled = false;
    loadAuditLogs().then(
      (logs) => !cancelled && setAuditLogs(logs),
      () => !cancelled && setAuditLogs([]),
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, currentRole, currentUser.id, requestsVersion]);

  /** Why a new request didn't go through, in words a resident understands. */
  const sendError = (message: string) => {
    const m = message.toLowerCase();
    if (m.includes('row-level security')) return 'Your account isn’t verified yet. Barangay staff need to check it first.';
    if (m.includes('court is closed') || m.includes('pick a weekday')) return message;
    if (m.includes('duplicate key') && m.includes('appointments')) return 'That time was just taken. Pick another one.';
    if (m.includes('uploaded') || m.includes('too big') || m.includes('use a photo')) return message;
    return friendlyDbError(message);
  };

  /**
   * Connected: send a new request. It shows right away (number "Saving…"); once the database
   * answers, the real reference number fills in. If it fails, it's removed and the resident is told why.
   */
  const sendNew = <T extends { id: string; referenceNumber: string }>(
    what: string,
    setList: React.Dispatch<React.SetStateAction<T[]>>,
    id: string,
    run: () => PromiseLike<{ data: unknown; error: { message: string } | null }>,
    fill: (data: any) => Partial<T>, // eslint-disable-line @typescript-eslint/no-explicit-any
    onSaved: (saved: Partial<T>) => void,
  ): Promise<Partial<T> | null> => {
    const fail = (message: string) => {
      setList((prev) => prev.filter((x) => x.id !== id));
      addToast(`${what} wasn’t sent`, sendError(message), 'error');
      return null;
    };
    sendingRef.current += 1;
    return Promise.resolve(run())
      .finally(() => {
        sendingRef.current -= 1;
      })
      .then(
        ({ data, error }) => {
          if (error || data == null) return fail(error?.message ?? '');
          const patch = fill(data);
          setList((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
          onSaved(patch);
          return patch;
        },
        (e: unknown) => fail(e instanceof Error ? e.message : String(e)),
      );
  };

  /* ---------- Public information from Supabase (services, officials, announcements, answers, court) ---------- */
  // Reload when someone signs in or out: staff also see services hidden from residents.
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    loadPublicData()
      .then((d) => {
        if (cancelled) return;
        setServices(d.services);
        setOfficials(d.officials);
        setAnnouncements(d.announcements);
        setKnowledgeBase(d.knowledgeBase);
        setCourtSlots(d.courtSlots);
        setCourtClosures(d.courtClosures);
      })
      .catch(() => {
        if (!cancelled) addToast('Couldn’t load barangay information', 'Check your connection, then refresh.', 'error');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, currentUser.id, publicVersion]);

  /* ---------- Live updates (Supabase Realtime, migrations/010_realtime.sql) ---------- */
  // The database tells the app when a table it may read changes; that part reloads about a second
  // later (several changes at once become one reload). The 2-minute refresh above stays as a backup.
  useEffect(() => {
    if (!supabase || !isAuthenticated || currentRole === 'guest') return;
    const db = supabase;
    const timers: Record<string, ReturnType<typeof setTimeout>> = {};
    const soon = (key: string, run: () => void) => {
      clearTimeout(timers[key]);
      timers[key] = setTimeout(run, 800);
    };
    const reloadRequests = () => soon('requests', () => setRequestsVersion((v) => v + 1));
    const channel = db.channel(`live-${currentUser.id}-${crypto.randomUUID()}`);
    const tables = ['document_requests', 'incident_reports', 'print_requests', 'court_reservations', 'appointments'];
    if (currentRole === 'admin' || currentRole === 'superadmin') tables.push('incident_report_notes');
    for (const table of tables)
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, reloadRequests);
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'court_closures' }, () =>
      soon('public', () => setPublicVersion((v) => v + 1)),
    );
    // Accounts: staff hear about sign-ups and checks (Admin → Accounts); a resident hears about their own.
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () =>
      soon('profiles', () => window.dispatchEvent(new Event('ekapitan:profiles-changed'))),
    );
    channel.subscribe();
    return () => {
      Object.values(timers).forEach(clearTimeout);
      void db.removeChannel(channel);
    };
  }, [isAuthenticated, currentRole, currentUser.id]);

  /**
   * Demo mode: a new item is "sent". Normally that's instant; with Developer → "Pretend something
   * went wrong" on, it waits like a real server and may fail (the item is removed, like connected).
   */
  const demoSend = <T extends { id: string }>(
    what: string,
    setList: React.Dispatch<React.SetStateAction<T[]>>,
    id: string,
    ok: () => void,
    onFail?: () => void,
  ) => {
    const trouble = devTrouble();
    if (!trouble) return ok();
    sendingRef.current += 1;
    setTimeout(() => {
      sendingRef.current -= 1;
      if (!trouble.error) return ok();
      setList((prev) => prev.filter((x) => x.id !== id));
      addToast(`${what} wasn’t sent`, sendError(trouble.error), 'error');
      onFail?.();
    }, trouble.delay);
  };

  /**
   * Save a change to Supabase. The screen updates right away; if saving fails, the change is
   * undone and staff are told why. In demo mode there is nothing to save.
   */
  /** Optional SMS: a quiet note when a text went out. Skipped texts are listed on the Text messages page. */
  const textedToast = (outcome: Promise<SmsOutcome>, ref: string, to?: string) => {
    void outcome.then((o) => {
      if (o.sent) addToast('Text message sent', `${to ? `${to} got` : 'The resident got'} a text about ${ref}.`, 'info');
    });
  };

  const persist = (what: string, run: () => PromiseLike<{ error: { message: string } | null }>, undo: () => void, onSaved?: () => void) => {
    const fail = (message: string) => {
      undo();
      addToast(`${what} wasn’t saved`, friendlyDbError(message), 'error');
    };
    // Demo mode: nothing to save, so it counts as saved straight away (unless Developer settings
    // are pretending the server is slow or failing).
    if (!supabase) {
      const trouble = devTrouble();
      if (!trouble) return onSaved?.();
      setTimeout(() => (trouble.error ? fail(trouble.error) : onSaved?.()), trouble.delay);
      return;
    }
    sendingRef.current += 1; // a refresh waits until this is saved
    Promise.resolve(run())
      .finally(() => {
        sendingRef.current -= 1;
      })
      .then(
        ({ error }) => (error ? fail(error.message) : onSaved?.()),
        (e: unknown) => fail(e instanceof Error ? e.message : String(e)),
      );
  };

  const signIn = async (email: string, password: string, remember: boolean) => {
    if (!supabase) return 'Sign-in is not connected.';
    setRememberMe(remember);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    return error ? friendlyAuthError(error.message) : null;
  };

  const signUp = async (d: SignUpData) => {
    if (!supabase) return { error: 'Sign-up is not connected.' };
    holdAuth.current = true;
    try {
      const { data, error } = await supabase.auth.signUp({
        email: d.email.trim().toLowerCase(),
        password: d.password,
        options: { data: { full_name: d.name.trim(), mobile: normalizeMobile(d.mobile), address: d.address.trim() } },
      });
      if (error) {
        const msg = friendlyAuthError(error.message);
        return { error: msg, field: msg.includes('already has an account') ? ('email' as const) : undefined };
      }
      // With email confirmation on, Supabase hides "email taken" by returning a user with no identities.
      if (data.user && data.user.identities?.length === 0) {
        return { error: 'This email already has an account. Sign in instead.', field: 'email' as const };
      }
      if (data.session && data.user) {
        // The ID goes in the person's own private folder; staff open it to verify them.
        // If it doesn't go through (or email confirmation means there's no session yet), the
        // "Almost there" screen asks for it again after they sign in.
        if (d.idFile) await uploadIdPhoto(data.user.id, d.idFile).catch(() => undefined);
        // Show the thank-you screen; they sign in themselves afterwards.
        await supabase.auth.signOut();
      }
      return { needsEmailConfirm: !data.session };
    } finally {
      holdAuth.current = false;
    }
  };

  // The link in the email comes back to this page (it must be the Site URL or in Supabase's Redirect URLs).
  const sendResetLink = async (email: string) => {
    if (!supabase) return null;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: window.location.origin });
    return error ? friendlyAuthError(error.message) : null;
  };

  const setNewPassword = async (password: string) => {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.updateUser({ password });
    if (error || !data.user) {
      const msg = friendlyAuthError(error?.message ?? '');
      return /session|jwt|missing/i.test(error?.message ?? '') ? 'This reset link has expired. Request a new one from Forgot password.' : msg;
    }
    holdAuth.current = false;
    clearResetLinkFromAddress();
    setPasswordRecovery(false);
    try {
      enterAs(await loadProfile(data.user), true);
    } catch {
      return 'Your new password is saved. Sign in with it now.';
    }
    return null;
  };

  /** Remove the reset link's leftovers from the address bar, so a refresh doesn't reopen the reset. */
  const clearResetLinkFromAddress = () => {
    if (/type=recovery/.test(window.location.hash + window.location.search)) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  };

  const cancelPasswordRecovery = () => {
    clearResetLinkFromAddress();
    setPasswordRecovery(false);
    holdAuth.current = false;
    if (supabase) void supabase.auth.signOut();
  };

  const switchUserRole = (role: UserRole) => {
    setCurrentRole(role);
    setCurrentUser(ROLE_PROFILES[role]);
    // Set natural starting tab
    if (role === 'citizen') {
      setActiveTab('home');
    } else if (role === 'guest') {
      // Guests use the same app as residents with fewer features; nobody signs in, so no toast.
      setActiveTab('home');
      return;
    } else {
      setActiveTab('admin_overview'); // admin and super admin
    }
    addToast(
      `Welcome, ${ROLE_PROFILES[role].name.split(' ')[0]}`,
      `Signed in as ${ROLE_PROFILES[role].roleTitle}.`,
      'info'
    );
  };

  const createDocumentRequest = (
    data: Partial<DocumentRequest>,
    files?: { validId?: File | null },
    onResult?: (saved: DocumentRequest | null) => void,
  ): DocumentRequest => {
    // Connected: the database gives the reference number and QR code.
    const refNum = usingSupabase ? 'Saving…' : `REQ-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const verCode = usingSupabase ? '' : `VER-B4A-${Math.floor(10000 + Math.random() * 90000)}-${Math.floor(10 + Math.random() * 90)}`;
    
    const newReq: DocumentRequest = {
      id: usingSupabase ? crypto.randomUUID() : 'req-' + Date.now(),
      referenceNumber: refNum,
      documentType: data.documentType || 'barangay_clearance',
      documentTitle: data.documentTitle || 'Barangay Clearance',
      residentId: data.residentId || currentUser.residentId || (usingSupabase ? '' : 'res-001'),
      residentName: data.residentName || currentUser.name,
      // Connected: the database fills the name and purok from the resident record.
      purok: data.purok || (usingSupabase ? '' : 'Purok 2 - Riverside'),
      contactNumber: data.contactNumber || currentUser.mobile || (usingSupabase ? '' : '0917-555-0123'),
      purpose: data.purpose || 'General Requirement',
      status: 'submitted',
      submittedAt: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      updatedAt: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      fee: data.fee !== undefined ? data.fee : 50,
      isFreeDueToExemption: !!data.isFreeDueToExemption,
      exemptionReason: data.exemptionReason,
      processingMethod: data.processingMethod || 'pickup',
      appointmentDate: data.appointmentDate,
      appointmentTime: data.appointmentTime,
      verificationCode: verCode,
      urgentReason: data.urgentReason?.trim() || undefined,
      emergency: data.urgentReason?.trim() ? 'requested' : 'none',
      // Connected: the database copies these from the resident record.
      ...(usingSupabase ? {} : demoPriorityFlags(data.residentId || currentUser.residentId || 'res-001')),
      requirementsSubmitted: data.requirementsSubmitted || [
        { name: 'Valid Government ID', submitted: true, verified: false },
        { name: 'Proof of Residency or Billing', submitted: true, verified: false }
      ]
    };

    setDocumentRequests((prev) => [newReq, ...prev]);

    if (supabase) {
      sendNew(
        'The request',
        setDocumentRequests,
        newReq.id,
        async () => {
          // The ID photo goes up first; the request is only sent once it's safely stored.
          let requirements = newReq.requirementsSubmitted;
          if (files?.validId) {
            const path = await uploadFile(files.validId, 'requests', newReq.id);
            const hasIdReq = requirements.some((r) => /\bid\b|identification/i.test(r.name));
            requirements = hasIdReq
              ? requirements.map((r) => (/\bid\b|identification/i.test(r.name) ? { ...r, submitted: true, filePath: path } : r))
              : [...requirements, { name: 'Valid ID', submitted: true, verified: false, filePath: path }];
          }
          return supabase!
            .from('document_requests')
            .insert(toDocumentInsert({ ...newReq, requirementsSubmitted: requirements }))
            .select('reference_number, verification_code, fee, document_title, submitted_at, updated_at, requirements_submitted')
            .single();
        },
        (r) => ({ referenceNumber: r.reference_number, verificationCode: r.verification_code, fee: Number(r.fee), documentTitle: r.document_title, submittedAt: r.submitted_at, updatedAt: r.updated_at, requirementsSubmitted: r.requirements_submitted }),
        (saved) => addToast('Request sent', `Reference ${saved.referenceNumber}. Follow it in My Requests.`, 'success'),
      ).then((saved) => onResult?.(saved ? { ...newReq, ...saved } : null));
      return newReq;
    }
    demoSend('The request', setDocumentRequests, newReq.id, () => {
      logAudit('Submitted Document Request', 'Documents', `Reference ${refNum} for ${newReq.residentName} (${newReq.documentTitle})`);
      addToast('Request sent', `Reference ${refNum}. Follow it in My Requests.`, 'success');
      onResult?.(newReq);
    }, () => onResult?.(null));
    return newReq;
  };

  /** Demo mode: senior (marked, or 60 or older) and PWD from the sample resident record. */
  const demoPriorityFlags = (residentId: string) => {
    const r = residents.find((x) => x.id === residentId);
    if (!r) return {};
    const sixty = new Date();
    sixty.setFullYear(sixty.getFullYear() - 60);
    return { isSenior: r.isSenior || new Date(r.birthDate) <= sixty, isPwd: r.isPWD };
  };

  const setRequestPriority = (id: string, changes: { emergency?: DocumentRequest['emergency']; isPregnant?: boolean }) => {
    const before = documentRequests.find((r) => r.id === id);
    if (!before) return;
    setDocumentRequests((prev) => prev.map((r) => (r.id === id ? { ...r, ...changes } : r)));
    const what =
      changes.emergency === 'confirmed' ? 'Confirmed emergency'
      : changes.emergency === 'declined' ? 'Declined emergency'
      : changes.emergency ? 'Removed emergency'
      : changes.isPregnant ? 'Marked pregnant'
      : 'Removed pregnant mark';
    persist(
      'The priority',
      () =>
        supabase!
          .from('document_requests')
          .update({
            ...(changes.emergency !== undefined ? { emergency: changes.emergency } : {}),
            ...(changes.isPregnant !== undefined ? { is_pregnant: changes.isPregnant } : {}),
          })
          .eq('id', id),
      () => setDocumentRequests((prev) => prev.map((r) => (r.id === id ? before : r))),
      () => logAudit(`Request priority: ${what}`, 'Documents', `Request ${before.referenceNumber}. Staff: ${currentUser.name}`),
    );
  };

  const savePriorityWeights = (weights: Weights) => {
    const before = priorityWeights;
    setPriorityWeights(weights);
    const changed = (Object.keys(weights) as (keyof Weights)[]).filter((k) => weights[k] !== before[k]);
    if (!changed.length) return;
    persist(
      'The priority weights',
      async () => {
        for (const k of changed) {
          const res = await supabase!.from('priority_weights').update({ weight: weights[k], updated_at: new Date().toISOString() }).eq('criterion', k).select('criterion');
          if (res.error) return res;
          if (!res.data?.length) return { error: { message: 'permission denied for priority_weights' } };
        }
        return { error: null };
      },
      () => setPriorityWeights(before),
      () => {
        logAudit('Changed priority weights', 'Documents', changed.map((k) => `${k} ${before[k]} → ${weights[k]}`).join(', '));
        addToast('Priority weights saved', 'The Requests list uses them now.', 'success');
      },
    );
  };

  const updateDocumentRequestStatus = (id: string, status: RequestStatus, staffNotes?: string, rejectionReason?: string) => {
    const beforeDoc = documentRequests.find((r) => r.id === id);
    const ref = beforeDoc?.referenceNumber ?? id;
    const statusLabels: Record<RequestStatus, string> = {
      submitted: 'Submitted',
      under_review: 'Under Review',
      approved: 'Approved',
      ready_for_release: 'Ready for Release',
      completed: 'Completed',
      rejected: 'Rejected',
      returned: 'Returned for correction'
    };
    persist(
      'The request',
      () =>
        supabase!
          .from('document_requests')
          .update({
            status,
            updated_at: new Date().toISOString(),
            assigned_staff_name: beforeDoc?.assignedStaffName ?? currentUser.name,
            ...(staffNotes !== undefined ? { staff_notes: staffNotes } : {}),
            ...(rejectionReason !== undefined ? { rejection_reason: rejectionReason } : {}),
            ...(status === 'completed' ? { completed_at: new Date().toISOString() } : {}),
          })
          .eq('id', id)
          .select('issued_at, document_hash')
          .maybeSingle()
          .then((res) => {
            // The database sets the hash and issue date the first time a request is approved.
            const row = res.data as { issued_at: string | null; document_hash: string | null } | null;
            if (row?.document_hash) {
              setDocumentRequests((prev) =>
                prev.map((r) => (r.id === id ? { ...r, issuedAt: row.issued_at ?? undefined, documentHash: row.document_hash ?? undefined } : r)),
              );
            }
            return res;
          }),
      () => setDocumentRequests((prev) => prev.map((r) => (r.id === id && beforeDoc ? beforeDoc : r))),
      () => {
        logAudit(`Updated Document Status to ${statusLabels[status]}`, 'Documents', `Request ${ref}. Staff: ${currentUser.name}`);
        addToast(`${ref}: ${statusLabels[status].toLowerCase()}`, 'The resident can see it now.', 'success');
        if (TEXTED_REQUEST_STEPS.includes(status)) textedToast(notifySms('request', id), ref);
      },
    );
    // Demo: issue it here the way the database does (hash once, on first approval).
    if (!supabase && beforeDoc && ISSUED.includes(status) && !beforeDoc.documentHash) {
      const issuedAt = new Date().toISOString();
      documentHash(beforeDoc, issuedAt).then((hash) =>
        setDocumentRequests((prev) => prev.map((r) => (r.id === id ? { ...r, issuedAt, documentHash: hash } : r))),
      );
    }
    setDocumentRequests((prev) =>
      prev.map((req) => {
        if (req.id === id) {
          const updated: DocumentRequest = {
            ...req,
            status,
            updatedAt: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            staffNotes: staffNotes !== undefined ? staffNotes : req.staffNotes,
            rejectionReason: rejectionReason !== undefined ? rejectionReason : req.rejectionReason,
            assignedStaffName: req.assignedStaffName ?? currentUser.name,
            completedAt: status === 'completed' ? new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : req.completedAt
          };
          return updated;
        }
        return req;
      })
    );

  };

  const resubmitDocumentRequest = (
    id: string,
    changes: { purpose?: string; contactNumber?: string; appointmentDate?: string; newIdFileName?: string; note?: string },
    newIdFile?: File | null,
  ) => {
    const now = new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    setDocumentRequests(prev =>
      prev.map(req =>
        req.id === id
          ? {
              ...req,
              purpose: changes.purpose ?? req.purpose,
              contactNumber: changes.contactNumber ?? req.contactNumber,
              appointmentDate: changes.appointmentDate ?? req.appointmentDate,
              // A new ID photo replaces the old one and goes back to unverified.
              requirementsSubmitted: changes.newIdFileName
                ? (req.requirementsSubmitted.some(r => /\bid\b|identification/i.test(r.name))
                    ? req.requirementsSubmitted.map(r => (/\bid\b|identification/i.test(r.name) ? { ...r, submitted: true, verified: false } : r))
                    : [...req.requirementsSubmitted, { name: 'Valid ID', submitted: true, verified: false }])
                : req.requirementsSubmitted,
              status: 'submitted',
              updatedAt: now,
              residentNote: changes.note?.trim() || undefined,
            }
          : req,
      ),
    );
    const before = documentRequests.find(r => r.id === id);
    if (before) {
      const requirements = changes.newIdFileName
        ? (before.requirementsSubmitted.some(r => /\bid\b|identification/i.test(r.name))
            ? before.requirementsSubmitted.map(r => (/\bid\b|identification/i.test(r.name) ? { ...r, submitted: true, verified: false } : r))
            : [...before.requirementsSubmitted, { name: 'Valid ID', submitted: true, verified: false }])
        : before.requirementsSubmitted;
      persist(
        'Your fixed request',
        async () => {
          let reqs = requirements;
          if (newIdFile) {
            const path = await uploadFile(newIdFile, 'requests', id);
            reqs = reqs.some((r) => /\bid\b|identification/i.test(r.name))
              ? reqs.map((r) => (/\bid\b|identification/i.test(r.name) ? { ...r, submitted: true, verified: false, filePath: path } : r))
              : [...reqs, { name: 'Valid ID', submitted: true, verified: false, filePath: path }];
          }
          return supabase!
            .from('document_requests')
            .update({
              purpose: changes.purpose ?? before.purpose,
              contact_number: changes.contactNumber ?? before.contactNumber,
              ...(changes.appointmentDate ? { appointment_date: changes.appointmentDate } : {}),
              resident_note: changes.note?.trim() || null,
              requirements_submitted: reqs,
              status: 'submitted',
            })
            .eq('id', id);
        },
        () => setDocumentRequests(prev => prev.map(r => (r.id === id ? before : r))),
      );
    }
    const ref = before?.referenceNumber ?? id;
    logAudit('Resident fixed and resent a returned request', 'Documents', `Request ${ref}`);
  };

  const assignDocumentRequest = (id: string, staffName: string) => {
    const beforeDoc = documentRequests.find((r) => r.id === id);
    setDocumentRequests((prev) => prev.map((r) => (r.id === id ? { ...r, assignedStaffName: staffName } : r)));
    persist('Assigning the request', () => supabase!.from('document_requests').update({ assigned_staff_name: staffName }).eq('id', id), () =>
      setDocumentRequests((prev) => prev.map((r) => (r.id === id && beforeDoc ? beforeDoc : r))),
    );
    const ref = documentRequests.find((r) => r.id === id)?.referenceNumber ?? id;
    logAudit('Assigned Document Request', 'Documents', `Request ${ref} assigned to ${staffName} by ${currentUser.name}`);
  };

  const createIncidentReport = (data: Partial<IncidentReport>, files?: File[], onResult?: (saved: IncidentReport | null) => void): IncidentReport => {
    const refNum = usingSupabase ? 'Saving…' : `INC-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newInc: IncidentReport = {
      id: 'inc-' + Date.now(),
      referenceNumber: refNum,
      category: data.category || 'Other Community Concern',
      title: data.title || 'Barangay Concern Report',
      description: data.description || '',
      location: data.location || 'Not given',
      purok: data.purok || (usingSupabase ? '' : 'Purok 1 - Centro'),
      incidentDateTime: data.incidentDateTime || new Date().toISOString().substring(0, 16).replace('T', ' '),
      reporterName: data.isAnonymous ? 'Anonymous Resident' : (data.reporterName || currentUser.name),
      reporterContact: data.isAnonymous ? '' : (data.reporterContact || currentUser.email),
      isAnonymous: !!data.isAnonymous,
      isGuest: currentRole === 'guest',
      status: 'received',
      statusHistory: [
        {
          status: 'received',
          updatedAt: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
          updatedBy: currentUser.name,
          note: 'Report submitted via eKapitan Citizen Portal and queued for staff review.'
        }
      ],
      submittedAt: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    };

    setIncidents((prev) => [newInc, ...prev]);
    if (supabase) {
      sendNew(
        'The report',
        setIncidents,
        newInc.id,
        async () => {
          // Photos first (guests' go to their own guest folder), then the report with their paths.
          // Photos are optional: one that fails to upload doesn't stop the report.
          const uploads = await Promise.allSettled((files ?? []).map((f) => uploadFile(f, 'reports')));
          const attachmentPaths = uploads.flatMap((u) => (u.status === 'fulfilled' ? [u.value] : []));
          const failed = uploads.filter((u) => u.status === 'rejected').length;
          if (failed) addToast(failed === 1 ? 'A photo wasn’t attached' : `${failed} photos weren’t attached`, 'The report was still sent. Show the photo at the hall.', 'warning');
          const result = await supabase!.rpc('file_report', { report: toReportRpc({ ...newInc, attachmentPaths }) });
          return { ...result, data: result.data ? { ref: result.data as string, attachmentPaths } : null };
        },
        (r: { ref: string; attachmentPaths: string[] }) => ({ referenceNumber: r.ref, attachmentPaths: r.attachmentPaths }),
        (saved) => addToast('Report sent', `Tracking number ${saved.referenceNumber}.`, 'success'),
      ).then((saved) => onResult?.(saved ? { ...newInc, ...saved } : null));
      return newInc;
    }
    demoSend('The report', setIncidents, newInc.id, () => {
      logAudit('Submitted Community Incident Report', 'Records', `Incident Ref ${refNum}: ${newInc.title}`);
      addToast('Report sent', `Tracking number ${refNum}.`, 'success');
      onResult?.(newInc);
    }, () => onResult?.(null));
    return newInc;
  };

  const updateIncidentReportStatus = (id: string, status: IncidentStatus, note: string, assignedTo?: string, assignment?: Assignment) => {
    // Only once migrations/016 has run; before that the columns don't exist and the save would fail.
    const ids =
      assignedTo && assignment && assignmentReady
        ? { assigned_official_id: assignment.officialId ?? null, recommended_official_id: assignment.recommendedId ?? null }
        : {};
    const beforeInc = incidents.find((i) => i.id === id);
    if (beforeInc) {
      const entry = { status, updatedAt: new Date().toISOString(), updatedBy: currentUser.name, note };
      persist(
        'The report update',
        async () => {
          const { data: latest, error: readError } = await supabase!.from('incident_reports').select('status_history').eq('id', id).single();
          if (readError) return { error: readError };
          const history = Array.isArray(latest?.status_history) ? latest.status_history : beforeInc.statusHistory;
          return supabase!
            .from('incident_reports')
            .update({
              status,
              status_history: [...history, entry],
              ...(assignedTo ? { assigned_to: assignedTo } : {}),
              ...ids,
              ...(status === 'resolved' ? { resolution_summary: note } : {}),
            })
            .eq('id', id);
        },
        () => setIncidents((prev) => prev.map((i) => (i.id === id ? beforeInc : i))),
        () => {
          logAudit(`Updated Incident Status to ${status}`, 'Records', `Incident ${beforeInc.referenceNumber}. Staff: ${currentUser.name}`);
          addToast(`${beforeInc.referenceNumber} updated`, 'The resident can see it now.', 'success');
          if (TEXTED_REPORT_STEPS.includes(status)) textedToast(notifySms('report', id), beforeInc.referenceNumber);
          if (assignedTo && assignment?.officialId) textedToast(notifySms('assigned', id), beforeInc.referenceNumber, assignedTo);
        },
      );
    }
    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id === id) {
          const updatedHistory = [
            ...inc.statusHistory,
            {
              status,
              updatedAt: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
              updatedBy: currentUser.name,
              note
            }
          ];
          return {
            ...inc,
            status,
            statusHistory: updatedHistory,
            assignedTo: assignedTo || inc.assignedTo,
            ...(assignedTo && assignment
              ? { assignedOfficialId: assignment.officialId ?? undefined, recommendedOfficialId: assignment.recommendedId ?? undefined }
              : {}),
            resolutionSummary: status === 'resolved' ? note : inc.resolutionSummary
          };
        }
        return inc;
      })
    );
  };

  /** Staff-only note on a report. Never shown to residents. */
  const setIncidentInternalNote = (id: string, note: string) => {
    const beforeInc = incidents.find((i) => i.id === id);
    setIncidents((prev) => prev.map((inc) => (inc.id === id ? { ...inc, internalNotes: note } : inc)));
    persist('The staff note', () => saveReportNote(id, note), () =>
      setIncidents((prev) => prev.map((i) => (i.id === id && beforeInc ? beforeInc : i))),
    );
    const ref = incidents.find((i) => i.id === id)?.referenceNumber ?? id;
    logAudit('Updated Internal Note', 'Records', `Incident ${ref}. Staff: ${currentUser.name}`);
  };

  const registerResident = (data: Omit<Resident, 'id' | 'residentNumber' | 'registeredDate'>): Resident => {
    // Connected: the database gives the resident number (SA-YYYY-NNNN); it shows once saved.
    const resNum = usingSupabase ? 'Saving…' : `B4A-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newHousehold = !households.some((h) => h.id === data.householdId);
    if (newHousehold) data = { ...data, householdId: usingSupabase ? crypto.randomUUID() : data.householdId || `hh-${Date.now()}`, isHouseholdHead: true };
    const newResident: Resident = {
      ...data,
      id: usingSupabase ? crypto.randomUUID() : 'res-' + Date.now(),
      residentNumber: resNum,
      registeredDate: new Date().toLocaleDateString('en-CA')
    };

    // Possible duplicates (Jaro-Winkler on names, plus birth date and address). Advisory only.
    // Connected: flagged once the record is saved (a flag points to it).
    const found = findDuplicates(newResident, residents);
    const flagNew = () => {
      if (found.length) addDuplicateFlags(found.map((m) => ({ source: newResident, kept: m.other, match: m })));
    };
    if (!supabase) flagNew();

    setResidents((prev) => [newResident, ...prev]);
    if (!supabase) {
      if (newHousehold)
        setHouseholds((prev) => [
          ...prev,
          {
            id: newResident.householdId,
            householdNumber: `HH-2026-${Math.floor(1000 + Math.random() * 9000)}`,
            headName: `${newResident.firstName} ${newResident.lastName}`,
            headResidentId: newResident.id,
            purok: newResident.purok,
            address: newResident.address,
            memberCount: 1,
            monthlyIncomeBracket: '',
            is4PsBeneficiary: false,
          },
        ]);
      logAudit('Registered New Resident', 'Records', `Resident ${resNum}: ${newResident.firstName} ${newResident.lastName}`);
      addToast('Resident added', `Resident number ${resNum}.`, 'success');
      return newResident;
    }

    // Household first (a resident points to it), then the resident, then the household's head.
    if (newHousehold) {
      setHouseholds((prev) => [
        ...prev,
        {
          id: newResident.householdId,
          householdNumber: 'Saving…',
          headName: `${newResident.firstName} ${newResident.lastName}`,
          headResidentId: newResident.id,
          purok: newResident.purok,
          address: newResident.address,
          memberCount: 1,
          monthlyIncomeBracket: '',
          is4PsBeneficiary: false,
        },
      ]);
    }
    const save = async () => {
      if (newHousehold) {
        const { data: hh, error } = await supabase!
          .from('households')
          .insert({ id: newResident.householdId, purok: newResident.purok, address: newResident.address })
          .select('household_number')
          .single();
        if (error) throw error;
        setHouseholds((prev) => prev.map((h) => (h.id === newResident.householdId ? { ...h, householdNumber: hh.household_number } : h)));
      }
      const row = toResident(newResident);
      delete row.resident_number;
      const { data: saved, error } = await supabase!.from('residents').insert(row).select('resident_number').single();
      if (error) throw error;
      if (newHousehold) await supabase!.from('households').update({ head_resident_id: newResident.id }).eq('id', newResident.householdId);
      return saved.resident_number as string;
    };
    save().then(
      (number) => {
        setResidents((prev) => prev.map((r) => (r.id === newResident.id ? { ...r, residentNumber: number } : r)));
        logAudit('Registered New Resident', 'Records', `Resident ${number}: ${newResident.firstName} ${newResident.lastName}`);
        addToast('Resident added', `Resident number ${number}.`, 'success');
        flagNew();
      },
      (e: { message?: string }) => {
        setResidents((prev) => prev.filter((r) => r.id !== newResident.id));
        if (newHousehold) setHouseholds((prev) => prev.filter((h) => h.id !== newResident.householdId));
        addToast('The resident wasn’t saved', friendlyDbError(e?.message ?? String(e)), 'error');
      },
    );
    return newResident;
  };

  const addService = (data: Omit<ServiceItem, 'id'>): ServiceItem => {
    const item: ServiceItem = { ...data, id: 'svc-' + Date.now() };
    setServices((prev) => [...prev, item]);
    persist('The service', () => supabase!.from('services').insert(toService(item)), () => setServices((prev) => prev.filter((s) => s.id !== item.id)));
    logAudit('Added Service', 'Configuration', `${item.title} (fee ${item.fee}). By ${currentUser.name}`);
    addToast('Service added', `${item.title} ${item.availableOnline ? 'is open for online requests' : 'is hidden from residents'}.`, 'success');
    return item;
  };

  const updateService = (id: string, updates: Partial<ServiceItem>) => {
    const before = services.find((s) => s.id === id);
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
    persist('The service', () => supabase!.from('services').update(toService(updates)).eq('id', id), () =>
      setServices((prev) => prev.map((s) => (s.id === id && before ? before : s))),
    );
    logAudit('Updated Service', 'Configuration', `${before?.title ?? id}: ${Object.keys(updates).join(', ')} changed. By ${currentUser.name}`);
    addToast('Service saved', `${before?.title ?? 'The service'} updated.`, 'success');
  };

  /** Staff edit of a resident record (audit-logged). */
  /** Saves new flags (pairs already flagged in any state are skipped). Returns how many were new. */
  const addDuplicateFlags = (pairs: { source: Resident; kept: Resident; match: Match }[]) => {
    const known = flaggedPairs(duplicateFlags);
    const fresh = pairs
      .filter((p) => !known.has(pairKey(p.source.id, p.kept.id)))
      .map((p) => flagFor(p.source, p.kept, p.match, usingSupabase ? crypto.randomUUID() : 'dup-' + p.source.id + p.kept.id));
    if (!fresh.length) return 0;
    setDuplicateFlags((prev) => [...fresh, ...prev]);
    const first = fresh[0];
    const other = pairs.find((p) => p.kept.id === first.matchedResidentId)?.kept;
    addToast(
      fresh.length === 1 ? 'Possible duplicate record' : `${fresh.length} possible duplicate records`,
      fresh.length === 1 && other
        ? `Looks like ${other.firstName} ${other.lastName} (${other.residentNumber}). Check it in Residents; nothing was merged.`
        : 'Check them in Residents; nothing was merged.',
      'warning',
    );
    const send = () => supabase!.from('duplicate_flags').upsert(fresh.map(toFlagInsert), { onConflict: 'pair_key', ignoreDuplicates: true });
    persist('The duplicate check', send, () => setDuplicateFlags((prev) => prev.filter((f) => !fresh.some((x) => x.id === f.id))), () =>
      logAudit('Flagged Possible Duplicate Records', 'Records', `${fresh.length} pair(s) flagged for review`),
    );
    return fresh.length;
  };

  const scanDuplicates = () => {
    const found = scanAll(residents).map(({ a, b, match }) => {
      const [source, kept] = orderPair(a, b);
      return { source, kept, match };
    });
    const added = addDuplicateFlags(found);
    if (!added) addToast('No new possible duplicates', `Checked ${residents.length.toLocaleString()} records.`, 'success');
    return added;
  };

  const updateResident = (id: string, updates: Partial<Resident>) => {
    const r = residents.find((x) => x.id === id);
    // Name, birth date or address changed: check the edited record again.
    const identity: (keyof Resident)[] = ['firstName', 'middleName', 'lastName', 'suffix', 'birthDate', 'address', 'householdId'];
    if (r && identity.some((k) => k in updates && updates[k] !== r[k])) {
      const edited = { ...r, ...updates };
      const found = findDuplicates(edited, residents);
      const pairs = found.map((m) => {
        const [source, kept] = orderPair(edited, m.other);
        return { source, kept, match: m };
      });
      if (pairs.length) addDuplicateFlags(pairs);
    }
    setResidents((prev) => prev.map((x) => (x.id === id ? { ...x, ...updates } : x)));
    persist('The resident record', () => supabase!.from('residents').update(toResident(updates)).eq('id', id), () =>
      setResidents((prev) => prev.map((x) => (x.id === id && r ? r : x))),
    );
    logAudit('Updated Resident Record', 'Records', `${r?.residentNumber ?? id} (${Object.keys(updates).join(', ')}). Staff: ${currentUser.name}`);
    addToast('Resident record saved', `${r ? `${r.firstName} ${r.lastName}` : 'The record'} updated.`, 'success');
  };

  /** Data Privacy Act: every time staff open a resident record, it is written to the audit log. */
  const recordResidentAccess = (id: string) => {
    const r = residents.find((x) => x.id === id);
    logAudit('Viewed Resident Record', 'Security', `${r?.residentNumber ?? id} opened by ${currentUser.name}`);
  };

  const resolveDuplicateFlag = (flagId: string, resolution: 'merge' | 'keep_separate' | 'false_positive', notes: string) => {
    const flag = duplicateFlags.find((f) => f.id === flagId);
    const statusMap = {
      merge: 'resolved_merged' as const,
      keep_separate: 'resolved_kept_separate' as const,
      false_positive: 'false_positive' as const
    };
    const nextStatus = statusMap[resolution];

    setDuplicateFlags((prev) =>
      prev.map((f) =>
        f.id === flagId
          ? { ...f, status: nextStatus, reviewedBy: currentUser.name, resolutionNotes: notes }
          : f,
      ),
    );
    if (resolution === 'merge' && flag) {
      const dupId = flag.sourceResidentId;
      const keepId = flag.matchedResidentId;
      const keep = residents.find((r) => r.id === keepId);
      const keepName = keep ? `${keep.firstName} ${keep.lastName}` : keepId;
      const mergeNote = `Merged into ${keep?.residentNumber ?? keepId}${notes ? `: ${notes}` : ''}`;

      // Archive duplicate resident and migrate linked requests to the kept resident record.
      setResidents((prev) => prev.map((r) => (r.id === dupId ? { ...r, status: 'archived', notes: mergeNote } : r)));
      setDocumentRequests((prev) => prev.map((d) => (d.residentId === dupId ? { ...d, residentId: keepId, residentName: keepName } : d)));
      setPrintRequests((prev) => prev.map((p) => (p.residentId === dupId ? { ...p, residentId: keepId, residentName: keepName } : p)));
      setCourtReservations((prev) => prev.map((c) => (c.residentId === dupId ? { ...c, residentId: keepId, residentName: keepName } : c)));
      setAppointments((prev) => prev.map((a) => (a.residentId === dupId ? { ...a, residentId: keepId, residentName: keepName } : a)));

      if (supabase) {
        void Promise.all([
          supabase.from('residents').update({ status: 'archived', notes: mergeNote }).eq('id', dupId),
          supabase.from('document_requests').update({ resident_id: keepId, resident_name: keepName }).eq('resident_id', dupId),
          supabase.from('print_requests').update({ resident_id: keepId, resident_name: keepName }).eq('resident_id', dupId),
          supabase.from('court_reservations').update({ resident_id: keepId, resident_name: keepName }).eq('resident_id', dupId),
          supabase.from('appointments').update({ resident_id: keepId, resident_name: keepName }).eq('resident_id', dupId),
        ]);
      }
    }

    persist(
      'The decision',
      () => supabase!.from('duplicate_flags').update({ status: nextStatus, reviewed_by: currentUser.name, resolution_notes: notes }).eq('id', flagId),
      () => setDuplicateFlags((prev) => prev.map((f) => (f.id === flagId && flag ? flag : f))),
    );
    logAudit(`Resolved Duplicate Advisory (${resolution})`, 'Records', `Flag ID ${flagId}. Reviewer: ${currentUser.name}. Notes: ${notes}`);
    addToast(
      resolution === 'merge' ? 'Duplicate merged' : 'Duplicate resolved',
      resolution === 'merge' ? 'The duplicate record was archived and its requests moved.' : `Marked ${resolution.replace('_', ' ')}.`,
      'success',
    );
  };

  const addKnowledgeItem = (item: Omit<KnowledgeBaseItem, 'id' | 'lastUpdated'>) => {
    const newItem: KnowledgeBaseItem = {
      ...item,
      id: crypto.randomUUID(),
      lastUpdated: new Date().toISOString().split('T')[0]
    };
    setKnowledgeBase((prev) => [newItem, ...prev]);
    persist('The answer', () => supabase!.from('knowledge_base').insert(toKnowledge(newItem)), () => setKnowledgeBase((prev) => prev.filter((k) => k.id !== newItem.id)));
    logAudit('Added AI Knowledge Item', 'Configuration', `New FAQ added: "${item.question}"`);
    addToast('Answer added', 'Ask Kap can use it now.', 'success');
  };

  const updateKnowledgeItem = (id: string, updates: Partial<KnowledgeBaseItem>) => {
    const before = knowledgeBase.find((k) => k.id === id);
    persist('The answer', () => supabase!.from('knowledge_base').update({ ...toKnowledge(updates), last_updated: new Date().toISOString() }).eq('id', id), () =>
      setKnowledgeBase((prev) => prev.map((k) => (k.id === id && before ? before : k))),
    );
    setKnowledgeBase((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates, lastUpdated: new Date().toISOString().split('T')[0] } : item))
    );
    logAudit('Updated AI Knowledge Item', 'Configuration', `Edited FAQ item ${id}`);
    addToast('Answer saved', 'Ask Kap uses the new wording.', 'success');
  };

  const removeKnowledgeItem = (id: string) => {
    const item = knowledgeBase.find((k) => k.id === id);
    setKnowledgeBase((prev) => prev.filter((k) => k.id !== id));
    persist('Removing the answer', () => supabase!.from('knowledge_base').delete().eq('id', id), () => item && setKnowledgeBase((prev) => [item, ...prev]));
    logAudit('Removed AI Knowledge Item', 'Configuration', `"${item?.question ?? id}" removed by ${currentUser.name}`);
    addToast('Answer removed', 'Ask Kap won’t use it.', 'success');
  };

  const updateAppointmentStatus = (id: string, status: Appointment['status']) => {
    const before = appointments.find((a) => a.id === id);
    setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    persist('The hall visit', () => supabase!.from('appointments').update({ status }).eq('id', id), () =>
      setAppointments((prev) => prev.map((a) => (a.id === id && before ? before : a))),
    );
    logAudit('Updated Hall Visit', 'Queue', `Visit ${before?.referenceNumber ?? id} set to ${status}. Staff: ${currentUser.name}`);
    addToast(
      status === 'cancelled' ? 'Visit cancelled' : 'Visit marked done',
      status === 'cancelled' ? `${before?.residentName ?? 'The resident'} will be told.` : `${before?.residentName ?? 'The resident'} came to the hall.`,
      'success',
    );
  };

  const bookAppointment = (data: Omit<Appointment, 'id' | 'referenceNumber'>, onResult?: (saved: Appointment | null) => void): Appointment => {
    const refNum = usingSupabase ? 'Saving…' : `APT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newApt: Appointment = {
      ...data,
      id: usingSupabase ? crypto.randomUUID() : 'apt-' + Date.now(),
      referenceNumber: refNum
    };
    setAppointments((prev) => [newApt, ...prev]);
    if (supabase) {
      sendNew(
        'The appointment',
        setAppointments,
        newApt.id,
        () => supabase!.from('appointments').insert(toAppointmentInsert(newApt)).select('reference_number').single(),
        (r) => ({ referenceNumber: r.reference_number }),
        (saved) => addToast('Appointment booked', `${data.date}, ${data.timeSlot}. Reference ${saved.referenceNumber}.`, 'success'),
      ).then((saved) => onResult?.(saved ? { ...newApt, ...saved } : null));
      return newApt;
    }
    logAudit('Scheduled Citizen Appointment', 'Queue', `Appointment ${refNum} on ${data.date} (${data.timeSlot})`);
    addToast('Appointment booked', `${data.date}, ${data.timeSlot}. Reference ${refNum}.`, 'success');
    onResult?.(newApt);
    return newApt;
  };

  const createPrintRequest = (
    data: Omit<PrintRequest, 'id' | 'referenceNumber' | 'status' | 'submittedAt'>,
    file?: File | null,
    onResult?: (saved: PrintRequest | null) => void,
  ): PrintRequest => {
    const refNum = usingSupabase ? 'Saving…' : `PRT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newReq: PrintRequest = {
      ...data,
      id: usingSupabase ? crypto.randomUUID() : 'prt-' + Date.now(),
      referenceNumber: refNum,
      status: 'pending',
      submittedAt: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    };
    setPrintRequests((prev) => [newReq, ...prev]);
    if (supabase) {
      sendNew(
        'The print request',
        setPrintRequests,
        newReq.id,
        async () => {
          const filePath = file ? await uploadFile(file, 'prints', newReq.id) : undefined;
          return supabase!.from('print_requests').insert(toPrintInsert({ ...newReq, filePath })).select('reference_number, submitted_at, file_path').single();
        },
        (r) => ({ referenceNumber: r.reference_number, submittedAt: r.submitted_at, filePath: r.file_path ?? undefined }),
        (saved) => addToast('Print request sent', `Reference ${saved.referenceNumber}. We’ll tell you when it’s ready.`, 'success'),
      ).then((saved) => onResult?.(saved ? { ...newReq, ...saved } : null));
      return newReq;
    }
    demoSend('The print request', setPrintRequests, newReq.id, () => {
      logAudit('Submitted Print Request', 'Documents', `Reference ${refNum} for ${newReq.residentName} (${newReq.pages} pages x ${newReq.copies})`);
      addToast('Print request sent', `Reference ${refNum}. We’ll tell you when it’s ready.`, 'success');
      onResult?.(newReq);
    }, () => onResult?.(null));
    return newReq;
  };

  const updatePrintRequestStatus = (id: string, status: PrintStatus, notes?: string) => {
    const beforePrint = printRequests.find((p) => p.id === id);
    persist(
      'The print request',
      () =>
        supabase!
          .from('print_requests')
          .update({
            status,
            ...(notes !== undefined ? { notes } : {}),
            ...(status === 'rejected' && notes !== undefined ? { rejection_reason: notes } : {}),
          })
          .eq('id', id),
      () => setPrintRequests((prev) => prev.map((p) => (p.id === id && beforePrint ? beforePrint : p))),
    );
    setPrintRequests((prev) =>
      prev.map((p) => (p.id === id ? { ...p, status, notes: notes ?? p.notes, rejectionReason: status === 'rejected' ? notes : p.rejectionReason } : p))
    );
    const ref = printRequests.find((p) => p.id === id)?.referenceNumber ?? id;
    const labels: Record<PrintStatus, string> = {
      pending: 'pending',
      processing: 'printing',
      ready_for_pickup: 'ready for pickup',
      completed: 'picked up',
      rejected: 'not accepted',
    };
    logAudit('Updated Print Request', 'Documents', `Print request ${ref} set to ${status}. Staff: ${currentUser.name}`);
    addToast(`${ref}: ${labels[status]}`, 'The resident can see it now.', 'success');
  };

  const createCourtReservation = (data: Pick<CourtReservation, 'date' | 'slotId' | 'activity'>, onResult?: (saved: CourtReservation | null) => void): CourtReservation => {
    const refNum = usingSupabase ? 'Saving…' : `CRT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newRes: CourtReservation = {
      ...data,
      id: usingSupabase ? crypto.randomUUID() : 'crt-' + Date.now(),
      referenceNumber: refNum,
      residentId: currentUser.residentId || (usingSupabase ? '' : currentUser.id),
      residentName: currentUser.name,
      status: 'pending',
      submittedAt: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    };
    setCourtReservations((prev) => [newRes, ...prev]);
    if (supabase) {
      sendNew(
        'The court request',
        setCourtReservations,
        newRes.id,
        () => supabase!.from('court_reservations').insert(toCourtInsert(newRes)).select('reference_number, submitted_at').single(),
        (r) => ({ referenceNumber: r.reference_number, submittedAt: r.submitted_at }),
        (saved) => addToast('Booking request sent', `Reference ${saved.referenceNumber}. We’ll tell you once it’s approved.`, 'success'),
      ).then((saved) => onResult?.(saved ? { ...newRes, ...saved } : null));
      return newRes;
    }
    const slot = COURT_SLOTS.find((s) => s.id === data.slotId);
    demoSend('The court request', setCourtReservations, newRes.id, () => {
      logAudit('Submitted Court Reservation', 'Queue', `Reservation ${refNum} on ${data.date} (${slot?.label ?? data.slotId})`);
      addToast('Booking request sent', `Reference ${refNum}. We’ll tell you once it’s approved.`, 'success');
      onResult?.(newRes);
    }, () => onResult?.(null));
    return newRes;
  };

  const updateCourtReservationStatus = (id: string, status: CourtReservationStatus, notes?: string) => {
    const beforeRes = courtReservations.find((r) => r.id === id);
    setCourtReservations((prev) => prev.map((r) => (r.id === id ? { ...r, status, notes: notes ?? r.notes } : r)));
    persist('The court booking', () => supabase!.from('court_reservations').update({ status, ...(notes !== undefined ? { notes } : {}) }).eq('id', id), () =>
      setCourtReservations((prev) => prev.map((r) => (r.id === id && beforeRes ? beforeRes : r))),
    );
    const ref = courtReservations.find((r) => r.id === id)?.referenceNumber ?? id;
    logAudit('Updated Court Reservation', 'Queue', `Court reservation ${ref} set to ${status}. Staff: ${currentUser.name}`);
    addToast(`${ref}: ${status}`, 'The resident can see it now.', 'success');
  };

  const closeCourtDate = (date: string, reason: string) => {
    const beforeClosures = courtClosures;
    setCourtClosures((prev) => [...prev.filter((c) => c.date !== date), { date, reason }]);
    persist('Closing the court', () => supabase!.from('court_closures').upsert({ date, reason }), () => setCourtClosures(beforeClosures));
    // Bookings on that day can't go ahead: cancel them and tell the residents why.
    const affected = courtReservations.filter((r) => r.date === date && (r.status === 'pending' || r.status === 'approved'));
    if (affected.length) {
      const beforeRes = courtReservations;
      setCourtReservations((prev) =>
        prev.map((r) => (affected.some((a) => a.id === r.id) ? { ...r, status: 'cancelled', notes: `Court closed: ${reason}` } : r))
      );
      persist(
        'Cancelling that day’s bookings',
        () =>
          supabase!
            .from('court_reservations')
            .update({ status: 'cancelled', notes: `Court closed: ${reason}` })
            .eq('date', date)
            .in('status', ['pending', 'approved']),
        () => setCourtReservations(beforeRes),
      );
    }
    logAudit('Closed Court Date', 'Configuration', `Court closed on ${date}: ${reason}. ${affected.length} booking(s) cancelled. Staff: ${currentUser.name}`);
    addToast(
      'Court closed for that day',
      affected.length ? `${affected.length} booking${affected.length === 1 ? '' : 's'} cancelled. Residents will be told why.` : 'Residents can’t book it.',
      'success'
    );
  };

  const reopenCourtDate = (date: string) => {
    const beforeClosures = courtClosures;
    setCourtClosures((prev) => prev.filter((c) => c.date !== date));
    persist('Reopening the court', () => supabase!.from('court_closures').delete().eq('date', date), () => setCourtClosures(beforeClosures));
    logAudit('Reopened Court Date', 'Configuration', `Court reopened on ${date}. Staff: ${currentUser.name}`);
    addToast('Court reopened for that day', 'Residents can book it again.', 'success');
  };

  const createStaffInvite = async (id: string): Promise<StaffInvite | null> => {
    try {
      const invite = await createInvite(id);
      setStaffInvites((prev) => ({ ...prev, [id]: invite }));
      return invite;
    } catch (e) {
      addToast('The invite link wasn’t made', e instanceof Error && /already has an account|deactivated/.test(e.message) ? e.message : friendlyDbError(e instanceof Error ? e.message : String(e)), 'error');
      return null;
    }
  };

  const addPersonnel = (data: Omit<Personnel, 'id' | 'addedOn' | 'lastActive'>, options?: { invite?: boolean }): Personnel => {
    const p: Personnel = {
      ...data,
      id: usingSupabase ? crypto.randomUUID() : 'stf-' + Date.now(),
      addedOn: new Date().toLocaleDateString('en-CA'),
      ...(usingSupabase ? { accountLinked: false } : {}),
    };
    setPersonnel((prev) => [p, ...prev]);
    persist(
      'The staff account',
      async () => {
        const result = await supabase!.from('personnel').insert(toPersonnel(p)).select('profile_id').single();
        if (!result.error) {
          setPersonnel((prev) => prev.map((x) => (x.id === p.id ? { ...x, accountLinked: Boolean(result.data?.profile_id) } : x)));
          if (options?.invite && !result.data?.profile_id) await createStaffInvite(p.id);
        }
        return result;
      },
      () => setPersonnel((prev) => prev.filter((x) => x.id !== p.id)),
    );
    logAudit('Added Staff Account', 'Security', `${p.name} (${p.position}), role ${p.role}, access: ${p.access.join(', ')}. By ${currentUser.name}`);
    addToast('Staff account added', `${p.name} can be assigned work.`, 'success');
    return p;
  };

  const linkPersonnelAccount = (id: string) => {
    const p = personnel.find((x) => x.id === id);
    if (!supabase || !p) return;
    // Saving the email again makes the database look for an account with it.
    supabase
      .from('personnel')
      .update({ email: p.email })
      .eq('id', id)
      .select('profile_id')
      .single()
      .then(({ data, error }) => {
        if (error) return addToast('Couldn’t link the account', friendlyDbError(error.message), 'error');
        const linked = Boolean(data?.profile_id);
        setPersonnel((prev) => prev.map((x) => (x.id === id ? { ...x, accountLinked: linked } : x)));
        addToast(
          linked ? 'Account linked' : 'No account with that email yet',
          linked ? `${p.name} can sign in as staff.` : `Ask ${p.name} to sign up with ${p.email}, then try again.`,
          linked ? 'success' : 'warning',
        );
      });
  };

  const updatePersonnel = (id: string, updates: Partial<Personnel>) => {
    const before = personnel.find((p) => p.id === id);
    setPersonnel((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates } : p)));
    persist(
      'The staff account',
      async () => {
        const result = await supabase!.from('personnel').update(toPersonnel(updates)).eq('id', id).select('profile_id').single();
        if (!result.error) setPersonnel((prev) => prev.map((x) => (x.id === id ? { ...x, accountLinked: Boolean(result.data?.profile_id) } : x)));
        return result;
      },
      () => setPersonnel((prev) => prev.map((p) => (p.id === id && before ? before : p))),
    );
    logAudit('Updated Staff Account', 'Security', `${before?.name ?? id}: ${Object.keys(updates).join(', ')} changed. By ${currentUser.name}`);
    addToast('Staff account saved', `${before?.name ?? 'The account'} updated.`, 'success');
  };

  const readKey = `ekapitan:read:${currentUser.id}`;
  const markNotificationsRead = (ids: string[]) => {
    setReadNotificationIds((prev) => {
      const next = Array.from(new Set([...prev, ...ids]));
      try {
        localStorage.setItem(readKey, JSON.stringify(next.slice(-300)));
      } catch {
        /* private window or storage full: read marks last for this visit only */
      }
      return next;
    });
  };
  // Read marks are kept per person on this device, so old updates don't come back as new after a refresh.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(readKey) ?? '[]');
      setReadNotificationIds(Array.isArray(saved) ? saved : []);
    } catch {
      setReadNotificationIds([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id]);

  // A resident waiting for staff sees the result without signing in again: check when they come
  // back to the app and every minute while it's open.
  useEffect(() => {
    if (!supabase || !isAuthenticated || currentRole !== 'citizen' || currentUser.accountStatus === 'verified') return;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const { data } = await supabase!.from('profiles').select('*').eq('id', currentUser.id).maybeSingle();
      if (!data || data.verification_status === currentUser.accountStatus) return;
      setCurrentUser((u) => ({
        ...u,
        accountStatus: data.verification_status,
        rejectionReason: data.rejection_reason ?? undefined,
        verifiedAt: data.verified_at ?? undefined,
        residentId: data.resident_id ?? undefined,
      }));
      if (data.verification_status === 'verified') {
        addToast('Account verified', 'Every service is open to you now.', 'success');
        reloadResidents(); // their own resident record is now readable
      } else if (data.verification_status === 'rejected') {
        addToast('Account not verified', data.rejection_reason || 'Visit the barangay hall with a valid ID.', 'warning');
      }
    };
    const timer = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('ekapitan:profiles-changed', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('ekapitan:profiles-changed', check);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, currentRole, currentUser.id, currentUser.accountStatus]);

  const updateResidentContact = (residentId: string, contact: { contactNumber: string; email?: string }) => {
    const before = residents.find((r) => r.id === residentId);
    setResidents((prev) => prev.map((r) => (r.id === residentId ? { ...r, ...contact } : r)));
    persist('Your contact details', () => supabase!.from('residents').update(toResident(contact)).eq('id', residentId), () =>
      setResidents((prev) => prev.map((r) => (r.id === residentId && before ? before : r))),
    );
    if (currentUser.residentId === residentId && contact.email) {
      setCurrentUser((u) => ({ ...u, email: contact.email ?? u.email }));
    }
    logAudit('Updated Contact Details', 'Records', `Resident ${residentId} updated their contact details`);
  };

  const updateOfficial = (id: string, updates: Partial<Official>) => {
    const before = officials.find((o) => o.id === id);
    setOfficials((prev) => prev.map((o) => (o.id === id ? { ...o, ...updates } : o)));
    persist('The official', () => supabase!.from('officials').update(toOfficial(updates)).eq('id', id), () =>
      setOfficials((prev) => prev.map((o) => (o.id === id && before ? before : o))),
    );
    logAudit('Update Official', 'Records', `Updated official record for ID: ${id}`);
    addToast('Official saved', 'The directory shows the change.', 'success');
  };

  const addOfficial = (data: Omit<Official, 'id'>) => {
    const newOfficial: Official = {
      ...data,
      id: crypto.randomUUID()
    };
    setOfficials((prev) => [...prev, newOfficial]);
    persist('The official', () => supabase!.from('officials').insert(toOfficial(newOfficial)), () => setOfficials((prev) => prev.filter((o) => o.id !== newOfficial.id)));
    logAudit('Add Official', 'Records', `Added new official: ${data.name}`);
    addToast('Official added', 'Shown in the directory.', 'success');
    return newOfficial;
  };

  const createAnnouncement = (data: Partial<Announcement>) => {
    const newAnnouncement: Announcement = {
      id: crypto.randomUUID(),
      title: data.title || '',
      content: data.content || '',
      category: data.category as any || 'Advisory',
      targetPurok: data.targetPurok || 'All',
      isUrgent: !!data.isUrgent,
      date: new Date().toLocaleDateString('en-CA'), // YYYY-MM-DD in the user's own time zone
      author: currentUser.name
    };
    setAnnouncements(prev => [newAnnouncement, ...prev]);
    persist('The announcement', () => supabase!.from('announcements').insert(toAnnouncement(newAnnouncement)), () =>
      setAnnouncements((prev) => prev.filter((a) => a.id !== newAnnouncement.id)),
    );
    logAudit('Add Announcement', 'Configuration', `Created announcement: ${data.title}`);
    addToast('Announcement posted', 'Residents can see it now.', 'success');
  };

  return (
    <BarangayContext.Provider
      value={{
        sampleData,
        setSampleData,
        isAuthenticated,
        setIsAuthenticated,
        currentRole,
        currentUser,
        switchUserRole,
        usingSupabase,
        signIn,
        signUp,
        sendResetLink,
        passwordRecovery,
        restoringSession,
        setNewPassword,
        cancelPasswordRecovery,
        activeTab,
        setActiveTab,
        largeTextMode,
        setLargeTextMode,
        services,
        residents,
        households,
        duplicateFlags,
        officials,
        documentRequests,
        incidents,
        appointments,
        announcements,
        auditLogs,
        knowledgeBase,
        createDocumentRequest,
        updateDocumentRequestStatus,
        assignDocumentRequest,
        setRequestPriority,
        priorityWeights,
        savePriorityWeights,
        reportKeywords,
        saveReportKeywords,
        reportRoles,
        fullCaseload,
        saveReportRoles,
        programs,
        addProgram,
        updateProgram,
        removeProgram,
        noteProgramExport,
        updateHousehold,
        startHousehold,
        resubmitDocumentRequest,
        staffFor: (area: AccessArea) => personnel.filter((p) => p.status === 'active' && p.access.includes(area)).map((p) => p.name),
        personnel,
        addPersonnel,
        updatePersonnel,
        linkPersonnelAccount,
        staffInvites,
        createStaffInvite,
        myAccess,
        devActions,
        createIncidentReport,
        updateIncidentReportStatus,
        setIncidentInternalNote,
        registerResident,
        reloadResidents,
        refreshData,
        resolveDuplicateFlag,
        scanDuplicates,
        updateResident,
        addService,
        updateService,
        recordResidentAccess,
        addKnowledgeItem,
        updateKnowledgeItem,
        removeKnowledgeItem,
        bookAppointment,
        updateAppointmentStatus,
        printRequests,
        createPrintRequest,
        updatePrintRequestStatus,
        courtSlots,
        courtReservations,
        courtClosures,
        createCourtReservation,
        updateCourtReservationStatus,
        closeCourtDate,
        reopenCourtDate,
        readNotificationIds,
        logAudit,
        markNotificationsRead,
        updateResidentContact,
        createAnnouncement,
        updateOfficial,
        addOfficial,
        selectedDocumentForPrint,
        setSelectedDocumentForPrint,
        toasts,
        addToast,
        removeToast
      }}
    >
      {children}
    </BarangayContext.Provider>
  );
};

export const useBarangay = () => {
  const context = useContext(BarangayContext);
  if (!context) {
    throw new Error('useBarangay must be used within a BarangayProvider');
  }
  return context;
};
