/** Account roles: resident, admin, super admin. Guest is browsing without an account. */
export type UserRole = 'citizen' | 'admin' | 'superadmin' | 'guest';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  roleTitle: string;
  email: string;
  avatar?: string;
  residentId?: string;
  mobile?: string;
  /** Real accounts only: staff verify a new resident before they can send requests. */
  accountStatus?: 'pending' | 'verified' | 'rejected';
  /** Why staff couldn't verify the account (shown to the resident). */
  rejectionReason?: string;
  /** When staff verified the account. */
  verifiedAt?: string;
}

export type ResidentStatus = 'active' | 'archived' | 'deceased' | 'transferred';

export interface Official {
  id: string;
  name: string;
  position: string;
  committee: string;
  contactDetails: string;
  status: 'Active (Incumbent)' | 'Inactive (Former)' | 'Suspended' | 'On Leave (Absent)';
  avatarUrl?: string;
}

export interface Resident {
  id: string;
  residentNumber: string; // e.g., "B4A-2024-0012"
  firstName: string;
  middleName?: string;
  lastName: string;
  suffix?: string;
  birthDate: string;
  gender: 'Male' | 'Female' | 'Other';
  civilStatus: 'Single' | 'Married' | 'Widowed' | 'Separated';
  address: string;
  purok: string; // e.g. "Purok 1 - Riverside"
  householdId: string;
  isHouseholdHead: boolean;
  contactNumber: string;
  email?: string;
  occupation: string;
  isSenior: boolean;
  isPWD: boolean;
  isIndigent?: boolean;
  isVoter: boolean;
  registeredDate: string;
  status: ResidentStatus;
  notes?: string;
}

export interface Household {
  id: string;
  householdNumber: string;
  headName: string;
  headResidentId: string;
  purok: string;
  address: string;
  memberCount: number;
  monthlyIncomeBracket: string;
  is4PsBeneficiary: boolean;
}

export interface DuplicateRecordFlag {
  id: string;
  sourceResidentId: string;
  matchedResidentId: string;
  matchScore: number; // 0-100%
  matchingFields: string[]; // e.g. ["Name similarity: 92%", "Exact birthdate match", "Same Purok"]
  status: 'pending_review' | 'resolved_merged' | 'resolved_kept_separate' | 'false_positive';
  detectedDate: string;
  reviewedBy?: string;
  resolutionNotes?: string;
}

export type DocumentType = 
  | 'barangay_clearance' 
  | 'certificate_of_residency' 
  | 'certificate_of_indigency' 
  | 'business_clearance' 
  | 'first_time_jobseeker'
  | 'good_moral';

export type RequestStatus = 
  | 'submitted' 
  | 'under_review' 
  | 'approved' 
  | 'ready_for_release' 
  | 'completed' 
  | 'rejected'
  | 'returned'; // sent back to the resident to fix something (see staffNotes)

export interface DocumentRequest {
  id: string;
  referenceNumber: string; // e.g. "REQ-2026-0819"
  documentType: DocumentType;
  documentTitle: string;
  residentId: string;
  residentName: string;
  purok: string;
  contactNumber: string;
  purpose: string;
  status: RequestStatus;
  submittedAt: string;
  updatedAt: string;
  completedAt?: string;
  fee: number;
  isFreeDueToExemption: boolean; // e.g. First-time jobseeker or indigency
  exemptionReason?: string;
  processingMethod: 'pickup' | 'express_counter' | 'digital_copy';
  appointmentDate?: string;
  appointmentTime?: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  staffNotes?: string;
  /** What the resident wrote when they fixed and resent a returned request. */
  residentNote?: string;
  verificationCode: string; // Printed under the QR code; typed in to check a document
  /** Set once, by the database, when the request is first approved (migrations/014). */
  issuedAt?: string;
  /** SHA-256 of id | type | resident id | name | issue date, stored at issuance and put in the QR code. */
  documentHash?: string;
  rejectionReason?: string;
  /** From the resident record when the request was made (lib/priority.ts). */
  isSenior?: boolean;
  isPwd?: boolean;
  /** Marked by staff. */
  isPregnant?: boolean;
  /** Why the resident needs it urgently. Counts for priority only once staff confirm it. */
  urgentReason?: string;
  emergency?: 'none' | 'requested' | 'confirmed' | 'declined';
  requirementsSubmitted: {
    name: string;
    submitted: boolean;
    verified: boolean;
    /** The uploaded file (private "uploads" bucket), e.g. the ID photo. */
    filePath?: string;
  }[];
}

export interface ServiceItem {
  id: DocumentType | string;
  title: string;
  category: 'Clearance' | 'Certification' | 'Permit' | 'Social Service';
  description: string;
  fee: number;
  isFreeForEligible: boolean;
  eligibleCriteria: string;
  processingTime: string;
  requirements: string[];
  validityMonths: number;
  availableOnline: boolean;
}

export type IncidentCategory = 
  | 'Noise Disturbance' 
  | 'Neighbor Dispute' 
  | 'Sanitation & Garbage' 
  | 'Public Safety / Streetlight' 
  | 'Stray Animal Concern' 
  | 'Drainage / Flooding' 
  | 'Health or Medical Concern'
  | 'Other Community Concern';

