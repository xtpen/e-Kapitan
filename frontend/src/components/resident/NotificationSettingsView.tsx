import React, { useEffect, useState } from 'react';
import { Mail, MessageSquareText } from 'lucide-react';
import { Switch } from '../ui';
import { usePreferences } from '../../context/PreferencesContext';
import { useBarangay } from '../../context/BarangayContext';
import { useT } from '../../i18n';
import { Page, PageTitle, Section } from './kit';
import { smsOptIn, smsSwitch } from '../../lib/sms';

/*
 * Notification settings (resident portal): what the app sends you outside the app, and where.
 * The app itself always shows updates (the bell on Home). Saved on this device; the text-message
 * choice is also saved to the account, because the server decides who gets a text (backend/sms.ts).
 *
 *   Send to (text message, email) · Send me (request updates, reminders, announcements)
 */

/** "09171234567" → "0917 ••• 4567". */
const maskMobile = (v: string) => {
  const d = v.replace(/\D/g, '');
  return d.length >= 8 ? `${d.slice(0, 4)} ••• ${d.slice(-4)}` : '';
};

export const NotificationSettingsView: React.FC = () => {
  const { prefs, setPref } = usePreferences();
  const { currentUser, residents } = useBarangay();
  const resident = residents.find(r => r.id === currentUser.residentId);
  const t = useT();

  const mobile = maskMobile(resident?.contactNumber ?? '');
  const email = resident?.email || currentUser.email || '';
  const nowhere = !(prefs.notifySms && mobile) && !(prefs.notifyEmail && email);

  // Signed in on the real system: the account's saved choice wins, and we say if the barangay
  // hasn't turned texts on yet.
  const [smsOn, setSmsOn] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all([smsOptIn.get(), smsSwitch.get()]).then(([mine, barangay]) => {
      if (!live) return;
      if (mine !== null && mine !== prefs.notifySms) setPref('notifySms', mine);
      setSmsOn(mine === null ? null : barangay);
    });
    return () => {
      live = false;
    };
    // Once, on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const setSms = (v: boolean) => {
    setPref('notifySms', v);
    void smsOptIn.set(v && prefs.notifyRequests);
  };
  const setRequests = (v: boolean) => {
    setPref('notifyRequests', v);
    void smsOptIn.set(prefs.notifySms && v);
  };
  const smsNote = smsOn === false ? ` ${t('The barangay hasn’t turned on text messages yet.')}` : '';

  return (
    <Page>
      <PageTitle title={t('Notifications')} sub={t('You always see updates in the app. Choose what we also send you.')} />

      <Section title={t('Send to')} id="ns-to">
        <div className="divide-y divide-line-soft -mb-2">
          <Switch
            icon={<MessageSquareText />}
            label={t('Text message')}
            description={mobile ? t('To {mobile}', { mobile }) + smsNote : t('Add a mobile number in Your profile first.')}
            checked={prefs.notifySms && !!mobile}
            disabled={!mobile}
            onChange={setSms}
          />
          <Switch
            icon={<Mail />}
            label={t('Email')}
            description={email ? t('To {email}', { email }) : t('Add an email in Your profile first.')}
            checked={prefs.notifyEmail && !!email}
            disabled={!email}
            onChange={v => setPref('notifyEmail', v)}
          />
        </div>
      </Section>

      <Section title={t('Send me')} id="ns-what">
        {nowhere && <p className="mb-1 text-meta text-muted">{t('Turn on text message or email above to get these outside the app.')}</p>}
        <div className="divide-y divide-line-soft -mb-2">
          <Switch
            label={t('Request updates')}
            description={t('When a request moves along, is ready, or needs a fix.')}
            checked={prefs.notifyRequests}
            disabled={nowhere}
            onChange={setRequests}
          />
          <Switch
            label={t('Reminders')}
            description={t('The day before a court booking or hall visit.')}
            checked={prefs.notifyReminders}
            disabled={nowhere}
            onChange={v => setPref('notifyReminders', v)}
          />
          <Switch
            label={t('Announcements')}
            description={t('News and events from the barangay.')}
            checked={prefs.notifyAnnouncements}
            disabled={nowhere}
            onChange={v => setPref('notifyAnnouncements', v)}
          />
        </div>
      </Section>
    </Page>
  );
};
