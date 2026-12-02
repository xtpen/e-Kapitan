import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { normalizeMobile } from '../lib/phone';
import { loadPublicData, toService, toOfficial, toAnnouncement, toKnowledge, friendlyDbError } from '../lib/db/publicData';
import { loadResidents, toResident } from '../lib/db/residents';
import { loadRequests, toAppointmentInsert, toCourtInsert, toDocumentInsert, toPrintInsert, toReportRpc } from '../lib/db/requests';
import { uploadFile } from '../lib/db/uploads';
import { loadAuditLogs, writeAudit } from '../lib/db/audit';
import { createInvite, loadMyAccess, loadPersonnel, toPersonnel, type StaffInvite } from '../lib/db/personnel';
import type { User } from '@supabase/supabase-js';
import { supabase, usingSupabase, friendlyAuthError, setRememberMe, openedFromResetLink, hasSavedSession } from '../lib/supabase';
import { savedTextSizeIsLarge } from './preferencesStorage';
import { 
  UserRole, 
  UserProfile, 
  Resident, 
  Household, 
  DocumentRequest, 
  ServiceItem, 
  QueueTicket, 
  IncidentReport, 
  Appointment, 
  Announcement, 
  AuditLog, 
  KnowledgeBaseItem, 
  PriorityCriteriaConfig,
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
  INITIAL_DUPLICATE_FLAGS, 
  INITIAL_DOCUMENT_REQUESTS, 
  INITIAL_QUEUE, 
  INITIAL_INCIDENTS, 
  INITIAL_ANNOUNCEMENTS, 
  INITIAL_PRIORITY_CRITERIA, 
  INITIAL_KNOWLEDGE_BASE, 
  INITIAL_AUDIT_LOGS,
  INITIAL_OFFICIALS,
  INITIAL_PRINT_REQUESTS,
  INITIAL_PERSONNEL,
  COURT_SLOTS,
  INITIAL_COURT_RESERVATIONS,
  INITIAL_COURT_CLOSURES
} from '../data/mockData';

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
  setCurrentRole: (role: UserRole) => void;
  currentUser: UserProfile;
  switchUserRole: (role: UserRole) => void;

  /** True when connected to Supabase (frontend/.env.local has keys); false means demo data and demo sign-in. */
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

  // Data
  services: ServiceItem[];
  residents: Resident[];
  households: Household[];
  duplicateFlags: DuplicateRecordFlag[];
  officials: Official[];
  documentRequests: DocumentRequest[];
  queueTickets: QueueTicket[];
  incidents: IncidentReport[];
  appointments: Appointment[];
  announcements: Announcement[];
  auditLogs: AuditLog[];
  knowledgeBase: KnowledgeBaseItem[];
  priorityCriteria: PriorityCriteriaConfig[];

  // Interactive Operations
  /** `files.validId`: the ID photo, uploaded with the request (connected only). */
  createDocumentRequest: (data: Partial<DocumentRequest>, files?: { validId?: File | null }) => DocumentRequest;
  updateDocumentRequestStatus: (id: string, status: RequestStatus, staffNotes?: string, rejectionReason?: string) => void;
  assignDocumentRequest: (id: string, staffName: string) => void;
  /** Resident fixes a request that staff returned, and sends it again for checking. */
  resubmitDocumentRequest: (id: string, changes: { purpose?: string; contactNumber?: string; appointmentDate?: string; newIdFileName?: string; note?: string }, newIdFile?: File | null) => void;
  /** Names of active staff, for "Assigned to" lists. */
  barangayStaff: string[];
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
  
  createQueueTicket: (data: Partial<QueueTicket>) => QueueTicket;
  callQueueTicket: (ticketId: string, counterNumber?: number) => void;
  callNextQueueTicket: (counterNumber: number) => void;
  completeQueueTicket: (ticketId: string) => void;
  dismissQueueTicket: (ticketId: string) => void;
  
  createIncidentReport: (data: Partial<IncidentReport>, files?: File[]) => IncidentReport;
  updateIncidentReportStatus: (id: string, status: IncidentStatus, note: string, assignedTo?: string) => void;
  setIncidentInternalNote: (id: string, note: string) => void;
  
  registerResident: (data: Omit<Resident, 'id' | 'residentNumber' | 'registeredDate'>) => Resident;
  /** Read the resident records again (e.g. after Accounts made a new one). */
  reloadResidents: () => void;
  updateResident: (id: string, updates: Partial<Resident>) => void;
  addService: (data: Omit<ServiceItem, 'id'>) => ServiceItem;
  updateService: (id: string, updates: Partial<ServiceItem>) => void;
  recordResidentAccess: (id: string) => void;
  resolveDuplicateFlag: (flagId: string, resolution: 'merge' | 'keep_separate' | 'false_positive', notes: string) => void;
  
  updatePriorityConfig: (id: string, updates: Partial<PriorityCriteriaConfig>) => void;
  addKnowledgeItem: (item: Omit<KnowledgeBaseItem, 'id' | 'lastUpdated'>) => void;
  updateKnowledgeItem: (id: string, updates: Partial<KnowledgeBaseItem>) => void;
  removeKnowledgeItem: (id: string) => void;
  
  bookAppointment: (data: Omit<Appointment, 'id' | 'referenceNumber'>) => Appointment;
  /** Staff (Admin → Hall visits): mark a visit done, or cancel it. */
  updateAppointmentStatus: (id: string, status: Appointment['status']) => void;

  // Printing
  printRequests: PrintRequest[];
  createPrintRequest: (data: Omit<PrintRequest, 'id' | 'referenceNumber' | 'status' | 'submittedAt'>, file?: File | null) => PrintRequest;
  updatePrintRequestStatus: (id: string, status: PrintStatus, notes?: string) => void;

  // Court reservation
  courtSlots: CourtSlot[];
  courtReservations: CourtReservation[];
  courtClosures: CourtClosure[];
  createCourtReservation: (data: Pick<CourtReservation, 'date' | 'slotId' | 'activity'>) => CourtReservation;
  updateCourtReservationStatus: (id: string, status: CourtReservationStatus, notes?: string) => void;
  closeCourtDate: (date: string, reason: string) => void;
  reopenCourtDate: (date: string) => void;

  // Resident account
  readNotificationIds: string[];
  /** Write an entry to the audit log (e.g. a report was exported). */
  logAudit: (action: string, category: 'Records' | 'Documents' | 'Queue' | 'Security' | 'Configuration', details: string) => void;
  markNotificationsRead: (ids: string[]) => void;
  smsUpdates: boolean;
  setSmsUpdates: (val: boolean) => void;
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
  // Seed admin: runs the barangay's work (requests, records, reports) but not user accounts.
  admin: {
    id: 'user-admin',
    name: 'Juan Carlos T. Ramos',
    role: 'admin',
    roleTitle: 'Administrator · Barangay Secretary',
    email: 'admin@ekapitan.local'
  },
  // Seed super admin: everything an admin does, plus user accounts and permissions.
  superadmin: {
    id: 'user-superadmin',
    name: 'Roberto V. Gomez',
    role: 'superadmin',
    roleTitle: 'Super administrator · Punong Barangay',
    email: 'superadmin@ekapitan.local'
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
  const [duplicateFlags, setDuplicateFlags] = useState<DuplicateRecordFlag[]>(usingSupabase ? [] : INITIAL_DUPLICATE_FLAGS);
  const [officials, setOfficials] = useState<Official[]>(usingSupabase ? [] : INITIAL_OFFICIALS);
  const [documentRequests, setDocumentRequests] = useState<DocumentRequest[]>(() => (usingSupabase ? [] : sample(INITIAL_DOCUMENT_REQUESTS)));
  const [queueTickets, setQueueTickets] = useState<QueueTicket[]>(() => sample(INITIAL_QUEUE));
  const [incidents, setIncidents] = useState<IncidentReport[]>(() => (usingSupabase ? [] : sample(INITIAL_INCIDENTS)));
  const [appointments, setAppointments] = useState<Appointment[]>(() => (usingSupabase ? [] : sample(SAMPLE_APPOINTMENTS)));
  const [printRequests, setPrintRequests] = useState<PrintRequest[]>(() => (usingSupabase ? [] : sample(INITIAL_PRINT_REQUESTS)));
  const [courtSlots, setCourtSlots] = useState<CourtSlot[]>(usingSupabase ? [] : COURT_SLOTS);
  const [courtReservations, setCourtReservations] = useState<CourtReservation[]>(() => (usingSupabase ? [] : sample(INITIAL_COURT_RESERVATIONS)));
  const [courtClosures, setCourtClosures] = useState<CourtClosure[]>(usingSupabase ? [] : INITIAL_COURT_CLOSURES);
  const [personnel, setPersonnel] = useState<Personnel[]>(usingSupabase ? [] : INITIAL_PERSONNEL);
  /** Connected staff: the areas the signed-in staff member may open (null = everything / not loaded). */
  const [myAccess, setMyAccess] = useState<AccessArea[] | null>(null);
  const [staffInvites, setStaffInvites] = useState<Record<string, StaffInvite>>({});
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [smsUpdates, setSmsUpdates] = useState<boolean>(true);
  const [announcements, setAnnouncements] = useState<Announcement[]>(() => (usingSupabase ? [] : sample(INITIAL_ANNOUNCEMENTS)));
  // Connected: loaded from Supabase for staff with "reports" access (others get none).
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(usingSupabase ? [] : INITIAL_AUDIT_LOGS);
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseItem[]>(usingSupabase ? [] : INITIAL_KNOWLEDGE_BASE);
  const [priorityCriteria, setPriorityCriteria] = useState<PriorityCriteriaConfig[]>(INITIAL_PRIORITY_CRITERIA);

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
    setQueueTickets(pick(INITIAL_QUEUE));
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

  /* ---------- Real sign-in (Supabase). Without keys, the demo sign-in (switchUserRole) is used. ---------- */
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
      void supabase.auth.signOut();
    }
    setIsAuthenticatedState(val);
  };

  const loadProfile = async (user: User): Promise<UserProfile> => {
    const { data } = await supabase!
      .from('profiles')
      // All columns, so sign-in keeps working on a database that hasn't run the newest migration yet.
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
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
  const [personnelVersion, setPersonnelVersion] = useState(0);
  useEffect(() => {
    if (!supabase) return;
    const staff = isAuthenticated && (currentRole === 'admin' || currentRole === 'superadmin');
    if (!staff) {
      setPersonnel([]);
      setMyAccess(null);
      return;
    }
    let cancelled = false;
    Promise.all([loadPersonnel(currentRole === 'superadmin'), currentRole === 'superadmin' ? Promise.resolve(null) : loadMyAccess(currentUser.id)]).then(
      ([list, access]) => {
        if (cancelled) return;
        setPersonnel(list);
        setMyAccess(access);
      },
      () => {
        if (!cancelled) addToast('Couldn’t load the staff list', 'Check your internet connection, then refresh the page.', 'error');
      },
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, currentRole, currentUser.id, personnelVersion]);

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
      },
      () => {
        if (!cancelled) addToast('Couldn’t load resident records', 'Check your internet connection, then refresh the page.', 'error');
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
      },
      () => {
        if (!cancelled) addToast('Couldn’t load requests', 'Check your internet connection, then refresh the page.', 'error');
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
  ) => {
    const fail = (message: string) => {
      setList((prev) => prev.filter((x) => x.id !== id));
      addToast(`${what} wasn’t sent`, sendError(message), 'error');
    };
    sendingRef.current += 1;
    Promise.resolve(run())
      .finally(() => {
        sendingRef.current -= 1;
      })
      .then(
      ({ data, error }) => {
        if (error || data == null) return fail(error?.message ?? '');
        const patch = fill(data);
        setList((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
        onSaved(patch);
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
        if (!cancelled) addToast('Couldn’t load barangay information', 'Check your internet connection, then refresh the page.', 'error');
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
    const channel = db.channel(`live-${currentUser.id}`);
    for (const table of ['document_requests', 'incident_reports', 'print_requests', 'court_reservations', 'appointments'])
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
   * Save a change to Supabase. The screen updates right away; if saving fails, the change is
   * undone and staff are told why. In demo mode there is nothing to save.
   */
  const persist = (what: string, run: () => PromiseLike<{ error: { message: string } | null }>, undo: () => void) => {
    if (!supabase) return;
    const fail = (message: string) => {
      undo();
      addToast(`${what} wasn’t saved`, friendlyDbError(message), 'error');
    };
    sendingRef.current += 1; // a refresh waits until this is saved
    Promise.resolve(run())
      .finally(() => {
        sendingRef.current -= 1;
      })
      .then(
        ({ error }) => error && fail(error.message),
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
        if (d.idFile) {
          const ext = d.idFile.name.split('.').pop()?.toLowerCase() || 'jpg';
          await supabase.storage.from('uploads').upload(`${data.user.id}/valid-id.${ext}`, d.idFile, { upsert: true });
        }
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
    enterAs(await loadProfile(data.user), true);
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

  const createDocumentRequest = (data: Partial<DocumentRequest>, files?: { validId?: File | null }): DocumentRequest => {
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
      purok: data.purok || 'Purok 2 - Riverside',
      contactNumber: data.contactNumber || '0917-555-0123',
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
      requirementsSubmitted: data.requirementsSubmitted || [
        { name: 'Valid Government ID', submitted: true, verified: false },
        { name: 'Proof of Residency or Billing', submitted: true, verified: false }
      ]
    };

    setDocumentRequests((prev) => [newReq, ...prev]);

    // Also auto-generate a queue ticket if express counter or scheduled for today
    if (data.processingMethod === 'express_counter') {
      createQueueTicket({
        residentName: newReq.residentName,
        residentId: newReq.residentId,
        serviceTitle: newReq.documentTitle,
        documentType: newReq.documentType,
        isSenior: false,
        isPWD: false,
        isPregnant: false,
        isEmergency: false,
        hasAppointment: true
      });
    }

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
            requirements = requirements.map((r) => (/\bid\b/i.test(r.name) ? { ...r, submitted: true, filePath: path } : r));
          }
          return supabase!
            .from('document_requests')
            .insert(toDocumentInsert({ ...newReq, requirementsSubmitted: requirements }))
            .select('reference_number, verification_code, fee, document_title, submitted_at, updated_at, requirements_submitted')
            .single();
        },
        (r) => ({ referenceNumber: r.reference_number, verificationCode: r.verification_code, fee: Number(r.fee), documentTitle: r.document_title, submittedAt: r.submitted_at, updatedAt: r.updated_at, requirementsSubmitted: r.requirements_submitted }),
        (saved) => addToast('Request submitted', `Reference ${saved.referenceNumber}. You can follow it in My Requests.`, 'success'),
      );
      return newReq;
    }
    logAudit('Submitted Document Request', 'Documents', `Reference ${refNum} for ${newReq.residentName} (${newReq.documentTitle})`);
    addToast('Request submitted', `Reference ${refNum}. You can follow it in My Requests.`, 'success');
    return newReq;
  };

  const updateDocumentRequestStatus = (id: string, status: RequestStatus, staffNotes?: string, rejectionReason?: string) => {
    const beforeDoc = documentRequests.find((r) => r.id === id);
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
          .eq('id', id),
      () => setDocumentRequests((prev) => prev.map((r) => (r.id === id && beforeDoc ? beforeDoc : r))),
    );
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

    const statusLabels: Record<RequestStatus, string> = {
      submitted: 'Submitted',
      under_review: 'Under Review',
      approved: 'Approved',
      ready_for_release: 'Ready for Release',
      completed: 'Completed',
      rejected: 'Rejected',
      returned: 'Returned for correction'
    };

    const ref = documentRequests.find((r) => r.id === id)?.referenceNumber ?? id;
    logAudit(`Updated Document Status to ${statusLabels[status]}`, 'Documents', `Request ${ref}. Staff: ${currentUser.name}`);
    addToast(`${ref}: ${statusLabels[status].toLowerCase()}`, 'The resident will see the update in My Requests.', 'success');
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
                ? req.requirementsSubmitted.map(r => (/id/i.test(r.name) ? { ...r, submitted: true, verified: false } : r))
                : req.requirementsSubmitted,
              status: 'submitted',
              updatedAt: now,
              staffNotes: changes.note ? `Resident: ${changes.note}` : undefined,
            }
          : req,
      ),
    );
    const before = documentRequests.find(r => r.id === id);
    if (before) {
      const requirements = changes.newIdFileName
        ? before.requirementsSubmitted.map(r => (/id/i.test(r.name) ? { ...r, submitted: true, verified: false } : r))
        : before.requirementsSubmitted;
      persist(
        'Your fixed request',
        async () => {
          let reqs = requirements;
          if (newIdFile) {
            const path = await uploadFile(newIdFile, 'requests', id);
            reqs = reqs.map((r) => (/\bid\b/i.test(r.name) ? { ...r, submitted: true, verified: false, filePath: path } : r));
          }
          return supabase!.from('document_requests').update({ purpose: changes.purpose ?? before.purpose, requirements_submitted: reqs, status: 'submitted' }).eq('id', id);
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

  const calculatePriority = (params: {
    isSenior?: boolean;
    isPWD?: boolean;
    isPregnant?: boolean;
    isEmergency?: boolean;
    hasAppointment?: boolean;
  }) => {
    let score = 20; // baseline wait score
    const factors: { factor: string; points: number; description: string }[] = [
      { factor: 'Base Citizen Queue', points: 20, description: 'General citizen arrival order' }
    ];

    if (params.isEmergency) {
      score += 50;
      factors.push({ factor: 'Emergency Medical / Urgent', points: 50, description: 'Urgent hospital or crisis endorsement' });
    }
    if (params.isSenior) {
      score += 30;
      factors.push({ factor: 'Senior Citizen Priority (RA 9994)', points: 30, description: 'Senior citizen lane entitlement' });
    }
    if (params.isPWD) {
      score += 30;
      factors.push({ factor: 'PWD Priority (RA 7277)', points: 30, description: 'Magna Carta for Persons with Disability' });
    }
    if (params.isPregnant) {
      score += 25;
      factors.push({ factor: 'Expectant Mother Priority', points: 25, description: 'Maternal health convenience lane' });
    }
    if (params.hasAppointment) {
      score += 15;
      factors.push({ factor: 'Online Scheduled Appointment', points: 15, description: 'Pre-booked time window via eKapitan portal' });
    }

    return { score, factors };
  };

  const createQueueTicket = (data: Partial<QueueTicket>): QueueTicket => {
    const nextNum = 'Q-' + (100 + queueTickets.length + 1);
    const { score, factors } = calculatePriority({
      isSenior: data.isSenior,
      isPWD: data.isPWD,
      isPregnant: data.isPregnant,
      isEmergency: data.isEmergency,
      hasAppointment: data.hasAppointment
    });

    const newTicket: QueueTicket = {
      id: 'q-' + Date.now(),
      ticketNumber: nextNum,
      residentName: data.residentName || 'Citizen Visitor',
      residentId: data.residentId,
      serviceTitle: data.serviceTitle || 'General Barangay Inquiry',
      documentType: data.documentType,
      priorityScore: score,
      priorityFactors: factors,
      isSenior: !!data.isSenior,
      isPWD: !!data.isPWD,
      isPregnant: !!data.isPregnant,
      isEmergency: !!data.isEmergency,
      hasAppointment: !!data.hasAppointment,
      status: 'waiting',
      issuedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      estimatedWaitMinutes: Math.max(3, Math.round((100 - score) / 5))
    };

    setQueueTickets((prev) => [...prev, newTicket]);
    logAudit('Generated Queue Ticket', 'Queue', `Ticket ${nextNum} for ${newTicket.residentName} (Priority: ${score})`);
    addToast(`Queue Ticket Issued: ${nextNum}`, `Estimated wait: ~${newTicket.estimatedWaitMinutes} minutes.`, 'info');
    return newTicket;
  };

  const callQueueTicket = (ticketId: string, counterNumber: number = 1) => {
    setQueueTickets((prev) =>
      prev.map((t) => {
        if (t.id === ticketId) {
          return {
            ...t,
            status: 'in_service',
            calledAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            counterNumber
          };
        }
        return t;
      })
    );
    const ticket = queueTickets.find((t) => t.id === ticketId);
    logAudit('Called Queue Ticket', 'Queue', `Ticket ${ticket?.ticketNumber} to Counter ${counterNumber}`);
    addToast(`Calling ${ticket?.ticketNumber}`, `Resident: ${ticket?.residentName} to Counter ${counterNumber}`, 'info');
  };

  const completeQueueTicket = (ticketId: string) => {
    setQueueTickets((prev) =>
      prev.map((t) => {
        if (t.id === ticketId) {
          return {
            ...t,
            status: 'completed',
            completedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          };
        }
        return t;
      })
    );
    const ticket = queueTickets.find((t) => t.id === ticketId);
    logAudit('Completed Queue Service', 'Queue', `Ticket ${ticket?.ticketNumber} served successfully.`);
    addToast('Service Completed', `Ticket ${ticket?.ticketNumber} marked as served.`, 'success');
  };

  const dismissQueueTicket = (ticketId: string) => {
    setQueueTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, status: 'no_show' } : t))
    );
    addToast('Ticket Marked as No Show', 'Ticket skipped and archived.', 'warning');
  };

  const createIncidentReport = (data: Partial<IncidentReport>, files?: File[]): IncidentReport => {
    const refNum = usingSupabase ? 'Saving…' : `INC-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newInc: IncidentReport = {
      id: 'inc-' + Date.now(),
      referenceNumber: refNum,
      category: data.category || 'Other Community Concern',
      title: data.title || 'Barangay Concern Report',
      description: data.description || '',
      location: data.location || 'Not given',
      purok: data.purok || 'Purok 1 - Centro',
      incidentDateTime: data.incidentDateTime || new Date().toISOString().substring(0, 16).replace('T', ' '),
      reporterName: data.isAnonymous ? 'Anonymous Resident' : (data.reporterName || currentUser.name),
      reporterContact: data.isAnonymous ? '' : (data.reporterContact || currentUser.email),
      isAnonymous: !!data.isAnonymous,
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
          if (failed) addToast(failed === 1 ? 'A photo wasn’t attached' : `${failed} photos weren’t attached`, 'Your report was still sent. You can show the photo to staff at the hall.', 'warning');
          const result = await supabase!.rpc('file_report', { report: toReportRpc({ ...newInc, attachmentPaths }) });
          return { ...result, data: result.data ? { ref: result.data as string, attachmentPaths } : null };
        },
        (r: { ref: string; attachmentPaths: string[] }) => ({ referenceNumber: r.ref, attachmentPaths: r.attachmentPaths }),
        (saved) => addToast('Report submitted', `Tracking number ${saved.referenceNumber}. Barangay staff will review it.`, 'success'),
      );
      return newInc;
    }
    logAudit('Submitted Community Incident Report', 'Records', `Incident Ref ${refNum}: ${newInc.title}`);
    addToast('Report submitted', `Tracking number ${refNum}. Barangay staff will review it.`, 'success');
    return newInc;
  };

  const updateIncidentReportStatus = (id: string, status: IncidentStatus, note: string, assignedTo?: string) => {
    const beforeInc = incidents.find((i) => i.id === id);
    if (beforeInc) {
      const entry = { status, updatedAt: new Date().toISOString(), updatedBy: currentUser.name, note };
      persist(
        'The report update',
        () =>
          supabase!
            .from('incident_reports')
            .update({
              status,
              status_history: [...beforeInc.statusHistory, entry],
              ...(assignedTo ? { assigned_to: assignedTo } : {}),
              ...(status === 'resolved' ? { resolution_summary: note } : {}),
            })
            .eq('id', id),
        () => setIncidents((prev) => prev.map((i) => (i.id === id ? beforeInc : i))),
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
            resolutionSummary: status === 'resolved' ? note : inc.resolutionSummary
          };
        }
        return inc;
      })
    );
    const ref = incidents.find((i) => i.id === id)?.referenceNumber ?? id;
    logAudit(`Updated Incident Status to ${status}`, 'Records', `Incident ${ref}. Staff: ${currentUser.name}`);
    addToast(`${ref} updated`, 'The resident will see the update in their report progress.', 'success');
  };

  /** Staff-only note on a report. Never shown to residents. */
  const setIncidentInternalNote = (id: string, note: string) => {
    const beforeInc = incidents.find((i) => i.id === id);
    setIncidents((prev) => prev.map((inc) => (inc.id === id ? { ...inc, internalNotes: note } : inc)));
    persist('The staff note', () => supabase!.from('incident_reports').update({ internal_notes: note }).eq('id', id), () =>
      setIncidents((prev) => prev.map((i) => (i.id === id && beforeInc ? beforeInc : i))),
    );
    const ref = incidents.find((i) => i.id === id)?.referenceNumber ?? id;
    logAudit('Updated Internal Note', 'Records', `Incident ${ref}. Staff: ${currentUser.name}`);
  };

  const registerResident = (data: Omit<Resident, 'id' | 'residentNumber' | 'registeredDate'>): Resident => {
    // Connected: the database gives the resident number (SA-YYYY-NNNN); it shows once saved.
    const resNum = usingSupabase ? 'Saving…' : `B4A-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newHousehold = usingSupabase && !households.some((h) => h.id === data.householdId);
    if (newHousehold) data = { ...data, householdId: crypto.randomUUID(), isHouseholdHead: true };
    const newResident: Resident = {
      ...data,
      id: usingSupabase ? crypto.randomUUID() : 'res-' + Date.now(),
      residentNumber: resNum,
      registeredDate: new Date().toLocaleDateString('en-CA')
    };

    // Automated duplicate check simulation
    const match = residents.find((r) => 
      (r.lastName.toLowerCase() === data.lastName.toLowerCase() && r.birthDate === data.birthDate) ||
      (r.contactNumber && r.contactNumber === data.contactNumber)
    );

    if (match) {
      // List only the fields that really match, and score from them (advisory only).
      const fields: string[] = [];
      if (match.lastName.toLowerCase() === data.lastName.toLowerCase()) fields.push(`Same last name: ${data.lastName}`);
      if (match.firstName.toLowerCase().split(' ')[0] === data.firstName.toLowerCase().split(' ')[0]) fields.push(`Same first name: ${data.firstName.split(' ')[0]}`);
      if (match.birthDate === data.birthDate) fields.push(`Same birthdate: ${data.birthDate}`);
      if (data.contactNumber && match.contactNumber === data.contactNumber) fields.push(`Same mobile number: ${data.contactNumber}`);
      if (match.purok === data.purok) fields.push(`Same purok: ${data.purok}`);
      const newFlag: DuplicateRecordFlag = {
        id: 'dup-' + Date.now(),
        sourceResidentId: newResident.id,
        matchedResidentId: match.id,
        matchScore: Math.min(95, 40 + fields.length * 15),
        matchingFields: fields,
        status: 'pending_review',
        detectedDate: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
        resolutionNotes: 'Profile matching algorithm detected potential duplicate record upon registration.'
      };
      setDuplicateFlags((prev) => [newFlag, ...prev]);
      addToast(
        'Possible duplicate record',
        `A similar record exists for ${match.firstName} ${match.lastName}. It was flagged for staff review; nothing was merged.`,
        'warning'
      );
    }

    setResidents((prev) => [newResident, ...prev]);
    if (!supabase) {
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
    addToast('Service added', `${item.title} ${item.availableOnline ? 'can now be requested online' : 'is saved but hidden from residents'}.`, 'success');
    return item;
  };

  const updateService = (id: string, updates: Partial<ServiceItem>) => {
    const before = services.find((s) => s.id === id);
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
    persist('The service', () => supabase!.from('services').update(toService(updates)).eq('id', id), () =>
      setServices((prev) => prev.map((s) => (s.id === id && before ? before : s))),
    );
    logAudit('Updated Service', 'Configuration', `${before?.title ?? id}: ${Object.keys(updates).join(', ')} changed. By ${currentUser.name}`);
    addToast('Service saved', `${before?.title ?? 'The service'} was updated.`, 'success');
  };

  /** Staff edit of a resident record (audit-logged). */
  const updateResident = (id: string, updates: Partial<Resident>) => {
    const r = residents.find((x) => x.id === id);
    setResidents((prev) => prev.map((x) => (x.id === id ? { ...x, ...updates } : x)));
    persist('The resident record', () => supabase!.from('residents').update(toResident(updates)).eq('id', id), () =>
      setResidents((prev) => prev.map((x) => (x.id === id && r ? r : x))),
    );
    logAudit('Updated Resident Record', 'Records', `${r?.residentNumber ?? id} (${Object.keys(updates).join(', ')}). Staff: ${currentUser.name}`);
    addToast('Resident record saved', `${r ? `${r.firstName} ${r.lastName}` : 'The record'} was updated.`, 'success');
  };

  /** Data Privacy Act: every time staff open a resident record, it is written to the audit log. */
  const recordResidentAccess = (id: string) => {
    const r = residents.find((x) => x.id === id);
    logAudit('Viewed Resident Record', 'Security', `${r?.residentNumber ?? id} opened by ${currentUser.name}`);
  };

  const resolveDuplicateFlag = (flagId: string, resolution: 'merge' | 'keep_separate' | 'false_positive', notes: string) => {
    setDuplicateFlags((prev) =>
      prev.map((f) => {
        if (f.id === flagId) {
          const statusMap = {
            merge: 'resolved_merged' as const,
            keep_separate: 'resolved_kept_separate' as const,
            false_positive: 'false_positive' as const
          };
          return {
            ...f,
            status: statusMap[resolution],
            reviewedBy: currentUser.name,
            resolutionNotes: notes
          };
        }
        return f;
      })
    );
    logAudit(`Resolved Duplicate Advisory (${resolution})`, 'Records', `Flag ID ${flagId}. Reviewer: ${currentUser.name}. Notes: ${notes}`);
    addToast('Duplicate Advisory Resolved', `Action recorded: ${resolution.replace('_', ' ')}`, 'success');
  };

  const updatePriorityConfig = (id: string, updates: Partial<PriorityCriteriaConfig>) => {
    setPriorityCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
    );
    logAudit('Updated Priority Criteria', 'Configuration', `Modified criterion ${id}: ${JSON.stringify(updates)}`);
    addToast('Priority Weight Updated', 'Queue calculation formula updated.', 'info');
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
    addToast('Knowledge Base Updated', 'AI Citizen Assistant will now incorporate this entry.', 'success');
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
    addToast('Knowledge Base Entry Updated', 'Changes saved successfully.', 'success');
  };

  const removeKnowledgeItem = (id: string) => {
    const item = knowledgeBase.find((k) => k.id === id);
    setKnowledgeBase((prev) => prev.filter((k) => k.id !== id));
    persist('Removing the answer', () => supabase!.from('knowledge_base').delete().eq('id', id), () => item && setKnowledgeBase((prev) => [item, ...prev]));
    logAudit('Removed AI Knowledge Item', 'Configuration', `"${item?.question ?? id}" removed by ${currentUser.name}`);
    addToast('Answer removed', 'Ka-Barangay AI will no longer use it.', 'success');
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
      status === 'cancelled' ? `${before?.residentName ?? 'The resident'} will see it in their notifications.` : `${before?.residentName ?? 'The resident'} came to the hall.`,
      'success',
    );
  };

  const bookAppointment = (data: Omit<Appointment, 'id' | 'referenceNumber'>): Appointment => {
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
      );
      return newApt;
    }
    logAudit('Scheduled Citizen Appointment', 'Queue', `Appointment ${refNum} on ${data.date} (${data.timeSlot})`);
    addToast('Appointment booked', `${data.date}, ${data.timeSlot}. Reference ${refNum}.`, 'success');
    return newApt;
  };

  const createPrintRequest = (
    data: Omit<PrintRequest, 'id' | 'referenceNumber' | 'status' | 'submittedAt'>,
    file?: File | null,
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
        (saved) => addToast('Print request submitted', `Reference ${saved.referenceNumber}. We will tell you when it is ready.`, 'success'),
      );
      return newReq;
    }
    logAudit('Submitted Print Request', 'Documents', `Reference ${refNum} for ${newReq.residentName} (${newReq.pages} pages x ${newReq.copies})`);
    addToast('Print request submitted', `Reference ${refNum}. We will tell you when it is ready.`, 'success');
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
    addToast(`${ref}: ${labels[status]}`, 'The resident will see the update in My Requests.', 'success');
  };

  const createCourtReservation = (data: Pick<CourtReservation, 'date' | 'slotId' | 'activity'>): CourtReservation => {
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
        (saved) => addToast('Reservation request sent', `Reference ${saved.referenceNumber}. We will tell you once the barangay approves it.`, 'success'),
      );
      return newRes;
    }
    const slot = COURT_SLOTS.find((s) => s.id === data.slotId);
    logAudit('Submitted Court Reservation', 'Queue', `Reservation ${refNum} on ${data.date} (${slot?.label ?? data.slotId})`);
    addToast('Reservation request sent', `Reference ${refNum}. We will tell you once the barangay approves it.`, 'success');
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
    addToast(`${ref}: ${status}`, 'The resident will see the update in My Requests.', 'success');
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
      affected.length ? `${affected.length} booking${affected.length === 1 ? ' was' : 's were'} cancelled and the residents will be told why.` : 'Residents can no longer book it.',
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
    addToast('Staff account added', `${p.name} can now be assigned work.`, 'success');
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
          linked ? `${p.name} can now sign in as staff.` : `Ask ${p.name} to sign up in the app with ${p.email}, then try again.`,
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
    addToast('Staff account saved', `${before?.name ?? 'The account'} was updated.`, 'success');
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
        addToast('Your account is verified', 'You can now use every service, including document requests.', 'success');
        reloadResidents(); // their own resident record is now readable
      } else if (data.verification_status === 'rejected') {
        addToast('We couldn’t verify your account', data.rejection_reason || 'Please visit the barangay hall with a valid ID.', 'warning');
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
    addToast('Official Updated', 'The barangay official record has been updated successfully.', 'success');
  };

  const addOfficial = (data: Omit<Official, 'id'>) => {
    const newOfficial: Official = {
      ...data,
      id: crypto.randomUUID()
    };
    setOfficials((prev) => [...prev, newOfficial]);
    persist('The official', () => supabase!.from('officials').insert(toOfficial(newOfficial)), () => setOfficials((prev) => prev.filter((o) => o.id !== newOfficial.id)));
    logAudit('Add Official', 'Records', `Added new official: ${data.name}`);
    addToast('Official Added', 'A new barangay official has been added to the directory.', 'success');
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
    addToast('Announcement Posted', 'The advisory is now visible to the public.', 'success');
  };

  const callNextQueueTicket = (counterNumber: number) => {
    const nextTicket = queueTickets.find(t => t.status === 'waiting');
    if (nextTicket) {
      callQueueTicket(nextTicket.id, counterNumber);
    } else {
      addToast('Queue Empty', 'There are no waiting tickets in the queue.', 'info');
    }
  };

  return (
    <BarangayContext.Provider
      value={{
        sampleData,
        setSampleData,
        isAuthenticated,
        setIsAuthenticated,
        currentRole,
        setCurrentRole,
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
        queueTickets,
        incidents,
        appointments,
        announcements,
        auditLogs,
        knowledgeBase,
        priorityCriteria,
        createDocumentRequest,
        updateDocumentRequestStatus,
        assignDocumentRequest,
        resubmitDocumentRequest,
        barangayStaff: personnel.filter((p) => p.status === 'active').map((p) => p.name),
        staffFor: (area: AccessArea) => personnel.filter((p) => p.status === 'active' && p.access.includes(area)).map((p) => p.name),
        personnel,
        addPersonnel,
        updatePersonnel,
        linkPersonnelAccount,
        staffInvites,
        createStaffInvite,
        myAccess,
        createQueueTicket,
        callQueueTicket,
        callNextQueueTicket,
        completeQueueTicket,
        dismissQueueTicket,
        createIncidentReport,
        updateIncidentReportStatus,
        setIncidentInternalNote,
        registerResident,
        reloadResidents,
        resolveDuplicateFlag,
        updateResident,
        addService,
        updateService,
        recordResidentAccess,
        updatePriorityConfig,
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
        smsUpdates,
        setSmsUpdates,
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
