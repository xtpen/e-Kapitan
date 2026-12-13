import React, { useMemo, useRef, useState } from 'react';
import { Download, HandHeart, Plus } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import {
  INCOME_BRACKETS,
  describeHouseholdRule,
  describeMemberRule,
  matchProgram,
  type HouseholdRule,
  type Match,
  type MemberRule,
  type Program,
} from '../../lib/eligibility';
import { PUROKS } from '../../data/reference';
import { AttentionPanel, Button, Card, Checkbox, DataTable, EmptyState, Field, Input, PageHeader, Select, StatusPill, Textarea } from '../ui';

/* The form keeps plain fields; rules are built from them on save and read back on edit. */
interface Form {
  name: string;
  description: string;
  income: string; // '' = any, else index in INCOME_BRACKETS
  fourPs: boolean;
  indigent: boolean;
  puroks: string[];
  minSize: string;
  senior: boolean;
  pwd: boolean;
  voter: boolean;
  sex: '' | 'Male' | 'Female';
  ageMin: string;
  ageMax: string;
  occupation: string;
}
const blank: Form = {
  name: '', description: '', income: '', fourPs: false, indigent: false, puroks: [], minSize: '',
  senior: false, pwd: false, voter: false, sex: '', ageMin: '', ageMax: '', occupation: '',
};

const toForm = (p: Program): Form => {
  const f: Form = { ...blank, name: p.name, description: p.description };
  for (const r of p.householdRules) {
    if (r.kind === 'income') f.income = String(r.atMost);
    if (r.kind === 'fourPs') f.fourPs = true;
    if (r.kind === 'indigent') f.indigent = true;
    if (r.kind === 'purok') f.puroks = r.values;
    if (r.kind === 'size') f.minSize = String(r.atLeast);
  }
  for (const r of p.memberRules) {
    if (r.kind === 'senior') f.senior = true;
    if (r.kind === 'pwd') f.pwd = true;
    if (r.kind === 'voter') f.voter = true;
    if (r.kind === 'sex') f.sex = r.value;
    if (r.kind === 'age') {
      f.ageMin = r.min === undefined ? '' : String(r.min);
      f.ageMax = r.max === undefined ? '' : String(r.max);
    }
    if (r.kind === 'occupation') f.occupation = r.text;
  }
  return f;
};

const wholeNumber = (s: string, lo: number, hi: number) => /^\d+$/.test(s.trim()) && +s >= lo && +s <= hi;

const toRules = (f: Form): { householdRules: HouseholdRule[]; memberRules: MemberRule[] } => {
  const householdRules: HouseholdRule[] = [];
  if (f.income !== '') householdRules.push({ kind: 'income', atMost: +f.income });
  if (f.fourPs) householdRules.push({ kind: 'fourPs' });
  if (f.indigent) householdRules.push({ kind: 'indigent' });
  if (f.puroks.length) householdRules.push({ kind: 'purok', values: f.puroks });
  if (f.minSize.trim()) householdRules.push({ kind: 'size', atLeast: +f.minSize });
  const memberRules: MemberRule[] = [];
  if (f.senior) memberRules.push({ kind: 'senior' });
  if (f.pwd) memberRules.push({ kind: 'pwd' });
  if (f.voter) memberRules.push({ kind: 'voter' });
  if (f.sex) memberRules.push({ kind: 'sex', value: f.sex });
  if (f.ageMin.trim() || f.ageMax.trim())
    memberRules.push({ kind: 'age', ...(f.ageMin.trim() ? { min: +f.ageMin } : {}), ...(f.ageMax.trim() ? { max: +f.ageMax } : {}) });
  if (f.occupation.trim()) memberRules.push({ kind: 'occupation', text: f.occupation.trim() });
  return { householdRules, memberRules };
};

const fullName = (r: { firstName: string; lastName: string }) => `${r.firstName} ${r.lastName}`;

/**
 * Admin · Programs. Household profiling and eligibility matching (thesis, Chapter 3): staff set a
 * program's rules and see which households qualify and why. The list is a draft for officials to
 * verify, never a final decision; exports are recorded in the audit log.
 */
