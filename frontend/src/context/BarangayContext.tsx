import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { normalizeMobile } from '../lib/phone';
import type { User } from '@supabase/supabase-js';
import { supabase, usingSupabase, friendlyAuthError, setRememberMe, openedFromResetLink } from '../lib/supabase';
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
  createDocumentRequest: (data: Partial<DocumentRequest>) => DocumentRequest;
  updateDocumentRequestStatus: (id: string, status: RequestStatus, staffNotes?: string, rejectionReason?: string) => void;
  assignDocumentRequest: (id: string, staffName: string) => void;
  /** Resident fixes a request that staff returned, and sends it again for checking. */
  resubmitDocumentRequest: (id: string, changes: { purpose?: string; contactNumber?: string; appointmentDate?: string; newIdFileName?: string; note?: string }) => void;
  /** Names of active staff, for "Assigned to" lists. */
  barangayStaff: string[];
  /** Active staff who have access to one area (e.g. only staff who handle documents). */
  staffFor: (area: AccessArea) => string[];
  personnel: Personnel[];
  addPersonnel: (data: Omit<Personnel, 'id' | 'addedOn' | 'lastActive'>) => Personnel;
  updatePersonnel: (id: string, updates: Partial<Personnel>) => void;
  
  createQueueTicket: (data: Partial<QueueTicket>) => QueueTicket;
  callQueueTicket: (ticketId: string, counterNumber?: number) => void;
  callNextQueueTicket: (counterNumber: number) => void;
  completeQueueTicket: (ticketId: string) => void;
  dismissQueueTicket: (ticketId: string) => void;
  
  createIncidentReport: (data: Partial<IncidentReport>) => IncidentReport;
  updateIncidentReportStatus: (id: string, status: IncidentStatus, note: string, assignedTo?: string) => void;
  setIncidentInternalNote: (id: string, note: string) => void;
  
  registerResident: (data: Omit<Resident, 'id' | 'residentNumber' | 'registeredDate'>) => Resident;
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

  // Printing
  printRequests: PrintRequest[];
  createPrintRequest: (data: Omit<PrintRequest, 'id' | 'referenceNumber' | 'status' | 'submittedAt'>) => PrintRequest;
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

