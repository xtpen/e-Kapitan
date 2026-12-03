import React, { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import { usingSupabase } from '../../lib/supabase';
import { RECENT_DAYS, reopenAccount, type AccountRecord, type AccountStatus } from '../../lib/db/accounts';
import { Button, Card, DataTable, Field, FilterChips, Input, PageHeader, StatusPill, formatShortDateTime, type Tone } from '../ui';
import { AccountSummary, ReviewAccount } from './AccountReview';
import { fetchVerified, reloadAccounts, updateAccount, useAccounts } from './accountsStore';

const STATUS: Record<AccountStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Waiting', tone: 'warning' },
  rejected: { label: 'Not verified', tone: 'danger' },
  verified: { label: 'Verified', tone: 'success' },
};
const pill = (a: AccountRecord) => <StatusPill tone={STATUS[a.status].tone}>{STATUS[a.status].label}</StatusPill>;

/**
 * Admin · Accounts: residents who signed up in the app. Staff check each new account against the
 * resident records before it can be used for requests. Not-verified accounts can be checked again,
 * and recently verified ones show which record they were linked to.
 * Verified accounts can run into the thousands, so that tab asks the database one page at a time:
 * the last 30 days by default, or every match for a search.
 */
export const AdminAccounts: React.FC = () => {
  const { currentUser, addToast } = useBarangay();
  const accounts = useAccounts(currentUser.id);
  const [tab, setTab] = useState<AccountStatus>('pending');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Opening the page always shows the latest list (someone may have signed up a minute ago).
  useEffect(() => reloadAccounts(currentUser.id), [currentUser.id]);

  /* ---------- Verified: from the database, one page at a time ---------- */
  const [verified, setVerified] = useState<{ rows: AccountRecord[]; hasMore: boolean; loading: boolean; error: string }>({
    rows: [],
    hasMore: false,
    loading: false,
    error: '',
  });
  const [searched, setSearched] = useState(''); // the search the Verified list was loaded for
  // Wait for a short pause in typing before asking the database.
  useEffect(() => {
    if (tab !== 'verified') return;
    const timer = setTimeout(() => setSearched(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query, tab]);
  // Typing fast sends several searches; only the newest answer may fill the list.
  const verifiedSeq = useRef(0);
  const loadVerified = (search: string, more: boolean) => {
    const seq = ++verifiedSeq.current;
    setVerified(v => ({ ...v, loading: true, error: '' }));
    fetchVerified(search, more ? verified.rows.length : 0).then(
      page =>
        seq === verifiedSeq.current &&
        setVerified(v => ({ rows: more ? [...v.rows, ...page.rows] : page.rows, hasMore: page.hasMore, loading: false, error: '' })),
      (e: Error) => seq === verifiedSeq.current && setVerified(v => ({ ...v, loading: false, error: e.message })),
    );
  };
  // Reload when the tab opens, the search changes, or someone was just verified.
  useEffect(() => {
    if (tab === 'verified') loadVerified(searched, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, searched, accounts.verifiedTotal]);

  const q = query.trim().toLowerCase();
  const localMatch = (a: AccountRecord) => !q || `${a.name} ${a.email} ${a.mobile} ${a.residentNumber ?? ''}`.toLowerCase().includes(q);
  const shown = tab === 'verified' ? verified.rows : (tab === 'pending' ? accounts.waiting : accounts.notVerified).filter(localMatch);
  const selected = shown.find(a => a.id === selectedId) ?? shown[0];

  const scrollToPanel = () => {
    if (window.matchMedia('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };

  const checkAgain = async (a: AccountRecord) => {
    setBusy(true);
    try {
      if (usingSupabase) await reopenAccount(a.id);
      updateAccount(a.id, { status: 'pending', rejectionReason: undefined });
      setTab('pending');
      setSelectedId(a.id);
      addToast('Moved to Waiting', `${a.name} can be checked again.`, 'info');
    } catch (e) {
      addToast('That wasn’t saved', e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const panel = () => {
    if (!selected)
      return (
        <Card>
          <h2 className="text-h3 font-semibold text-navy-ink">Account details</h2>
          <p className="text-meta text-muted mt-1">
            {tab === 'pending' ? 'No accounts are waiting. New sign-ups show up here.' : 'Choose an account from the list.'}
          </p>
        </Card>
      );
    return (
      <Card key={selected.id}>
        <AccountSummary account={selected} showId={selected.status !== 'verified'} />

        {selected.status === 'pending' && (
          <ReviewAccount
            key={selected.id}
            account={selected}
            onDone={d => {
              updateAccount(selected.id, d);
              setSelectedId(null); // the next waiting account opens by itself
            }}
          />
        )}

        {selected.status === 'rejected' && (
          <section className="mt-4">
            <h3 className="font-semibold text-ink">Why it wasn’t verified</h3>
            <p className="text-meta mt-1 rounded-control bg-surface-muted px-3 py-2">{selected.rejectionReason || 'No reason was written.'}</p>
            <p className="text-meta text-muted mt-2">If they’ve fixed the problem, for example by bringing their ID to the hall, check the account again.</p>
            <Button fullWidth className="mt-3" disabled={busy} onClick={() => checkAgain(selected)}>
              Check again
            </Button>
          </section>
        )}

        {selected.status === 'verified' && (
          <dl className="mt-4 pt-3 border-t border-line-soft grid gap-2 text-meta">
            <div>
              <dt className="text-muted">Linked to resident record</dt>
              <dd className="font-semibold">{selected.residentNumber ?? 'Not linked'}</dd>
            </div>
            <div>
              <dt className="text-muted">Verified</dt>
              <dd className="font-semibold">{selected.verifiedAt ? formatShortDateTime(selected.verifiedAt) : 'Before this list was kept'}</dd>
            </div>
          </dl>
        )}
      </Card>
    );
  };

  return (
    <div className="max-w-[1280px]">
      <PageHeader
        title="Accounts"
        description="Residents who signed up in the app. Check each new account against the resident records so they can request documents."
      />

      <Card className="mb-4">
        <div className="grid md:grid-cols-[minmax(0,1fr)_auto] md:items-end gap-x-4 -mt-4">
          <Field label="Search">
            {p => (
              <div className="relative">
                <Search className="w-5 h-5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <Input
                  {...p}
                  type="search"
                  className="pl-11"
                  placeholder="Name, email, mobile or resident number"
                  value={query}
                  onChange={e => {
                    setQuery(e.target.value);
                    setSelectedId(null);
                  }}
                />
              </div>
            )}
          </Field>
        </div>
        <FilterChips<AccountStatus>
          className="mt-3"
          label="Show"
          value={tab}
          onChange={t => {
            setTab(t);
            setSelectedId(null);
          }}
          chips={[
            { id: 'pending', label: 'Waiting', count: accounts.waiting.length },
            { id: 'rejected', label: 'Not verified', count: accounts.notVerified.length },
            { id: 'verified', label: 'Verified', count: accounts.verifiedTotal },
          ]}
        />
      </Card>

      {accounts.error && (
        <p role="alert" className="mb-4 rounded-card bg-danger-bg text-danger-fg px-4 py-3">
          Couldn’t load the accounts. {accounts.error}{' '}
          <button type="button" className="font-semibold underline underline-offset-4 cursor-pointer" onClick={() => reloadAccounts(currentUser.id)}>
            Try again
          </button>
        </p>
      )}

      <div className="grid lg:grid-cols-[minmax(0,1.4fr)_minmax(340px,1fr)] gap-4 items-start">
        <Card>
          {tab === 'verified' && (
            <p className="text-meta text-muted mb-2" aria-live="polite">
              {verified.error
                ? `Couldn’t load verified accounts. ${verified.error}`
                : searched
                  ? verified.loading && verified.rows.length === 0
                    ? 'Searching all verified accounts…'
                    : `${verified.rows.length}${verified.hasMore ? '+' : ''} verified ${verified.rows.length === 1 && !verified.hasMore ? 'account matches' : 'accounts match'} “${searched}”.`
                  : `Verified in the last ${RECENT_DAYS} days. Search to find older ones.`}
            </p>
          )}
          <DataTable<AccountRecord>
            key={tab}
            // Verified loads in pages from the database ("Load more" below), so no second set of pages here.
            pageSize={tab === 'verified' ? 1000 : 25}
            // Waiting: oldest first, so no one waits too long. Verified: newest first.
            defaultSort={tab === 'verified' ? { header: 'Verified', direction: 'desc' } : { header: 'Signed up', direction: 'asc' }}
            rows={shown}
            dense
            itemLabel="accounts"
            rowKey={a => a.id}
            onRowClick={a => {
              setSelectedId(a.id);
              scrollToPanel();
            }}
            isSelected={a => a.id === selected?.id}
            rowLabel={a => `Open ${a.name || a.email}`}
            columns={[
              {
                header: 'Name',
                sortValue: a => a.name,
                cell: a => (
                  <>
                    <span className="font-semibold break-words">{a.name || 'No name given'}</span>
                    <span className="block text-caption text-muted [overflow-wrap:anywhere]">{a.email}</span>
                  </>
                ),
              },
              tab === 'verified'
                ? { header: 'Verified', cell: a => (a.verifiedAt ? formatShortDateTime(a.verifiedAt) : '—'), className: 'whitespace-nowrap text-muted', sortValue: a => a.verifiedAt ?? '' }
                : { header: 'Signed up', cell: a => formatShortDateTime(a.createdAt), className: 'whitespace-nowrap text-muted', sortValue: a => a.createdAt },
              { header: 'Status', cell: pill },
            ]}
            mobile={{
              title: a => a.name || a.email,
              status: pill,
              meta: a => (tab === 'verified' ? `${a.residentNumber ?? ''} · verified ${a.verifiedAt ? formatShortDateTime(a.verifiedAt) : ''}` : `Signed up ${formatShortDateTime(a.createdAt)}`),
            }}
            empty={
              <div className="py-6 text-center">
                <p className="font-semibold">
                  {q ? 'No accounts match.' : tab === 'pending' ? 'No one is waiting.' : tab === 'rejected' ? 'No accounts were turned down.' : 'No verified accounts yet.'}
                </p>
                {(accounts.loading || verified.loading) && <p className="text-meta text-muted mt-1">Loading…</p>}
              </div>
            }
          />
          {tab === 'verified' && verified.hasMore && (
            <Button variant="secondary" fullWidth className="mt-3" disabled={verified.loading} onClick={() => loadVerified(searched, true)}>
              {verified.loading ? 'Loading…' : 'Load more'}
            </Button>
          )}
        </Card>
        <div ref={panelRef} className="scroll-mt-24 lg:sticky lg:top-[96px] lg:max-h-[calc(100vh-112px)] lg:overflow-y-auto lg:rounded-card">
          {panel()}
        </div>
      </div>
    </div>
  );
};
