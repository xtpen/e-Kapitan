import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import { usingSupabase } from '../../lib/supabase';
import { isMobile } from '../../lib/phone';
import {
  age,
  createResidentAndLink,
  findResidentMatches,
  idFileLink,
  linkAccount,
  matchReasons,
  rankMatches,
  rejectAccount,
  splitName,
  type AccountRecord,
  type NewResident,
  type PendingAccount,
  type ResidentMatch,
} from '../../lib/db/accounts';
import type { Resident } from '../../types';
import { Button, Field, Input, Select, StatusPill, Textarea, formatShortDateTime } from '../ui';
import { PUROKS } from '../../data/reference';

/*
 * Checking a resident's account (Admin → Accounts): who they say they are, the ID they uploaded,
 * and the decision: link to a resident record, make a new record, or say why it can't be verified.
 */

const fullName = (r: Resident) => [r.firstName, r.middleName, r.lastName, r.suffix].filter(Boolean).join(' ');

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 py-1.5">
    <dt className="text-meta text-muted">{k}</dt>
    <dd className="text-meta font-semibold [overflow-wrap:anywhere]">{v}</dd>
  </div>
);

/** Name, sign-up details and the uploaded ID. */
export const AccountSummary: React.FC<{ account: PendingAccount; showId?: boolean }> = ({ account: a, showId = true }) => {
  const [idFile, setIdFile] = useState<{ url: string; isPdf: boolean } | null | 'loading'>(usingSupabase && showId ? 'loading' : null);
  useEffect(() => {
    if (usingSupabase && showId) idFileLink(a.id).then(setIdFile, () => setIdFile(null));
  }, [a.id, showId]);

  return (
    <>
      <h2 className="text-h3 font-semibold text-navy-ink [overflow-wrap:anywhere]">{a.name || 'No name given'}</h2>
      <p className="text-meta text-muted">Signed up {formatShortDateTime(a.createdAt)}</p>

      <dl className="mt-2 divide-y divide-line-soft">
        <Row k="Email" v={a.email || 'None'} />
        <Row k="Mobile" v={a.mobile || 'None'} />
        <Row k="Address" v={a.address || 'None'} />
      </dl>

      {showId && (
        <section className="mt-4">
          <h3 className="font-semibold text-ink">Valid ID</h3>
          {idFile === 'loading' ? (
            <p className="text-meta text-muted">Loading…</p>
          ) : !idFile ? (
            <p className="text-meta text-muted">{usingSupabase ? 'They didn’t upload an ID. Ask them to bring one to the barangay hall.' : 'Demo mode: no ID photo.'}</p>
          ) : idFile.isPdf ? (
            <a href={idFile.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-primary-strong hover:underline underline-offset-4 min-h-11">
              Open the ID (PDF) <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          ) : (
            <a href={idFile.url} target="_blank" rel="noreferrer" className="block mt-1.5" aria-label="Open the ID photo in a new tab">
              <img src={idFile.url} alt={`Valid ID uploaded by ${a.name}`} className="w-full max-h-64 object-contain rounded-control border border-line-soft bg-surface-muted" />
            </a>
          )}
          {idFile && idFile !== 'loading' && <p className="text-caption text-muted mt-1">Check that the name and photo match. The link works for 10 minutes.</p>}
        </section>
      )}
    </>
  );
};

/* ---------- The decision ---------- */

type Step = 'match' | 'create' | 'reject';

/** What changed, so the list can update without reloading. */
export type Decision = Pick<AccountRecord, 'status' | 'residentNumber' | 'rejectionReason' | 'verifiedAt'>;

export const ReviewAccount: React.FC<{ account: PendingAccount; onDone: (d: Decision) => void }> = ({ account: a, onDone }) => {
  const { residents, registerResident, reloadResidents, addToast, logAudit } = useBarangay();
  const [step, setStep] = useState<Step>('match');
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState<ResidentMatch[] | null>(null);
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const name = splitName(a.name);
  const [form, setForm] = useState<NewResident>({
    firstName: name.firstName,
    middleName: name.middleName,
    lastName: name.lastName,
    birthDate: '',
    gender: 'Female',
    civilStatus: 'Single',
    address: a.address,
    purok: PUROKS.find(p => a.address.toLowerCase().includes(p.split(' - ')[0].toLowerCase())) ?? PUROKS[0],
    contactNumber: a.mobile,
    email: a.email,
  });
  const set = <K extends keyof NewResident>(k: K, v: NewResident[K]) => setForm(f => ({ ...f, [k]: v }));

  const runSearch = useCallback(
    (q: string) => {
      setMatches(null);
      if (!usingSupabase) {
        const words = q.toLowerCase().split(/\s+/).filter(Boolean);
        const found = residents
          .filter(r => r.status === 'active')
          .map<ResidentMatch>(r => ({
            id: r.id,
            residentNumber: r.residentNumber,
            name: fullName(r),
            birthDate: r.birthDate,
            address: r.address,
            purok: r.purok,
            contactNumber: r.contactNumber,
            reasons: matchReasons(a, { first_name: r.firstName, middle_name: r.middleName ?? null, last_name: r.lastName, suffix: r.suffix ?? null, address: r.address, contact_number: r.contactNumber, email: r.email ?? null }),
            linked: false,
          }))
          .filter(m => (words.length ? words.every(w => `${m.name} ${m.residentNumber}`.toLowerCase().includes(w)) : m.reasons.length > 0));
        setMatches(rankMatches(found));
        return;
      }
      findResidentMatches(a, q).then(setMatches, (e: Error) => {
        setMatches([]);
        addToast('Couldn’t search records', e.message, 'error');
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [a.id],
  );
  useEffect(() => runSearch(''), [runSearch]);

  const act = async (run: () => Promise<Decision>, title: string, body: string) => {
    setBusy(true);
    try {
      const decision = await run();
      // Account decisions decide who can send requests in someone's name: keep a record.
      logAudit(decision.status === 'verified' ? 'Verified a resident account' : 'Turned down a resident account', 'Security', `${a.name} (${a.email}). ${body}`);
      addToast(title, body, 'success');
      onDone(decision);
    } catch (e) {
      addToast('That wasn’t saved', e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const link = (m: ResidentMatch) =>
    act(
      async () => {
        if (usingSupabase) await linkAccount(a.id, m.id);
        return { status: 'verified', residentNumber: m.residentNumber, verifiedAt: new Date().toISOString() };
      },
      'Account verified', `${a.name} is now linked to ${m.residentNumber}.`);

  const create = () => {
    const e: Record<string, string> = {};
    if (!form.firstName.trim()) e.firstName = 'Enter the first name.';
    if (!form.lastName.trim()) e.lastName = 'Enter the last name.';
    if (!form.birthDate) e.birthDate = 'Enter the birthdate from their ID.';
    else if (form.birthDate > new Date().toISOString().slice(0, 10)) e.birthDate = 'The birthdate cannot be in the future.';
    if (form.address.trim().length < 3) e.address = 'Enter the house number and street.';
    if (form.contactNumber && !isMobile(form.contactNumber)) e.contactNumber = 'Use an 11-digit number that starts with 09, or leave it blank.';
    setErrors(e);
    if (Object.keys(e).length) return;
    act(
      async () => {
        if (usingSupabase) {
          const residentNumber = await createResidentAndLink(a.id, form);
          reloadResidents(); // so Admin → Residents lists the new record
          return { status: 'verified', residentNumber, verifiedAt: new Date().toISOString() };
        }
        const created = registerResident({
          ...form,
          middleName: form.middleName || undefined,
          householdId: `hh-${Date.now()}`,
          isHouseholdHead: true,
          occupation: 'Not stated',
          isSenior: age(form.birthDate) >= 60,
          isPWD: false,
          isVoter: false,
          status: 'active',
        });
        return { status: 'verified', residentNumber: created.residentNumber, verifiedAt: new Date().toISOString() };
      },
      'Account verified',
      `A resident record was made for ${form.firstName} ${form.lastName}, and the account is linked to it.`,
    );
  };

  const reject = () => {
    if (reason.trim().length < 5) return setErrors({ reason: 'Tell them why, so they know what to fix.' });
    act(
      async () => {
        if (usingSupabase) await rejectAccount(a.id, reason);
        return { status: 'rejected', rejectionReason: reason.trim() };
      },
      'Account not verified', `${a.name} will see your reason when they sign in.`);
  };

  return (
    <>
      {step === 'match' && (
        <section className="mt-4">
          <h3 className="font-semibold text-ink">Is this person in the resident records?</h3>
          <form
            className="flex gap-2 mt-1"
            onSubmit={e => {
              e.preventDefault();
              runSearch(search);
            }}
          >
            <label className="sr-only" htmlFor="acc-search">
              Search resident records
            </label>
            <Input id="acc-search" type="search" placeholder="Search by name or resident number" value={search} onChange={e => setSearch(e.target.value)} />
            <Button type="submit" variant="secondary" size="sm" aria-label="Search" icon={<Search className="w-5 h-5" aria-hidden="true" />} />
          </form>
          {matches === null ? (
            <p className="text-meta text-muted mt-3">Looking for matches…</p>
          ) : matches.length === 0 ? (
            <p className="text-meta text-muted mt-3">{search.trim() ? 'No records match that search.' : 'No records look like this person. Search by name, or make a new record.'}</p>
          ) : (
            <ul className="mt-3 grid gap-2.5" aria-label="Possible matches">
              {matches.map(m => (
                <li key={m.id} className="rounded-control border border-line-soft p-3">
                  <p className="font-semibold [overflow-wrap:anywhere]">{m.name}</p>
                  <p className="text-caption text-muted">
                    {m.residentNumber} · born {m.birthDate} · {m.address}
                  </p>
                  {m.reasons.length > 0 && (
                    <p className="flex flex-wrap gap-1.5 mt-1.5">
                      {m.reasons.map(r => (
                        <StatusPill key={r} tone={r === 'Same last name' || r === 'Similar address' ? 'neutral' : 'info'}>
                          {r}
                        </StatusPill>
                      ))}
                    </p>
                  )}
                  {m.linked ? (
                    <p className="text-caption text-muted mt-2">Already linked to another account.</p>
                  ) : (
                    <Button size="sm" fullWidth className="mt-2.5" disabled={busy} onClick={() => link(m)}>
                      Same person: verify and link
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="grid grid-cols-2 gap-2.5 mt-4">
            {/* The main action when nothing matches; otherwise linking a match is. */}
            <Button variant={matches?.length === 0 ? 'primary' : 'secondary'} size="sm" onClick={() => setStep('create')}>
              Make a new record
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setStep('reject')}>
              Can’t verify
            </Button>
          </div>
        </section>
      )}

      {step === 'create' && (
        <section className="mt-4">
          <h3 className="font-semibold text-ink">New resident record</h3>
          <p className="text-meta text-muted">Copy the details from their ID. The account is verified and linked when you save.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-x-4">
            <Field label="First name" error={errors.firstName}>
              {p => <Input {...p} value={form.firstName} onChange={e => set('firstName', e.target.value)} />}
            </Field>
            <Field label="Middle name" optional>
              {p => <Input {...p} value={form.middleName ?? ''} onChange={e => set('middleName', e.target.value)} />}
            </Field>
          </div>
          <Field label="Last name" error={errors.lastName}>
            {p => <Input {...p} value={form.lastName} onChange={e => set('lastName', e.target.value)} />}
          </Field>
          <div className="grid sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-x-4">
            <Field label="Birthdate" error={errors.birthDate}>
              {p => <Input {...p} type="date" value={form.birthDate} onChange={e => set('birthDate', e.target.value)} />}
            </Field>
            <Field label="Sex">
              {p => (
                <Select {...p} value={form.gender} onChange={e => set('gender', e.target.value as Resident['gender'])}>
                  <option>Female</option>
                  <option>Male</option>
                  <option>Other</option>
                </Select>
              )}
            </Field>
          </div>
          <Field label="Civil status">
            {p => (
              <Select {...p} value={form.civilStatus} onChange={e => set('civilStatus', e.target.value as Resident['civilStatus'])}>
                <option>Single</option>
                <option>Married</option>
                <option>Widowed</option>
                <option>Separated</option>
              </Select>
            )}
          </Field>
          <Field label="House number and street" error={errors.address}>
            {p => <Input {...p} value={form.address} onChange={e => set('address', e.target.value)} />}
          </Field>
          <Field label="Purok">
            {p => (
              <Select {...p} value={form.purok} onChange={e => set('purok', e.target.value)}>
                {PUROKS.map(x => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Mobile number" optional error={errors.contactNumber}>
            {p => <Input {...p} type="tel" value={form.contactNumber} onChange={e => set('contactNumber', e.target.value)} />}
          </Field>
          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <Button variant="secondary" onClick={() => setStep('match')}>
              Back
            </Button>
            <Button onClick={create} disabled={busy}>
              Save and verify
            </Button>
          </div>
        </section>
      )}

      {step === 'reject' && (
        <section className="mt-4">
          <h3 className="font-semibold text-ink">Can’t verify this account</h3>
          <Field label="Reason" error={errors.reason} help="They will see this. For example: “The ID photo is blurry. Please visit the hall with your ID.”">
            {p => <Textarea {...p} value={reason} onChange={e => { setReason(e.target.value); setErrors({}); }} />}
          </Field>
          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <Button variant="secondary" onClick={() => setStep('match')}>
              Back
            </Button>
            <Button variant="danger" onClick={reject} disabled={busy}>
              Don’t verify
            </Button>
          </div>
        </section>
      )}
    </>
  );
};