const SAMPLE_APPOINTMENTS: Appointment[] = [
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
  const [services, setServices] = useState<ServiceItem[]>(INITIAL_SERVICES);
  const [residents, setResidents] = useState<Resident[]>(INITIAL_RESIDENTS);
  const [households] = useState<Household[]>(INITIAL_HOUSEHOLDS);
  const [duplicateFlags, setDuplicateFlags] = useState<DuplicateRecordFlag[]>(INITIAL_DUPLICATE_FLAGS);
  const [officials, setOfficials] = useState<Official[]>(INITIAL_OFFICIALS);
  const [documentRequests, setDocumentRequests] = useState<DocumentRequest[]>(() => sample(INITIAL_DOCUMENT_REQUESTS));
  const [queueTickets, setQueueTickets] = useState<QueueTicket[]>(() => sample(INITIAL_QUEUE));
  const [incidents, setIncidents] = useState<IncidentReport[]>(() => sample(INITIAL_INCIDENTS));
  const [appointments, setAppointments] = useState<Appointment[]>(() => sample(SAMPLE_APPOINTMENTS));
  const [printRequests, setPrintRequests] = useState<PrintRequest[]>(() => sample(INITIAL_PRINT_REQUESTS));
  const [courtSlots] = useState<CourtSlot[]>(COURT_SLOTS);
  const [courtReservations, setCourtReservations] = useState<CourtReservation[]>(() => sample(INITIAL_COURT_RESERVATIONS));
  const [courtClosures, setCourtClosures] = useState<CourtClosure[]>(INITIAL_COURT_CLOSURES);
  const [personnel, setPersonnel] = useState<Personnel[]>(INITIAL_PERSONNEL);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [smsUpdates, setSmsUpdates] = useState<boolean>(true);
  const [announcements, setAnnouncements] = useState<Announcement[]>(() => sample(INITIAL_ANNOUNCEMENTS));
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(INITIAL_AUDIT_LOGS);
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseItem[]>(INITIAL_KNOWLEDGE_BASE);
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
    setDocumentRequests(pick(INITIAL_DOCUMENT_REQUESTS));
    setQueueTickets(pick(INITIAL_QUEUE));
    setIncidents(pick(INITIAL_INCIDENTS));
    setAppointments(pick(SAMPLE_APPOINTMENTS));
    setPrintRequests(pick(INITIAL_PRINT_REQUESTS));
    setCourtReservations(pick(INITIAL_COURT_RESERVATIONS));
    setAnnouncements(pick(INITIAL_ANNOUNCEMENTS));
    setReadNotificationIds([]);
    addToast(on ? 'Sample data on' : 'Sample data off', on ? 'Showing made-up records.' : 'Showing an empty, new account.', 'info');
  };

  const logAudit = (action: string, category: 'Records' | 'Documents' | 'Queue' | 'Security' | 'Configuration', details: string) => {
    const newLog: AuditLog = {
      id: 'log-' + Date.now(),
      timestamp: new Date().toLocaleString('en-US', { hour12: false }),
      userName: currentUser.name,
      userRole: currentUser.roleTitle,
      action,
      category,
      details,
      ipAddress: '192.168.1.45 (Local Node)'
    };
    setAuditLogs((prev) => [newLog, ...prev]);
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
      .select('full_name, email, role, role_title, resident_id, mobile, verification_status')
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
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        signedInId.current = null;
        setIsAuthenticatedState(false);
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        holdAuth.current = true;
        setPasswordRecovery(true);
        return;
      }
      if ((event === 'INITIAL_SESSION' || event === 'SIGNED_IN') && session && !holdAuth.current && signedInId.current !== session.user.id) {
        // Load the profile outside this callback; Supabase advises against awaiting its calls in here.
        setTimeout(async () => {
          if (active && !holdAuth.current) enterAs(await loadProfile(session.user), event === 'SIGNED_IN');
        }, 0);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const createDocumentRequest = (data: Partial<DocumentRequest>): DocumentRequest => {
    const refNum = `REQ-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const verCode = `VER-B4A-${Math.floor(10000 + Math.random() * 90000)}-${Math.floor(10 + Math.random() * 90)}`;
    
    const newReq: DocumentRequest = {
      id: 'req-' + Date.now(),
      referenceNumber: refNum,
      documentType: data.documentType || 'barangay_clearance',
      documentTitle: data.documentTitle || 'Barangay Clearance',
      residentId: data.residentId || currentUser.residentId || 'res-001',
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

    logAudit('Submitted Document Request', 'Documents', `Reference ${refNum} for ${newReq.residentName} (${newReq.documentTitle})`);
    addToast('Request submitted', `Reference ${refNum}. You can follow it in My Requests.`, 'success');
    return newReq;
  };

  const updateDocumentRequestStatus = (id: string, status: RequestStatus, staffNotes?: string, rejectionReason?: string) => {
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
    const ref = documentRequests.find(r => r.id === id)?.referenceNumber ?? id;
    logAudit('Resident fixed and resent a returned request', 'Documents', `Request ${ref}`);
  };

  const assignDocumentRequest = (id: string, staffName: string) => {
    setDocumentRequests((prev) => prev.map((r) => (r.id === id ? { ...r, assignedStaffName: staffName } : r)));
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

  const createIncidentReport = (data: Partial<IncidentReport>): IncidentReport => {
    const refNum = `INC-2026-${Math.floor(1000 + Math.random() * 9000)}`;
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
    logAudit('Submitted Community Incident Report', 'Records', `Incident Ref ${refNum}: ${newInc.title}`);
    addToast('Report submitted', `Tracking number ${refNum}. Barangay staff will review it.`, 'success');
    return newInc;
  };

  const updateIncidentReportStatus = (id: string, status: IncidentStatus, note: string, assignedTo?: string) => {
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
    setIncidents((prev) => prev.map((inc) => (inc.id === id ? { ...inc, internalNotes: note } : inc)));
    const ref = incidents.find((i) => i.id === id)?.referenceNumber ?? id;
    logAudit('Updated Internal Note', 'Records', `Incident ${ref}. Staff: ${currentUser.name}`);
  };

  const registerResident = (data: Omit<Resident, 'id' | 'residentNumber' | 'registeredDate'>): Resident => {
    const resNum = `B4A-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newResident: Resident = {
      ...data,
      id: 'res-' + Date.now(),
      residentNumber: resNum,
      registeredDate: new Date().toISOString().split('T')[0]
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
    logAudit('Registered New Resident', 'Records', `Resident ${resNum}: ${newResident.firstName} ${newResident.lastName}`);
    addToast('Resident added', `Resident number ${resNum}.`, 'success');
    return newResident;
  };

  const addService = (data: Omit<ServiceItem, 'id'>): ServiceItem => {
    const item: ServiceItem = { ...data, id: 'svc-' + Date.now() };
    setServices((prev) => [...prev, item]);
    logAudit('Added Service', 'Configuration', `${item.title} (fee ${item.fee}). By ${currentUser.name}`);
    addToast('Service added', `${item.title} ${item.availableOnline ? 'can now be requested online' : 'is saved but hidden from residents'}.`, 'success');
    return item;
  };

  const updateService = (id: string, updates: Partial<ServiceItem>) => {
    const before = services.find((s) => s.id === id);
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
    logAudit('Updated Service', 'Configuration', `${before?.title ?? id}: ${Object.keys(updates).join(', ')} changed. By ${currentUser.name}`);
    addToast('Service saved', `${before?.title ?? 'The service'} was updated.`, 'success');
  };

  /** Staff edit of a resident record (audit-logged). */
  const updateResident = (id: string, updates: Partial<Resident>) => {
    const r = residents.find((x) => x.id === id);
    setResidents((prev) => prev.map((x) => (x.id === id ? { ...x, ...updates } : x)));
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
      id: 'kb-' + Date.now(),
      lastUpdated: new Date().toISOString().split('T')[0]
    };
    setKnowledgeBase((prev) => [newItem, ...prev]);
    logAudit('Added AI Knowledge Item', 'Configuration', `New FAQ added: "${item.question}"`);
    addToast('Knowledge Base Updated', 'AI Citizen Assistant will now incorporate this entry.', 'success');
  };

  const updateKnowledgeItem = (id: string, updates: Partial<KnowledgeBaseItem>) => {
    setKnowledgeBase((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates, lastUpdated: new Date().toISOString().split('T')[0] } : item))
    );
    logAudit('Updated AI Knowledge Item', 'Configuration', `Edited FAQ item ${id}`);
    addToast('Knowledge Base Entry Updated', 'Changes saved successfully.', 'success');
  };

  const removeKnowledgeItem = (id: string) => {
    const item = knowledgeBase.find((k) => k.id === id);
    setKnowledgeBase((prev) => prev.filter((k) => k.id !== id));
    logAudit('Removed AI Knowledge Item', 'Configuration', `"${item?.question ?? id}" removed by ${currentUser.name}`);
    addToast('Answer removed', 'Ka-Barangay AI will no longer use it.', 'success');
  };

  const bookAppointment = (data: Omit<Appointment, 'id' | 'referenceNumber'>): Appointment => {
    const refNum = `APT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newApt: Appointment = {
      ...data,
      id: 'apt-' + Date.now(),
      referenceNumber: refNum
    };
    setAppointments((prev) => [newApt, ...prev]);
    logAudit('Scheduled Citizen Appointment', 'Queue', `Appointment ${refNum} on ${data.date} (${data.timeSlot})`);
    addToast('Appointment booked', `${data.date}, ${data.timeSlot}. Reference ${refNum}.`, 'success');
    return newApt;
  };

  const createPrintRequest = (
    data: Omit<PrintRequest, 'id' | 'referenceNumber' | 'status' | 'submittedAt'>
  ): PrintRequest => {
    const refNum = `PRT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newReq: PrintRequest = {
      ...data,
      id: 'prt-' + Date.now(),
      referenceNumber: refNum,
      status: 'pending',
      submittedAt: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    };
    setPrintRequests((prev) => [newReq, ...prev]);
    logAudit('Submitted Print Request', 'Documents', `Reference ${refNum} for ${newReq.residentName} (${newReq.pages} pages x ${newReq.copies})`);
    addToast('Print request submitted', `Reference ${refNum}. We will tell you when it is ready.`, 'success');
    return newReq;
  };

  const updatePrintRequestStatus = (id: string, status: PrintStatus, notes?: string) => {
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
    const refNum = `CRT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newRes: CourtReservation = {
      ...data,
      id: 'crt-' + Date.now(),
      referenceNumber: refNum,
      residentId: currentUser.residentId || currentUser.id,
      residentName: currentUser.name,
      status: 'pending',
      submittedAt: new Date().toLocaleString('en-US', { hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    };
    setCourtReservations((prev) => [newRes, ...prev]);
    const slot = COURT_SLOTS.find((s) => s.id === data.slotId);
    logAudit('Submitted Court Reservation', 'Queue', `Reservation ${refNum} on ${data.date} (${slot?.label ?? data.slotId})`);
    addToast('Reservation request sent', `Reference ${refNum}. We will tell you once the barangay approves it.`, 'success');
    return newRes;
  };

  const updateCourtReservationStatus = (id: string, status: CourtReservationStatus, notes?: string) => {
    setCourtReservations((prev) => prev.map((r) => (r.id === id ? { ...r, status, notes: notes ?? r.notes } : r)));
    const ref = courtReservations.find((r) => r.id === id)?.referenceNumber ?? id;
    logAudit('Updated Court Reservation', 'Queue', `Court reservation ${ref} set to ${status}. Staff: ${currentUser.name}`);
    addToast(`${ref}: ${status}`, 'The resident will see the update in My Requests.', 'success');
  };

  const closeCourtDate = (date: string, reason: string) => {
    setCourtClosures((prev) => [...prev.filter((c) => c.date !== date), { date, reason }]);
    // Bookings on that day can't go ahead: cancel them and tell the residents why.
    const affected = courtReservations.filter((r) => r.date === date && (r.status === 'pending' || r.status === 'approved'));
    if (affected.length) {
      setCourtReservations((prev) =>
        prev.map((r) => (affected.some((a) => a.id === r.id) ? { ...r, status: 'cancelled', notes: `Court closed: ${reason}` } : r))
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
    setCourtClosures((prev) => prev.filter((c) => c.date !== date));
    logAudit('Reopened Court Date', 'Configuration', `Court reopened on ${date}. Staff: ${currentUser.name}`);
    addToast('Court reopened for that day', 'Residents can book it again.', 'success');
  };

  const addPersonnel = (data: Omit<Personnel, 'id' | 'addedOn' | 'lastActive'>): Personnel => {
    const p: Personnel = { ...data, id: 'stf-' + Date.now(), addedOn: new Date().toISOString().slice(0, 10) };
    setPersonnel((prev) => [p, ...prev]);
    logAudit('Added Staff Account', 'Security', `${p.name} (${p.position}), role ${p.role}, access: ${p.access.join(', ')}. By ${currentUser.name}`);
    addToast('Staff account added', `${p.name} can now be assigned work.`, 'success');
    return p;
  };

  const updatePersonnel = (id: string, updates: Partial<Personnel>) => {
    const before = personnel.find((p) => p.id === id);
    setPersonnel((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates } : p)));
    logAudit('Updated Staff Account', 'Security', `${before?.name ?? id}: ${Object.keys(updates).join(', ')} changed. By ${currentUser.name}`);
    addToast('Staff account saved', `${before?.name ?? 'The account'} was updated.`, 'success');
  };

  const markNotificationsRead = (ids: string[]) => {
    setReadNotificationIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const updateResidentContact = (residentId: string, contact: { contactNumber: string; email?: string }) => {
    setResidents((prev) => prev.map((r) => (r.id === residentId ? { ...r, ...contact } : r)));
    if (currentUser.residentId === residentId && contact.email) {
      setCurrentUser((u) => ({ ...u, email: contact.email ?? u.email }));
    }
    logAudit('Updated Contact Details', 'Records', `Resident ${residentId} updated their contact details`);
  };

  const updateOfficial = (id: string, updates: Partial<Official>) => {
    setOfficials((prev) => prev.map((o) => (o.id === id ? { ...o, ...updates } : o)));
    logAudit('Update Official', 'Records', `Updated official record for ID: ${id}`);
    addToast('Official Updated', 'The barangay official record has been updated successfully.', 'success');
  };

  const addOfficial = (data: Omit<Official, 'id'>) => {
    const newOfficial: Official = {
      ...data,
      id: `off-${Date.now()}`
    };
    setOfficials((prev) => [...prev, newOfficial]);
    logAudit('Add Official', 'Records', `Added new official: ${data.name}`);
    addToast('Official Added', 'A new barangay official has been added to the directory.', 'success');
    return newOfficial;
  };

  const createAnnouncement = (data: Partial<Announcement>) => {
    const newAnnouncement: Announcement = {
      id: 'ann-' + Date.now(),
      title: data.title || '',
      content: data.content || '',
      category: data.category as any || 'Advisory',
      targetPurok: data.targetPurok || 'All',
      isUrgent: !!data.isUrgent,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      author: currentUser.name
    };
    setAnnouncements(prev => [newAnnouncement, ...prev]);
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
        createQueueTicket,
        callQueueTicket,
        callNextQueueTicket,
        completeQueueTicket,
        dismissQueueTicket,
        createIncidentReport,
        updateIncidentReportStatus,
        setIncidentInternalNote,
        registerResident,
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
