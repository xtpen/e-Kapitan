import React, { useState } from 'react';
import { ChevronDown, KeyRound, LockKeyhole, MonitorSmartphone, ShieldCheck } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import { useT } from '../../i18n';
import { friendlyAuthError, supabase, usingSupabase } from '../../lib/supabase';
import { Button, Expand, Field, PasswordInput, StatusPill, useInstantErrors } from '../ui';
import { FormActions, IconCircle, List, ListRow, Page, PageTitle, Section } from './kit';

/** A row that opens a panel under it. Looks exactly like a ListRow. */
const ExpandRow: React.FC<{
  icon: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  panelId: string;
  children: React.ReactNode;
}> = ({ icon, title, sub, open, onToggle, panelId, children }) => (
  <div>
    <button
      type="button"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={onToggle}
      className="w-full min-h-16 flex items-center gap-3 px-4 sm:px-5 py-3 text-left cursor-pointer hover:bg-surface-muted transition-colors duration-150 active:bg-surface-muted"
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink leading-snug">{title}</span>
        {sub && <span className="block text-meta text-muted leading-snug mt-0.5">{sub}</span>}
      </span>
      <ChevronDown
        aria-hidden="true"
        className={`w-5 h-5 shrink-0 text-muted transition-transform duration-200 ease-out-strong ${open ? 'rotate-180' : ''}`}
      />
    </button>
    <Expand show={open}>
      <div id={panelId}>{children}</div>
    </Expand>
  </div>
);

type Flow = null | 'change' | 'forgot' | 'data';

