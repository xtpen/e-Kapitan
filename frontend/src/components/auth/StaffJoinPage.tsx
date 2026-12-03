import React, { useEffect, useState } from 'react';
import { CircleAlert, UserCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { acceptInvite, checkInvite, type InviteCheck } from '../../lib/db/personnel';
import { friendlyAuthError } from '../../lib/supabase';
import { Button, Card, Field, Input, LogoMark } from '../ui';

/** Leave the invite page: drop ?join= from the address and start the app fresh (now as staff). */
const finish = () => window.location.replace(window.location.origin + window.location.pathname);

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/**
 * Opened from a staff invite link (…/?join=CODE). Shows who the invite is for, then either makes
 * a new account or signs into an existing one; the database turns that account into the staff account.
 * See supabase/migrations/008_staff_invites.sql.
 */
export const StaffJoinPage: React.FC<{ code: string }> = ({ code }) => {
  const [invite, setInvite] = useState<InviteCheck | 'loading' | 'offline'>('loading');
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  useEffect(() => {
    checkInvite(code).then(
      i => {
        setInvite(i);
        if (i) setName(i.staffName);
      },
      () => setInvite('offline'),
    );
    supabase?.auth.getSession().then(({ data }) => setSignedInAs(data.session?.user.email ?? null));
  }, [code]);

  const accept = async () => {
    setBusy(true);
    try {
      if (await acceptInvite(code)) return finish();
      setErrors({ form: 'This invite can no longer be used. Ask for a new link.' });
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (mode === 'new' && name.trim().split(/\s+/).length < 2) errs.name = 'Enter your first and last name.';
    if (!isEmail(email)) errs.email = 'Enter a valid email.';
    if (mode === 'new' ? password.length < 8 : !password) errs.password = mode === 'new' ? 'Use at least 8 characters.' : 'Enter your password.';
    setErrors(errs);
    if (Object.keys(errs).length || !supabase) return;
    setBusy(true);
    try {
      if (mode === 'new') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { full_name: name.trim(), staff_invite: code } },
        });
        if (error) return setErrors({ form: friendlyAuthError(error.message) });
        if (data.user && data.user.identities?.length === 0)
          return setErrors({ email: 'This email already has an account. Choose "I already have an account" instead.' });
        if (!data.session) return setCheckEmail(true); // email confirmation is on
        return finish();
      }
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) return setErrors({ form: friendlyAuthError(error.message) });
      await accept();
    } finally {
      setBusy(false);
    }
  };

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-canvas grid place-items-center px-4 py-10">
      <Card className="w-full max-w-[440px]">
        <div className="flex items-center gap-2.5 mb-4">
          <LogoMark size={32} />
          <span className="font-display font-bold text-navy-ink">eKapitan</span>
        </div>
        {children}
      </Card>
    </div>
  );

  if (invite === 'loading') return shell(<p className="text-muted">Checking your invite…</p>);

  if (invite === 'offline')
    return shell(
      <>
        <div className="flex items-start gap-3">
          <CircleAlert className="w-6 h-6 shrink-0 text-warning-fg" aria-hidden="true" />
          <div>
            <h1 className="text-h3 font-semibold text-ink">Can’t check the invite right now</h1>
            <p className="text-meta text-muted mt-1">Check your internet connection, then try again. Your link still works.</p>
          </div>
        </div>
        <Button variant="secondary" fullWidth className="mt-5" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </>,
    );

  if (!invite || invite.status !== 'ok') {
    const why = !invite
      ? 'This invite link isn’t right. Check that you copied the whole link.'
      : invite.status === 'used'
        ? 'This invite was already used. If that wasn’t you, tell the barangay hall.'
        : invite.status === 'expired'
          ? 'This invite has expired. Ask the barangay for a new link.'
          : 'This invite is closed. Ask the barangay for a new link.';
    return shell(
      <>
        <div className="flex items-start gap-3">
          <CircleAlert className="w-6 h-6 shrink-0 text-danger-fg" aria-hidden="true" />
          <div>
            <h1 className="text-h3 font-semibold text-ink">Invite can’t be used</h1>
            <p className="text-meta text-muted mt-1">{why}</p>
          </div>
        </div>
        <Button variant="secondary" fullWidth className="mt-5" onClick={finish}>
          Go to eKapitan
        </Button>
      </>,
    );
  }

  if (checkEmail)
    return shell(
      <>
        <h1 className="text-h3 font-semibold text-ink">Check your email</h1>
        <p className="text-meta text-muted mt-1">
          We sent a link to <b className="font-semibold">{email}</b>. Open it to confirm your email, then sign in. Your staff account is ready.
        </p>
        <Button fullWidth className="mt-5" onClick={finish}>
          Go to sign in
        </Button>
      </>,
    );

  return shell(
    <>
      <div className="flex items-start gap-3 rounded-control bg-success-bg text-success-fg px-3.5 py-3">
        <UserCheck className="w-6 h-6 shrink-0" aria-hidden="true" />
        <p className="text-meta">
          <b className="block font-semibold text-[1.0625rem]">You’re invited to join the barangay staff</b>
          as <b className="font-semibold">{invite.position}</b> ({invite.staffName}).
        </p>
      </div>

      {signedInAs ? (
        <>
          <p className="text-meta text-muted mt-4">
            You’re signed in as <b className="font-semibold text-ink [overflow-wrap:anywhere]">{signedInAs}</b>. Use this account as your staff account?
          </p>
          {errors.form && <p role="alert" className="text-meta text-danger-fg mt-3">{errors.form}</p>}
          <Button fullWidth className="mt-4" disabled={busy} onClick={accept}>
            {busy ? 'Joining…' : 'Join as staff'}
          </Button>
          <Button
            variant="secondary"
            fullWidth
            className="mt-2.5"
            onClick={async () => {
              await supabase?.auth.signOut();
              setSignedInAs(null);
            }}
          >
            Use a different account
          </Button>
        </>
      ) : (
        <form noValidate onSubmit={submit} className="mt-2">
          <div className="grid grid-cols-2 gap-2 mt-3" role="radiogroup" aria-label="Your account">
            {(['new', 'existing'] as const).map(m => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => {
                  setMode(m);
                  setErrors({});
                }}
                className={`min-h-11 rounded-control border-2 px-3 text-meta font-semibold cursor-pointer ${
                  mode === m ? 'border-navy-ink bg-navy-tint text-navy-ink' : 'border-line text-muted hover:border-navy-ink'
                }`}
              >
                {m === 'new' ? 'Make my account' : 'I already have an account'}
              </button>
            ))}
          </div>
          {mode === 'new' && (
            <Field label="Full name" error={errors.name}>
              {p => <Input {...p} autoComplete="name" value={name} onChange={e => setName(e.target.value)} />}
            </Field>
          )}
          <Field label="Email" error={errors.email}>
            {p => <Input {...p} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />}
          </Field>
          <Field label={mode === 'new' ? 'Choose a password' : 'Password'} error={errors.password} help={mode === 'new' ? 'At least 8 characters.' : undefined}>
            {p => (
              <Input {...p} type="password" autoComplete={mode === 'new' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} />
            )}
          </Field>
          {errors.form && <p role="alert" className="text-meta text-danger-fg mt-3">{errors.form}</p>}
          <Button type="submit" fullWidth className="mt-5" disabled={busy}>
            {busy ? 'Joining…' : mode === 'new' ? 'Make my staff account' : 'Sign in and join'}
          </Button>
          <p className="text-caption text-muted mt-3">This link works once and for 7 days.</p>
        </form>
      )}
    </>,
  );
};
