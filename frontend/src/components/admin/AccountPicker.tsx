import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { searchAccounts, type AccountChoice } from '../../lib/db/personnel';
import { Input, StatusPill } from '../ui';

/**
 * Find an app account someone already has (by name or email) and pick it, so the super admin
 * doesn't have to type the email exactly. Staff accounts aren't listed.
 */
export const AccountPicker: React.FC<{ label?: string; onPick: (a: AccountChoice) => void }> = ({ label = 'Find their account', onPick }) => {
  const [text, setText] = useState('');
  const [results, setResults] = useState<AccountChoice[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (text.trim().length < 2) return setResults(null);
    let cancelled = false;
    const timer = setTimeout(() => {
      searchAccounts(text).then(
        r => !cancelled && (setResults(r), setError('')),
        (e: Error) => !cancelled && setError(e.message),
      );
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text]);

  return (
    <div className="mt-3">
      <label htmlFor="account-picker" className="block font-semibold text-meta mb-1">
        {label}
      </label>
      <div className="relative">
        <Search className="w-5 h-5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        <Input id="account-picker" type="search" className="pl-11" placeholder="Their name or email" value={text} onChange={e => setText(e.target.value)} />
      </div>
      {error && <p className="text-meta text-danger-fg mt-1.5">Couldn’t search accounts. Refresh and try again.</p>}
      {results && (
        <ul className="mt-2 grid gap-1.5" aria-label="Accounts found">
          {results.length === 0 ? (
            <li className="text-meta text-muted">No account found. Send them an invite link instead.</li>
          ) : (
            results.map(a => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => onPick(a)}
                  className="w-full text-left rounded-control border border-line px-3 py-2 min-h-11 cursor-pointer hover:border-navy-ink hover:bg-navy-tint flex items-center justify-between gap-3"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-meta [overflow-wrap:anywhere]">{a.name}</span>
                    <span className="block text-caption text-muted [overflow-wrap:anywhere]">{a.email}</span>
                  </span>
                  {a.verified && <StatusPill tone="success">Verified resident</StatusPill>}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};
