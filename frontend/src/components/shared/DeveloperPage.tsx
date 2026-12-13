import React, { useEffect, useState } from 'react';
import {
  BadgeCheck, Bell, CalendarRange, BriefcaseBusiness, Building2, Compass, Copy, Crown, Eraser, Eye, FileWarning, FlaskConical, Gauge, Hand,
  Hourglass, Languages, MessageCircleOff, PackageCheck, RotateCcw, ServerCrash, ShieldCheck, Snail, TriangleAlert, UserX, WifiOff, ZapOff,
} from 'lucide-react';
import { useBarangay, type DevPersona } from '../../context/BarangayContext';
import { usePreferences } from '../../context/PreferencesContext';
import { setDevFlag, troubleCount, useDevFlags, type DevFlags } from '../../lib/devTools';
import { usingSupabase } from '../../lib/supabase';
import { Button, PageHeader, StatusPill, Switch } from '../ui';
import { Choice, IconCircle, List, ListRow, Page, PageTitle, Section, type IconTone } from '../resident/kit';

/*
 * Developer: tools for testing eKapitan while building it (`npm run dev` only; the real app never
 * loads this file). Open to every role: guests and residents find it under Account → Settings,
 * staff in the sidebar under You.
 *
 * Order follows how often each part is used: what's changed right now, who you are, pretend
 * problems, then data, one-off triggers, look checks, and app details. Anything that would change
 * records works in demo mode only (no database keys).
 */

const PEOPLE: { id: DevPersona; label: string; sub: string; icon: React.ReactNode }[] = [
  { id: 'guest', label: 'Guest', sub: 'Looks around without an account', icon: <Eye /> },
  { id: 'resident_pending', label: 'New resident', sub: 'Waiting for staff to check the ID', icon: <Hourglass /> },
  { id: 'resident_rejected', label: 'Resident, check failed', sub: 'Staff turned the account down', icon: <UserX /> },
  { id: 'resident_verified', label: 'Verified resident', sub: 'Can use every service', icon: <BadgeCheck /> },
  { id: 'staff_limited', label: 'Staff, limited', sub: 'Documents and printing only', icon: <BriefcaseBusiness /> },
  { id: 'admin', label: 'Admin', sub: 'Requests, records and reports', icon: <ShieldCheck /> },
  { id: 'superadmin', label: 'Super admin', sub: 'Everything, plus staff accounts', icon: <Crown /> },
];

const TOASTS = [
  { type: 'success', label: 'Success', dot: 'bg-success-fg', title: 'Request sent', line: 'Reference REQ-2026-1234. Follow it in My Requests.' },
  { type: 'info', label: 'Info', dot: 'bg-info-fg', title: 'Up to date', line: '' },
  { type: 'warning', label: 'Warning', dot: 'bg-warning-fg', title: 'A photo wasn’t attached', line: 'The report was still sent. Show the photo at the hall.' },
  { type: 'error', label: 'Error', dot: 'bg-danger-fg', title: 'The request wasn’t sent', line: 'Can’t reach the server. Check your internet connection.' },
] as const;

const TROUBLE: (keyof DevFlags)[] = ['slowNet', 'offline', 'failSaves', 'askKapDown'];

/* ---------- Small parts ---------- */

/** Switch rows inside a flush section: side padding and dividers like list rows. */
const Switches: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="px-4 sm:px-5 pb-1 divide-y divide-line-soft">{children}</div>
);

const Flag: React.FC<{ k: keyof DevFlags; icon: React.ReactNode; label: string; description: string }> = ({ k, icon, label, description }) => {
  const flags = useDevFlags();
  return <Switch icon={icon} label={label} description={description} checked={flags[k]} onChange={v => setDevFlag(k, v)} />;
};

/** A muted line under a section title (what the section is for, or why it's turned off). */
const Lead: React.FC<{ children: React.ReactNode; flush?: boolean }> = ({ children, flush }) => (
  <p className={`text-meta text-muted ${flush ? 'px-4 sm:px-5 pb-2' : 'mb-3'}`}>{children}</p>
);

