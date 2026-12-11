import type { Announcement, Appointment, DocumentRequest, IncidentCategory, IncidentReport, IncidentStatus, PrintRequest, PrintStatus, RequestStatus, Resident } from '../types';
import { INITIAL_ANNOUNCEMENTS, INITIAL_DOCUMENT_REQUESTS, INITIAL_INCIDENTS, INITIAL_PRINT_REQUESTS, INITIAL_RESIDENTS } from './mockData';

/*
 * Made-up records for Settings → Developer → Data (npm run dev only, loaded on demand).
 * Built from the normal sample records with new ids, names, dates and statuses.
 */

const FIRST = ['Maria', 'Jose', 'Ana', 'Juan', 'Rosa', 'Pedro', 'Liza', 'Mark', 'Grace', 'Ramon', 'Joy', 'Carlo', 'Ella', 'Noel', 'Bea', 'Paolo'];
const LAST = ['Santos', 'Reyes', 'Cruz', 'Bautista', 'Garcia', 'Mendoza', 'Torres', 'Flores', 'Ramos', 'Aquino', 'Villanueva', 'Castillo', 'Navarro', 'Dela Cruz'];
const PUROKS = ['Purok 1 - Riverside', 'Purok 2 - Riverside', 'Purok 3 - Hilltop', 'Purok 4 - Central', 'Purok 5 - Seaside'];
const DOC_STATUS: RequestStatus[] = ['submitted', 'under_review', 'approved', 'ready_for_release', 'completed', 'rejected', 'returned'];
const INC_STATUS: IncidentStatus[] = ['received', 'assigned', 'in_progress', 'hearing_scheduled', 'resolved', 'dismissed'];
const PRINT_STATUS: PrintStatus[] = ['pending', 'processing', 'ready_for_pickup', 'completed', 'rejected'];