/** Resident · Account & security. */
export const AccountSecurityView: React.FC = () => {
  const { currentUser, addToast } = useBarangay();
  const t = useT();

  // Only one flow open at a time keeps the screen short and leaves one main button.
  const [open, setOpen] = useState<Flow>(null);
  const toggle = (f: Exclude<Flow, null>) => setOpen(o => (o === f ? null : f));

  /* Change password */
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwErrors, setPwErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [savingPw, setSavingPw] = useState(false);

  const resetChange = () => {
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
    setPwErrors({});
  };

  const checkPw = () => {
    const errs: typeof pwErrors = {};
    if (!currentPw) errs.current = t('Enter your current password.');
    if (newPw.length < 8) errs.next = t('Use at least 8 characters.');
    else if (newPw === currentPw) errs.next = t('Use a different password from your current one.');
    if (confirmPw !== newPw) errs.confirm = t('The passwords do not match.');
    return errs;
  };
  useInstantErrors({ current: currentPw, next: newPw, confirm: confirmPw }, checkPw, setPwErrors);

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = checkPw();
    setPwErrors(errs);
    if (Object.keys(errs).length || savingPw) return;
    if (usingSupabase && supabase) {
      setSavingPw(true);
      const { error: checkErr } = await supabase.auth.signInWithPassword({ email: currentUser.email, password: currentPw });
      if (checkErr) {
        setSavingPw(false);
        setPwErrors({ current: t('Your current password is incorrect.') });
        return;
      }
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPw });
      setSavingPw(false);
      if (updateErr) {
        addToast(t('Password not changed'), friendlyAuthError(updateErr.message), 'error');
        return;
      }
    }
    resetChange();
    setOpen(null);
    addToast(t('Password changed'), t('Use it next time you sign in.'), 'success');
  };

  /* Forgot password (real Supabase email reset link) */
  const [resetSent, setResetSent] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const resetForgot = () => {
    setResetSent(false);
  };

  const sendResetEmail = async () => {
    if (sendingReset) return;
    if (usingSupabase && supabase) {
      setSendingReset(true);
      const { error } = await supabase.auth.resetPasswordForEmail(currentUser.email, { redirectTo: window.location.origin });
      setSendingReset(false);
      if (error) {
        addToast(t('Could not send reset link'), friendlyAuthError(error.message), 'error');
        return;
      }
    }
    setResetSent(true);
    addToast(t('Reset link sent'), t('Check your email ({email}) for the password reset link.', { email: currentUser.email }), 'info');
  };

  const signOutOthers = async () => {
    if (usingSupabase && supabase) {
      const { error } = await supabase.auth.signOut({ scope: 'others' });
      if (error) {
        addToast(t('Could not sign out other devices'), friendlyAuthError(error.message), 'error');
        return;
      }
    }
    addToast(t('Signed out'), t('Other devices are signed out.'), 'success');
  };

  return (
    <Page>
      <PageTitle title={t('Password & security')} />

      <Section flush title={t('Password')} id="as-password">
        <List>
          <ExpandRow
            icon={
              <IconCircle>
                <LockKeyhole />
              </IconCircle>
            }
            title={t('Change password')}
            open={open === 'change'}
            onToggle={() => {
              resetChange();
              toggle('change');
            }}
            panelId="as-change-pw"
          >
            <form noValidate onSubmit={changePassword} className="px-4 sm:px-5 pb-4 sm:pb-5">
              <Field label={t('Current password')} error={pwErrors.current}>
                {p => <PasswordInput {...p} autoComplete="current-password" value={currentPw} onChange={e => setCurrentPw(e.target.value)} />}
              </Field>
              <Field label={t('New password')} error={pwErrors.next} help={t('At least 8 characters.')}>
                {p => <PasswordInput {...p} autoComplete="new-password" value={newPw} onChange={e => setNewPw(e.target.value)} />}
              </Field>
              <Field label={t('New password again')} error={pwErrors.confirm}>
                {p => <PasswordInput {...p} autoComplete="new-password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} />}
              </Field>
              <FormActions>
                <Button variant="secondary" onClick={() => setOpen(null)}>
                  {t('Cancel')}
                </Button>
                <Button variant="brand" type="submit" disabled={savingPw}>
                  {savingPw ? t('Saving…') : t('Save')}
                </Button>
              </FormActions>
            </form>
          </ExpandRow>
          <ExpandRow
            icon={
              <IconCircle tone="gray">
                <KeyRound />
              </IconCircle>
            }
            title={t('Forgot your password?')}
            open={open === 'forgot'}
            onToggle={() => {
              resetForgot();
              toggle('forgot');
            }}
            panelId="as-forgot-pw"
          >
            {!resetSent ? (
              <div className="px-4 sm:px-5 pb-4 sm:pb-5">
                <p className="text-ink">{t("We'll send a password reset link to {email}.", { email: currentUser.email })}</p>
                <FormActions>
                  <Button variant="secondary" onClick={() => setOpen(null)}>
                    {t('Cancel')}
                  </Button>
                  <Button variant="brand" disabled={sendingReset} onClick={sendResetEmail}>
                    {sendingReset ? t('Sending…') : t('Send reset link')}
                  </Button>
                </FormActions>
              </div>
            ) : (
              <div className="px-4 sm:px-5 pb-4 sm:pb-5">
                <p className="text-muted">{t('Reset link sent to {email}. Open the email to set a new password.', { email: currentUser.email })}</p>
                <FormActions>
                  <Button variant="secondary" disabled={sendingReset} onClick={sendResetEmail}>
                    {t('Send again')}
                  </Button>
                  <Button variant="brand" onClick={() => setOpen(null)}>
                    {t('Done')}
                  </Button>
                </FormActions>
              </div>
            )}
          </ExpandRow>
        </List>
      </Section>

      <Section flush title={t("Where you're signed in")} id="as-devices">
        <List>
          <ListRow
            icon={
              <IconCircle tone="green">
                <MonitorSmartphone />
              </IconCircle>
            }
            title={t('This phone or computer')}
            trailing={<StatusPill tone="success">{t('Active now')}</StatusPill>}
          />
        </List>
        <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1">
          <Button variant="outline" size="sm" onClick={signOutOthers}>
            {t('Sign out of other devices')}
          </Button>
        </div>
      </Section>

      <Section flush title={t('Privacy')} id="as-privacy">
        <div>
          <ExpandRow
            icon={
              <IconCircle tone="blue">
                <ShieldCheck />
              </IconCircle>
            }
            title={t('How we use your data')}
            open={open === 'data'}
            onToggle={() => toggle('data')}
            panelId="as-data"
          >
            <ul className="px-4 sm:px-5 pb-4 sm:pb-5 grid gap-1.5 text-ink list-disc pl-9 sm:pl-10">
              <li>{t('We use your details only for your requests.')}</li>
              <li>{t('Only barangay staff can see them.')}</li>
              <li>{t('To correct or remove them, ask at the barangay hall.')}</li>
            </ul>
          </ExpandRow>
        </div>
      </Section>
    </Page>
  );
};