/** An action row: icon, what it does, and a short verb on the right. */
const Action: React.FC<{ icon: React.ReactNode; tone?: IconTone; title: string; sub: string; verb: string; onClick: () => void; disabled?: boolean }> = ({
  icon, tone = 'navy', title, sub, verb, onClick, disabled,
}) =>
  disabled ? (
    <ListRow className="opacity-60" icon={<IconCircle tone="gray">{icon}</IconCircle>} title={title} sub={sub} trailing={<span className="text-meta text-muted">Demo only</span>} />
  ) : (
    <ListRow icon={<IconCircle tone={tone}>{icon}</IconCircle>} title={title} sub={sub} onClick={onClick} chevron={false} trailing={<span className="text-meta font-semibold text-navy-ink">{verb}</span>} />
  );

/* ---------- Page ---------- */

export const DeveloperPage: React.FC<{ portal: 'admin' | 'resident' }> = ({ portal }) => {
  const { sampleData, setSampleData, devActions, addToast, currentUser, currentRole, myAccess, activeTab, isAuthenticated } = useBarangay();
  const { prefs, setPref, resetAllPrefs } = usePreferences();
  const flags = useDevFlags();
  const problems = troubleCount(flags);
  const demo = !usingSupabase && !!devActions;

  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => {
    if (!confirmClear) return;
    const t = window.setTimeout(() => setConfirmClear(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmClear]);

  const persona: DevPersona =
    currentRole === 'guest'
      ? 'guest'
      : currentRole === 'citizen'
        ? currentUser.accountStatus === 'pending'
          ? 'resident_pending'
          : currentUser.accountStatus === 'rejected'
            ? 'resident_rejected'
            : 'resident_verified'
        : currentRole === 'superadmin'
          ? 'superadmin'
          : myAccess?.length
            ? 'staff_limited'
            : 'admin';
  const personaLabel = PEOPLE.find(p => p.id === persona)!.label;

  const dbHost = (() => {
    try {
      return new URL(import.meta.env.VITE_SUPABASE_URL as string).host;
    } catch {
      return '—';
    }
  })();
  const info: [string, string][] = [
    ['Version', `${import.meta.env.VITE_APP_VERSION ?? '?'}, started ${new Date(import.meta.env.VITE_BUILD_TIME ?? Date.now()).toLocaleString()}`],
    ['Data', usingSupabase ? `Database (${dbHost})` : `Demo, sample data ${sampleData ? 'on' : 'off'}`],
    ['Signed in as', isAuthenticated ? `${currentUser.name} (${currentUser.email})` : 'Nobody'],
    ['Role', currentUser.roleTitle ? `${currentRole}: ${currentUser.roleTitle}` : currentRole],
    ['Account check', currentUser.accountStatus ?? 'Not set (demo)'],
    ['Admin areas', myAccess === null ? 'All their role allows' : myAccess.length ? myAccess.join(', ') : 'None yet'],
    ['Page', activeTab],
    ['Language', prefs.language === 'fil' ? 'Filipino' : 'English'],
    ['Screen', `${window.innerWidth} × ${window.innerHeight}, ${navigator.userAgent.includes('Mobile') ? 'phone' : 'desktop'} browser`],
  ];

  const copyInfo = () => {
    const text = info.map(([k, v]) => `${k}: ${v}`).join('\n');
    navigator.clipboard?.writeText(text).then(
      () => addToast('Details copied', 'Paste them into a bug report.', 'success'),
      () => addToast('Couldn’t copy', 'Select the details and copy them by hand.', 'warning'),
    );
  };

  const clearDevice = () => {
    if (!confirmClear) return setConfirmClear(true);
    try {
      for (const store of [localStorage, sessionStorage])
        Object.keys(store)
          .filter(k => k.startsWith('ekapitan') || k.startsWith('sb-'))
          .forEach(k => store.removeItem(k));
    } catch {
      /* storage blocked: nothing saved anyway */
    }
    window.location.reload();
  };

  /* ----- Sections ----- */

  const status = (
    <Section tone={problems ? 'warning' : 'default'}>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="min-w-0">
          <p className="text-caption text-muted">You are</p>
          <p className="font-semibold text-ink truncate">{personaLabel}</p>
        </div>
        <div className="min-w-0">
          <p className="text-caption text-muted">Data</p>
          <p className="font-semibold text-ink truncate">{usingSupabase ? 'Real database' : sampleData ? 'Demo, sample data' : 'Demo, empty'}</p>
        </div>
        <div className="min-w-0 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-caption text-muted">Pretend problems</p>
            <p className={`font-semibold truncate ${problems ? 'text-warning-fg' : 'text-ink'}`}>{problems ? `${problems} on` : 'None'}</p>
          </div>
          {problems > 0 && (
            <Button size="sm" variant="outline" onClick={() => TROUBLE.forEach(k => setDevFlag(k, false))}>
              Turn all off
            </Button>
          )}
        </div>
      </div>
    </Section>
  );

  const who = (
    <Section title="Who you are" id="dev-who">
      <Lead>{demo ? 'Tap one to sign in as that person straight away, no password.' : 'Demo mode only. Connected to the database, sign in with a real account instead.'}</Lead>
      <div role="radiogroup" aria-labelledby="dev-who" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {PEOPLE.map(p => (
          <Choice
            key={p.id}
            group="dev-persona"
            selected={persona === p.id}
            onSelect={() => devActions?.switchTo(p.id)}
            label={p.label}
            sub={p.sub}
            icon={p.icon}
            disabled={!demo}
          />
        ))}
      </div>
      <p className="text-meta font-semibold text-ink mt-5 mb-1">Open a resident’s request that is…</p>
      <div className="-mx-4 sm:-mx-5 -mb-4 sm:-mb-5 border-t border-line-soft">
        <List>
          <Action disabled={!demo} icon={<FileWarning />} tone="amber" title="Returned for fixing" sub="Staff sent it back with a note" verb="Open" onClick={() => devActions?.situation('returned')} />
          <Action disabled={!demo} icon={<PackageCheck />} tone="green" title="Ready to claim" sub="Waiting at the barangay hall" verb="Open" onClick={() => devActions?.situation('ready')} />
        </List>
      </div>
    </Section>
  );

  const trouble = (
    <Section
      flush
      title="Pretend something went wrong"
      id="dev-trouble"
      action={problems > 0 ? <StatusPill tone="warning">{problems} on</StatusPill> : undefined}
    >
      <Lead flush>Only in this browser tab. Everything turns off when the tab closes.</Lead>
      <Switches>
        <Flag k="slowNet" icon={<Snail />} label="Slow internet" description="Sending and saving wait 2.5 seconds, so loading states show." />
        <Flag k="offline" icon={<WifiOff />} label="Offline" description="Sending and saving fail as if there were no internet." />
        <Flag k="failSaves" icon={<ServerCrash />} label="Saves fail" description="Sending and saving fail with a server error. Reading still works." />
        <Flag k="askKapDown" icon={<MessageCircleOff />} label="Ask Kap is down" description="Ask Kap can’t reach its server and gives its offline answer." />
      </Switches>
    </Section>
  );

  const data = (
    <Section flush title="Data" id="dev-data">
      {!demo && <Lead flush>Demo mode only. Connected, these would change real records.</Lead>}
      <Switches>
        <Switch
          icon={<FlaskConical />}
          label="Sample data"
          description="Made-up requests, reports, bookings and announcements. Off shows an empty barangay."
          checked={sampleData}
          onChange={setSampleData}
          disabled={!demo}
        />
      </Switches>
      <div className="border-t border-line-soft">
        <List>
          <Action disabled={!demo} icon={<Building2 />} title="Busy barangay" sub="Adds 200 residents and 500 requests" verb="Add" onClick={() => devActions?.fillBusy()} />
          <Action disabled={!demo} icon={<CalendarRange />} title="A year of history" sub="14 months of finished work, for Trends" verb="Add" onClick={() => devActions?.fillHistory()} />
          <Action disabled={!demo} icon={<TriangleAlert />} tone="amber" title="Worst-case data" sub="Long names, emoji, missing details" verb="Add" onClick={() => devActions?.addWorstCase()} />
          <Action disabled={!demo} icon={<RotateCcw />} tone="gray" title="Reset sample data" sub="Back to how the demo starts" verb="Reset" onClick={() => devActions?.resetData()} />
        </List>
      </div>
    </Section>
  );

  const triggers = (
    <Section flush title="Trigger things" id="dev-trigger">
      <div className="px-4 sm:px-5 pb-4">
        <p className="font-semibold text-ink">Show a test toast</p>
        <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {TOASTS.map(t => (
            <button
              key={t.type}
              type="button"
              onClick={() => addToast(t.title, t.line, t.type)}
              className="min-h-11 inline-flex items-center justify-center gap-2 rounded-full border-2 border-hairline bg-surface px-3 text-meta font-semibold text-ink hover:border-navy-ink hover:bg-navy-tint transition-colors duration-150 cursor-pointer"
            >
              <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-full ${t.dot}`} />
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="border-t border-line-soft">
        <List>
          <Action disabled={!demo} icon={<Bell />} tone="amber" title="Fake notification" sub="Resident: a request moves a step. Staff: a new request." verb="Send" onClick={() => devActions?.simulateActivity()} />
          <Action
            icon={<Compass />}
            tone="blue"
            title="Replay all guided tours"
            sub="Each plays again on its first page"
            verb="Replay"
            onClick={() => {
              setPref('tour', true);
              setPref('toursSeen', []);
              addToast('Tours reset', 'Each tour plays again when you open its first page.', 'info');
            }}
          />
          <Action
            icon={<RotateCcw />}
            tone="gray"
            title="Reset my preferences"
            sub="Language, text size, theme and tours"
            verb="Reset"
            onClick={() => {
              resetAllPrefs();
              addToast('Preferences reset', 'Everything is back to how a first visit starts.', 'info');
            }}
          />
        </List>
      </div>
    </Section>
  );

  const look = (
    <Section flush title="Look and feel checks" id="dev-look">
      <Switches>
        <Flag k="slowMotion" icon={<Gauge />} label="Slow-motion animations" description="Plays animations 5 times slower, to check they’re smooth." />
        <Flag k="noMotion" icon={<ZapOff />} label="Turn off all animations" description="Everything appears at once. Nothing should wait on an animation." />
        <Flag k="markUntranslated" icon={<Languages />} label="Highlight untranslated text" description="In Filipino, text with no translation yet starts with [EN]." />
        <Flag k="tapAreas" icon={<Hand />} label="Show tap areas" description="Outlines what you can tap. Red is smaller than a fingertip." />
      </Switches>
    </Section>
  );

  const about = (
    <Section
      title="App info"
      id="dev-info"
      action={
        <button type="button" onClick={copyInfo} className="-my-2 -mr-2 min-h-11 px-2 inline-flex items-center gap-1.5 font-semibold text-meta text-navy-ink hover:underline underline-offset-4 cursor-pointer">
          <Copy className="w-4 h-4" aria-hidden="true" /> Copy
        </button>
      }
    >
      <dl className="grid grid-cols-[minmax(0,8.5rem)_1fr] gap-x-4 gap-y-2 text-meta">
        {info.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="text-muted">{k}</dt>
            <dd className="text-ink font-medium break-words min-w-0">{v}</dd>
          </React.Fragment>
        ))}
      </dl>
    </Section>
  );

  const reset = (
    <Section title="Start over on this browser" id="dev-clear">
      <p className="text-meta text-muted">Removes settings, tours seen and the saved sign-in from this browser, then reloads the app.</p>
      <div className="mt-3">
        <Button size="sm" variant={confirmClear ? 'danger' : 'outline'} icon={<Eraser className="w-4 h-4" aria-hidden="true" />} onClick={clearDevice}>
          {confirmClear ? 'Tap again to clear' : 'Clear saved data'}
        </Button>
      </div>
    </Section>
  );

  const badge = <StatusPill tone="warning">Dev only</StatusPill>;

  if (portal === 'admin')
    return (
      <div className="max-w-[1100px]">
        <PageHeader title="Developer" description="Tools for testing the app while building it. The real app doesn’t include this page." action={badge} />
        <div className="grid gap-4">
          {status}
          <div className="grid gap-4 lg:grid-cols-2 items-start">
            <div className="grid gap-4 min-w-0">
              {who}
              {trouble}
            </div>
            <div className="grid gap-4 min-w-0">
              {data}
              {triggers}
              {look}
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-[2fr_1fr] items-start">
            {about}
            {reset}
          </div>
        </div>
      </div>
    );

  return (
    <Page>
      <PageTitle title="Developer" sub="Tools for testing the app while building it." action={badge} />
      {status}
      {who}
      {trouble}
      {data}
      {triggers}
      {look}
      {about}
      {reset}
    </Page>
  );
};