export const AdminPrograms: React.FC = () => {
  const { programs, addProgram, updateProgram, removeProgram, noteProgramExport, households, residents } = useBarangay();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<'list' | 'add' | 'edit'>('list');
  const [form, setForm] = useState<Form>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmRemove, setConfirmRemove] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  // Fall back to the first open program only when none was picked; once picked, it stays put.
  const selected = programs.find((p) => p.id === selectedId) ?? programs.find((p) => p.status === 'active') ?? programs[0];
  const results = useMemo(
    () => new Map(programs.map((p) => [p.id, matchProgram(p, households, residents)])),
    [programs, households, residents],
  );
  const puroks = useMemo(
    () => Array.from(new Set([...PUROKS, ...households.map((h) => h.purok), ...residents.map((r) => r.purok)].filter(Boolean))).sort(),
    [households, residents],
  );

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const open = (mode: 'add' | 'edit', f: Form) => {
    setForm(f);
    setErrors({});
    setPanel(mode);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const save = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Enter the program name, e.g. "Senior citizen assistance".';
    if (form.minSize.trim() && !wholeNumber(form.minSize, 1, 30)) e.minSize = 'Use a whole number from 1 to 30.';
    if (form.ageMin.trim() && !wholeNumber(form.ageMin, 0, 120)) e.age = 'Ages are whole numbers from 0 to 120.';
    if (form.ageMax.trim() && !wholeNumber(form.ageMax, 0, 120)) e.age = 'Ages are whole numbers from 0 to 120.';
    if (!e.age && form.ageMin.trim() && form.ageMax.trim() && +form.ageMin > +form.ageMax) e.age = 'The lowest age is higher than the highest.';
    const rules = toRules(form);
    if (!e.name && !rules.householdRules.length && !rules.memberRules.length) e.rules = 'Add at least one rule, or every household would qualify.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const data = { name: form.name.trim(), description: form.description.trim(), ...rules };
    if (panel === 'edit' && selected) updateProgram(selected.id, data);
    else setSelectedId(addProgram({ ...data, status: 'active' }).id);
    setPanel('list');
  };

  const exportCsv = (p: Program, list: Match[]) => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows: (string | number)[][] = [
      ['Household no.', 'Head', 'Purok', 'Address', 'Monthly income', 'Members', 'Members who qualify', 'Result', 'Why', 'To check'],
      ...list.map((m) => [
        m.household?.householdNumber ?? m.householdId,
        m.household?.headName || fullName(m.members.find((x) => x.isHouseholdHead) ?? m.members[0]),
        m.household?.purok ?? m.members[0]?.purok ?? '',
        m.household?.address ?? m.members[0]?.address ?? '',
        m.household?.monthlyIncomeBracket || 'Not recorded',
        m.members.length,
        p.memberRules.length ? m.qualifying.map(fullName).join('; ') : '',
        m.result === 'eligible' ? 'Eligible' : 'Needs checking',
        m.reasons.join('; '),
        m.missing.join('; '),
      ]),
    ];
    const url = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.name.replace(/[^\w]+/g, '-').toLowerCase()}-eligible-households.csv`;
    a.click();
    URL.revokeObjectURL(url);
    noteProgramExport(p, list.length);
  };

  const rulesText = (p: Program) => [...p.householdRules.map(describeHouseholdRule), ...p.memberRules.map(describeMemberRule)];

  const formView = (
    <Card>
      <h2 className="text-h3 font-semibold text-navy-ink">{panel === 'add' ? 'New program' : 'Edit program'}</h2>
      <Field label="Program name" error={errors.name}>
        {(p) => <Input {...p} value={form.name} onChange={(e) => set('name', e.target.value)} />}
      </Field>
      <Field label="What it gives" optional>
        {(p) => <Textarea {...p} rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} />}
      </Field>

      <h3 className="font-semibold text-ink mt-4">The household must</h3>
      <Field label="Monthly income">
        {(p) => (
          <Select {...p} value={form.income} onChange={(e) => set('income', e.target.value)}>
            <option value="">Any income</option>
            {INCOME_BRACKETS.slice(0, -1).map((b, i) => (
              <option key={b} value={i}>
                {i === 0 ? b : `${b} or lower`}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Checkbox label="Be a 4Ps beneficiary" checked={form.fourPs} onChange={(e) => set('fourPs', e.target.checked)} />
      <Checkbox label="Have a member marked indigent" checked={form.indigent} onChange={(e) => set('indigent', e.target.checked)} />
      <Field label="Have at least this many members" optional error={errors.minSize}>
        {(p) => <Input {...p} inputMode="numeric" value={form.minSize} onChange={(e) => set('minSize', e.target.value)} />}
      </Field>
      {puroks.length > 1 && (
        <fieldset className="mt-2">
          <legend className="text-body font-semibold text-ink">Be in these puroks (none ticked = all)</legend>
          {puroks.map((pk) => (
            <Checkbox
              key={pk}
              label={pk}
              checked={form.puroks.includes(pk)}
              onChange={(e) => set('puroks', e.target.checked ? [...form.puroks, pk] : form.puroks.filter((x) => x !== pk))}
            />
          ))}
        </fieldset>
      )}

      <h3 className="font-semibold text-ink mt-4">At least one member must</h3>
      <p className="text-meta text-muted">Leave these empty if the program is for the whole household.</p>
      <Checkbox label="Be a senior citizen (60 or older)" checked={form.senior} onChange={(e) => set('senior', e.target.checked)} />
      <Checkbox label="Be a person with disability" checked={form.pwd} onChange={(e) => set('pwd', e.target.checked)} />
      <Checkbox label="Be a registered voter" checked={form.voter} onChange={(e) => set('voter', e.target.checked)} />
      <div className="grid grid-cols-2 gap-x-3">
        <Field label="Age from" optional error={errors.age}>
          {(p) => <Input {...p} inputMode="numeric" value={form.ageMin} onChange={(e) => set('ageMin', e.target.value)} />}
        </Field>
        <Field label="Age to" optional>
          {(p) => <Input {...p} inputMode="numeric" value={form.ageMax} onChange={(e) => set('ageMax', e.target.value)} />}
        </Field>
      </div>
      <Field label="Sex">
        {(p) => (
          <Select {...p} value={form.sex} onChange={(e) => set('sex', e.target.value as Form['sex'])}>
            <option value="">Any</option>
            <option value="Female">Female</option>
            <option value="Male">Male</option>
          </Select>
        )}
      </Field>
      <Field label="Occupation includes" optional help='For example "student" or "farmer".'>
        {(p) => <Input {...p} value={form.occupation} onChange={(e) => set('occupation', e.target.value)} />}
      </Field>
      {errors.rules && (
        <p role="alert" className="text-meta text-danger-fg font-semibold mt-2">
          {errors.rules}
        </p>
      )}
      <div className="flex gap-2 mt-4">
        <Button variant="secondary" onClick={() => setPanel('list')}>
          Cancel
        </Button>
        <Button onClick={save}>{panel === 'add' ? 'Add program' : 'Save changes'}</Button>
      </div>
    </Card>
  );

  const resultsView = (p: Program) => {
    const list = results.get(p.id) ?? [];
    const eligible = list.filter((m) => m.result === 'eligible');
    const check = list.filter((m) => m.result === 'check');
    const columns = [
      {
        header: 'Household',
        cell: (m: Match) => (
          <span>
            <span className="font-semibold">{m.household?.headName || fullName(m.members[0])}</span>
            <span className="block text-meta text-muted">
              {m.household?.householdNumber ?? 'No household record'} · {m.household?.purok ?? m.members[0]?.purok}
            </span>
          </span>
        ),
        sortValue: (m: Match) => m.household?.headName ?? '',
      },
      { header: 'Income', cell: (m: Match) => m.household?.monthlyIncomeBracket || 'Not recorded', className: 'whitespace-nowrap' },
      {
        header: picksMembers(p) ? 'Who qualifies' : 'Members',
        cell: (m: Match) => (picksMembers(p) ? m.qualifying.map(fullName).join(', ') : `${m.members.length}`),
      },
      {
        header: 'Why',
        cell: (m: Match) => (
          <span className="text-meta">
            {m.reasons.join(' · ')}
            {m.missing.length > 0 && <span className="block text-warning-fg font-semibold">{m.missing.join(' · ')}</span>}
          </span>
        ),
      },
    ];
    const table = (rows: Match[], empty: string) => (
      <DataTable<Match>
        rows={rows}
        rowKey={(m) => m.householdId}
        columns={columns}
        mobile={{
          title: (m) => m.household?.headName || fullName(m.members[0]),
          meta: (m) => [m.household?.householdNumber, m.household?.monthlyIncomeBracket || 'Income not recorded', ...m.reasons, ...m.missing].filter(Boolean).join(' · '),
        }}
        empty={<EmptyState compact title={empty} />}
      />
    );
    return (
      <>
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-h3 font-semibold text-navy-ink">{p.name}</h2>
              {p.description && <p className="text-meta text-muted">{p.description}</p>}
            </div>
            <StatusPill tone={p.status === 'active' ? 'success' : 'neutral'}>{p.status === 'active' ? 'Open' : 'Closed'}</StatusPill>
          </div>
          <p className="flex flex-wrap gap-1.5 mt-3">
            {rulesText(p).map((t) => (
              <StatusPill key={t} tone="info">
                {t}
              </StatusPill>
            ))}
          </p>
          <div className="flex flex-wrap gap-2 mt-4">
            <Button size="sm" icon={<Download className="w-5 h-5" aria-hidden="true" />} onClick={() => exportCsv(p, list)} disabled={!list.length}>
              Download list
            </Button>
            <Button variant="secondary" size="sm" onClick={() => { setSelectedId(p.id); open('edit', toForm(p)); }}>
              Edit rules
            </Button>
            <Button variant="secondary" size="sm" onClick={() => { setSelectedId(p.id); updateProgram(p.id, { status: p.status === 'active' ? 'closed' : 'active' }); }}>
              {p.status === 'active' ? 'Close program' : 'Open again'}
            </Button>
            {confirmRemove ? (
              <>
                <Button variant="secondary" size="sm" onClick={() => setConfirmRemove(false)}>
                  Keep it
                </Button>
                <Button variant="danger" size="sm" onClick={() => { removeProgram(p.id); setConfirmRemove(false); setSelectedId(null); }}>
                  Yes, remove
                </Button>
              </>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => setConfirmRemove(true)}>
                Remove
              </Button>
            )}
          </div>
          <p className="text-meta text-muted mt-3">
            This is a draft from the encoded household records. Check each household before giving help; the barangay council makes the final list.
          </p>
        </Card>
        <Card className="mt-4">
          <h3 className="font-semibold text-ink" aria-live="polite">
            Eligible: {eligible.length} {eligible.length === 1 ? 'household' : 'households'}
          </h3>
          <p className="text-meta text-muted mb-2">Lowest income first, then the most members who qualify.</p>
          {table(eligible, 'No household meets every rule')}
        </Card>
        {check.length > 0 && (
          <Card className="mt-4">
            <h3 className="font-semibold text-ink">Needs checking: {check.length}</h3>
            <p className="text-meta text-muted mb-2">
              These meet the other rules, but part of their record is missing. Under Residents, record the household’s income (or start a household for someone who has none), and they move to the list above if they qualify.
            </p>
            {table(check, '')}
          </Card>
        )}
      </>
    );
  };

  return (
    <div className="max-w-[1280px]">
      <PageHeader
        title="Programs"
        description="See which households qualify for a barangay program, and why, from the resident records."
        action={
          <Button size="sm" icon={<Plus className="w-5 h-5" aria-hidden="true" />} onClick={() => open('add', blank)}>
            Add program
          </Button>
        }
      />
      <div className="grid xl:grid-cols-[minmax(240px,1fr)_minmax(0,3fr)] gap-4 items-start">
        <Card>
          <h2 className="font-semibold text-ink mb-2">Programs</h2>
          {programs.length === 0 ? (
            <EmptyState icon={<HandHeart />} title="No programs yet" hint="Add one, like senior citizen assistance or relief goods." compact />
          ) : (
            <ul className="grid gap-1">
              {programs.map((p) => {
                const list = results.get(p.id) ?? [];
                const on = p.id === selected?.id && panel === 'list';
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      aria-current={on ? 'true' : undefined}
                      onClick={() => { setSelectedId(p.id); setPanel('list'); setConfirmRemove(false); }}
                      className={`w-full text-left rounded-lg px-3 py-2 min-h-11 cursor-pointer ${on ? 'bg-primary-tint' : 'hover:bg-surface-muted'}`}
                    >
                      <span className="font-semibold block">{p.name}</span>
                      <span className="text-meta text-muted">
                        {p.status === 'closed' ? 'Closed · ' : ''}
                        {list.filter((m) => m.result === 'eligible').length} eligible
                        {list.some((m) => m.result === 'check') ? `, ${list.filter((m) => m.result === 'check').length} to check` : ''}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <div ref={formRef} className="scroll-mt-24 min-w-0">
          {panel !== 'list' ? <AttentionPanel key={panel}>{formView}</AttentionPanel> : selected ? resultsView(selected) : null}
        </div>
      </div>
    </div>
  );
};

/** Does the program pick out members (so the table names them)? */
const picksMembers = (p: Program) => p.memberRules.length > 0;