const pick = <T,>(list: T[], i: number) => list[i % list.length];
/** A date spread over the last ~4 months, formatted like the app's own dates. */
const daysAgo = (i: number) =>
  new Date(Date.now() - ((i * 37) % 120) * 86_400_000 - (i % 9) * 3_600_000).toLocaleString('en-US', {
    hour12: true, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
const ref = (prefix: string, i: number) => `${prefix}-2026-${String(5000 + i).padStart(4, '0')}`;

/** A barangay with a lot going on: 200 residents, 300 document requests, 120 reports, 80 print jobs, 20 announcements. */
export const busyBarangay = () => {
  const stamp = Date.now();
  const residents: Resident[] = Array.from({ length: 200 }, (_, i) => ({
    ...pick(INITIAL_RESIDENTS, i),
    id: `res-busy-${stamp}-${i}`,
    residentNumber: `B4A-2026-${String(3000 + i).padStart(4, '0')}`,
    firstName: pick(FIRST, i),
    lastName: pick(LAST, i * 7 + 3),
    purok: pick(PUROKS, i),
    contactNumber: `0917${String(1000000 + i * 7919).slice(-7)}`,
  }));
  const name = (i: number) => `${residents[i % residents.length].firstName} ${residents[i % residents.length].lastName}`;
  const documentRequests: DocumentRequest[] = Array.from({ length: 300 }, (_, i) => ({
    ...pick(INITIAL_DOCUMENT_REQUESTS, i),
    id: `req-busy-${stamp}-${i}`,
    referenceNumber: ref('REQ', i),
    residentId: residents[i % residents.length].id,
    residentName: name(i),
    status: pick(DOC_STATUS, i * 3),
    submittedAt: daysAgo(i),
    updatedAt: daysAgo(i),
  }));
  const incidents: IncidentReport[] = Array.from({ length: 120 }, (_, i) => ({
    ...pick(INITIAL_INCIDENTS, i),
    id: `inc-busy-${stamp}-${i}`,
    referenceNumber: ref('INC', i),
    reporterName: name(i * 5),
    purok: pick(PUROKS, i * 2),
    status: pick(INC_STATUS, i),
    submittedAt: daysAgo(i * 2),
  }));
  const printRequests: PrintRequest[] = Array.from({ length: 80 }, (_, i) => ({
    ...pick(INITIAL_PRINT_REQUESTS, i),
    id: `prt-busy-${stamp}-${i}`,
    referenceNumber: ref('PRT', i),
    residentId: residents[(i * 3) % residents.length].id,
    residentName: name(i * 3),
    status: pick(PRINT_STATUS, i),
    submittedAt: daysAgo(i * 3),
  }));
  const announcements: Announcement[] = Array.from({ length: 20 }, (_, i) => ({
    ...pick(INITIAL_ANNOUNCEMENTS, i),
    id: `ann-busy-${stamp}-${i}`,
    date: new Date(Date.now() - (i + 10) * 86_400_000).toLocaleDateString('en-CA'),
  }));
  return { residents, documentRequests, incidents, printRequests, announcements };
};

/**
 * Fourteen months of finished work for the Trends page: picked-up documents, resolved reports and
 * hall visits, with the patterns a real barangay shows (mornings and Mondays busiest, more flooding
 * and health reports in the rainy season, residency checks slower than clearances). Same every time.
 */
export const yearOfHistory = () => {
  let seed = 20261211;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const stamp = Date.now();
  const p2 = (n: number) => String(n).padStart(2, '0');
  const at = (d: Date) => {
    const h = d.getHours();
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(h % 12 || 12)}:${p2(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
  };
  /** A weekday in the given month; Mondays come up twice as often. */
  const officeDay = (y: number, m: number) => {
    for (;;) {
      const d = new Date(y, m, 1 + Math.floor(rand() * 28));
      const wd = d.getDay();
      if (wd === 0 || wd === 6) continue;
      if (wd !== 1 && rand() < 0.2) continue;
      return d;
    }
  };
  /** Office hours, heavier at 9 to 10 AM and 2 PM. */
  const officeHour = () => [8, 9, 9, 9, 10, 10, 11, 13, 14, 14, 15, 16][Math.floor(rand() * 12)];
  const addDays = (d: Date, n: number) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    x.setHours(officeHour(), Math.floor(rand() * 60));
    return x;
  };
  const staff = ['Elena Ramos', 'Lourdes P. Bautista', 'Ramon D. Villanueva'];
  const officials: [string, IncidentCategory[]][] = [
    ['Hon. Jose P. Villanueva (Kagawad)', ['Noise Disturbance', 'Neighbor Dispute']],
    ['Hon. Maria T. Santos (Kagawad)', ['Sanitation & Garbage', 'Health or Medical Concern', 'Stray Animal Concern']],
    ['Hon. Ricardo S. Lim (Kagawad)', ['Drainage / Flooding', 'Public Safety / Streetlight']],
    ['Juan Carlos T. Ramos (Secretary)', ['Other Community Concern']],
  ];
  const docs = INITIAL_DOCUMENT_REQUESTS;
  const slow: Record<string, number> = { 'Certificate of Residency': 3, 'Business Clearance': 4 };
  const documentRequests: DocumentRequest[] = [];
  const incidents: IncidentReport[] = [];
  const appointments: Appointment[] = [];
  const now = new Date();
  let n = 0;
  for (let back = 14; back >= 1; back--) {
    const y = new Date(now.getFullYear(), now.getMonth() - back, 1).getFullYear();
    const m = new Date(now.getFullYear(), now.getMonth() - back, 1).getMonth();
    const rainy = m >= 5 && m <= 10;
    const school = m === 5 || m === 6; // enrollment: more certificates for scholarships
    for (let i = 0, count = 22 + Math.floor(rand() * 10) + (school ? 14 : 0); i < count; i++, n++) {
      const base = docs[n % docs.length];
      const sent = officeDay(y, m);
      sent.setHours(officeHour(), Math.floor(rand() * 60));
      const approved = addDays(sent, Math.floor(rand() * 2) + (slow[base.documentTitle] ?? 1));
      const picked = addDays(approved, Math.floor(rand() * 4));
      documentRequests.push({
        ...base,
        id: `req-hist-${stamp}-${n}`,
        referenceNumber: `REQ-${y}-${String(7000 + n).padStart(4, '0')}`,
        status: 'completed',
        submittedAt: at(sent),
        updatedAt: at(picked),
        issuedAt: approved.toISOString(),
        completedAt: at(picked),
        assignedStaffName: staff[Math.floor(rand() * staff.length)],
        emergency: 'none',
      });
    }
    const weights: [IncidentCategory, number][] = [
      ['Noise Disturbance', rainy ? 2 : 4],
      ['Neighbor Dispute', 2],
      ['Sanitation & Garbage', 2],
      ['Public Safety / Streetlight', 1],
      ['Stray Animal Concern', 1],
      ['Drainage / Flooding', rainy ? 6 : 1],
      ['Health or Medical Concern', rainy ? 3 : 1],
      ['Other Community Concern', 1],
    ];
    for (const [category, base] of weights) {
      for (let i = 0, count = base + (rand() < 0.5 ? 1 : 0); i < count; i++, n++) {
        const sent = officeDay(y, m);
        sent.setHours(6 + Math.floor(rand() * 15), Math.floor(rand() * 60));
        const done = addDays(sent, 2 + Math.floor(rand() * 9));
        const who = officials.find(([, cats]) => cats.includes(category))![0];
        const t = INITIAL_INCIDENTS[n % INITIAL_INCIDENTS.length];
        incidents.push({
          ...t,
          id: `inc-hist-${stamp}-${n}`,
          referenceNumber: `INC-${y}-${String(7000 + n).padStart(4, '0')}`,
          category,
          status: 'resolved',
          assignedTo: who,
          submittedAt: at(sent),
          statusHistory: [
            { status: 'received', updatedAt: at(sent), updatedBy: 'System', note: 'Report received.' },
            { status: 'assigned', updatedAt: at(addDays(sent, 0)), updatedBy: 'Elena Ramos', note: `Given to ${who}.` },
            { status: 'resolved', updatedAt: at(done), updatedBy: who, note: 'Resolved.' },
          ],
          resolutionSummary: 'Resolved.',
        });
      }
    }
    for (let i = 0, count = 10 + Math.floor(rand() * 8); i < count; i++, n++) {
      const day = officeDay(y, m);
      const h = officeHour();
      appointments.push({
        id: `apt-hist-${stamp}-${n}`,
        residentName: 'Resident',
        residentId: '',
        contactNumber: '',
        serviceTitle: docs[n % docs.length].documentTitle,
        date: `${day.getFullYear()}-${p2(day.getMonth() + 1)}-${p2(day.getDate())}`,
        timeSlot: `${p2(h % 12 || 12)}:00 ${h < 12 ? 'AM' : 'PM'} - ${p2((h + 1) % 12 || 12)}:00 ${h + 1 < 12 ? 'AM' : 'PM'}`,
        status: rand() < 0.1 ? 'cancelled' : 'completed',
        referenceNumber: `APT-${y}-${String(7000 + n).padStart(4, '0')}`,
      });
    }
  }
  return { documentRequests, incidents, appointments };
};

const LONG_NAME = 'Maria Concepcion Esperanza Dolores Villanueva-Santisteban de los Santos y Buenaventura III';
const NO_SPACES = 'Barangaysecretaryofficialannouncementforallresidentsofeverypurok@averyveryveryverylongdomainname.gov.ph';

/**
 * Hard cases at the top of each list: very long and unbroken text, emoji, one-letter names,
 * missing details. `residentId` gets one of the requests, so the resident portal shows it too.
 */
export const worstCase = (residentId: string) => {
  const stamp = Date.now();
  const base = INITIAL_RESIDENTS[0];
  const people: [string, string, Partial<Resident>][] = [
    [LONG_NAME.split(' ').slice(0, 4).join(' '), LONG_NAME.split(' ').slice(4).join(' '), {}],
    ['Jo', 'Q', { contactNumber: '', email: undefined, occupation: '' }],
    ['Ñoño 🌻✨', 'Dela Peña-Ibañez 👩🏽‍🌾', { email: NO_SPACES }],
    ['陈', '李明', { address: '' }],
  ];
  const residents: Resident[] = people.map(([firstName, lastName, extra], i) => ({
    ...base,
    id: `res-worst-${stamp}-${i}`,
    residentNumber: `B4A-2026-99${i}`,
    firstName,
    middleName: undefined,
    lastName,
    ...extra,
  }));
  const doc = INITIAL_DOCUMENT_REQUESTS[0];
  const documentRequests: DocumentRequest[] = [
    {
      ...doc,
      id: `req-worst-${stamp}-0`,
      referenceNumber: 'REQ-2026-99999999',
      residentId,
      residentName: LONG_NAME,
      purpose: 'For employment abroad, scholarship application, bank account opening and other legal purposes that need a long explanation 📄🏦✈️',
      status: 'returned',
      staffNotes: `Please re-upload. ${NO_SPACES}`,
      updatedAt: daysAgo(0),
    },
    { ...doc, id: `req-worst-${stamp}-1`, referenceNumber: 'REQ-2026-9998', residentId: residents[1].id, residentName: 'Jo Q', purpose: '', contactNumber: '', status: 'submitted', updatedAt: daysAgo(0) },
    { ...doc, id: `req-worst-${stamp}-2`, referenceNumber: 'REQ-2026-9997', residentId: residents[2].id, residentName: 'Ñoño 🌻✨ Dela Peña-Ibañez 👩🏽‍🌾', fee: 99999, status: 'under_review', updatedAt: daysAgo(0) },
  ];
  const incidents: IncidentReport[] = [
    {
      ...INITIAL_INCIDENTS[0],
      id: `inc-worst-${stamp}`,
      referenceNumber: 'INC-2026-99999999',
      title: `Loud karaoke every night until 3 AM near the basketball court and the chapel 🎤🎶🔊 ${NO_SPACES}`,
      location: LONG_NAME,
      reporterName: '',
      reporterContact: '',
      submittedAt: daysAgo(0),
    },
  ];
  const announcements: Announcement[] = [
    {
      ...INITIAL_ANNOUNCEMENTS[0],
      id: `ann-worst-${stamp}`,
      title: `📢 IMPORTANT: ${NO_SPACES}`,
      content: `${'Water interruption in all puroks from 8 AM to 5 PM. '.repeat(12)}🚰`,
      date: new Date().toLocaleDateString('en-CA'),
      isUrgent: true,
    },
  ];
  return { residents, documentRequests, incidents, announcements };
};
