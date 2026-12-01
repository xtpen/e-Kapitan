import React, { useEffect, useState } from 'react';
import { useBarangay } from '../../context/BarangayContext';
import { usingSupabase } from '../../lib/supabase';
import { accountForResident, type AccountRecord } from '../../lib/db/accounts';
import type { Resident } from '../../types';
import { StatusPill, formatShortDateTime } from '../ui';
import { useAccounts } from './accountsStore';

/**
 * "App account" on a resident record (Admin → Residents): which sign-in is linked to this person,
 * and when it was verified, or that they have none yet.
 */
export const ResidentAccountRow: React.FC<{ resident: Resident }> = ({ resident }) => {
  const { currentUser, setActiveTab } = useBarangay();
  const { rows } = useAccounts(currentUser.id);
  const [account, setAccount] = useState<AccountRecord | null | 'loading'>(usingSupabase ? 'loading' : null);

  useEffect(() => {
    if (!usingSupabase) return;
    let cancelled = false;
    setAccount('loading');
    accountForResident(resident.id).then(
      a => !cancelled && setAccount(a),
      () => !cancelled && setAccount(null),
    );
    return () => {
      cancelled = true;
    };
  }, [resident.id]);

  // Demo mode: the sample accounts are linked by resident number.
  const shown = usingSupabase ? account : (rows.find(a => a.residentNumber === resident.residentNumber) ?? null);

  return (
    <section className="mt-4">
      <h3 className="font-semibold text-ink">App account</h3>
      {shown === 'loading' ? (
        <p className="text-meta text-muted">Loading…</p>
      ) : !shown ? (
        <p className="text-meta text-muted">No app account. They can sign up in the app, then staff link it here from Accounts.</p>
      ) : (
        <div className="text-meta mt-0.5">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-semibold [overflow-wrap:anywhere]">{shown.email}</span>
            <StatusPill tone="success">Verified</StatusPill>
          </p>
          <p className="text-muted">
            {shown.verifiedAt ? `Verified ${formatShortDateTime(shown.verifiedAt)}` : 'Verified'}
            {' · '}
            <button type="button" onClick={() => setActiveTab('admin_accounts')} className="font-semibold text-primary-strong hover:underline underline-offset-4 cursor-pointer">
              Open Accounts
            </button>
          </p>
        </div>
      )}
    </section>
  );
};
