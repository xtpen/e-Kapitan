import React from 'react';
import {
  Bell,
  CalendarDays,
  ChartColumn,
  CircleDot,
  CircleUserRound,
  Code2,
  FileText,
  HandHeart,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  Megaphone,
  Menu,
  MessageSquareText,
  Smartphone,
  Printer,
  ScrollText,
  Settings,
  ShieldCheck,
  TrendingUp,
  TriangleAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import { OPEN_MENU, type NavGroup, type NavItem } from '../layout/AppShell';
import type { AccessArea } from '../../types';

/** Which access area each admin page needs. Pages not listed (Overview, Notifications, your account) are for all staff. */
const AREA_FOR: Record<string, AccessArea> = {
  admin_documents: 'documents',
  admin_appointments: 'documents',
  admin_complaints: 'complaints',
  admin_printing: 'printing',
  admin_court: 'court',
  admin_residents: 'residents',
  admin_accounts: 'residents',
  admin_programs: 'residents',
  admin_officials: 'management',
  admin_announcements: 'management',
  admin_services: 'management',
  admin_chatbot: 'management',
  admin_sms: 'management',
  admin_reports: 'reports',
  admin_trends: 'reports',
  admin_audit: 'reports',
  admin_personnel: 'users',
};

/** Can a staff member with these areas open this page? `null` areas means everything (super admin, demo). */
export const canOpen = (tab: string, access: AccessArea[] | null) => !access || !AREA_FOR[tab] || access.includes(AREA_FOR[tab]);

const icon = (Icon: React.ComponentType<{ strokeWidth?: number; 'aria-hidden'?: boolean }>) => (
  <Icon strokeWidth={1.8} aria-hidden={true} />
);

/*
 * Admin navigation (DESIGN.md section 4.2), grouped by what the work is:
 *   Dashboard  what's happening now          Requests  what residents sent in
 *   Records    people the barangay keeps     Public info  what residents read and use
 *   Insights   numbers and history           Administration  users and permissions (super admin)
 *   You        your account and settings
 * Admin and super admin share it; only super admins get Administration (adminNavFor).
 * Admin teammates own these screens: replace the screen for your tab id in App.tsx (look for `admin_`).
 */
export const adminNavGroups: NavGroup[] = [
  {
    title: 'Dashboard',
    items: [
      { id: 'admin_overview', label: 'Overview', icon: icon(LayoutDashboard), hint: "Today's numbers, charts and what needs attention" },
      { id: 'admin_notifications', label: 'Notifications', icon: icon(Bell), hint: "New requests, reports and bookings" },
    ],
  },
  {
    title: 'Requests',
    items: [
      { id: 'admin_documents', label: 'Document requests', icon: icon(FileText), hint: "Check, approve and release certificates" },
      { id: 'admin_complaints', label: 'Complaints', icon: icon(TriangleAlert), hint: "Problems residents reported" },
      { id: 'admin_printing', label: 'Printing', icon: icon(Printer), hint: "Files residents sent to print" },
      { id: 'admin_court', label: 'Court bookings', icon: icon(CircleDot), hint: "Approve bookings and close the court" },
      { id: 'admin_appointments', label: 'Hall visits', icon: icon(CalendarDays), hint: "Who is coming to the hall, and when" },
    ],
  },
  {
    title: 'Records',
    items: [
      { id: 'admin_residents', label: 'Residents', icon: icon(Users), hint: "Everyone registered in the barangay" },
      { id: 'admin_accounts', label: 'Accounts', icon: icon(UserCheck), hint: "Check new sign-ups against the resident records" },
      { id: 'admin_programs', label: 'Programs', icon: icon(HandHeart), hint: "Which households qualify for assistance" },
      { id: 'admin_officials', label: 'Officials', icon: icon(Landmark), hint: "Who leads the barangay" },
    ],
  },
  {
    title: 'Public info',
    items: [
      { id: 'admin_announcements', label: 'Announcements', icon: icon(Megaphone), hint: "News residents see on their Home page" },
      { id: 'admin_services', label: 'Services', icon: icon(LayoutGrid), hint: "Documents residents can request, with fees" },
      { id: 'admin_chatbot', label: 'Chatbot knowledge', icon: icon(MessageSquareText), hint: "What Ask Kap answers" },
      { id: 'admin_sms', label: 'Text messages', icon: icon(Smartphone), hint: "Optional SMS to residents and officials" },
    ],
  },
  {
    title: 'Insights',
    items: [
      { id: 'admin_trends', label: 'Trends', icon: icon(TrendingUp), hint: "Busy hours, workload and rising concerns" },
      { id: 'admin_reports', label: 'Reports', icon: icon(ChartColumn), hint: "Make and export reports" },
      { id: 'admin_audit', label: 'Audit logs', icon: icon(ScrollText), hint: "Who did what, and when" },
    ],
  },
];

/** Super admins only: who can sign in and what each person can use. */
const superAdminGroup: NavGroup = {
  title: 'Administration',
  items: [{ id: 'admin_personnel', label: 'Users & permissions', icon: icon(ShieldCheck), hint: "Staff accounts and what each can use" }],
};

const youGroup: NavGroup = {
  title: 'You',
  items: [
    { id: 'admin_account', label: 'My account', icon: icon(CircleUserRound), hint: "Your details and password" },
    { id: 'admin_settings', label: 'Settings', icon: icon(Settings), hint: "Display, accessibility and the tour" },
    // Testing tools: only while building the app (npm run dev), for every staff role.
    ...(import.meta.env.DEV ? [{ id: 'admin_developer', label: 'Developer', icon: icon(Code2), hint: 'Testing tools, only while building the app' }] : []),
  ],
};

/**
 * The admin sidebar for a role. Super admins also get Administration.
 * `unread` badges Notifications; `accountsWaiting` badges Accounts. `access` hides pages the
 * signed-in staff member can't open (connected only; null shows everything).
 */
export const adminNavFor = (role: string, unread = 0, accountsWaiting = 0, access: AccessArea[] | null = null): NavGroup[] =>
  [...adminNavGroups, ...(role === 'superadmin' ? [superAdminGroup] : []), youGroup]
    .map(g => ({ ...g, items: g.items.filter(i => canOpen(i.id, access)) }))
    .filter(g => g.items.length > 0)
    .map(g => ({
    ...g,
    items: g.items.map(i =>
      i.id === 'admin_notifications' && unread
        ? { ...i, badge: unread }
        : i.id === 'admin_accounts' && accountsWaiting
          ? { ...i, badge: accountsWaiting }
          : i,
    ),
  }));

/** Mobile bottom nav from the admin mobile mockups: Overview · Requests · Calendar · More. */
export const adminBottomNav: NavItem[] = [
  { id: 'admin_overview', label: 'Overview', icon: icon(LayoutDashboard) },
  { id: 'admin_documents', label: 'Requests', icon: icon(FileText), alsoActiveFor: ['admin_complaints', 'admin_printing'] },
  { id: 'admin_court', label: 'Calendar', icon: icon(CalendarDays), alsoActiveFor: ['admin_appointments'] },
  { id: OPEN_MENU, label: 'More', icon: icon(Menu) },
];