/** How soon a report needs attention (Chapter 3, AI Incident Screening). */
export type ReportUrgency = 'normal' | 'high' | 'urgent';

export type IncidentStatus = 
  | 'received' 
  | 'assigned' 
  | 'in_progress' 
  | 'hearing_scheduled' 
  | 'resolved' 
  | 'dismissed';

export interface IncidentReport {
  id: string;
  referenceNumber: string; // e.g. "INC-2026-0312"
  category: IncidentCategory;
  title: string;
  description: string;
  location: string;
  purok: string;
  incidentDateTime: string;
  reporterName: string;
  reporterContact: string;
  isAnonymous: boolean;
  status: IncidentStatus;
  statusHistory: {
    status: IncidentStatus;
    updatedAt: string;
    updatedBy: string;
    note: string;
  }[];
  assignedTo?: string;
  assignedRole?: string;
  /** The official the report was given to, and who the system suggested then (migrations/016). */
  assignedOfficialId?: string;
  recommendedOfficialId?: string;
  internalNotes?: string;
  resolutionSummary?: string;
  submittedAt: string;
  /** Photos or PDFs the reporter attached (private "uploads" bucket). */
  attachmentPaths?: string[];
  /* Screening (migrations/015, lib/screening.ts). Staff only; advisory. */
  /** Final level: the higher of the keyword level and the AI level. */
  urgency?: ReportUrgency;
  ruleUrgency?: ReportUrgency;
  /** The keywords that matched. */
  matchedKeywords?: string[];
  aiCategory?: IncidentCategory;
  aiUrgency?: ReportUrgency;
  /** An open report this one may be about (TF-IDF similarity at or above the threshold). */
  relatedReportId?: string;
  similarity?: number;
  /** When the AI and similarity checks ran. */
  screenedAt?: string;
  /** Sent without an account: unverified. */
  isGuest?: boolean;
}

export interface Appointment {
  id: string;
  residentName: string;
  residentId: string;
  contactNumber: string;
  serviceTitle: string;
  date: string;
  timeSlot: string; // e.g. "09:00 AM - 10:00 AM"
  status: 'confirmed' | 'completed' | 'cancelled' | 'rescheduled';
  referenceNumber: string;
}

export type PrintStatus = 'pending' | 'processing' | 'ready_for_pickup' | 'completed' | 'rejected';
export type PaperSize = 'A4' | 'Letter' | 'Legal';
export type PrintColor = 'black_and_white' | 'color';
export type PrintSides = 'one_sided' | 'two_sided';

export interface PrintRequest {
  id: string;
  referenceNumber: string; // e.g. "PRT-2026-0087"
  residentId: string;
  residentName: string;
  fileName: string;
  /** The uploaded file in the private "uploads" bucket. */
  filePath?: string;
  pages: number;
  copies: number;
  paperSize: PaperSize;
  color: PrintColor;
  sides: PrintSides;
  status: PrintStatus; // printing is free of charge for residents
  submittedAt: string;
  notes?: string;
  rejectionReason?: string;
}

export type CourtReservationStatus = 'pending' | 'approved' | 'declined' | 'cancelled' | 'completed';

export interface CourtSlot {
  id: string; // e.g. "16-18"
  label: string; // e.g. "4:00 PM to 6:00 PM"
  short: string; // e.g. "4 PM"
}

export interface CourtReservation {
  id: string;
  referenceNumber: string; // e.g. "CRT-2026-0153"
  residentId: string;
  residentName: string;
  date: string; // YYYY-MM-DD
  slotId: string; // CourtSlot.id
  activity: string;
  status: CourtReservationStatus;
  submittedAt: string;
  notes?: string; // e.g. reason when declined
}

/** A date the barangay closed the court (events, repairs). Set by admins. */
export interface CourtClosure {
  date: string; // YYYY-MM-DD
  reason: string;
}

/** Areas of the admin side a staff account can use. */
export type AccessArea = 'documents' | 'complaints' | 'printing' | 'court' | 'residents' | 'management' | 'reports' | 'users';

/** Preset bundles of access; staff can still be given or denied single areas. */
export type StaffRole = 'super_admin' | 'administrator' | 'records' | 'desk' | 'peace_order' | 'health' | 'viewer';

export interface Personnel {
  id: string;
  name: string;
  position: string; // e.g. "Records Clerk", "Tanod Commander"
  role: StaffRole;
  access: AccessArea[];
  email: string;
  mobile: string;
  status: 'active' | 'on_leave' | 'deactivated';
  lastActive?: string; // date string
  addedOn: string; // YYYY-MM-DD
  /** Connected only: whether an app account with this email is linked (it signs in as staff). */
  accountLinked?: boolean;
}

export interface Announcement {
  id: string;
  title: string;
  category: 'Advisory' | 'Health' | 'Event' | 'Program' | 'Emergency';
  content: string;
  date: string;
  author: string;
  isUrgent: boolean;
  targetPurok?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userName: string;
  userRole: string;
  action: string;
  category: 'Records' | 'Documents' | 'Queue' | 'Security' | 'Configuration';
  details: string;
  ipAddress?: string;
}

export interface KnowledgeBaseItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  keywords: string[];
  lastUpdated: string;
}
